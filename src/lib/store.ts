import { promises as fs } from "node:fs";
import path from "node:path";
import {
  curationSchema,
  discoveryEntrySchema,
  skillMetaSchema,
  type Category,
  type Curation,
  type DiscoveryEntry,
  type Skill,
  type SkillMeta,
} from "./types";

/**
 * File-backed storage. The repository *is* the database:
 *
 *   skills/<slug>/SKILL.md     original skill content (Agent Skills format)
 *   skills/<slug>/skill.json   library metadata
 *   discovery/<slug>.json      candidates waiting for review
 *   data/categories.json       category definitions
 *   data/collections.json      featured skills and curated collections
 */

// QUIVER_DATA_DIR points the app at another copy of the data (used by e2e tests).
const ROOT = process.env.QUIVER_DATA_DIR ?? process.cwd();
const SKILLS_DIR = path.join(ROOT, "skills");
const DISCOVERY_DIR = path.join(ROOT, "discovery");
const CATEGORIES_FILE = path.join(ROOT, "data", "categories.json");
const CURATION_FILE = path.join(ROOT, "data", "collections.json");

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

/**
 * Writes go straight to the working tree, so they only make sense where the
 * filesystem is persistent: local development. Hosted deployments are
 * read-only unless explicitly opted in.
 */
export function isWritable(): boolean {
  if (process.env.SKILLS_LIBRARY_READ_ONLY === "true") return false;
  if (process.env.SKILLS_LIBRARY_WRITABLE === "true") return true;
  return !process.env.VERCEL;
}

function assertSlug(slug: string): void {
  // Guards every path join below against traversal (`../`, absolute paths).
  if (!SLUG_PATTERN.test(slug)) throw new Error(`Invalid slug: ${slug}`);
}

async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await fs.readFile(file, "utf8")) as T;
}

/** A library file exists but can't be read as a skill. Fix the file or restore it from git. */
export class SkillFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SkillFileError";
  }
}

async function writeJson(file: string, data: unknown): Promise<void> {
  await fs.writeFile(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

async function exists(file: string): Promise<boolean> {
  try {
    await fs.access(file);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Categories

export async function getCategories(): Promise<Category[]> {
  return readJson<Category[]>(CATEGORIES_FILE);
}

/** Featured skills and collections. Missing file means no curation, not an error. */
export async function getCuration(): Promise<Curation> {
  try {
    return curationSchema.parse(await readJson<unknown>(CURATION_FILE));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { featured: [], collections: [] };
    throw error;
  }
}

export async function addCategory(name: string): Promise<Category> {
  const categories = await getCategories();
  const slug = slugify(name);
  const existing = categories.find((c) => c.slug === slug);
  if (existing) return existing;
  const category: Category = { slug, name: name.trim(), description: "", keywords: [] };
  await writeJson(CATEGORIES_FILE, [...categories, category]);
  return category;
}

// ---------------------------------------------------------------------------
// Skills

export async function listSkills(): Promise<Skill[]> {
  const entries = await fs.readdir(SKILLS_DIR, { withFileTypes: true }).catch(() => []);
  // One broken file shouldn't take the whole library down: skip it here, and
  // let its own page explain the problem.
  const skills = await Promise.all(
    entries
      .filter((e) => e.isDirectory() && SLUG_PATTERN.test(e.name))
      .map((e) =>
        getSkill(e.name).catch((error: unknown) => {
          console.warn(`[skills] skipped ${e.name}:`, (error as Error).message);
          return null;
        }),
      ),
  );
  return skills
    .filter((s): s is Skill => s !== null)
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt) || a.name.localeCompare(b.name));
}

export async function getSkill(slug: string): Promise<Skill | null> {
  if (!SLUG_PATTERN.test(slug)) return null;
  const dir = path.join(SKILLS_DIR, slug);
  const metaFile = path.join(dir, "skill.json");
  if (!(await exists(metaFile))) return null;

  let raw: unknown;
  try {
    raw = await readJson(metaFile);
  } catch (error) {
    throw new SkillFileError(`skills/${slug}/skill.json isn't valid JSON (${(error as Error).message}).`);
  }
  const parsed = skillMetaSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new SkillFileError(`skills/${slug}/skill.json doesn't match the schema: ${issue?.path.join(".") || "root"} ${issue?.message ?? ""}`.trim());
  }

  const contentFile = path.join(dir, "SKILL.md");
  const content = (await exists(contentFile)) ? await fs.readFile(contentFile, "utf8") : null;
  return { ...parsed.data, content };
}

export async function saveSkill(meta: SkillMeta, content: string | null): Promise<void> {
  assertSlug(meta.slug);
  const data = skillMetaSchema.parse(meta);
  const dir = path.join(SKILLS_DIR, data.slug);
  await fs.mkdir(dir, { recursive: true });
  await writeJson(path.join(dir, "skill.json"), data);

  const contentFile = path.join(dir, "SKILL.md");
  if (content && content.trim()) {
    await fs.writeFile(contentFile, content.endsWith("\n") ? content : `${content}\n`, "utf8");
  } else if (await exists(contentFile)) {
    await fs.rm(contentFile);
  }
}

export async function deleteSkill(slug: string): Promise<void> {
  assertSlug(slug);
  await fs.rm(path.join(SKILLS_DIR, slug), { recursive: true, force: true });
}

export async function skillExists(slug: string): Promise<boolean> {
  return SLUG_PATTERN.test(slug) && exists(path.join(SKILLS_DIR, slug, "skill.json"));
}

/** Returns `base`, or `base-2`, `base-3`… if the slug is taken. */
export async function uniqueSlug(base: string): Promise<string> {
  const root = slugify(base) || "untitled-skill";
  let candidate = root;
  for (let i = 2; await skillExists(candidate); i++) candidate = `${root}-${i}`;
  return candidate;
}

// ---------------------------------------------------------------------------
// Discovery queue

export async function listDiscovery(): Promise<DiscoveryEntry[]> {
  const files = await fs.readdir(DISCOVERY_DIR).catch(() => [] as string[]);
  const entries = await Promise.all(
    files
      .filter((f) => f.endsWith(".json"))
      .map(async (f) => {
        const raw = await readJson(path.join(DISCOVERY_DIR, f)).catch(() => undefined);
        const parsed = discoveryEntrySchema.safeParse(raw);
        if (!parsed.success) console.warn(`[discovery] skipped ${f}: not a valid entry`);
        return parsed.success ? parsed.data : null;
      }),
  );
  return entries
    .filter((e): e is DiscoveryEntry => e !== null)
    .sort((a, b) => b.discoveredAt.localeCompare(a.discoveredAt));
}

export async function getDiscovery(slug: string): Promise<DiscoveryEntry | null> {
  if (!SLUG_PATTERN.test(slug)) return null;
  const file = path.join(DISCOVERY_DIR, `${slug}.json`);
  if (!(await exists(file))) return null;
  const parsed = discoveryEntrySchema.safeParse(await readJson(file).catch(() => undefined));
  return parsed.success ? parsed.data : null;
}

export async function removeDiscovery(slug: string): Promise<void> {
  assertSlug(slug);
  await fs.rm(path.join(DISCOVERY_DIR, `${slug}.json`), { force: true });
}

// ---------------------------------------------------------------------------

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

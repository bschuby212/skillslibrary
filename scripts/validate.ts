/**
 * Validates every skill and discovery entry:
 *   - skill.json matches the schema
 *   - mirrored SKILL.md exists, has name + description frontmatter
 *   - alternatives point at real skills
 *   - PRD acceptance criteria for a "fully evaluated" skill
 *
 * Exits non-zero on errors. Warnings (incomplete evaluations) don't fail.
 *   npm run validate
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { discoveryEntrySchema, skillMetaSchema, type SkillMeta } from "../src/lib/types";

const root = process.cwd();
const errors: string[] = [];
const warnings: string[] = [];

async function readJson(file: string) {
  return JSON.parse(await fs.readFile(file, "utf8"));
}

function acceptance(meta: SkillMeta): string[] {
  const missing: string[] = [];
  const e = meta.evaluation;
  if (!meta.source.url) missing.push("verified source URL");
  if (!meta.verifiedAt) missing.push("source verification date");
  if (!meta.summary) missing.push("description of practical value");
  if (!meta.agents.length) missing.push("compatibility");
  if (!e.pros.length || !e.cons.length) missing.push("pros and cons");
  if (!e.community.length && !e.testing) missing.push("community feedback or independent assessment");
  if (!meta.security.notes.length) missing.push("security notes");
  if (!e.recommendation) missing.push("recommendation");
  if (!e.evaluatedAt) missing.push("evaluation date");
  return missing;
}

async function main() {
  const categories: Array<{ slug: string }> = await readJson(path.join(root, "data/categories.json"));
  const categorySlugs = new Set(categories.map((c) => c.slug));
  const dirs = (await fs.readdir(path.join(root, "skills"), { withFileTypes: true })).filter((d) => d.isDirectory());
  const discoveryFiles = (await fs.readdir(path.join(root, "discovery"))).filter((f) => f.endsWith(".json"));
  const known = new Set([...dirs.map((d) => d.name), ...discoveryFiles.map((f) => f.replace(/\.json$/, ""))]);

  let fullyEvaluated = 0;
  for (const dir of dirs) {
    const slug = dir.name;
    const base = path.join(root, "skills", slug);
    let meta: SkillMeta;
    try {
      const parsed = skillMetaSchema.safeParse(await readJson(path.join(base, "skill.json")));
      if (!parsed.success) {
        errors.push(`${slug}: skill.json invalid: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
        continue;
      }
      meta = parsed.data;
    } catch (err) {
      errors.push(`${slug}: cannot read skill.json (${(err as Error).message})`);
      continue;
    }

    if (meta.slug !== slug) errors.push(`${slug}: slug "${meta.slug}" doesn't match folder name`);
    if (!categorySlugs.has(meta.category)) errors.push(`${slug}: unknown category "${meta.category}"`);

    const mdPath = path.join(base, "SKILL.md");
    const hasMd = await fs.access(mdPath).then(() => true, () => false);
    if (meta.license.contentIncluded && !hasMd) errors.push(`${slug}: license.contentIncluded is true but SKILL.md is missing`);
    if (!meta.license.contentIncluded && hasMd) errors.push(`${slug}: SKILL.md present but license.contentIncluded is false`);
    if (hasMd) {
      const { data } = matter(await fs.readFile(mdPath, "utf8"));
      if (typeof data.name !== "string" || !data.name) errors.push(`${slug}: SKILL.md frontmatter has no name`);
      if (typeof data.description !== "string" || !data.description) errors.push(`${slug}: SKILL.md frontmatter has no description`);
    }
    if (meta.license.contentIncluded && meta.license.spdx === "UNKNOWN") errors.push(`${slug}: content mirrored without a known license`);

    for (const alt of meta.alternatives) if (!known.has(alt)) errors.push(`${slug}: alternative "${alt}" doesn't exist`);
    for (const c of meta.evaluation.community) if (c.byAuthor && c.sentiment !== "neutral") warnings.push(`${slug}: author post "${c.title}" carries sentiment; it is promotional`);

    const missing = acceptance(meta);
    if (missing.length) warnings.push(`${slug}: not fully evaluated, missing ${missing.join(", ")}`);
    else fullyEvaluated++;
    if (meta.evaluation.type === "analysis" && meta.evaluation.testing?.executed) errors.push(`${slug}: "analysis only" evaluation claims the skill was executed`);
    if (meta.evaluation.type === "community" && !meta.evaluation.community.some((c) => !c.byAuthor)) errors.push(`${slug}: "community reviewed" with no independent feedback linked`);

    // Ratings must rest on evidence that exists (docs/rating-methodology.md).
    const r = meta.evaluation.ratings;
    const executed = Boolean(meta.evaluation.testing?.executed);
    const independent = meta.evaluation.community.some((c) => !c.byAuthor);
    for (const [criterion, rating] of Object.entries(r)) {
      if (!rating) continue;
      if (rating.basis === "tested" && !executed) errors.push(`${slug}: ${criterion} rated from a test, but no executed test is recorded`);
      if (rating.basis === "community" && !independent) errors.push(`${slug}: ${criterion} rated from community reports, but none are linked`);
      if (rating.basis === "git-history" && !meta.repo) errors.push(`${slug}: ${criterion} rated from git history, but no repository stats are recorded`);
    }
    for (const criterion of ["outputQuality", "reliability"] as const) {
      const rating = r[criterion];
      if (rating && rating.basis !== "tested" && rating.basis !== "community") errors.push(`${slug}: ${criterion} can only be rated from tests or community reports`);
    }
    if (meta.evaluation.type !== "none" && Object.keys(r).length === 0) warnings.push(`${slug}: evaluated but no criterion ratings recorded`);
  }

  for (const file of discoveryFiles) {
    const parsed = discoveryEntrySchema.safeParse(await readJson(path.join(root, "discovery", file)));
    if (!parsed.success) errors.push(`discovery/${file}: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
    else if (dirs.some((d) => d.name === parsed.data.slug)) warnings.push(`discovery/${file}: already in the library`);
  }

  for (const w of warnings) console.log(`warn  ${w}`);
  for (const e of errors) console.log(`error ${e}`);
  console.log(`\n${dirs.length} skills (${fullyEvaluated} fully evaluated), ${discoveryFiles.length} in discovery, ${errors.length} errors, ${warnings.length} warnings`);
  process.exit(errors.length ? 1 : 0);
}

main();

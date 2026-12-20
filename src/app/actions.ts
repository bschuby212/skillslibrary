"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { findDuplicates, suggestCategories, suggestTags, type DuplicateMatch } from "@/lib/analyze";
import { skillFormSchema, type SkillFormValues } from "@/lib/form";
import {
  fetchGithubSkill,
  fetchXPost,
  githubWebUrl,
  isXUrl,
  parseGithubUrl,
  parseSkillMarkdown,
} from "@/lib/importers";
import { riskFromFindings, scanContent, type ScanFinding } from "@/lib/scan";
import {
  addCategory,
  deleteSkill,
  getCategories,
  getDiscovery,
  getSkill,
  isWritable,
  listSkills,
  removeDiscovery,
  saveSkill,
  uniqueSlug,
} from "@/lib/store";
import type { SkillMeta } from "@/lib/types";

export type ActionResult = { ok: true; slug?: string } | { ok: false; error: string; fieldErrors?: Record<string, string> };

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function readOnlyError(): ActionResult {
  return {
    ok: false,
    error: "This deployment is read-only. Run the library locally to add, edit or delete skills.",
  };
}

function revalidateLibrary() {
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------------------
// Import: turn a URL / file / paste into a reviewable draft

export type ImportMethod = "github" | "x" | "markdown" | "scratch";

export type ImportDraft = {
  values: Partial<SkillFormValues>;
  suggestedCategories: string[];
  duplicates: DuplicateMatch[];
  findings: ScanFinding[];
  notes: string[];
};

export async function importDraft(method: ImportMethod, input: string): Promise<{ ok: true; draft: ImportDraft } | { ok: false; error: string }> {
  const value = input.trim();
  if (!value && method !== "scratch") return { ok: false, error: "Nothing to import yet." };

  const notes: string[] = [];
  let values: Partial<SkillFormValues> = {};
  let content = "";

  if (method === "github") {
    const loc = parseGithubUrl(value);
    if (!loc) return { ok: false, error: "That doesn’t look like a GitHub URL." };
    const fetched = await fetchGithubSkill(loc);
    if (!fetched) {
      return {
        ok: false,
        error: loc.dir
          ? "No SKILL.md found at that path. Link to the folder that contains it."
          : "No SKILL.md at the repository root. Link to the skill’s folder instead, e.g. …/tree/main/skills/name.",
      };
    }
    content = fetched.content;
    const parsed = parseSkillMarkdown(content);
    const license = parsed.license && !/LICENSE/i.test(parsed.license) ? parsed.license : fetched.license;
    values = {
      name: parsed.name,
      description: parsed.description,
      authorName: parsed.author ?? loc.owner,
      authorUrl: `https://github.com/${loc.owner}`,
      sourceType: "github",
      sourceUrl: githubWebUrl(loc),
      sourceRepo: `${loc.owner}/${loc.repo}`,
      sourcePath: loc.dir,
      sourceRef: loc.ref === "HEAD" ? "" : loc.ref,
      licenseSpdx: license ?? "UNKNOWN",
      install: [
        {
          label: "skills CLI",
          command: `npx skills add ${loc.owner}/${loc.repo}${loc.dir ? ` --skill ${loc.dir.split("/").pop()}` : ""}`,
        },
        {
          label: "Manual (Claude Code)",
          command: `git clone --depth 1 https://github.com/${loc.owner}/${loc.repo} /tmp/${loc.repo}\ncp -r /tmp/${loc.repo}/${loc.dir || "."} ~/.claude/skills/${loc.dir.split("/").pop() || loc.repo}`,
        },
      ],
    };
    if (!license) {
      notes.push("No license detected. Keep the content private, or link to the source instead of mirroring it.");
      values.flags = ["unlicensed"];
    }
    notes.push("Only SKILL.md was fetched. Scripts and references in the skill folder stay at the source; review them there before installing.");
  }

  if (method === "x") {
    if (!isXUrl(value)) return { ok: false, error: "That doesn’t look like a link to a post on X." };
    const post = await fetchXPost(value);
    if (!post) return { ok: false, error: "Couldn’t read that post. It may be private or deleted; paste the details manually." };

    const repoLink = post.links.map((l) => ({ l, loc: parseGithubUrl(l) })).find((x) => x.loc);
    if (repoLink?.loc) {
      const fromGithub = await importDraft("github", repoLink.l);
      if (fromGithub.ok) {
        fromGithub.draft.notes.unshift(`Found via ${post.author} on X. The post linked to ${repoLink.l}.`);
        return fromGithub;
      }
      notes.push(`The post links to ${repoLink.l}, but no SKILL.md was found there.`);
    }

    values = {
      name: "",
      description: post.text.split("\n")[0]?.slice(0, 280) ?? "",
      summary: post.text,
      authorName: post.author,
      authorUrl: post.authorUrl,
      sourceType: "x",
      sourceUrl: value,
    };
    content = "";
    notes.push("Posts rarely include the skill itself. Add the SKILL.md content below once you’ve found it.");
    if (post.links.length) notes.push(`Links in the post: ${post.links.join(", ")}`);
  }

  if (method === "markdown") {
    content = value;
    const parsed = parseSkillMarkdown(content);
    values = {
      name: parsed.name,
      description: parsed.description,
      authorName: parsed.author ?? "",
      licenseSpdx: parsed.license && !/LICENSE/i.test(parsed.license) ? parsed.license : "UNKNOWN",
      sourceType: "custom",
    };
    if (!/^---\s*\n[\s\S]*?\n---/.test(content)) {
      notes.push("No YAML frontmatter found. Agents need `name` and `description` frontmatter to discover a skill.");
    }
  }

  if (method === "scratch") {
    values = { sourceType: "custom", authorName: "Me" };
  }

  const [categories, library] = await Promise.all([getCategories(), listSkills()]);
  const text = `${values.name ?? ""} ${values.description ?? ""} ${values.summary ?? ""} ${content}`;
  const suggested = suggestCategories(text, categories).map((c) => c.slug);
  const findings = scanContent(content);

  values = {
    ...values,
    content,
    category: suggested[0] ?? "",
    tags: suggestTags(text),
    risk: riskFromFindings(findings),
    securityNotes: findings.map((f) => `${f.title} (line ${f.line}).`),
  };
  if (findings.some((f) => f.severity === "high")) values.flags = [...(values.flags ?? []), "suspicious"];

  const duplicates =
    method === "scratch"
      ? []
      : findDuplicates(
          { name: values.name ?? "", description: values.description ?? "", sourceUrl: values.sourceUrl, content },
          library,
        );

  return { ok: true, draft: { values, suggestedCategories: suggested, duplicates, findings, notes } };
}

// ---------------------------------------------------------------------------
// Create / update / delete

function toSkillMeta(form: SkillFormValues, slug: string, previous?: SkillMeta): SkillMeta {
  const lines = (items: string[]) => items.map((s) => s.trim()).filter(Boolean);
  const hasContent = form.content.trim().length > 0;
  return {
    slug,
    name: form.name,
    description: form.description,
    summary: form.summary,
    category: form.category,
    tags: [...new Set(lines(form.tags))],
    kind: form.kind,
    agents: form.agents,
    author: { name: form.authorName || "Unknown", ...(form.authorUrl ? { url: form.authorUrl } : {}) },
    source: {
      type: form.sourceType,
      ...(form.sourceUrl ? { url: form.sourceUrl } : {}),
      ...(form.sourceRepo ? { repo: form.sourceRepo } : {}),
      ...(form.sourcePath ? { path: form.sourcePath } : {}),
      ...(form.sourceRef ? { ref: form.sourceRef } : {}),
    },
    whenToUse: lines(form.whenToUse),
    install: form.install.filter((s) => s.label && s.command),
    dependencies: lines(form.dependencies),
    examples: lines(form.examples),
    license: {
      spdx: form.licenseSpdx || "UNKNOWN",
      contentIncluded: hasContent,
      ...(form.licenseNote ? { note: form.licenseNote } : {}),
    },
    security: { risk: form.risk, notes: lines(form.securityNotes) },
    evaluation: buildEvaluation(form, previous),
    ...(previous?.repo ? { repo: previous.repo } : {}),
    alternatives: [...new Set(lines(form.alternatives).filter((s) => s !== slug))],
    flags: form.flags,
    favorite: previous?.favorite ?? false,
    addedAt: previous?.addedAt ?? today(),
    ...(form.markVerified ? { verifiedAt: today() } : previous?.verifiedAt ? { verifiedAt: previous.verifiedAt } : {}),
  };
}

function buildEvaluation(form: SkillFormValues, previous?: SkillMeta): SkillMeta["evaluation"] {
  const point = (row: SkillFormValues["pros"][number]) => ({
    text: row.text,
    ...(row.sourceUrl ? { source: { label: row.sourceLabel || hostname(row.sourceUrl), url: row.sourceUrl } } : {}),
  });
  const recommendation = form.recommendation || undefined;
  const prev = previous?.evaluation;
  const verdictChanged = !prev || prev.type !== form.evaluationType || prev.recommendation !== recommendation;

  // Keep a trail of earlier verdicts so changes can be understood over time.
  const history = [...(prev?.history ?? [])];
  if (prev && verdictChanged && prev.type !== "none") {
    history.unshift({
      date: prev.evaluatedAt ?? previous?.addedAt ?? today(),
      type: prev.type,
      ...(prev.recommendation ? { recommendation: prev.recommendation } : {}),
      note: prev.rationale,
    });
  }

  const stamp = form.markEvaluated || (verdictChanged && form.evaluationType !== "none");
  return {
    type: form.evaluationType,
    ...(recommendation ? { recommendation } : {}),
    rationale: form.rationale,
    pros: form.pros.filter((p) => p.text).map(point),
    cons: form.cons.filter((p) => p.text).map(point),
    // Criterion ratings are evidence-bound; the form doesn't edit them, so keep what was recorded.
    ratings: prev?.ratings ?? {},
    community: form.community
      .filter((c) => c.title && c.url)
      .map((c) => {
        const date = prev?.community.find((p) => p.url === c.url)?.date;
        return { ...c, ...(date ? { date } : {}) };
      }),
    ...(form.testingSummary
      ? { testing: { executed: form.testingExecuted, summary: form.testingSummary, scenarios: prev?.testing?.scenarios ?? [], ...(prev?.testing?.date ? { date: prev.testing.date } : {}) } }
      : {}),
    ...(stamp ? { evaluatedAt: today() } : prev?.evaluatedAt ? { evaluatedAt: prev.evaluatedAt } : {}),
    history,
  };
}

function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Source";
  }
}

function validate(input: SkillFormValues) {
  const parsed = skillFormSchema.safeParse(input);
  if (parsed.success) return { ok: true as const, data: parsed.data };
  const fieldErrors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] ??= issue.message;
  }
  return { ok: false as const, error: { ok: false as const, error: "Check the highlighted fields.", fieldErrors } };
}

async function resolveCategory(form: SkillFormValues): Promise<SkillFormValues> {
  if (form.category === "__new" && form.newCategory) {
    const created = await addCategory(form.newCategory);
    return { ...form, category: created.slug };
  }
  return form;
}

export async function createSkill(input: SkillFormValues, fromDiscovery?: string): Promise<ActionResult> {
  if (!isWritable()) return readOnlyError();
  const result = validate(input);
  if (!result.ok) return result.error;

  const form = await resolveCategory(result.data);
  const slug = await uniqueSlug(form.name);
  await saveSkill(toSkillMeta(form, slug), form.content || null);
  if (fromDiscovery) await removeDiscovery(fromDiscovery);

  revalidateLibrary();
  redirect(`/skills/${slug}`);
}

export async function updateSkill(slug: string, input: SkillFormValues): Promise<ActionResult> {
  if (!isWritable()) return readOnlyError();
  const previous = await getSkill(slug);
  if (!previous) return { ok: false, error: "That skill no longer exists." };

  const result = validate(input);
  if (!result.ok) return result.error;

  const form = await resolveCategory(result.data);
  await saveSkill(toSkillMeta(form, slug, previous), form.content || null);

  revalidateLibrary();
  redirect(`/skills/${slug}`);
}

export async function removeSkill(slug: string): Promise<ActionResult> {
  if (!isWritable()) return readOnlyError();
  await deleteSkill(slug);
  revalidateLibrary();
  redirect("/skills");
}

export async function toggleFavorite(slug: string): Promise<ActionResult> {
  if (!isWritable()) return readOnlyError();
  const skill = await getSkill(slug);
  if (!skill) return { ok: false, error: "That skill no longer exists." };
  const { content, ...meta } = skill;
  await saveSkill({ ...meta, favorite: !meta.favorite }, content);
  revalidateLibrary();
  return { ok: true };
}

export async function markVerified(slug: string): Promise<ActionResult> {
  if (!isWritable()) return readOnlyError();
  const skill = await getSkill(slug);
  if (!skill) return { ok: false, error: "That skill no longer exists." };
  const { content, ...meta } = skill;
  await saveSkill({ ...meta, verifiedAt: today() }, content);
  revalidateLibrary();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Discovery

export async function acceptDiscovery(slug: string): Promise<ActionResult> {
  if (!isWritable()) return readOnlyError();
  const entry = await getDiscovery(slug);
  if (!entry) return { ok: false, error: "That suggestion is gone." };

  const { rationale, discoveredAt, discoveredVia, content, ...meta } = entry;
  const finalSlug = await uniqueSlug(meta.slug);
  await saveSkill(
    {
      ...meta,
      slug: finalSlug,
      summary: meta.summary || rationale,
      favorite: false,
      addedAt: today(),
    },
    content,
  );
  await removeDiscovery(slug);

  revalidateLibrary();
  return { ok: true, slug: finalSlug };
}

export async function dismissDiscovery(slug: string): Promise<ActionResult> {
  if (!isWritable()) return readOnlyError();
  await removeDiscovery(slug);
  revalidateLibrary();
  return { ok: true };
}

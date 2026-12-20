import type { Category, Recommendation, Skill, SkillMeta } from "./types";

// ---------------------------------------------------------------------------
// Category and tag suggestions

const TAG_VOCABULARY = [
  "accessibility", "animation", "api", "audit", "bundle-size", "code-review", "components",
  "css", "debugging", "dependencies", "deployment", "design-review", "docs", "evals",
  "figma", "generative-art", "git", "mcp", "next.js", "p5.js", "planning", "playwright",
  "prompting", "react", "refactoring", "security", "shadcn", "subagents", "tailwind",
  "tdd", "testing", "theming", "typography", "view-transitions", "worktrees", "writing",
];

/** Scores each category by keyword hits; returns best matches first. */
export function suggestCategories(text: string, categories: Category[], limit = 3): Category[] {
  const haystack = text.toLowerCase();
  return categories
    .map((category) => ({
      category,
      score: category.keywords.reduce((sum, kw) => sum + countOccurrences(haystack, kw.toLowerCase()), 0),
    }))
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((c) => c.category);
}

export function suggestTags(text: string, limit = 6): string[] {
  const haystack = text.toLowerCase();
  return TAG_VOCABULARY.map((tag) => ({ tag, score: countOccurrences(haystack, tag.replace(/-/g, " ")) + countOccurrences(haystack, tag) }))
    .filter((t) => t.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((t) => t.tag);
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return haystack.match(new RegExp(`\\b${escaped}\\b`, "g"))?.length ?? 0;
}

// ---------------------------------------------------------------------------
// Duplicate detection

export type DuplicateMatch = {
  slug: string;
  name: string;
  reason: string;
};

type Comparable = Pick<SkillMeta, "name" | "description"> & {
  sourceUrl?: string;
  content?: string | null;
};

export function findDuplicates(candidate: Comparable, library: Skill[]): DuplicateMatch[] {
  const matches: DuplicateMatch[] = [];
  const name = normalizeName(candidate.name);
  const url = normalizeUrl(candidate.sourceUrl);
  const words = tokenSet(`${candidate.name} ${candidate.description}`);

  for (const skill of library) {
    if (url && normalizeUrl(skill.source.url) === url) {
      matches.push({ slug: skill.slug, name: skill.name, reason: "Same source URL" });
      continue;
    }
    if (name && normalizeName(skill.name) === name) {
      matches.push({ slug: skill.slug, name: skill.name, reason: "Same skill name" });
      continue;
    }
    if (candidate.content && skill.content && candidate.content.trim() === skill.content.trim()) {
      matches.push({ slug: skill.slug, name: skill.name, reason: "Identical SKILL.md content" });
      continue;
    }
    const similarity = jaccard(words, tokenSet(`${skill.name} ${skill.description}`));
    if (similarity >= 0.45) {
      matches.push({ slug: skill.slug, name: skill.name, reason: `${Math.round(similarity * 100)}% similar description` });
    }
  }
  return matches;
}

function normalizeName(value: string): string {
  return value.toLowerCase().replace(/^(vercel|anthropic)[-\s]/, "").replace(/[^a-z0-9]/g, "");
}

function normalizeUrl(value?: string): string {
  if (!value) return "";
  return value.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/(blob|tree)\/[^/]+/, "").replace(/\/+$/, "");
}

const STOP_WORDS = new Set(["the", "and", "for", "use", "when", "with", "that", "this", "your", "from", "into", "are", "you", "any", "skill"]);

function tokenSet(value: string): Set<string> {
  return new Set(value.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP_WORDS.has(w)));
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  return shared / (a.size + b.size - shared);
}

// ---------------------------------------------------------------------------
// Recommendation ordering

const RANK: Record<Recommendation, number> = {
  "highly-recommended": 0,
  recommended: 1,
  situational: 2,
  experimental: 3,
  "not-recommended": 4,
};

/** Lower is better; unevaluated skills sort last. */
export function recommendationRank(recommendation?: Recommendation): number {
  return recommendation ? RANK[recommendation] : 5;
}

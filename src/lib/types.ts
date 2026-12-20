import { z } from "zod";

/**
 * Library metadata for a skill. Lives next to the skill's SKILL.md as
 * `skills/<slug>/skill.json`. The SKILL.md itself stays in the open
 * Agent Skills format so the folder is usable by agents as-is.
 */

export const AGENTS = ["claude-code", "claude-ai", "cursor", "codex", "gemini-cli", "copilot", "other"] as const;
export type Agent = (typeof AGENTS)[number];

export const AGENT_LABELS: Record<Agent, string> = {
  "claude-code": "Claude Code",
  "claude-ai": "Claude.ai",
  cursor: "Cursor",
  codex: "Codex",
  "gemini-cli": "Gemini CLI",
  copilot: "Copilot",
  other: "Other",
};

/** Portable skills follow the open format; the rest are tied to one harness. */
export const KINDS = ["skill", "plugin", "mcp-server", "instructions"] as const;
export type Kind = (typeof KINDS)[number];

export const KIND_LABELS: Record<Kind, string> = {
  skill: "Portable skill",
  plugin: "Agent plugin",
  "mcp-server": "MCP server",
  instructions: "Instruction file",
};

export const SOURCE_TYPES = ["github", "x", "article", "website", "custom"] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export const RISK_LEVELS = ["low", "medium", "high"] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];

export const FLAGS = ["redundant", "outdated", "suspicious", "poorly-documented", "unlicensed"] as const;
export type Flag = (typeof FLAGS)[number];

/** Where an evaluation's findings come from (PRD §7). */
export const EVALUATION_TYPES = ["community", "tested", "analysis", "combined", "none"] as const;
export type EvaluationType = (typeof EVALUATION_TYPES)[number];

export const EVALUATION_LABELS: Record<EvaluationType, { label: string; meaning: string }> = {
  community: { label: "Community reviewed", meaning: "Supported by identifiable user feedback." },
  tested: { label: "Independently tested", meaning: "Claude completed practical tests using the skill." },
  analysis: { label: "Analysis only", meaning: "Claude reviewed the instructions and files without executing the skill." },
  combined: { label: "Combined evaluation", meaning: "Supported by both community feedback and independent testing." },
  none: { label: "Not yet evaluated", meaning: "Discovered but awaiting assessment." },
};

/** Evidence-based verdicts instead of numeric scores (PRD §9). */
export const RECOMMENDATIONS = ["highly-recommended", "recommended", "situational", "experimental", "not-recommended"] as const;
export type Recommendation = (typeof RECOMMENDATIONS)[number];

export const RECOMMENDATION_LABELS: Record<Recommendation, { label: string; criteria: string }> = {
  "highly-recommended": { label: "Highly recommended", criteria: "Demonstrates substantial, reliable value." },
  recommended: { label: "Recommended", criteria: "Useful for its intended purpose." },
  situational: { label: "Situational", criteria: "Valuable for specific workflows." },
  experimental: { label: "Experimental", criteria: "Promising but insufficiently validated." },
  "not-recommended": { label: "Not recommended", criteria: "Significant quality, reliability, or security concerns." },
};

export const PLATFORMS = ["github", "reddit", "x", "hacker-news", "blog", "other"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const PLATFORM_LABELS: Record<Platform, string> = {
  github: "GitHub",
  reddit: "Reddit",
  x: "X",
  "hacker-news": "Hacker News",
  blog: "Blog",
  other: "Web",
};

const point = z.object({
  text: z.string().min(1),
  /** Link backing the point. Points without a source come from Claude's own review. */
  source: z.object({ label: z.string(), url: z.string().url() }).optional(),
});

export const communityItemSchema = z.object({
  title: z.string().min(1),
  url: z.string().url(),
  platform: z.enum(PLATFORMS),
  sentiment: z.enum(["positive", "negative", "mixed", "neutral"]),
  summary: z.string().default(""),
  /** True when posted by the skill's author or maintainers (promotional, not independent). */
  byAuthor: z.boolean().default(false),
  date: z.string().optional(),
});

export const evaluationSchema = z.object({
  type: z.enum(EVALUATION_TYPES).default("none"),
  recommendation: z.enum(RECOMMENDATIONS).optional(),
  rationale: z.string().default(""),
  pros: z.array(point).default([]),
  cons: z.array(point).default([]),
  community: z.array(communityItemSchema).default([]),
  testing: z
    .object({
      executed: z.boolean(),
      summary: z.string(),
      scenarios: z.array(z.string()).default([]),
      date: z.string().optional(),
    })
    .optional(),
  evaluatedAt: z.string().optional(),
  /** Earlier verdicts, newest first, so changes can be understood over time. */
  history: z
    .array(
      z.object({
        date: z.string(),
        type: z.enum(EVALUATION_TYPES),
        recommendation: z.enum(RECOMMENDATIONS).optional(),
        note: z.string().default(""),
      }),
    )
    .default([]),
});

export const repoStatsSchema = z.object({
  method: z.enum(["git-history", "github-api"]),
  fetchedAt: z.string(),
  stars: z.number().int().optional(),
  forks: z.number().int().optional(),
  openIssues: z.number().int().optional(),
  archived: z.boolean().optional(),
  repoCreatedAt: z.string().optional(),
  repoUpdatedAt: z.string().optional(),
  repoCommits: z.number().int().optional(),
  repoContributors: z.number().int().optional(),
  /** Activity scoped to the skill's own folder, not the whole repo. */
  skillFirstCommit: z.string().optional(),
  skillUpdatedAt: z.string().optional(),
  skillCommits: z.number().int().optional(),
  skillContributors: z.number().int().optional(),
  commit: z.string().optional(),
});

export type Evaluation = z.infer<typeof evaluationSchema>;
export type CommunityItem = z.infer<typeof communityItemSchema>;
export type RepoStats = z.infer<typeof repoStatsSchema>;

export const installStepSchema = z.object({
  label: z.string().min(1),
  command: z.string().min(1),
  agent: z.enum(AGENTS).optional(),
});

export const skillMetaSchema = z.object({
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  name: z.string().min(1),
  description: z.string().min(1),
  summary: z.string().default(""),
  category: z.string().min(1),
  tags: z.array(z.string()).default([]),
  kind: z.enum(KINDS).default("skill"),
  agents: z.array(z.enum(AGENTS)).default(["claude-code"]),
  author: z.object({ name: z.string(), url: z.string().url().optional() }),
  source: z.object({
    type: z.enum(SOURCE_TYPES),
    url: z.string().url().optional(),
    repo: z.string().optional(),
    path: z.string().optional(),
    ref: z.string().optional(),
  }),
  whenToUse: z.array(z.string()).default([]),
  install: z.array(installStepSchema).default([]),
  dependencies: z.array(z.string()).default([]),
  examples: z.array(z.string()).default([]),
  license: z.object({
    spdx: z.string().default("UNKNOWN"),
    /** Whether the original SKILL.md is mirrored in this repo. */
    contentIncluded: z.boolean().default(false),
    note: z.string().optional(),
  }),
  security: z.object({
    risk: z.enum(RISK_LEVELS).default("low"),
    notes: z.array(z.string()).default([]),
  }),
  evaluation: evaluationSchema.default({ type: "none", rationale: "", pros: [], cons: [], community: [], history: [] }),
  repo: repoStatsSchema.optional(),
  /** Slugs of overlapping skills (library or discovery). */
  alternatives: z.array(z.string()).default([]),
  flags: z.array(z.enum(FLAGS)).default([]),
  favorite: z.boolean().default(false),
  addedAt: z.string(),
  verifiedAt: z.string().optional(),
});

export type SkillMeta = z.infer<typeof skillMetaSchema>;
export type InstallStep = z.infer<typeof installStepSchema>;

export type Skill = SkillMeta & {
  /** Raw SKILL.md contents (frontmatter included), or null when not mirrored. */
  content: string | null;
};

export const discoveryEntrySchema = skillMetaSchema
  .omit({ favorite: true })
  .extend({
    /** Why this skill could matter for my workflow specifically. */
    rationale: z.string().min(1),
    discoveredAt: z.string(),
    discoveredVia: z.string().optional(),
    content: z.string().nullable().default(null),
  });

export type DiscoveryEntry = z.infer<typeof discoveryEntrySchema>;

export type Category = {
  slug: string;
  name: string;
  description: string;
  keywords: string[];
};

/* ------------------------------------------------------------- Curation */

export const featuredSchema = z.object({
  title: z.string().min(1),
  author: z.string().min(1),
  tagline: z.string().min(1),
  /** Repository to filter the library by when the feature spans several skills. */
  source: z.string().optional(),
  skills: z.array(z.string()).min(1),
});

export const collectionSchema = z.object({
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  name: z.string().min(1),
  description: z.string().min(1),
  items: z.array(z.object({ skill: z.string(), note: z.string().default("") })).min(1),
});

export const curationSchema = z.object({
  featured: z.array(featuredSchema).default([]),
  collections: z.array(collectionSchema).default([]),
});

export type Featured = z.infer<typeof featuredSchema>;
export type Collection = z.infer<typeof collectionSchema>;
export type Curation = z.infer<typeof curationSchema>;

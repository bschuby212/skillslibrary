import { z } from "zod";
import { AGENTS, EVALUATION_TYPES, FLAGS, KINDS, PLATFORMS, RECOMMENDATIONS, RISK_LEVELS, SOURCE_TYPES, type Skill } from "./types";

/**
 * The shape the add/edit form works with. Flatter and more forgiving than
 * `SkillMeta`; `toSkillMeta` on the server turns it into the stored format.
 */
const optionalUrl = z.string().trim().url("Enter a full URL").or(z.literal(""));

const pointRow = z.object({ text: z.string().trim(), sourceLabel: z.string().trim().default(""), sourceUrl: optionalUrl.default("") });

const communityRow = z.object({
  title: z.string().trim(),
  url: optionalUrl,
  platform: z.enum(PLATFORMS),
  sentiment: z.enum(["positive", "negative", "mixed", "neutral"]),
  summary: z.string().trim().default(""),
  byAuthor: z.boolean().default(false),
});

export type PointRow = z.infer<typeof pointRow>;
export type CommunityRow = z.infer<typeof communityRow>;

export const skillFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  description: z.string().trim().min(1, "Description is required"),
  summary: z.string().trim().default(""),
  category: z.string().trim().min(1, "Pick a category"),
  newCategory: z.string().trim().optional(),
  tags: z.array(z.string().trim().toLowerCase()).default([]),
  kind: z.enum(KINDS),
  agents: z.array(z.enum(AGENTS)).min(1, "Pick at least one agent"),
  authorName: z.string().trim().default(""),
  authorUrl: z.string().trim().url().or(z.literal("")).default(""),
  sourceType: z.enum(SOURCE_TYPES),
  sourceUrl: z.string().trim().url().or(z.literal("")).default(""),
  sourceRepo: z.string().trim().default(""),
  sourcePath: z.string().trim().default(""),
  sourceRef: z.string().trim().default(""),
  whenToUse: z.array(z.string().trim()).default([]),
  install: z.array(z.object({ label: z.string().trim(), command: z.string().trim() })).default([]),
  dependencies: z.array(z.string().trim()).default([]),
  examples: z.array(z.string().trim()).default([]),
  licenseSpdx: z.string().trim().default("UNKNOWN"),
  licenseNote: z.string().trim().default(""),
  risk: z.enum(RISK_LEVELS),
  securityNotes: z.array(z.string().trim()).default([]),
  evaluationType: z.enum(EVALUATION_TYPES),
  recommendation: z.enum(RECOMMENDATIONS).or(z.literal("")).default(""),
  rationale: z.string().trim().default(""),
  pros: z.array(pointRow).default([]),
  cons: z.array(pointRow).default([]),
  community: z.array(communityRow).default([]),
  testingExecuted: z.boolean().default(false),
  testingSummary: z.string().trim().default(""),
  alternatives: z.array(z.string().trim()).default([]),
  flags: z.array(z.enum(FLAGS)).default([]),
  content: z.string().default(""),
  markVerified: z.boolean().default(false),
  markEvaluated: z.boolean().default(false),
});

export type SkillFormValues = z.infer<typeof skillFormSchema>;

export const emptyForm: SkillFormValues = {
  name: "",
  description: "",
  summary: "",
  category: "",
  tags: [],
  kind: "skill",
  agents: ["claude-code"],
  authorName: "",
  authorUrl: "",
  sourceType: "custom",
  sourceUrl: "",
  sourceRepo: "",
  sourcePath: "",
  sourceRef: "",
  whenToUse: [],
  install: [],
  dependencies: [],
  examples: [],
  licenseSpdx: "UNKNOWN",
  licenseNote: "",
  risk: "low",
  securityNotes: [],
  evaluationType: "none",
  recommendation: "",
  rationale: "",
  pros: [],
  cons: [],
  community: [],
  testingExecuted: false,
  testingSummary: "",
  alternatives: [],
  flags: [],
  content: "",
  markVerified: false,
  markEvaluated: false,
};

export function skillToForm(skill: Skill): SkillFormValues {
  return {
    ...emptyForm,
    name: skill.name,
    description: skill.description,
    summary: skill.summary,
    category: skill.category,
    tags: skill.tags,
    kind: skill.kind,
    agents: skill.agents,
    authorName: skill.author.name,
    authorUrl: skill.author.url ?? "",
    sourceType: skill.source.type,
    sourceUrl: skill.source.url ?? "",
    sourceRepo: skill.source.repo ?? "",
    sourcePath: skill.source.path ?? "",
    sourceRef: skill.source.ref ?? "",
    whenToUse: skill.whenToUse,
    install: skill.install.map(({ label, command }) => ({ label, command })),
    dependencies: skill.dependencies,
    examples: skill.examples,
    licenseSpdx: skill.license.spdx,
    licenseNote: skill.license.note ?? "",
    risk: skill.security.risk,
    securityNotes: skill.security.notes,
    evaluationType: skill.evaluation.type,
    recommendation: skill.evaluation.recommendation ?? "",
    rationale: skill.evaluation.rationale,
    pros: skill.evaluation.pros.map(toPointRow),
    cons: skill.evaluation.cons.map(toPointRow),
    community: skill.evaluation.community.map(({ title, url, platform, sentiment, summary, byAuthor }) => ({ title, url, platform, sentiment, summary, byAuthor })),
    testingExecuted: skill.evaluation.testing?.executed ?? false,
    testingSummary: skill.evaluation.testing?.summary ?? "",
    alternatives: skill.alternatives,
    flags: skill.flags,
    content: skill.content ?? "",
  };
}

function toPointRow(point: Skill["evaluation"]["pros"][number]): PointRow {
  return { text: point.text, sourceLabel: point.source?.label ?? "", sourceUrl: point.source?.url ?? "" };
}

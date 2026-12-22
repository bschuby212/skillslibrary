import type { Skill, SkillMeta } from "./types";

/**
 * The slice of a skill that lists (home, library) need: what rows show, what filters
 * and search read, and what the score breakdown uses. Long text such as rating notes,
 * test scenarios, history and install steps stays on the skill page, which keeps the
 * list pages small. Fields are only left out or shortened, never changed, so the
 * result still satisfies SkillMeta for every field a list reads.
 */
export function toListMeta({ content: _content, ...meta }: Skill | SkillMeta & { content?: unknown }): SkillMeta {
  const e = meta.evaluation;
  const ratings = Object.fromEntries(
    Object.entries(e.ratings).map(([k, r]) => [k, r ? { level: r.level, basis: r.basis, note: "" } : r]),
  ) as SkillMeta["evaluation"]["ratings"];
  return {
    ...meta,
    whenToUse: [],
    install: [],
    dependencies: [],
    examples: [],
    security: { ...meta.security, notes: [] },
    evaluation: {
      ...e,
      rationale: "",
      pros: e.pros.slice(0, 3),
      cons: e.cons.slice(0, 3),
      community: e.community.map((c) => ({ ...c, title: "", url: "", summary: "" })),
      ratings,
      testing: e.testing ? { ...e.testing, summary: "", scenarios: [] } : e.testing,
      history: [],
    },
  } as SkillMeta;
}

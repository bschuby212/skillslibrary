import type { SkillMeta } from "./types";

/**
 * Checks that every criterion rating rests on evidence the skill actually has
 * (docs/rating-methodology.md). Used by `npm run validate` and unit tests.
 */
export function ratingProblems(meta: Pick<SkillMeta, "evaluation" | "repo">): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const r = meta.evaluation.ratings;
  const executed = Boolean(meta.evaluation.testing?.executed);
  const independent = meta.evaluation.community.some((c) => !c.byAuthor);

  for (const [criterion, rating] of Object.entries(r)) {
    if (!rating) continue;
    if (rating.basis === "tested" && !executed) errors.push(`${criterion} rated from a test, but no executed test is recorded`);
    if (rating.basis === "community" && !independent) errors.push(`${criterion} rated from community reports, but none are linked`);
    if (rating.basis === "git-history" && !meta.repo) errors.push(`${criterion} rated from git history, but no repository stats are recorded`);
  }
  // Results and consistency can't be judged by reading instructions.
  for (const criterion of ["outputQuality", "reliability"] as const) {
    const rating = r[criterion];
    if (rating && rating.basis !== "tested" && rating.basis !== "community") errors.push(`${criterion} can only be rated from tests or community reports`);
  }
  if (meta.evaluation.type !== "none" && Object.keys(r).length === 0) warnings.push("evaluated but no criterion ratings recorded");
  return { errors, warnings };
}

import type { Evaluation, Recommendation, RatingCriterion, RatingLevel } from "./types";

/**
 * Quiver score, 0-5 (docs/rating-methodology.md).
 *
 * The verdict sets the range, so a score never contradicts it. The six criterion
 * ratings set the position inside that range. Output quality and reliability that
 * were never tested count below Adequate, so missing evidence can't raise a score.
 */
export const SCORE_BANDS: Record<Recommendation, number> = {
  "highly-recommended": 4.5,
  recommended: 3.5,
  situational: 2.5,
  experimental: 1.5,
  "not-recommended": 0.5,
};

/** How much each criterion counts toward the position inside the band. Sums to 1. */
export const SCORE_WEIGHTS: Record<RatingCriterion, number> = {
  usefulness: 0.25,
  outputQuality: 0.25,
  reliability: 0.15,
  easeOfUse: 0.1,
  documentation: 0.1,
  maintainability: 0.15,
};

export const LEVEL_POINTS: Record<RatingLevel, number> = { strong: 5, adequate: 3.5, weak: 1.5 };
/** A criterion nobody could assess: below Adequate. */
export const UNASSESSED_POINTS = 2.5;

const MIN_POINTS = LEVEL_POINTS.weak;
const MAX_POINTS = LEVEL_POINTS.strong;
const BAND_WIDTH = 0.9;

/** The score, rounded to one decimal, or null for a skill with no verdict yet. */
export function skillScore(evaluation: Pick<Evaluation, "recommendation" | "ratings">): number | null {
  const { recommendation, ratings } = evaluation;
  if (!recommendation) return null;
  let points = 0;
  for (const [criterion, weight] of Object.entries(SCORE_WEIGHTS) as [RatingCriterion, number][]) {
    const r = ratings[criterion];
    points += weight * (r ? LEVEL_POINTS[r.level] : UNASSESSED_POINTS);
  }
  const position = (points - MIN_POINTS) / (MAX_POINTS - MIN_POINTS);
  return Math.round((SCORE_BANDS[recommendation] + BAND_WIDTH * Math.min(1, Math.max(0, position))) * 10) / 10;
}

export type ScoreTone = "excellent" | "good" | "fair" | "poor" | "bad";

/** The chip's color: one tone per verdict band. */
export function scoreTone(score: number): ScoreTone {
  if (score >= 4.5) return "excellent";
  if (score >= 3.5) return "good";
  if (score >= 2.5) return "fair";
  if (score >= 1.5) return "poor";
  return "bad";
}

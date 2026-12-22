import type { Evaluation, Flag, Recommendation, RatingCriterion, RatingLevel, RepoStats, RiskLevel } from "./types";

/**
 * Quiver score (docs/rating-methodology.md).
 *
 * A 100-point scorecard built only from what Quiver has recorded about a skill:
 * its six ratings, the kind of evidence, independent user reports, how actively
 * it's maintained, how widely it's used, and any flags or security risk. The
 * verdict then sets the range on the 0-5 scale, and the points set the position
 * inside it, so a score never contradicts its verdict. Shown to two decimals so
 * skills with different evidence don't tie.
 */

export type ScoreInput = {
  evaluation: Pick<Evaluation, "recommendation" | "ratings"> & Partial<Pick<Evaluation, "type" | "community" | "evaluatedAt">>;
  repo?: Partial<Pick<RepoStats, "stars" | "archived" | "skillUpdatedAt" | "repoUpdatedAt" | "repoContributors" | "skillContributors" | "fetchedAt" | "apiFetchedAt">>;
  flags?: Flag[];
  security?: { risk: RiskLevel };
};

export const SCORE_BANDS: Record<Recommendation, number> = {
  "highly-recommended": 4.5,
  recommended: 3.5,
  situational: 2.5,
  experimental: 1.5,
  "not-recommended": 0.5,
};
export const BAND_WIDTH = 0.99;
/** Points at the bottom and top of a band. Below 45 sits at the bottom, above 85 at the top. */
export const POSITION_FLOOR = 45;
export const POSITION_CEILING = 85;

/** Points available for each rating. Together 50 of the 100. */
export const RATING_POINTS: Record<RatingCriterion, number> = {
  usefulness: 12,
  outputQuality: 12,
  reliability: 8,
  easeOfUse: 6,
  documentation: 6,
  maintainability: 6,
};
/** Share of a rating's points each level earns. Not assessed earns less than Adequate. */
export const LEVEL_SHARE: Record<RatingLevel, number> = { strong: 1, adequate: 0.65, weak: 0.25 };
export const UNASSESSED_SHARE = 0.4;

/** Points for the kind of evidence behind the evaluation (of 15). */
export const EVIDENCE_POINTS: Record<Evaluation["type"], number> = { combined: 15, tested: 12, community: 7, analysis: 3, none: 0 };
const EVIDENCE_NOTE: Record<Evaluation["type"], string> = {
  combined: "Tested, plus user reports",
  tested: "Independently tested",
  community: "User reports",
  analysis: "Instruction review only",
  none: "None",
};

export const FLAG_PENALTY: Record<Flag, number> = { suspicious: 20, outdated: 8, redundant: 5, "poorly-documented": 5, unlicensed: 3 };
export const RISK_PENALTY: Record<RiskLevel, number> = { low: 0, medium: 3, high: 10 };

export type ScoreLine = { label: string; points: number; max: number; note: string };
export type Scorecard = { points: number; raw: number; lines: ScoreLine[]; penalties: ScoreLine[]; score: number };

const round1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const DAY = 86_400_000;

/** The full scorecard, or null for a skill with no verdict yet. */
export function scorecard(skill: ScoreInput): Scorecard | null {
  const { evaluation, repo, flags = [], security } = skill;
  const rec = evaluation.recommendation;
  if (!rec) return null;
  const type = evaluation.type ?? "none";

  // 1. Ratings, 50 points.
  let ratingPts = 0;
  let assessed = 0;
  for (const [c, max] of Object.entries(RATING_POINTS) as [RatingCriterion, number][]) {
    const r = evaluation.ratings[c];
    if (r) assessed++;
    ratingPts += max * (r ? LEVEL_SHARE[r.level] : UNASSESSED_SHARE);
  }

  // 2. Evidence, 15 points.
  const evidencePts = EVIDENCE_POINTS[type];

  // 3. Independent user reports, 10 points. Author posts don't count. Smoothed
  // toward the middle, so one or two reports can't swing it far, and none scores 5.
  const independent = (evaluation.community ?? []).filter((c) => !c.byAuthor);
  const favourable = independent.reduce((n, c) => n + (c.sentiment === "positive" ? 1 : c.sentiment === "negative" ? 0 : 0.5), 0);
  const communityPts = (10 * (favourable + 2)) / (independent.length + 4);

  // 4. Maintenance, 15 points: how recently the skill changed (9) and how many
  // people work on its repository (6). An archived repository earns none.
  let recencyPts = 0;
  let peoplePts = 0;
  let days: number | null = null;
  const updated = repo?.skillUpdatedAt ?? repo?.repoUpdatedAt;
  const asOf = repo?.apiFetchedAt ?? repo?.fetchedAt ?? evaluation.evaluatedAt;
  if (repo && !repo.archived) {
    if (updated && asOf) {
      days = Math.max(0, (Date.parse(asOf) - Date.parse(updated)) / DAY);
      recencyPts = 9 * clamp(1 - (days - 30) / 335); // full within a month, none after a year
    }
    const people = repo.repoContributors ?? repo.skillContributors ?? 0;
    peoplePts = 6 * clamp(Math.log10(1 + people) / 2); // 100 contributors earns all 6
  }

  // 5. Adoption, 10 points: GitHub stars on a log scale (100k earns all 10).
  const stars = repo?.stars ?? 0;
  const adoptionPts = 10 * clamp(Math.log10(1 + stars) / 5);

  const lines: ScoreLine[] = [
    { label: "Ratings", points: round1(ratingPts), max: 50, note: `${assessed} of 6 assessed` },
    { label: "Evidence", points: evidencePts, max: 15, note: EVIDENCE_NOTE[type] },
    {
      label: "User reports",
      points: round1(communityPts),
      max: 10,
      note: independent.length ? `${independent.length} independent, ${Math.round((100 * favourable) / independent.length)}% favourable` : "None found",
    },
    {
      label: "Maintenance",
      points: round1(recencyPts + peoplePts),
      max: 15,
      note: repo?.archived ? "Archived" : days !== null ? `Changed ${days < 45 ? `${Math.round(days)} days` : `${Math.round(days / 30)} months`} before the check` : "No repository data",
    },
    { label: "Adoption", points: round1(adoptionPts), max: 10, note: stars ? `${stars.toLocaleString("en-US")} GitHub stars` : "No star count" },
  ];
  const penalties: ScoreLine[] = [
    ...flags.map((f) => ({ label: `Flagged ${f.replace("-", " ")}`, points: -FLAG_PENALTY[f], max: 0, note: "" })),
    ...(security && RISK_PENALTY[security.risk]
      ? [{ label: `${security.risk[0]!.toUpperCase()}${security.risk.slice(1)} security risk`, points: -RISK_PENALTY[security.risk], max: 0, note: "" }]
      : []),
  ];

  const raw = ratingPts + evidencePts + communityPts + recencyPts + peoplePts + adoptionPts + penalties.reduce((n, p) => n + p.points, 0);
  const points = round1(clamp(raw, 0, 100));
  // Nearly every skill lands between 45 and 85 points, so that span fills the band.
  const position = clamp((raw - POSITION_FLOOR) / (POSITION_CEILING - POSITION_FLOOR));
  const score = Math.round((SCORE_BANDS[rec] + BAND_WIDTH * position) * 100) / 100;
  return { points, raw, lines, penalties, score };
}

/** The 0-5 score, two decimals, or null for a skill with no verdict yet. */
export function skillScore(skill: ScoreInput): number | null {
  return scorecard(skill)?.score ?? null;
}

/**
 * Scores for a whole library, each shown once. Skills are ranked by their exact
 * points; where two would round to the same number, the one with fewer points
 * is shown 0.01 lower (never below its band). The order always follows the points.
 */
export function libraryScores(skills: Array<ScoreInput & { slug: string }>): Map<string, number> {
  const ranked = skills
    .map((s) => ({ slug: s.slug, exact: exactScore(s) }))
    .filter((s): s is { slug: string; exact: number } => s.exact !== null)
    .sort((a, b) => b.exact - a.exact || a.slug.localeCompare(b.slug));
  const out = new Map<string, number>();
  let previous = Infinity;
  for (const { slug, exact } of ranked) {
    let shown = Math.round(exact * 100) / 100;
    if (shown >= previous) shown = Math.round((previous - 0.01) * 100) / 100;
    out.set(slug, shown);
    previous = shown;
  }
  return out;
}

function exactScore(skill: ScoreInput): number | null {
  const card = scorecard(skill);
  if (!card) return null;
  const rec = skill.evaluation.recommendation!;
  return SCORE_BANDS[rec] + BAND_WIDTH * clamp((card.raw - POSITION_FLOOR) / (POSITION_CEILING - POSITION_FLOOR));
}

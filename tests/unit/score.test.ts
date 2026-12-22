import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BAND_WIDTH, EVIDENCE_POINTS, RATING_POINTS, SCORE_BANDS, libraryScores, scorecard, skillScore, type ScoreInput } from "@/lib/score";
import type { Recommendation } from "@/lib/types";

const strong = { level: "strong", basis: "tested", note: "" } as const;
const rated = (rec: Recommendation, extra: Partial<ScoreInput> = {}): ScoreInput => ({
  evaluation: { recommendation: rec, ratings: {}, type: "analysis", community: [] },
  ...extra,
});
const library = readdirSync("skills").map(
  (slug) => JSON.parse(readFileSync(path.join("skills", slug, "skill.json"), "utf8")) as ScoreInput & { slug: string },
);

describe("scorecard", () => {
  it("has no score without a verdict", () => {
    expect(skillScore({ evaluation: { ratings: {} } })).toBeNull();
  });

  it("offers 100 points: ratings 50, evidence 15, user reports 10, maintenance 15, adoption 10", () => {
    expect(Object.values(RATING_POINTS).reduce((a, b) => a + b, 0)).toBe(50);
    expect(Math.max(...Object.values(EVIDENCE_POINTS))).toBe(15);
    const card = scorecard(rated("recommended"))!;
    expect(card.lines.map((l) => l.max)).toEqual([50, 15, 10, 15, 10]);
  });

  it("keeps every score inside its verdict's band", () => {
    for (const [rec, low] of Object.entries(SCORE_BANDS) as [Recommendation, number][]) {
      const best = scorecard({
        evaluation: { recommendation: rec, type: "combined", community: [], ratings: Object.fromEntries(Object.keys(RATING_POINTS).map((k) => [k, strong])) },
        repo: { stars: 500_000, repoContributors: 500, skillUpdatedAt: "2026-12-01", apiFetchedAt: "2026-12-02" },
      })!;
      expect(best.score).toBeLessThanOrEqual(low + BAND_WIDTH + 1e-9);
      expect(skillScore(rated(rec, { flags: ["suspicious", "outdated"], security: { risk: "high" } }))!).toBeGreaterThanOrEqual(low);
    }
  });

  it("earns points for evidence and loses them for flags and risk", () => {
    const base = scorecard(rated("recommended"))!.raw;
    expect(scorecard({ evaluation: { ...rated("recommended").evaluation, type: "combined" } })!.raw).toBeGreaterThan(base);
    expect(scorecard(rated("recommended", { flags: ["redundant"] }))!.raw).toBe(base - 5);
    expect(scorecard(rated("recommended", { security: { risk: "medium" } }))!.raw).toBe(base - 3);
  });

  it("ignores the author's own posts when counting user reports", () => {
    const post = { title: "t", url: "https://example.com", platform: "github", sentiment: "positive", summary: "", byAuthor: true } as const;
    const withAuthorPost = scorecard({ evaluation: { ...rated("recommended").evaluation, community: [post] } })!;
    expect(withAuthorPost.lines[2]!.points).toBe(5);
  });
});

describe("libraryScores", () => {
  const scores = libraryScores(library);

  it("gives every skill in the library a different score", () => {
    const shown = [...scores.values()].map((s) => s.toFixed(2));
    expect(new Set(shown).size).toBe(shown.length);
    expect(shown.length).toBe(library.length);
  });

  it("orders skills by their exact points within a verdict", () => {
    const rec = library.filter((s) => s.evaluation.recommendation === "recommended");
    const byPoints = [...rec].sort((a, b) => scorecard(b)!.raw - scorecard(a)!.raw).map((s) => s.slug);
    const byShown = [...rec].sort((a, b) => scores.get(b.slug)! - scores.get(a.slug)!).map((s) => s.slug);
    expect(byShown).toEqual(byPoints);
  });

  it("keeps every shown score inside its verdict's band", () => {
    for (const s of library) {
      const low = SCORE_BANDS[s.evaluation.recommendation!];
      expect(scores.get(s.slug)!).toBeGreaterThanOrEqual(low);
      expect(scores.get(s.slug)!).toBeLessThanOrEqual(low + BAND_WIDTH + 1e-9);
    }
  });
});

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SCORE_BANDS, SCORE_WEIGHTS, scoreTone, skillScore } from "@/lib/score";
import type { Ratings, Recommendation } from "@/lib/types";

const strong = { level: "strong", basis: "analysis", note: "" } as const;
const adequate = { level: "adequate", basis: "analysis", note: "" } as const;
const tested = { level: "strong", basis: "tested", note: "" } as const;

describe("skillScore", () => {
  it("has no score without a verdict", () => {
    expect(skillScore({ recommendation: undefined, ratings: {} })).toBeNull();
  });

  it("weights sum to one", () => {
    expect(Object.values(SCORE_WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });

  it("stays inside the verdict's band, whatever the ratings", () => {
    const all: Ratings = { usefulness: strong, outputQuality: tested, reliability: tested, easeOfUse: strong, documentation: strong, maintainability: strong };
    for (const [rec, low] of Object.entries(SCORE_BANDS) as [Recommendation, number][]) {
      expect(skillScore({ recommendation: rec, ratings: {} })!).toBeGreaterThanOrEqual(low);
      expect(skillScore({ recommendation: rec, ratings: all })!).toBeLessThanOrEqual(low + 0.9 + 1e-9);
    }
  });

  it("never rewards missing evidence", () => {
    const untested: Ratings = { usefulness: strong, easeOfUse: strong, documentation: strong, maintainability: strong };
    const testedAdequate: Ratings = { ...untested, outputQuality: { ...adequate, basis: "tested" }, reliability: { ...adequate, basis: "tested" } };
    expect(skillScore({ recommendation: "recommended", ratings: testedAdequate })!).toBeGreaterThan(skillScore({ recommendation: "recommended", ratings: untested })!);
  });

  it("colors by band", () => {
    expect(scoreTone(4.6)).toBe("excellent");
    expect(scoreTone(4.0)).toBe("good");
    expect(scoreTone(3.0)).toBe("fair");
    expect(scoreTone(2.0)).toBe("poor");
    expect(scoreTone(1.0)).toBe("bad");
  });

  it("gives every skill in the library a score inside its verdict's band", () => {
    const dir = path.join(process.cwd(), "skills");
    for (const slug of readdirSync(dir)) {
      const meta = JSON.parse(readFileSync(path.join(dir, slug, "skill.json"), "utf8"));
      const score = skillScore(meta.evaluation);
      const low = SCORE_BANDS[meta.evaluation.recommendation as Recommendation];
      expect(score, slug).not.toBeNull();
      expect(score!, slug).toBeGreaterThanOrEqual(low);
      expect(score!, slug).toBeLessThan(low + 1);
    }
  });
});

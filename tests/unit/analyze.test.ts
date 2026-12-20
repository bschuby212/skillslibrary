import { describe, expect, it } from "vitest";
import { findDuplicates, recommendationRank, suggestCategories, suggestTags } from "@/lib/analyze";
import type { Category, Skill } from "@/lib/types";

const categories: Category[] = [
  { slug: "qa", name: "QA", description: "", keywords: ["test", "playwright"] },
  { slug: "motion", name: "Motion", description: "", keywords: ["animation", "transition"] },
];

function skill(partial: Partial<Skill>): Skill {
  return {
    slug: "s", name: "s", description: "", summary: "", category: "qa", tags: [], kind: "skill", agents: ["claude-code"],
    author: { name: "a" }, source: { type: "custom" }, whenToUse: [], install: [], dependencies: [], examples: [],
    license: { spdx: "MIT", contentIncluded: false }, security: { risk: "low", notes: [] },
    evaluation: { type: "none", rationale: "", pros: [], cons: [], community: [], ratings: {}, history: [] },
    alternatives: [], flags: [], favorite: false, addedAt: "2026-01-01", content: null, ...partial,
  };
}

describe("suggestions", () => {
  it("ranks categories by keyword hits", () => {
    expect(suggestCategories("Animate page transition with a nice animation", categories)[0]?.slug).toBe("motion");
    expect(suggestCategories("nothing relevant", categories)).toEqual([]);
  });

  it("suggests tags from the vocabulary", () => {
    expect(suggestTags("Use Playwright for testing React apps")).toEqual(expect.arrayContaining(["playwright", "react", "testing"]));
  });
});

describe("findDuplicates", () => {
  const library = [
    skill({ slug: "frontend-design", name: "frontend-design", description: "Distinctive visual design guidance for UI", source: { type: "github", url: "https://github.com/anthropics/skills/tree/main/skills/frontend-design" } }),
    skill({ slug: "vercel-react-best-practices", name: "vercel-react-best-practices", description: "React and Next.js performance rules", content: "SAME" }),
  ];

  it("matches the same source URL regardless of ref", () => {
    const m = findDuplicates({ name: "x", description: "", sourceUrl: "https://github.com/anthropics/skills/blob/abc123/skills/frontend-design" }, library);
    expect(m[0]).toMatchObject({ slug: "frontend-design", reason: "Same source URL" });
  });

  it("matches names ignoring vendor prefix", () => {
    expect(findDuplicates({ name: "react-best-practices", description: "" }, library)[0]?.slug).toBe("vercel-react-best-practices");
  });

  it("matches identical content and similar descriptions", () => {
    expect(findDuplicates({ name: "z", description: "", content: "SAME" }, library)[0]?.reason).toBe("Identical SKILL.md content");
    expect(findDuplicates({ name: "q", description: "Distinctive visual design guidance for UI work" }, library)[0]?.slug).toBe("frontend-design");
  });

  it("returns nothing for unrelated skills", () => {
    expect(findDuplicates({ name: "semgrep-rules", description: "Write static analysis rules" }, library)).toEqual([]);
  });
});

describe("recommendationRank", () => {
  it("orders verdicts and puts unevaluated last", () => {
    expect(recommendationRank("highly-recommended")).toBeLessThan(recommendationRank("situational"));
    expect(recommendationRank("not-recommended")).toBeLessThan(recommendationRank(undefined));
  });
});

import { describe, expect, it } from "vitest";
import { installTabs } from "@/lib/install";
import { ratingProblems } from "@/lib/ratings";
import type { SkillMeta } from "@/lib/types";

describe("installTabs", () => {
  const cli = { label: "skills CLI", command: "npx skills add acme/skills --skill demo" };

  it("targets the skills CLI at each supported agent with -a", () => {
    const tabs = installTabs([cli], ["cursor", "codex", "gemini-cli", "copilot"]);
    expect(tabs.map((t) => t.label)).toEqual(["Cursor", "Codex", "Gemini CLI", "Copilot", "Other agents"]);
    expect(tabs[0]?.command).toBe("npx skills add acme/skills --skill demo -a cursor");
    expect(tabs[3]?.command).toBe("npx skills add acme/skills --skill demo -a github-copilot");
    expect(tabs[0]?.hint).toContain(".agents/skills/");
    expect(tabs.at(-1)?.command).toBe(cli.command);
  });

  it("prefers a recorded agent-specific command over the generated one", () => {
    const plugin = { label: "Claude Code", agent: "claude-code" as const, command: "/plugin marketplace add acme/skills\n/plugin install demo@acme" };
    const tabs = installTabs([plugin, cli], ["claude-code", "cursor"]);
    expect(tabs[0]).toMatchObject({ label: "Claude Code", command: plugin.command, hint: "Run inside Claude Code." });
    expect(tabs[1]?.command).toContain("-a cursor");
  });

  it("skips agents the skill doesn't support and keeps other recorded steps", () => {
    const extra = { label: "CLI (install first)", command: "npm i -g demo-cli" };
    const tabs = installTabs([extra, cli], ["claude-code"]);
    expect(tabs.map((t) => t.label)).toEqual(["Claude Code", "CLI (install first)", "Other agents"]);
    expect(tabs[0]?.hint).toContain(".claude/skills/");
  });

  it("never appends -a to a command that already names an agent", () => {
    const pinned = { label: "skills CLI", command: "npx skills add acme/skills -a codex" };
    const tabs = installTabs([pinned], ["codex", "cursor"]);
    expect(tabs).toEqual([{ label: "skills CLI", command: pinned.command, hint: "Run in a terminal." }]);
  });
});

describe("ratingProblems", () => {
  const base: Pick<SkillMeta, "evaluation" | "repo"> = {
    repo: undefined,
    evaluation: { type: "analysis", rationale: "", pros: [], cons: [], community: [], ratings: {}, history: [] },
  };
  const withRatings = (ratings: SkillMeta["evaluation"]["ratings"], extra: Partial<SkillMeta["evaluation"]> = {}) => ({
    ...base,
    evaluation: { ...base.evaluation, ...extra, ratings },
  });

  it("accepts instruction-review ratings for criteria that allow them", () => {
    const r = ratingProblems(withRatings({ usefulness: { level: "strong", basis: "analysis", note: "x" } }));
    expect(r).toEqual({ errors: [], warnings: [] });
  });

  it("refuses output quality or reliability without a test or user reports", () => {
    const r = ratingProblems(withRatings({ outputQuality: { level: "strong", basis: "analysis", note: "x" } }));
    expect(r.errors).toEqual(["outputQuality can only be rated from tests or community reports"]);
  });

  it("refuses a tested basis when nothing was executed", () => {
    const r = ratingProblems(withRatings({ reliability: { level: "adequate", basis: "tested", note: "x" } }));
    expect(r.errors).toContain("reliability rated from a test, but no executed test is recorded");
  });

  it("accepts a tested basis once an executed test is recorded", () => {
    const r = ratingProblems(
      withRatings({ reliability: { level: "adequate", basis: "tested", note: "x" } }, { type: "tested", testing: { executed: true, summary: "ran", scenarios: [] } }),
    );
    expect(r.errors).toEqual([]);
  });

  it("refuses community and git-history bases without the evidence behind them", () => {
    const authorOnly = [{ title: "Launch post", url: "https://example.com", platform: "blog" as const, summary: "", sentiment: "positive" as const, byAuthor: true }];
    const r = ratingProblems(
      withRatings(
        { usefulness: { level: "strong", basis: "community", note: "x" }, maintainability: { level: "strong", basis: "git-history", note: "x" } },
        { community: authorOnly },
      ),
    );
    expect(r.errors).toEqual([
      "usefulness rated from community reports, but none are linked",
      "maintainability rated from git history, but no repository stats are recorded",
    ]);
  });

  it("warns when an evaluated skill has no ratings", () => {
    expect(ratingProblems(base).warnings).toEqual(["evaluated but no criterion ratings recorded"]);
  });
});

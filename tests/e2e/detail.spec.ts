import { readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";

const DATA_DIR = path.join(os.tmpdir(), "quiver-e2e-data");

test.describe("skill detail", () => {
  test("shows verdict, ratings, pros and cons with honest disclosure", async ({ page }) => {
    // An instruction-only evaluation with no linked user reports.
    await page.goto("/skills/web-perf");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("web-perf");

    const evaluation = page.getByRole("region", { name: "Evaluation" });
    await expect(evaluation.getByText("Recommended").first()).toBeVisible();
    await expect(evaluation.getByText("Analysis only").first()).toBeVisible();
    // Results can't be judged from instructions, so these stay unrated.
    await expect(evaluation.getByText("Rated only from a test or user reports").first()).toBeVisible();
    // Missing evidence is stated once, next to the verdict.
    await expect(evaluation.getByText(/Not tested · No user feedback found/)).toBeVisible();
    await expect(page.getByRole("link", { name: "How ratings work" })).toHaveAttribute("href", "/guide#ratings");

    await expect(page.getByRole("heading", { name: "Pros", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Cons", exact: true })).toBeVisible();
    await expect(page.getByText(/These points are Claude’s own assessment, not user feedback/)).toBeVisible();
    // Empty sections are left out rather than filled with placeholders.
    await expect(page.getByRole("region", { name: "Testing results" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Community feedback" })).toHaveCount(0);
    await expect(page.getByText(/research environment/)).toHaveCount(0);
    await expect(page.getByText(/Activity counted from git history .*; stars, forks and open issues from the GitHub API/)).toBeVisible();
  });

  test("tested skills show their executed results and test-based ratings", async ({ page }) => {
    await page.goto("/skills/impeccable");
    await expect(page.getByText("Executed in an isolated environment")).toBeVisible();
    await expect(page.getByRole("region", { name: "Evaluation" }).getByText("Independent test").first()).toBeVisible();

    // A with/without test and linked GitHub reports, kept apart from Claude's assessment.
    await page.goto("/skills/frontend-design");
    await expect(page.getByText(/With\/without comparison in headless Claude Code/)).toBeVisible();
    await expect(page.getByRole("link", { name: /pill-shaped buttons on about half of generated pages/ })).toHaveAttribute("href", "https://github.com/anthropics/skills/issues/1808");
    await expect(page.getByRole("img", { name: /^Recommended, score \d\.\d\d out of 5/ }).first()).toBeVisible();
  });

  test("copy install puts the selected agent's command on the clipboard", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/skills/frontend-design");
    const install = page.getByRole("complementary", { name: "Install and details" });
    await install.getByRole("button", { name: "Copy Claude Code command" }).click();
    await expect(install.getByRole("button", { name: "Copied" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("/plugin marketplace add anthropics/skills\n/plugin install example-skills@anthropic-agent-skills");
  });

  test("two install options render as tabs; many render as an agent picker", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/skills/frontend-design");
    const install = page.getByRole("complementary", { name: "Install and details" });
    await install.getByRole("tab", { name: "Other agents" }).click();
    await expect(install.getByRole("tab", { name: "Other agents" })).toHaveAttribute("aria-selected", "true");
    await expect(install.getByText("npx skills add anthropics/skills --skill frontend-design")).toBeVisible();

    await page.goto("/skills/brainstorming");
    const picker = page.getByRole("complementary", { name: "Install and details" }).getByLabel("Install with");
    await picker.selectOption({ label: "Cursor" });
    await page.getByRole("button", { name: "Copy Cursor command" }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^npx skills add .+ -a cursor$/);
  });

  test("original instructions switch between formatted and source", async ({ page }) => {
    await page.goto("/skills/frontend-design");
    await page.getByRole("tab", { name: "SKILL.md source" }).click();
    await expect(page.getByRole("tab", { name: "SKILL.md source" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("skills/frontend-design/SKILL.md").first()).toBeVisible();
  });

  test("external source link opens safely in a new tab", async ({ page }) => {
    await page.goto("/skills/frontend-design");
    const link = page.getByRole("link", { name: /View source/ });
    await expect(link).toHaveAttribute("href", "https://github.com/anthropics/skills/tree/main/skills/frontend-design");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
  });

  test("unlicensed skills link out instead of mirroring content", async ({ page }) => {
    await page.goto("/skills/web-design-guidelines");
    await expect(page.getByText(/Not mirrored\./)).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy SKILL.md" })).toHaveCount(0);
  });

  test("alternatives link to related skills", async ({ page }) => {
    await page.goto("/skills/frontend-design");
    const section = page.getByRole("region", { name: "Alternatives" });
    await section.getByRole("link", { name: "web-design-guidelines" }).click();
    await expect(page).toHaveURL(/web-design-guidelines$/);
  });

  test("example prompts copy to the clipboard", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/skills/mcp-builder");
    const prompt = "Build an MCP server that exposes our Figma tokens API";
    await page.getByRole("button", { name: `Copy prompt: ${prompt}` }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(prompt);
  });

  test("Mark verified stamps today's date and saves it", async ({ page }) => {
    const file = path.join(DATA_DIR, "skills", "theme-factory", "skill.json");
    const data = JSON.parse(readFileSync(file, "utf8")) as { verifiedAt: string };
    writeFileSync(file, JSON.stringify({ ...data, verifiedAt: "2026-01-05" }, null, 2));

    await page.goto("/skills/theme-factory");
    const verified = page.locator("dt", { hasText: /^Verified$/ }).locator("xpath=following-sibling::dd");
    await expect(verified).toContainText("Jan 5, 2026");
    await page.getByRole("button", { name: "Mark verified" }).click();
    // The server stamps the UTC date; the page shows it as a calendar date.
    const iso = new Date().toISOString().slice(0, 10);
    const shown = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(`${iso}T00:00:00`));
    await expect(verified).toContainText(shown);
    expect((JSON.parse(readFileSync(file, "utf8")) as { verifiedAt: string }).verifiedAt).toBe(iso);
  });

  test("favorite persists across reloads and appears in Favorites", async ({ page }) => {
    await page.goto("/skills/mcp-builder");
    await page.getByRole("button", { name: "Favorite", exact: true }).click();
    const toggled = page.getByRole("button", { name: "Favorited" });
    await expect(toggled).toHaveAttribute("aria-pressed", "true");
    await page.waitForLoadState("networkidle");
    await page.reload();
    await expect(toggled).toHaveAttribute("aria-pressed", "true");

    await page.goto("/skills?filter=favorites");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Favorites");
    await expect(page.getByRole("link", { name: "mcp-builder" })).toBeVisible();
    await page.getByRole("button", { name: "Remove from favorites" }).click();
    await page.waitForLoadState("networkidle");
    await page.reload();
    await expect(page.getByText("No favorites yet")).toBeVisible();
    // Favorites is a choice in the Category chip, so Clear all returns to the whole library.
    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(page).not.toHaveURL(/filter=favorites/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Library");
  });
});

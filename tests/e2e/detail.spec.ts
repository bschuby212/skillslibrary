import { expect, test } from "@playwright/test";

test.describe("skill detail", () => {
  test("shows verdict, evidence and honest disclosure", async ({ page }) => {
    await page.goto("/skills/frontend-design");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("frontend-design");
    await expect(page.getByText("Analysis only").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Pros" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Cons" })).toBeVisible();
    await expect(page.getByText("No independent user feedback has been found")).toBeVisible();
    await expect(page.getByText("Not executed: instruction-level review")).toBeVisible();
    await expect(page.getByText("Counted from the repository’s git history")).toBeVisible();
  });

  test("copy install puts the command on the clipboard", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/skills/frontend-design");
    await page.getByRole("button", { name: "Copy install" }).click();
    await expect(page.getByRole("button", { name: "Copied" }).first()).toBeVisible();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toContain("/plugin marketplace add anthropics/skills");
  });

  test("external source link opens safely in a new tab", async ({ page }) => {
    await page.goto("/skills/frontend-design");
    const link = page.getByRole("link", { name: "View source" });
    await expect(link).toHaveAttribute("href", "https://github.com/anthropics/skills/tree/main/skills/frontend-design");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
  });

  test("install tabs and SKILL.md source/preview switch", async ({ page }) => {
    await page.goto("/skills/frontend-design");
    await page.getByRole("tab", { name: "skills CLI" }).click();
    await expect(page.getByText("npx skills add anthropics/skills --skill frontend-design")).toBeVisible();

    await page.getByRole("button", { name: "Show full SKILL.md" }).click();
    await expect(page.getByRole("button", { name: "Collapse SKILL.md" })).toBeVisible();
    await page.getByRole("tab", { name: "Source" }).click();
    await expect(page.getByText("skills/frontend-design/SKILL.md")).toBeVisible();
  });

  test("unlicensed skills link out instead of mirroring content", async ({ page }) => {
    await page.goto("/skills/web-design-guidelines");
    await expect(page.getByText("Content not mirrored")).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy SKILL.md" })).toHaveCount(0);
  });

  test("alternatives link to related skills", async ({ page }) => {
    await page.goto("/skills/frontend-design");
    const section = page.locator("section", { has: page.getByRole("heading", { name: "Alternatives" }) });
    await section.getByRole("link", { name: "web-design-guidelines" }).click();
    await expect(page).toHaveURL(/web-design-guidelines$/);
  });

  test("favorite persists across reloads and appears in Favorites", async ({ page }) => {
    await page.goto("/skills/mcp-builder");
    await page.getByRole("button", { name: "Favorite", exact: true }).click();
    await expect(page.getByRole("button", { name: "Favorited" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.reload();
    await expect(page.getByRole("button", { name: "Favorited" })).toBeVisible();

    await page.goto("/skills?filter=favorites");
    await expect(page.getByRole("link", { name: "mcp-builder" })).toBeVisible();
    await page.getByRole("button", { name: "Remove from favorites" }).click();
    await page.waitForLoadState("networkidle");
    await page.reload();
    await expect(page.getByText("Nothing here yet")).toBeVisible();
  });
});

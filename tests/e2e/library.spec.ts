import { readdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

// The same throwaway data copy the server reads (see playwright.config.ts).
const DATA_DIR = path.join(os.tmpdir(), "quiver-e2e-data");
type Skill = { name: string; category: string; addedAt: string; repo?: { skillUpdatedAt?: string }; evaluation: { type: string; recommendation?: string; evaluatedAt?: string; testing?: { executed?: boolean }; ratings: Record<string, { level?: string } | undefined> } };
const loadSkills = (): Skill[] =>
  readdirSync(path.join(DATA_DIR, "skills")).map((slug) => JSON.parse(readFileSync(path.join(DATA_DIR, "skills", slug, "skill.json"), "utf8")) as Skill);

const rows = (page: Page) => page.getByRole("list", { name: "Skills" }).locator(":scope > li");
/** Opens a toolbar chip's menu and picks an option by its label. */
const pick = async (page: Page, chip: string, option: string | RegExp) => {
  await page.getByRole("button", { name: new RegExp(`^${chip}:`) }).click();
  await page.getByRole("menu", { name: chip }).getByRole("menuitemradio", { name: option }).click();
};
const chip = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^${name}:`) });

test.describe("library", () => {
  test("search filters results, shows an empty state and clears", async ({ page }) => {
    await page.goto("/skills");
    await expect(rows(page)).toHaveCount(12);
    await expect(page.getByText(/^Showing 12 of 4\d$/)).toBeVisible();

    await page.locator("#library-search").fill("playwright");
    await expect(page.getByRole("link", { name: "webapp-testing" })).toBeVisible();
    await expect(page.getByRole("link", { name: "brainstorming" })).toHaveCount(0);
    await expect(page).toHaveURL(/q=playwright/);

    await page.locator("#library-search").fill("zzzz-no-match");
    await expect(page.getByText("No skills match")).toBeVisible();
    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(rows(page)).toHaveCount(12);
    await expect(page).not.toHaveURL(/q=/);
  });

  test("progressive loading shows the next page", async ({ page }) => {
    await page.goto("/skills");
    await page.getByRole("button", { name: "Show 12 more" }).click();
    await expect(rows(page)).toHaveCount(24);
    await expect(page.getByText(/^Showing 24 of 4\d$/)).toBeVisible();
  });

  test("rows lead with the rating chip, strength and limitation", async ({ page }) => {
    await page.goto("/skills");
    const first = rows(page).first();
    await expect(first.getByRole("link").first()).toBeVisible();
    await expect(first.getByRole("img", { name: /^Recommended, score \d\.\d out of 5/ })).toBeVisible();
    await expect(first.getByText("Strength:")).toBeAttached();
    await expect(first.getByText("Limitation:")).toBeAttached();
  });

  test("the category chip scopes the list, heading and URL, with no tabs to scroll", async ({ page }) => {
    await page.goto("/skills");
    await expect(page.getByRole("navigation", { name: "Categories" })).toHaveCount(0);
    const count = loadSkills().filter((s) => s.category === "testing-security").length;
    await pick(page, "Category", /^Testing & Security/);
    await expect(page).toHaveURL(/category=testing-security/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Testing & Security");
    await expect(chip(page, "Category")).toContainText("Testing & Security");
    await expect(rows(page)).toHaveCount(Math.min(count, 12));
    await pick(page, "Category", "All categories");
    await expect(page).not.toHaveURL(/category=/);
  });

  test("the rating chip filters by verdict and disables empty ones", async ({ page }) => {
    await page.goto("/skills");
    await chip(page, "Rating").click();
    const menu = page.getByRole("menu", { name: "Rating" });
    // Nothing is highly recommended yet, so that option can't be picked.
    await expect(menu.getByRole("menuitemradio", { name: /^Highly recommended/ })).toBeDisabled();
    await menu.getByRole("menuitemradio", { name: /^Situational/ }).click();
    await expect(page).toHaveURL(/verdict=situational/);
    const situational = loadSkills().filter((s) => s.evaluation.recommendation === "situational").length;
    await expect(rows(page)).toHaveCount(Math.min(situational, 12));
    await expect(rows(page).first().getByRole("img", { name: /^Situational, score/ })).toBeVisible();
  });

  test("filters show counts, disable dead ends and narrow results", async ({ page }) => {
    await page.goto("/skills");
    await page.getByRole("button", { name: "Filters" }).click();
    const combined = loadSkills().filter((s) => s.evaluation.type === "combined").length;
    await page.getByRole("checkbox", { name: new RegExp(`^Tested and reported, ${combined} skills`) }).click();
    await expect(page).toHaveURL(/eval=combined/);
    await expect(rows(page)).toHaveCount(Math.min(combined, 12));
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: /Filters/ })).toContainText("1");

    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(page).not.toHaveURL(/eval=/);
  });

  test("sort, agent filter and compact view are reflected in the URL", async ({ page }) => {
    await page.goto("/skills");
    await pick(page, "Sort", "Name");
    await expect(page).toHaveURL(/sort=name/);
    await expect(rows(page).first().getByRole("link").first()).toHaveText("accessibility-audit");

    await page.getByRole("button", { name: "Filters" }).click();
    await page.getByRole("checkbox", { name: /^Gemini CLI,/ }).click();
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/agent=gemini-cli/);
    await expect(page.getByRole("link", { name: "frontend-design" })).toHaveCount(0);

    await page.getByRole("radio", { name: "Compact view" }).click();
    await expect(page).toHaveURL(/view=compact/);
    await expect(page.getByRole("radio", { name: "Compact view" })).toHaveAttribute("aria-checked", "true");
  });

  test("every sort order puts skills in the documented order", async ({ page }) => {
    // An independent statement of each order, checked against the rendered first page.
    // The score, restated from docs/rating-methodology.md.
    const BAND: Record<string, number> = { "highly-recommended": 4.5, recommended: 3.5, situational: 2.5, experimental: 1.5, "not-recommended": 0.5 };
    const WEIGHT: Record<string, number> = { usefulness: 0.25, outputQuality: 0.25, reliability: 0.15, easeOfUse: 0.1, documentation: 0.1, maintainability: 0.15 };
    const POINTS: Record<string, number> = { strong: 5, adequate: 3.5, weak: 1.5 };
    const score = (s: Skill) => {
      const rec = s.evaluation.recommendation;
      if (!rec) return -1;
      const pts = Object.entries(WEIGHT).reduce((sum, [c, w]) => sum + w * (s.evaluation.ratings[c]?.level ? POINTS[s.evaluation.ratings[c]!.level!]! : 2.5), 0);
      return Math.round((BAND[rec]! + 0.9 * ((pts - 1.5) / 3.5)) * 10) / 10;
    };
    const EVIDENCE = ["combined", "tested", "community", "analysis", "none"];
    const byName = (a: Skill, b: Skill) => a.name.localeCompare(b.name);
    const LABEL: Record<string, string> = { recommended: "Best rated", evaluated: "Recently evaluated", recent: "Recently added", updated: "Recently updated", name: "Name" };
    const orders: Record<string, (a: Skill, b: Skill) => number> = {
      recommended: (a, b) => score(b) - score(a) || EVIDENCE.indexOf(a.evaluation.type) - EVIDENCE.indexOf(b.evaluation.type) || byName(a, b),
      evaluated: (a, b) =>
        (b.evaluation.evaluatedAt ?? "").localeCompare(a.evaluation.evaluatedAt ?? "") || Number(Boolean(b.evaluation.testing?.executed)) - Number(Boolean(a.evaluation.testing?.executed)) || byName(a, b),
      recent: (a, b) => b.addedAt.localeCompare(a.addedAt) || byName(a, b),
      updated: (a, b) => (b.repo?.skillUpdatedAt ?? b.addedAt).localeCompare(a.repo?.skillUpdatedAt ?? a.addedAt) || byName(a, b),
      name: byName,
    };
    await page.goto("/skills");
    await expect(chip(page, "Sort")).toContainText("Best rated");
    for (const [sort, compare] of Object.entries(orders)) {
      const expected = loadSkills().sort(compare).slice(0, 12).map((s) => s.name);
      await pick(page, "Sort", LABEL[sort]!);
      if (sort !== "recommended") await expect(page).toHaveURL(new RegExp(`sort=${sort}`));
      await expect(rows(page).first().getByRole("link").first()).toHaveText(expected[0]!);
      await expect(rows(page)).toHaveCount(12);
      const shown = await rows(page).evaluateAll((lis) => lis.map((li) => li.querySelector("a")?.textContent?.trim()));
      expect(shown, `sort=${sort}`).toEqual(expected);
    }
  });

  test("collections scope the library and keep their curated order", async ({ page }) => {
    await page.goto("/skills");
    await pick(page, "Collection", /^The Design Engineer's Toolkit/);
    await expect(page).toHaveURL(/collection=design-engineers-toolkit/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("The Design Engineer's Toolkit");
    await expect(chip(page, "Sort")).toContainText("Collection order");
    await expect(rows(page)).toHaveCount(6);
  });

  test("the old collections page redirects into the library", async ({ page }) => {
    await page.goto("/collections/native-ios-craft");
    await expect(page).toHaveURL(/\/skills\?collection=native-ios-craft/);
  });

  test("hero search jumps to filtered results on the home page", async ({ page }) => {
    await page.goto("/");
    const hero = page.locator("#hero-search");
    await hero.fill("motion");
    await hero.press("Enter");
    await expect(page).toHaveURL(/q=motion/);
    const library = page.locator("#library");
    await expect(library.getByRole("link", { name: "emil-design-eng" })).toBeVisible();
  });

  test("command palette finds and opens a skill", async ({ page }) => {
    await page.goto("/skills");
    await page.keyboard.press("ControlOrMeta+k");
    const dialog = page.getByRole("dialog", { name: "Search skills" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("combobox").fill("brainstorm");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/skills\/brainstorming$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("brainstorming");
  });

  test("theme toggle switches color scheme", async ({ page }) => {
    await page.goto("/skills");
    const html = page.locator("html");
    const before = (await html.getAttribute("class")) ?? "";
    await page.getByRole("button", { name: /Switch to (dark|light) theme/ }).click();
    await expect(html).not.toHaveClass(before);
  });

  test("unknown skill shows a 404", async ({ page }) => {
    const res = await page.goto("/skills/does-not-exist");
    expect(res?.status()).toBe(404);
    await expect(page.getByText("Skill not found")).toBeVisible();
  });

  test("unknown pages return a real 404, not a soft one", async ({ page }) => {
    const res = await page.goto("/settings");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test("menu opens, navigates and closes without horizontal overflow", async ({ page }) => {
    await page.goto("/skills");
    const toggle = page.getByRole("button", { name: "Open menu" });
    await toggle.click();
    await page.getByRole("navigation", { name: "Mobile" }).getByRole("link", { name: "Guide" }).click();
    await expect(page).toHaveURL(/\/guide$/);
    await expect(page.getByRole("button", { name: "Open menu" })).toHaveAttribute("aria-expanded", "false");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("pages fit a 375px screen", async ({ page }) => {
    for (const path of ["/", "/skills", "/skills/impeccable", "/new", "/guide"]) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path).toBe(true);
    }
  });
});

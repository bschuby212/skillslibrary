import { expect, test, type Page } from "@playwright/test";

const rows = (page: Page) => page.getByRole("list", { name: "Skills" }).locator(":scope > li");
const sortSelect = (page: Page) => page.getByLabel("Sort", { exact: true }).filter({ visible: true });

test.describe("library", () => {
  test("search filters results, shows an empty state and clears", async ({ page }) => {
    await page.goto("/skills");
    await expect(rows(page)).toHaveCount(12);
    await expect(page.getByText("Showing 12 of 42")).toBeVisible();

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
    await expect(page.getByText("Showing 24 of 42")).toBeVisible();
  });

  test("rows lead with verdict, rating meter, strength and limitation", async ({ page }) => {
    await page.goto("/skills");
    const first = rows(page).first();
    await expect(first.getByRole("link", { name: "impeccable" })).toBeVisible();
    await expect(first.getByText("Recommended")).toBeVisible();
    await expect(first.getByRole("img", { name: /ratings/i })).toBeVisible();
    await expect(first.getByText("Strength:")).toBeAttached();
    await expect(first.getByText("Limitation:")).toBeAttached();
  });

  test("category tabs update heading, URL and active state", async ({ page }) => {
    await page.goto("/skills");
    const tabs = page.getByRole("navigation", { name: "Categories" });
    await tabs.getByRole("button", { name: /^Security/ }).click();
    await expect(page).toHaveURL(/category=security/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Security");
    await expect(tabs.getByRole("button", { name: /^Security/ })).toHaveAttribute("aria-current", "true");
    await expect(rows(page)).toHaveCount(5);
  });

  test("filters show counts, disable dead ends and narrow results", async ({ page }) => {
    await page.goto("/skills");
    await page.getByRole("button", { name: "Filters" }).click();
    // Nothing in the library is highly recommended yet, so that option can't be picked.
    await expect(page.getByRole("checkbox", { name: /^Highly recommended, 0 skills/ })).toHaveAttribute("aria-disabled", "true");
    await page.getByRole("checkbox", { name: /^Tested, 2 skills/ }).click();
    await expect(page).toHaveURL(/eval=tested/);
    await expect(rows(page)).toHaveCount(2);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: /Filters/ })).toContainText("1");

    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(page).not.toHaveURL(/eval=/);
  });

  test("sort, agent filter and compact view are reflected in the URL", async ({ page }) => {
    await page.goto("/skills");
    await sortSelect(page).selectOption("name");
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

  test("collections scope the library and keep their curated order", async ({ page }) => {
    await page.goto("/skills");
    await page.getByLabel("Collection").selectOption({ label: "The Design Engineer's Toolkit" });
    await expect(page).toHaveURL(/collection=design-engineers-toolkit/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("The Design Engineer's Toolkit");
    await expect(sortSelect(page)).toHaveValue("curated");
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
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test("menu opens, navigates and closes without horizontal overflow", async ({ page }) => {
    await page.goto("/skills");
    const toggle = page.getByRole("button", { name: "Open menu" });
    await toggle.click();
    await page.getByRole("navigation", { name: "Mobile" }).getByRole("link", { name: /^Discover/ }).click();
    await expect(page).toHaveURL(/\/discover$/);
    await expect(page.getByRole("button", { name: "Open menu" })).toHaveAttribute("aria-expanded", "false");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("pages fit a 375px screen", async ({ page }) => {
    for (const path of ["/", "/skills", "/skills/impeccable", "/discover", "/new", "/guide"]) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path).toBe(true);
    }
  });
});

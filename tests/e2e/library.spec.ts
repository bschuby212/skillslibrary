import { expect, test } from "@playwright/test";

test.describe("library", () => {
  test("search filters results and shows an empty state", async ({ page }) => {
    await page.goto("/skills");
    const rows = page.locator("main li");
    const total = await rows.count();
    expect(total).toBeGreaterThan(10);

    await page.getByLabel("Filter skills").fill("playwright");
    await expect(page.getByRole("link", { name: "webapp-testing" })).toBeVisible();
    await expect(page.getByRole("link", { name: "brainstorming" })).toHaveCount(0);
    await expect(page).toHaveURL(/q=playwright/);

    await page.getByLabel("Filter skills").fill("zzzz-no-match");
    await expect(page.getByText("No skills match these filters")).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(rows).toHaveCount(total);
  });

  test("category navigation updates heading, URL and active state", async ({ page }) => {
    await page.goto("/skills");
    const nav = page.getByRole("complementary", { name: "Library navigation" });
    await nav.getByRole("link", { name: /^Security/ }).click();
    await expect(page).toHaveURL(/category=security/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Security");
    await expect(nav.getByRole("link", { name: /^Security/ })).toHaveAttribute("aria-current", "page");
    await expect(page.locator("main li")).toHaveCount(3);
  });

  test("empty category explains the gap", async ({ page }) => {
    await page.goto("/skills?category=backend");
    await expect(page.getByText("Nothing here yet")).toBeVisible();
    await expect(page.getByRole("link", { name: "Open Discover" })).toBeVisible();
  });

  test("sort, agent filter and grid view are reflected in the URL", async ({ page }) => {
    await page.goto("/skills");
    await page.getByLabel("Sort", { exact: true }).selectOption("name");
    await expect(page).toHaveURL(/sort=name/);
    const first = await page.locator("main li a").first().textContent();
    expect(first?.trim()).toBe("algorithmic-art");

    await page.getByLabel("Agent", { exact: true }).selectOption("gemini-cli");
    await expect(page).toHaveURL(/agent=gemini-cli/);
    await expect(page.getByRole("link", { name: "frontend-design" })).toHaveCount(0);

    await page.getByRole("radio", { name: "grid view" }).click();
    await expect(page).toHaveURL(/view=grid/);
    await expect(page.getByRole("radio", { name: "grid view" })).toHaveAttribute("aria-checked", "true");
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

test.describe("mobile navigation", () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test("drawer opens, navigates and closes", async ({ page }) => {
    await page.goto("/skills");
    await page.getByRole("button", { name: "Open navigation" }).click();
    const drawer = page.getByRole("complementary", { name: "Library navigation" });
    await drawer.getByRole("link", { name: /^Quality Assurance/ }).click();
    await expect(page).toHaveURL(/category=qa/);
    await expect(page.getByRole("button", { name: "Open navigation" })).toHaveAttribute("aria-expanded", "false");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});

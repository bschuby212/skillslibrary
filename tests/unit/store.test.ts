import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let dir: string;
let store: typeof import("@/lib/store");

beforeAll(async () => {
  dir = mkdtempSync(path.join(os.tmpdir(), "quiver-store-"));
  for (const d of ["skills", "data"]) cpSync(path.join(process.cwd(), d), path.join(dir, d), { recursive: true });
  process.env.QUIVER_DATA_DIR = dir;
  store = await import("@/lib/store");
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("store", () => {
  it("lists every seeded skill with valid metadata", async () => {
    const skills = await store.listSkills();
    expect(skills.length).toBeGreaterThan(10);
    // A community-backed evaluation must link at least one report not written by the skill's author.
    for (const s of skills) {
      if (s.evaluation.type === "community" || s.evaluation.type === "combined") {
        expect(s.evaluation.community.some((c) => !c.byAuthor && c.url.startsWith("https://"))).toBe(true);
      }
    }
  });

  it("skips a broken skill in lists but explains it on its own page", async () => {
    const before = (await store.listSkills()).length;
    mkdirSync(path.join(dir, "skills", "broken-skill"), { recursive: true });
    writeFileSync(path.join(dir, "skills", "broken-skill", "skill.json"), '{ "slug": "broken-skill", oops');
    mkdirSync(path.join(dir, "skills", "invalid-skill"), { recursive: true });
    writeFileSync(path.join(dir, "skills", "invalid-skill", "skill.json"), JSON.stringify({ slug: "invalid-skill" }));
    try {
      expect((await store.listSkills()).length).toBe(before);
      await expect(store.getSkill("broken-skill")).rejects.toThrow(/isn't valid JSON/);
      await expect(store.getSkill("invalid-skill")).rejects.toBeInstanceOf(store.SkillFileError);
      // The slug stays taken, so nothing can overwrite the broken file.
      expect(await store.uniqueSlug("broken skill")).toBe("broken-skill-2");
    } finally {
      rmSync(path.join(dir, "skills", "broken-skill"), { recursive: true, force: true });
      rmSync(path.join(dir, "skills", "invalid-skill"), { recursive: true, force: true });
    }
  });

  it("creates, reads, updates and deletes a skill", async () => {
    const slug = await store.uniqueSlug("My Test Skill");
    expect(slug).toBe("my-test-skill");
    const base = (await store.getSkill("frontend-design"))!;
    const { content: _c, ...meta } = base;
    await store.saveSkill({ ...meta, slug, name: "My Test Skill", favorite: true }, "---\nname: t\ndescription: d\n---\n");
    expect((await store.getSkill(slug))?.favorite).toBe(true);
    expect(await store.uniqueSlug("My Test Skill")).toBe("my-test-skill-2");

    await store.saveSkill({ ...meta, slug, name: "My Test Skill" }, null);
    expect((await store.getSkill(slug))?.content).toBeNull();

    await store.deleteSkill(slug);
    expect(await store.getSkill(slug)).toBeNull();
  });

  it("refuses path traversal in slugs", async () => {
    await expect(store.deleteSkill("../data")).rejects.toThrow(/Invalid slug/);
    expect(await store.getSkill("../../etc")).toBeNull();
  });

  it("adds categories idempotently", async () => {
    const a = await store.addCategory("Data Visualization");
    const b = await store.addCategory("data visualization");
    expect(a.slug).toBe("data-visualization");
    expect(b.slug).toBe(a.slug);
  });

  it("slugifies unicode and punctuation", () => {
    expect(store.slugify("  Café — Design  Systems! ")).toBe("cafe-design-systems");
  });
});

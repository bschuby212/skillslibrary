import { afterEach, describe, expect, it, vi } from "vitest";
import { detectSpdx, fetchXPost, githubWebUrl, isXUrl, parseGithubUrl, parseSkillMarkdown } from "@/lib/importers";

describe("parseGithubUrl", () => {
  it("parses repository roots", () => {
    expect(parseGithubUrl("https://github.com/anthropics/skills")).toEqual({ owner: "anthropics", repo: "skills", ref: "HEAD", dir: "" });
  });

  it("parses tree and blob URLs, stripping SKILL.md", () => {
    expect(parseGithubUrl("https://github.com/anthropics/skills/tree/main/skills/frontend-design")).toMatchObject({ ref: "main", dir: "skills/frontend-design" });
    expect(parseGithubUrl("https://github.com/o/r/blob/v1/a/b/SKILL.md")).toMatchObject({ ref: "v1", dir: "a/b" });
  });

  it("parses raw URLs", () => {
    expect(parseGithubUrl("https://raw.githubusercontent.com/o/r/main/x/SKILL.md")).toEqual({ owner: "o", repo: "r", ref: "main", dir: "x" });
  });

  it("rejects non-GitHub and malformed input", () => {
    expect(parseGithubUrl("not a url")).toBeNull();
    expect(parseGithubUrl("https://gitlab.com/o/r")).toBeNull();
    expect(parseGithubUrl("https://github.com/")).toBeNull();
  });

  it("builds a web URL back", () => {
    expect(githubWebUrl({ owner: "o", repo: "r", ref: "main", dir: "s/x" })).toBe("https://github.com/o/r/tree/main/s/x");
  });
});

describe("parseSkillMarkdown", () => {
  it("reads frontmatter fields", () => {
    const parsed = parseSkillMarkdown("---\nname: my-skill\ndescription: Does a thing.\nlicense: MIT\nmetadata:\n  author: vercel\n---\n\n# Title\n");
    expect(parsed).toMatchObject({ name: "my-skill", description: "Does a thing.", license: "MIT", author: "vercel" });
  });

  it("falls back to heading and first paragraph without frontmatter", () => {
    const parsed = parseSkillMarkdown("# Great Skill\n\nFirst paragraph here.\n\nMore.");
    expect(parsed.name).toBe("Great Skill");
    expect(parsed.description).toBe("First paragraph here.");
  });

  it("survives malformed YAML", () => {
    expect(() => parseSkillMarkdown("---\nname: [unclosed\n---\n# X")).not.toThrow();
  });
});

describe("detectSpdx", () => {
  it("recognizes common licenses", () => {
    expect(detectSpdx("MIT License\n\nCopyright")).toBe("MIT");
    expect(detectSpdx("                                 Apache License\n                           Version 2.0, January 2004")).toBe("Apache-2.0");
    expect(detectSpdx("Attribution-ShareAlike 4.0 International")).toBe("CC-BY-SA-4.0");
    expect(detectSpdx("All rights reserved")).toBeUndefined();
  });
});

describe("isXUrl", () => {
  it("accepts x.com and twitter.com posts only", () => {
    expect(isXUrl("https://x.com/u/status/1")).toBe(true);
    expect(isXUrl("https://twitter.com/u/status/1")).toBe(true);
    expect(isXUrl("https://github.com/x")).toBe(false);
    expect(isXUrl("x.com")).toBe(false);
  });
});

describe("fetchXPost", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reads text, author and links from X's oEmbed reply, decoding entities once", async () => {
    // Shape of publish.twitter.com/oembed's reply. Not verified live: X's hosts are blocked where this was written.
    const html =
      '<blockquote class="twitter-tweet"><p lang="en" dir="ltr">Use &amp;lt;dialog&amp;gt; &amp; ship<br>see <a href="https://github.com/o/r">github.com/o/r</a> <a href="https://twitter.com/hashtag/css">#css</a></p>&mdash; A (@a) <a href="https://twitter.com/a/status/1">Dec 1, 2026</a></blockquote>';
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ html, author_name: "A", author_url: "https://twitter.com/a" }))));
    const post = await fetchXPost("https://x.com/a/status/1");
    expect(post).toEqual({ text: "Use &lt;dialog&gt; & ship\nsee github.com/o/r #css", author: "A", authorUrl: "https://twitter.com/a", links: ["https://github.com/o/r"] });
  });

  it("returns null when the endpoint fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 404 })));
    expect(await fetchXPost("https://x.com/a/status/1")).toBeNull();
  });
});

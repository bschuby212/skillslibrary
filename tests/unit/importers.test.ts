import { afterEach, describe, expect, it, vi } from "vitest";
import { detectSpdx, fetchXPost, githubWebUrl, isXUrl, parseGithubUrl, parseXEmbedHtml, parseSkillMarkdown } from "@/lib/importers";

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

describe("parseXEmbedHtml", () => {
  // Shape of X's oEmbed HTML, as returned for a real post on 21 Dec 2026.
  const html =
    '<blockquote class="twitter-tweet"><p lang="en" dir="ltr">Install taste. 7 skills:<br><br>1. Impeccable<a href="https://t.co/54rUGNEQAP">https://t.co/54rUGNEQAP</a><br><br>2. Taste &amp; more <a href="https://twitter.com/hashtag/ui?src=hash">#ui</a> <a href="https://t.co/6wIo0yJC36">pic.twitter.com/6wIo0yJC36</a></p>&mdash; stopslopai (@stopslopai) <a href="https://twitter.com/stopslopai/status/1">December 20, 2026</a></blockquote>';

  it("keeps each link apart from the word before it", () => {
    const { text } = parseXEmbedHtml(html);
    expect(text).toBe("Install taste. 7 skills:\n\n1. Impeccable https://t.co/54rUGNEQAP\n\n2. Taste & more #ui pic.twitter.com/6wIo0yJC36");
  });

  it("lists the post's links but not hashtags or the post's own permalink", () => {
    expect(parseXEmbedHtml(html).hrefs).toEqual(["https://t.co/54rUGNEQAP", "https://t.co/6wIo0yJC36"]);
  });
});

describe("X post entities and failures", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("decodes entities once, so a post that shows '&lt;' keeps it", () => {
    const html = '<blockquote><p lang="en">Use &amp;lt;dialog&amp;gt; &amp; ship</p>&mdash; A (@a)</blockquote>';
    expect(parseXEmbedHtml(html).text).toBe("Use &lt;dialog&gt; & ship");
  });

  it("returns null when the oEmbed endpoint fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 404 })));
    expect(await fetchXPost("https://x.com/a/status/1")).toBeNull();
  });
});

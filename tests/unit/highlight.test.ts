import { describe, expect, it } from "vitest";
import { highlight, normalizeLang } from "@/lib/highlight";

// Code blocks are injected with dangerouslySetInnerHTML, and their text can come
// from an imported SKILL.md. The highlighter must escape it whatever the language.
const HOSTILE = `<script>alert(1)</script><img src=x onerror="alert(2)"><a href="javascript:alert(3)">x</a>`;

describe("highlight", () => {
  for (const lang of ["markdown", "html", "bash", "unknown-lang", undefined]) {
    it(`escapes markup in ${lang ?? "unlabelled"} code`, async () => {
      const html = await highlight(HOSTILE, lang);
      expect(html).not.toMatch(/<script|<img|<a\s/i);
      // What's shown is exactly the original text, character for character.
      const text = html
        .replace(/<[^>]+>/g, "")
        .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
        .replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
      expect(text).toBe(HOSTILE);
    });
  }

  it("falls back to plain text for unsupported languages", () => {
    expect(normalizeLang("brainfuck")).toBe("text");
    expect(normalizeLang("sh")).toBe("bash");
    expect(normalizeLang("YML")).toBe("yaml");
  });
});

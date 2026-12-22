import { describe, expect, it } from "vitest";
import { webUrl } from "@/lib/types";

describe("webUrl", () => {
  it("accepts http and https links", () => {
    expect(webUrl().safeParse("https://github.com/anthropics/skills").success).toBe(true);
    expect(webUrl().safeParse("http://example.com").success).toBe(true);
  });

  it("rejects links that could run script or embed content when clicked", () => {
    for (const bad of ["javascript:alert(1)", "JAVASCRIPT:alert(1)", "data:text/html,<script>alert(1)</script>", "vbscript:x", "file:///etc/passwd"]) {
      expect(webUrl().safeParse(bad).success, bad).toBe(false);
    }
  });
});

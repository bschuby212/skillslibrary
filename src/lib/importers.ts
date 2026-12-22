import matter from "gray-matter";

/**
 * Turns the things I paste (a GitHub link, a post on X, a SKILL.md) into a
 * draft skill. Only text is fetched; nothing from a source is executed.
 */

export type ParsedSkill = {
  name: string;
  description: string;
  license?: string;
  author?: string;
  body: string;
  content: string;
};

export function parseSkillMarkdown(content: string): ParsedSkill {
  let data: Record<string, unknown> = {};
  let body = content;
  try {
    const parsed = matter(content);
    data = parsed.data;
    body = parsed.content;
  } catch {
    // Malformed frontmatter: fall back to treating everything as body.
  }

  const heading = body.match(/^#\s+(.+)$/m)?.[1]?.trim();
  const firstParagraph = body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .find((p) => p && !p.startsWith("#") && !p.startsWith("```") && !p.startsWith(">"));

  const metadata = (data.metadata ?? {}) as Record<string, unknown>;

  return {
    name: str(data.name) ?? heading ?? "Untitled skill",
    description: str(data.description) ?? firstParagraph?.replace(/\s+/g, " ").slice(0, 300) ?? "",
    license: str(data.license),
    author: str(metadata.author) ?? str(data.author),
    body,
    content,
  };
}

function str(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().replace(/\s+/g, " ") : undefined;
}

// ---------------------------------------------------------------------------
// GitHub

export type GithubLocation = {
  owner: string;
  repo: string;
  ref: string;
  /** Path to the skill folder, "" for the repository root. */
  dir: string;
};

export function parseGithubUrl(input: string): GithubLocation | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }

  const parts = url.pathname.split("/").filter(Boolean);

  if (url.hostname === "raw.githubusercontent.com") {
    const [owner, repo, ref, ...rest] = parts;
    if (!owner || !repo || !ref) return null;
    return { owner, repo, ref, dir: stripSkillFile(rest.join("/")) };
  }

  if (url.hostname !== "github.com" && url.hostname !== "www.github.com") return null;
  const [owner, repo, mode, ref, ...rest] = parts;
  if (!owner || !repo) return null;
  if (mode === "tree" || mode === "blob") {
    return { owner, repo: repo.replace(/\.git$/, ""), ref: ref ?? "HEAD", dir: stripSkillFile(rest.join("/")) };
  }
  return { owner, repo: repo.replace(/\.git$/, ""), ref: "HEAD", dir: "" };
}

function stripSkillFile(p: string): string {
  return p.replace(/\/?SKILL\.md$/i, "").replace(/\/+$/, "");
}

export function githubWebUrl(loc: GithubLocation): string {
  const base = `https://github.com/${loc.owner}/${loc.repo}`;
  return loc.dir ? `${base}/tree/${loc.ref}/${loc.dir}` : base;
}

const FETCH_TIMEOUT_MS = 10_000;
const MAX_BYTES = 512 * 1024;

async function fetchText(url: string): Promise<string | null> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { "User-Agent": "skills-library" },
    cache: "no-store",
  }).catch(() => null);
  if (!res?.ok) return null;
  const text = await res.text();
  return text.length > MAX_BYTES ? text.slice(0, MAX_BYTES) : text;
}

export async function fetchGithubSkill(loc: GithubLocation): Promise<{ content: string; license?: string } | null> {
  const raw = (file: string) =>
    `https://raw.githubusercontent.com/${loc.owner}/${loc.repo}/${loc.ref}/${[loc.dir, file].filter(Boolean).join("/")}`;

  const content = await fetchText(raw("SKILL.md"));
  if (!content) return null;

  // Prefer a license next to the skill, then the repository root.
  const licenseCandidates = [raw("LICENSE"), raw("LICENSE.txt"), raw("LICENSE.md")];
  if (loc.dir) {
    const root = `https://raw.githubusercontent.com/${loc.owner}/${loc.repo}/${loc.ref}`;
    licenseCandidates.push(`${root}/LICENSE`, `${root}/LICENSE.md`);
  }
  for (const candidate of licenseCandidates) {
    const text = await fetchText(candidate);
    if (text) return { content, license: detectSpdx(text) };
  }
  return { content };
}

export function detectSpdx(text: string): string | undefined {
  const head = text.slice(0, 2000);
  if (/MIT License/i.test(head)) return "MIT";
  if (/Apache License[\s\S]{0,40}Version 2\.0/i.test(head)) return "Apache-2.0";
  if (/Attribution-ShareAlike 4\.0/i.test(head)) return "CC-BY-SA-4.0";
  if (/Attribution 4\.0 International/i.test(head)) return "CC-BY-4.0";
  if (/BSD 3-Clause/i.test(head)) return "BSD-3-Clause";
  if (/GNU GENERAL PUBLIC LICENSE[\s\S]{0,80}Version 3/i.test(head)) return "GPL-3.0";
  if (/Mozilla Public License[\s\S]{0,20}2\.0/i.test(head)) return "MPL-2.0";
  if (/^\s*ISC License/i.test(head)) return "ISC";
  return undefined;
}

// ---------------------------------------------------------------------------
// X / Twitter

export function isXUrl(input: string): boolean {
  try {
    const host = new URL(input.trim()).hostname.replace(/^www\./, "");
    return host === "x.com" || host === "twitter.com" || host === "mobile.twitter.com";
  } catch {
    return false;
  }
}

/**
 * X has no unauthenticated API, but the public oEmbed endpoint returns the
 * post text and author. Linked repositories are usually behind t.co, so we
 * resolve those redirects without downloading the target.
 */
export async function fetchXPost(input: string): Promise<{ text: string; author: string; authorUrl: string; links: string[] } | null> {
  const endpoint = `https://publish.twitter.com/oembed?omit_script=true&url=${encodeURIComponent(input.trim())}`;
  const json = await fetchText(endpoint);
  if (!json) return null;

  let data: { html?: string; author_name?: string; author_url?: string };
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }

  const { text, hrefs } = parseXEmbedHtml(data.html ?? "");
  const links = await Promise.all(hrefs.map(resolveShortLink));
  return {
    // Show where each short link really goes.
    text: hrefs.reduce((t, href, i) => t.split(href).join(links[i]!), text),
    author: data.author_name ?? "",
    authorUrl: data.author_url ?? "",
    links: [...new Set(links.filter((l) => !/(twitter|x)\.com\/[^/]+\/status/.test(l)))],
  };
}

/**
 * Pulls the post text and its links out of X's oEmbed HTML. A link written
 * out as a URL stays in the text, separated from the word before it.
 */
export function parseXEmbedHtml(html: string): { text: string; hrefs: string[] } {
  const paragraph = html.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "";
  const hrefs = [...paragraph.matchAll(/href="([^"]+)"/g)].map((m) => m[1]!).filter((h) => !/twitter\.com\/hashtag|x\.com\/hashtag/.test(h));
  const withLinks = paragraph.replace(/<a\s[^>]*>([\s\S]*?)<\/a>/g, (_, inner: string) => {
    const label = inner.replace(/<[^>]+>/g, "");
    return /^(https?:\/\/|pic\.twitter\.com)/.test(label) ? ` ${label}` : label;
  });
  const text = decodeEntities(withLinks.replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, ""))
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .trim();
  return { text, hrefs };
}

async function resolveShortLink(href: string): Promise<string> {
  if (!/^https?:\/\/t\.co\//.test(href)) return href;
  const res = await fetch(href, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(5000) }).catch(() => null);
  return res?.headers.get("location") ?? href;
}

function decodeEntities(value: string): string {
  // &amp; goes last, so text that literally contains "&lt;" isn't decoded twice.
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&mdash;/g, "—")
    .replace(/&amp;/g, "&");
}

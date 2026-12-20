import { createHighlighter, type Highlighter } from "shiki";

const LANGS = ["bash", "shell", "markdown", "json", "yaml", "typescript", "tsx", "javascript", "jsx", "python", "css", "html", "diff", "toml", "go", "rust", "sql"] as const;

let highlighter: Promise<Highlighter> | null = null;

function getHighlighter() {
  highlighter ??= createHighlighter({ themes: ["github-light-default", "github-dark-dimmed"], langs: [...LANGS] });
  return highlighter;
}

const ALIASES: Record<string, string> = { sh: "bash", zsh: "bash", console: "bash", md: "markdown", ts: "typescript", js: "javascript", py: "python", yml: "yaml" };

export function normalizeLang(lang?: string): string {
  const l = (lang ?? "").toLowerCase();
  const resolved = ALIASES[l] ?? l;
  return (LANGS as readonly string[]).includes(resolved) ? resolved : "text";
}

export async function highlight(code: string, lang?: string): Promise<string> {
  const h = await getHighlighter();
  return h.codeToHtml(code, {
    lang: normalizeLang(lang),
    themes: { light: "github-light-default", dark: "github-dark-dimmed" },
    defaultColor: false,
  });
}

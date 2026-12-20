import { highlight, normalizeLang } from "@/lib/highlight";
import { CodeTabs } from "./code-tabs";
import { CopyButton } from "./copy-button";
import { cx } from "./ui";

type Props = {
  code: string;
  lang?: string;
  /** Header label: an agent, a file name or a language. Defaults to the language. */
  title?: string;
  lineNumbers?: boolean;
  /** Prefix each line with a non-copyable `$`. */
  prompt?: boolean;
  /** Clamp tall blocks; the container scrolls. */
  maxHeight?: number;
  className?: string;
};

const LANG_LABELS: Record<string, string> = {
  bash: "Terminal",
  shell: "Terminal",
  markdown: "Markdown",
  json: "JSON",
  yaml: "YAML",
  typescript: "TypeScript",
  tsx: "TSX",
  javascript: "JavaScript",
  jsx: "JSX",
  python: "Python",
  css: "CSS",
  html: "HTML",
  diff: "Diff",
  toml: "TOML",
  go: "Go",
  rust: "Rust",
  sql: "SQL",
  text: "Text",
};

export const codeFrame = "code-block overflow-hidden rounded-xl border border-border bg-code";
export const codeHeader = "flex h-10 items-center justify-between gap-3 border-b border-border pl-4 pr-1.5";

export async function CodeBlock({ code, lang, title, lineNumbers = false, prompt = false, maxHeight, className }: Props) {
  const trimmed = code.replace(/\n+$/, "");
  const html = await highlight(trimmed, lang);
  const label = title ?? LANG_LABELS[normalizeLang(lang)] ?? "Code";

  return (
    <figure className={cx(codeFrame, className)} data-line-numbers={lineNumbers} data-prompt={prompt}>
      <figcaption className={codeHeader}>
        <span className="truncate font-mono text-[12px] text-fg-muted">{label}</span>
        <CopyButton value={trimmed} label={`Copy ${label}`} code />
      </figcaption>
      <div className={cx(maxHeight ? "overflow-y-auto" : undefined)} style={maxHeight ? { maxHeight } : undefined} dangerouslySetInnerHTML={{ __html: html }} />
    </figure>
  );
}

export type InstallItem = { label: string; command: string; hint?: string };

/**
 * Agent-specific install commands in one block: tabs in the header, copy on
 * the right. Slash commands run inside Claude Code; everything else is shell.
 */
export async function InstallBlock({ items, className }: { items: InstallItem[]; className?: string }) {
  const tabs = await Promise.all(
    items.map(async (item, i) => {
      const slash = item.command.trim().startsWith("/");
      return {
        id: `install-${i}`,
        label: item.label,
        hint: item.hint ?? (slash ? "Run inside Claude Code." : "Run in a terminal."),
        code: item.command,
        html: await highlight(item.command, slash ? "text" : "bash"),
        prompt: !slash,
      };
    }),
  );
  return <CodeTabs items={tabs} className={className} />;
}

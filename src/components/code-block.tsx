import { FileText, Terminal } from "lucide-react";
import { highlight } from "@/lib/highlight";
import { CopyButton } from "./copy-button";
import { cx } from "./ui";

type Props = {
  code: string;
  lang?: string;
  /** Shown in the header bar, e.g. "SKILL.md" or "Terminal". */
  title?: string;
  lineNumbers?: boolean;
  /** Prefix each line with a non-copyable `$`. */
  prompt?: boolean;
  /** Clamp tall blocks; the container scrolls. */
  maxHeight?: number;
  className?: string;
};

export async function CodeBlock({ code, lang, title, lineNumbers = false, prompt = false, maxHeight, className }: Props) {
  const trimmed = code.replace(/\n+$/, "");
  const html = await highlight(trimmed, lang);
  const Icon = prompt || lang === "bash" ? Terminal : FileText;

  return (
    <figure
      className={cx("code-block group/code relative overflow-hidden rounded-lg border border-border bg-code", className)}
      data-line-numbers={lineNumbers}
      data-prompt={prompt}
    >
      {title ? (
        <figcaption className="flex h-9 items-center justify-between border-b border-border pl-3.5 pr-1">
          <span className="flex items-center gap-2 font-mono text-[12px] text-fg-muted">
            <Icon className="size-3.5 text-fg-subtle" aria-hidden />
            {title}
          </span>
          <CopyButton value={trimmed} label={`Copy ${title}`} compact />
        </figcaption>
      ) : (
        <CopyButton
          value={trimmed}
          compact
          className="absolute right-1.5 top-1.5 z-10 bg-code opacity-0 transition-opacity group-hover/code:opacity-100 focus-visible:opacity-100"
        />
      )}
      <div
        className={cx(maxHeight ? "overflow-y-auto" : undefined)}
        style={maxHeight ? { maxHeight } : undefined}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </figure>
  );
}

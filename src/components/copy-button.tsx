"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { buttonClass, cx } from "./ui";

type Props = {
  value: string;
  label?: string;
  /** Icon-only button for code block headers. */
  compact?: boolean;
  className?: string;
};

export function CopyButton({ value, label = "Copy", compact = false, className }: Props) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Clipboard can be blocked (insecure origin, permissions); fail quietly.
    }
  }

  const Icon = copied ? Check : Copy;

  if (compact) {
    return (
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied" : label}
        className={cx(
          "inline-flex size-7 items-center justify-center rounded-md text-fg-subtle transition-colors hover:bg-bg-muted hover:text-fg",
          className,
        )}
      >
        <Icon className={cx("size-3.5", copied && "text-ok")} />
      </button>
    );
  }

  return (
    <button type="button" onClick={copy} className={buttonClass("secondary", "sm", className)}>
      <Icon className={cx(copied && "text-ok")} />
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}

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
  variant?: "primary" | "secondary";
  /** Text-and-icon button for code block headers. */
  code?: boolean;
};

export function CopyButton({ value, label = "Copy", compact = false, className, variant = "secondary", code = false }: Props) {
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

  if (code) {
    return (
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied" : label}
        className={cx(
          "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-[12px] font-medium transition-colors",
          copied ? "text-accent" : "text-fg-muted hover:bg-bg-muted hover:text-fg",
          className,
        )}
      >
        <Icon className="size-3.5" aria-hidden />
        <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
      </button>
    );
  }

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
    <button type="button" onClick={copy} className={buttonClass(variant, "sm", className)}>
      <Icon className={cx(copied && variant === "secondary" && "text-ok")} />
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}

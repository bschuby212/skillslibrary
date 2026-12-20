"use client";

import { useId, useRef, useState } from "react";
import { CopyButton } from "./copy-button";
import { cx } from "./ui";

export type CodeTab = { id: string; label: string; hint?: string; code: string; html: string; prompt?: boolean };

/** Tabbed code block: one header with tabs and a copy button for the active tab. */
export function CodeTabs({ items, className }: { items: CodeTab[]; className?: string }) {
  const [active, setActive] = useState(0);
  const base = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const current = items[active] ?? items[0];
  if (!current) return null;

  function onKeyDown(e: React.KeyboardEvent, index: number) {
    const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = (index + delta + items.length) % items.length;
    setActive(next);
    refs.current[next]?.focus();
  }

  return (
    <figure className={cx("code-block overflow-hidden rounded-xl border border-border bg-code", className)}>
      <div className="flex h-10 items-stretch justify-between gap-2 border-b border-border pr-1.5">
        {items.length > 2 ? (
          // Many agents: a picker scales where a row of tabs would overflow.
          <label className="relative flex min-w-0 items-center pl-4">
            <span className="sr-only">Install with</span>
            <select
              value={active}
              onChange={(e) => setActive(Number(e.target.value))}
              className="h-7 min-w-0 cursor-pointer appearance-none truncate rounded-md bg-transparent pr-6 text-[12px] font-medium text-fg hover:text-fg focus:outline-none focus-visible:outline-2 focus-visible:outline-ring"
            >
              {items.map((item, i) => (
                <option key={item.id} value={i}>
                  {item.label}
                </option>
              ))}
            </select>
            <svg aria-hidden viewBox="0 0 12 12" className="pointer-events-none absolute right-1 size-3 text-fg-subtle">
              <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </label>
        ) : items.length === 2 ? (
          <div role="tablist" aria-label="Install with" className="flex min-w-0 items-stretch overflow-x-auto pl-1.5 [scrollbar-width:none]">
            {items.map((item, i) => (
              <button
                key={item.id}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${base}-tab-${i}`}
                aria-selected={active === i}
                aria-controls={`${base}-panel`}
                tabIndex={active === i ? 0 : -1}
                onClick={() => setActive(i)}
                onKeyDown={(e) => onKeyDown(e, i)}
                className={cx(
                  "relative whitespace-nowrap px-2.5 text-[12px] font-medium transition-colors",
                  active === i ? "text-fg after:absolute after:inset-x-2.5 after:-bottom-px after:h-px after:bg-fg" : "text-fg-subtle hover:text-fg",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : (
          <span className="flex items-center truncate pl-4 text-[12px] font-medium text-fg">{current.label}</span>
        )}
        <div className="flex shrink-0 items-center">
          <CopyButton value={current.code} label={`Copy ${current.label} command`} code />
        </div>
      </div>
      <div id={`${base}-panel`} role={items.length === 2 ? "tabpanel" : undefined} aria-labelledby={items.length === 2 ? `${base}-tab-${active}` : undefined} aria-live={items.length > 2 ? "polite" : undefined} data-prompt={current.prompt} data-wrap="true">
        <div dangerouslySetInnerHTML={{ __html: current.html }} />
      </div>
      {current.hint ? <p className="border-t border-border px-4 py-2 text-[12px] text-fg-subtle">{current.hint}</p> : null}
    </figure>
  );
}

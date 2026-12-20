"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { cx } from "./ui";

export type TabItem = { id: string; label: string; content: ReactNode };

/** Accessible tabs with arrow-key navigation. Panels are pre-rendered on the server. */
export function Tabs({ items, className, actions }: { items: TabItem[]; className?: string; actions?: ReactNode }) {
  const [active, setActive] = useState(items[0]?.id);
  const base = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function onKeyDown(e: React.KeyboardEvent, index: number) {
    const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = (index + delta + items.length) % items.length;
    setActive(items[next]?.id);
    refs.current[next]?.focus();
  }

  if (items.length === 1) return <div className={className}>{items[0]?.content}</div>;

  return (
    <div className={className}>
      <div className="mb-3 flex items-center justify-between gap-3 border-b border-border">
        <div role="tablist" className="-mb-px flex gap-4 overflow-x-auto">
          {items.map((item, i) => (
            <button
              key={item.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${base}-tab-${item.id}`}
              aria-selected={active === item.id}
              aria-controls={`${base}-panel-${item.id}`}
              tabIndex={active === item.id ? 0 : -1}
              onClick={() => setActive(item.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cx(
                "whitespace-nowrap border-b-2 pb-2 pt-1 text-[14px] transition-colors",
                active === item.id ? "border-fg font-medium text-fg" : "border-transparent text-fg-muted hover:text-fg",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        {actions ? <div className="pb-1.5">{actions}</div> : null}
      </div>
      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`${base}-panel-${item.id}`}
          aria-labelledby={`${base}-tab-${item.id}`}
          hidden={active !== item.id}
        >
          {item.content}
        </div>
      ))}
    </div>
  );
}

"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cx } from "./ui";

/** Clamps tall content with a fade and a toggle. Content stays in the DOM for find-in-page. */
export function Collapsible({ children, collapsedHeight = 560, label = "content" }: { children: ReactNode; collapsedHeight?: number; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(true);
  const id = useId();

  useEffect(() => {
    if (ref.current) setOverflows(ref.current.scrollHeight > collapsedHeight + 80);
  }, [collapsedHeight]);

  const clamped = overflows && !open;

  return (
    <div>
      <div
        id={id}
        ref={ref}
        className={cx("relative", clamped && "overflow-hidden")}
        style={clamped ? { maxHeight: collapsedHeight } : undefined}
      >
        {children}
        {clamped ? <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-bg to-transparent" /> : null}
      </div>
      {overflows ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={id}
          className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-medium text-fg-muted hover:text-fg"
        >
          <ChevronDown className={cx("size-3.5 transition-transform", open && "rotate-180")} />
          {open ? `Collapse ${label}` : `Show full ${label}`}
        </button>
      ) : null}
    </div>
  );
}

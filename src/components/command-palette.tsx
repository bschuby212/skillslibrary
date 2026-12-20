"use client";

import { ArrowRight, Compass, CornerDownLeft, Plus, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Kbd, cx } from "./ui";

export type PaletteItem = {
  slug: string;
  name: string;
  description: string;
  category: string;
};

type Entry = { id: string; label: string; hint: string; href: string; icon?: "go" | "add" | "discover" };

const ACTIONS: Entry[] = [
  { id: "action:new", label: "Add a skill", hint: "GitHub, X, SKILL.md or from scratch", href: "/new", icon: "add" },
  { id: "action:discover", label: "Review discoveries", hint: "Candidates waiting for review", href: "/discover", icon: "discover" },
];

export function CommandPalette({ items }: { items: PaletteItem[] }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const open = useCallback(() => {
    setQuery("");
    setActive(0);
    dialogRef.current?.showModal();
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  const close = useCallback(() => dialogRef.current?.close(), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, [contenteditable=true]");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        if (dialogRef.current?.open) close();
        else open();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  const results = useMemo<Entry[]>(() => {
    const q = query.trim().toLowerCase();
    const skills = items
      .map((item) => {
        const name = item.name.toLowerCase();
        const score = !q ? 1 : name.startsWith(q) ? 3 : name.includes(q) ? 2 : `${item.description} ${item.category}`.toLowerCase().includes(q) ? 1 : 0;
        return { item, score };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name))
      .slice(0, q ? 8 : 6)
      .map(({ item }) => ({ id: item.slug, label: item.name, hint: item.category, href: `/skills/${item.slug}`, icon: "go" as const }));
    const actions = ACTIONS.filter((a) => !q || a.label.toLowerCase().includes(q));
    return [...skills, ...actions];
  }, [items, query]);

  useEffect(() => setActive(0), [query]);

  function go(entry: Entry | undefined) {
    if (!entry) return;
    close();
    router.push(entry.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[active]);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        className="hidden h-8 w-56 items-center gap-2 rounded-md border border-border bg-bg-subtle px-2.5 text-[13px] text-fg-subtle transition-colors hover:border-border-strong hover:text-fg-muted md:flex"
      >
        <Search className="size-3.5" aria-hidden />
        <span className="flex-1 text-left">Search skills…</span>
        <Kbd>⌘K</Kbd>
      </button>
      <button
        type="button"
        onClick={open}
        aria-label="Search skills"
        className="inline-flex size-8 items-center justify-center rounded-md text-fg-muted hover:bg-bg-muted hover:text-fg md:hidden"
      >
        <Search className="size-4" />
      </button>

      <dialog
        ref={dialogRef}
        aria-label="Search skills"
        onClick={(e) => e.target === dialogRef.current && close()}
        className="m-0 mx-auto mt-[12vh] w-[min(36rem,calc(100vw-2rem))] max-w-none overflow-hidden rounded-xl border border-border bg-bg p-0 text-fg shadow-2xl backdrop:bg-black/30 backdrop:backdrop-blur-[2px]"
      >
        <div className="flex items-center gap-2.5 border-b border-border px-4">
          <Search className="size-4 shrink-0 text-fg-subtle" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search by name, category or description"
            className="h-12 flex-1 bg-transparent text-[15px] placeholder:text-fg-subtle focus:outline-none focus-visible:outline-none"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-results"
            aria-activedescendant={results[active] ? `palette-${results[active].id}` : undefined}
          />
          <Kbd>esc</Kbd>
        </div>

        <ul id="palette-results" role="listbox" className="max-h-[min(60vh,24rem)] overflow-y-auto p-1.5">
          {results.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-fg-subtle">No skills match “{query}”.</li>
          ) : (
            results.map((entry, i) => {
              const Icon = entry.icon === "add" ? Plus : entry.icon === "discover" ? Compass : ArrowRight;
              return (
                <li
                  key={entry.id}
                  id={`palette-${entry.id}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(entry)}
                  className={cx(
                    "flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm",
                    i === active ? "bg-bg-muted" : "",
                  )}
                >
                  <Icon className="size-3.5 shrink-0 text-fg-subtle" aria-hidden />
                  <span className="truncate font-medium">{entry.label}</span>
                  <span className="ml-auto shrink-0 truncate text-[12px] text-fg-subtle">{entry.hint}</span>
                </li>
              );
            })
          )}
        </ul>

        <div className="flex items-center gap-4 border-t border-border px-4 py-2 text-[11.5px] text-fg-subtle">
          <span className="flex items-center gap-1.5"><Kbd>↑</Kbd><Kbd>↓</Kbd> navigate</span>
          <span className="flex items-center gap-1.5"><Kbd><CornerDownLeft className="size-3" /></Kbd> open</span>
        </div>
      </dialog>
    </>
  );
}

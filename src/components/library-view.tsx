"use client";

import { Check, ChevronLeft, ChevronRight, LayoutList, Rows3, Search, SlidersHorizontal, Star, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { recommendationRank } from "@/lib/analyze";
import {
  AGENTS,
  AGENT_LABELS,
  EVALUATION_LABELS,
  EVALUATION_TYPES,
  KINDS,
  KIND_LABELS,
  RATING_CRITERIA,
  RECOMMENDATIONS,
  RECOMMENDATION_LABELS,
  type Agent,
  type EvaluationType,
  type Kind,
  type Recommendation,
  type SkillMeta,
} from "@/lib/types";
import { SkillRow, SkillRowHeader, type RowVariant } from "./skill-row";
import { ButtonLink, cx, inputClass } from "./ui";

export type LibraryItem = SkillMeta;

type Props = {
  skills: LibraryItem[];
  categories: Array<{ slug: string; name: string; description: string }>;
  collections: Array<{ slug: string; name: string; description: string; items: Array<{ skill: string; note: string }> }>;
  writable: boolean;
  /** Rendered inside another page (the homepage): smaller heading, anchor id. */
  embedded?: boolean;
  pageSize?: number;
};

/** Shorter evidence names for the filter menu, where full labels would truncate. */
const EVIDENCE_SHORT: Record<EvaluationType, string> = {
  combined: "Tested and reported",
  tested: "Tested",
  community: "User reports",
  analysis: "Analysis only",
  none: "Not evaluated",
};

type Sort = "recommended" | "evaluated" | "recent" | "updated" | "name";

const SORT_LABELS: Record<Sort, string> = {
  recommended: "Best rated",
  evaluated: "Recently evaluated",
  recent: "Recently added",
  updated: "Recently updated",
  name: "Name",
};

export function LibraryView({ skills, categories, collections, writable, embedded = false, pageSize = 12 }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const category = params.get("category");
  const collectionSlug = params.get("collection");
  const favorites = params.get("filter") === "favorites";
  const source = params.get("source");
  const agent = params.get("agent") as Agent | null;
  const kind = params.get("kind") as Kind | null;
  const verdict = params.get("verdict") as Recommendation | null;
  const evalType = params.get("eval") as EvaluationType | null;
  const sort = (params.get("sort") as Sort | null) ?? "recommended";
  const view: RowVariant = params.get("view") === "compact" ? "compact" : "detailed";

  const [query, setQuery] = useState(params.get("q") ?? "");
  const deferredQuery = useDeferredValue(query);
  const [visible, setVisible] = useState(pageSize);

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const qs = next.toString();
    const hash = embedded ? "#library" : "";
    router.replace(`${qs ? `${pathname}?${qs}` : pathname}${hash}`, { scroll: false });
  }

  // Follow ?q= when it changes from outside (hero search, back button).
  const lastQ = useRef(params.get("q") ?? "");
  useEffect(() => {
    const q = params.get("q") ?? "";
    if (q !== lastQ.current) {
      lastQ.current = q;
      setQuery(q);
    }
  }, [params]);

  // Keep ?q= in sync without pushing history on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get("q") ?? "") !== query) {
        lastQ.current = query;
        update({ q: query || null });
      }
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.slug, c])), [categories]);
  const collection = collectionSlug ? collections.find((c) => c.slug === collectionSlug) : undefined;
  const notes = useMemo(() => new Map(collection?.items.map((i) => [i.skill, i.note]) ?? []), [collection]);

  type Facet = "verdict" | "eval" | "agent" | "kind";

  // One predicate for the list and for facet counts. `except` skips one facet so
  // each option can show how many results it would give with the other filters kept.
  const matches = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    const order = collection ? collection.items.map((i) => i.skill) : null;
    return (s: LibraryItem, except?: Facet) => {
      if (order && !order.includes(s.slug)) return false;
      if (category && s.category !== category) return false;
      if (favorites && !s.favorite) return false;
      if (source && s.source.repo !== source) return false;
      if (except !== "agent" && agent && !s.agents.includes(agent)) return false;
      if (except !== "kind" && kind && s.kind !== kind) return false;
      if (except !== "verdict" && verdict && s.evaluation.recommendation !== verdict) return false;
      if (except !== "eval" && evalType && s.evaluation.type !== evalType) return false;
      if (!q) return true;
      const haystack = [s.name, s.description, s.summary, s.author.name, s.source.repo, ...s.tags, categoryMap.get(s.category)?.name]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return q.split(/\s+/).every((term) => haystack.includes(term));
    };
  }, [deferredQuery, collection, category, favorites, source, agent, kind, verdict, evalType, categoryMap]);

  const facetCounts = useMemo(() => {
    const counts: Record<Facet, Record<string, number>> = { verdict: {}, eval: {}, agent: {}, kind: {} };
    const bump = (f: Facet, key: string) => (counts[f][key] = (counts[f][key] ?? 0) + 1);
    for (const s of skills) {
      if (s.evaluation.recommendation && matches(s, "verdict")) bump("verdict", s.evaluation.recommendation);
      if (matches(s, "eval")) bump("eval", s.evaluation.type);
      if (matches(s, "agent")) for (const a of s.agents) bump("agent", a);
      if (matches(s, "kind")) bump("kind", s.kind);
    }
    return counts;
  }, [skills, matches]);

  // Category tabs scroll sideways when they don't fit; arrows show only while some are hidden.
  const tabsRef = useRef<HTMLDivElement>(null);
  const [tabEdges, setTabEdges] = useState({ left: false, right: false });
  useEffect(() => {
    const el = tabsRef.current;
    if (!el) return;
    const check = () => setTabEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    check();
    el.addEventListener("scroll", check, { passive: true });
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", check);
      observer.disconnect();
    };
  }, []);
  // Bring the active category into view, e.g. when it was opened from a link.
  useEffect(() => {
    const el = tabsRef.current;
    const active = el?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!el || !active) return;
    const { left, right } = active.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    if (left < box.left || right > box.right) el.scrollLeft += left - box.left - box.width / 2 + (right - left) / 2;
  }, [category, favorites]);
  const scrollTabs = (direction: 1 | -1) => {
    const el = tabsRef.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.6, behavior: reduce ? "auto" : "smooth" });
  };

  const results = useMemo(() => {
    const order = collection ? collection.items.map((i) => i.skill) : null;
    const list = skills.filter((s) => matches(s));
    const strong = (s: LibraryItem) => RATING_CRITERIA.filter((c) => s.evaluation.ratings[c]?.level === "strong").length;
    // Within a verdict, stronger evidence first (tested or community beats instruction review), then stronger ratings.
    const evidence = (s: LibraryItem) => ({ combined: 0, tested: 1, community: 2, analysis: 3, none: 4 })[s.evaluation.type];
    return list.sort((a, b) => {
      // A collection keeps its curated order unless a sort is chosen explicitly.
      if (order && !params.get("sort")) return order.indexOf(a.slug) - order.indexOf(b.slug);
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "updated") return (b.repo?.skillUpdatedAt ?? b.addedAt).localeCompare(a.repo?.skillUpdatedAt ?? a.addedAt) || a.name.localeCompare(b.name);
      if (sort === "evaluated")
        return (b.evaluation.evaluatedAt ?? "").localeCompare(a.evaluation.evaluatedAt ?? "") || Number(Boolean(b.evaluation.testing?.executed)) - Number(Boolean(a.evaluation.testing?.executed)) || a.name.localeCompare(b.name);
      if (sort === "recent") return b.addedAt.localeCompare(a.addedAt) || a.name.localeCompare(b.name);
      return recommendationRank(a.evaluation.recommendation) - recommendationRank(b.evaluation.recommendation) || evidence(a) - evidence(b) || strong(b) - strong(a) || a.name.localeCompare(b.name);
    });
  }, [skills, matches, collection, sort, params]);

  // Start from the first page whenever the result set changes.
  useEffect(() => setVisible(pageSize), [deferredQuery, collectionSlug, category, favorites, source, agent, kind, verdict, evalType, sort, pageSize]);

  const categoryCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of skills) m.set(s.category, (m.get(s.category) ?? 0) + 1);
    return m;
  }, [skills]);
  const favoriteCount = skills.filter((s) => s.favorite).length;

  const chips: Array<{ label: string; clear: Record<string, null> }> = [
    ...(collection ? [{ label: collection.name, clear: { collection: null } }] : []),
    ...(verdict ? [{ label: RECOMMENDATION_LABELS[verdict].label, clear: { verdict: null } }] : []),
    ...(evalType ? [{ label: EVALUATION_LABELS[evalType].label, clear: { eval: null } }] : []),
    ...(agent ? [{ label: AGENT_LABELS[agent], clear: { agent: null } }] : []),
    ...(kind ? [{ label: KIND_LABELS[kind], clear: { kind: null } }] : []),
    ...(source ? [{ label: `From ${source}`, clear: { source: null } }] : []),
  ];
  const filterCount = [verdict, evalType, agent, kind].filter(Boolean).length;

  const scopeTitle = collection?.name ?? (category ? categoryMap.get(category)?.name : favorites ? "Favorites" : undefined);
  const scopeDescription = collection?.description ?? (category ? categoryMap.get(category)?.description : undefined);
  const Heading = embedded ? "h2" : "h1";

  function clearAll() {
    setQuery("");
    lastQ.current = "";
    update({ q: null, filter: null, agent: null, kind: null, verdict: null, eval: null, source: null, category: null, collection: null });
  }

  return (
    <div id={embedded ? "library" : undefined} className={cx("mx-auto max-w-6xl scroll-mt-20 px-4 lg:px-10", embedded ? "pb-24" : "pb-24 pt-12 lg:pt-16")}>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <div className="min-w-0">
          <Heading className={cx("font-semibold tracking-[-0.03em]", embedded ? "text-[24px] leading-8" : "text-[32px] leading-10")}>
            {embedded ? "Library" : (scopeTitle ?? "Library")}
          </Heading>
          {!embedded && scopeDescription ? <p className="mt-2 max-w-2xl text-[16px] leading-7 text-fg-muted">{scopeDescription}</p> : null}
        </div>
      </div>

      {/* Categories: the primary way to narrow, always one tap away. */}
      <nav aria-label="Categories" className="relative mt-6 border-b border-border">
        <div ref={tabsRef} className="-mb-px flex gap-6 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <CategoryTab active={!category && !favorites} onClick={() => update({ category: null, filter: null })} count={skills.length}>
            All
          </CategoryTab>
          <CategoryTab active={favorites} onClick={() => update({ filter: favorites ? null : "favorites", category: null })} count={favoriteCount}>
            <Star className="size-3.5" aria-hidden />
            Favorites
          </CategoryTab>
          {categories
            .filter((c) => (categoryCounts.get(c.slug) ?? 0) > 0 || c.slug === category)
            .map((c) => (
              <CategoryTab key={c.slug} active={category === c.slug} onClick={() => update({ category: category === c.slug ? null : c.slug, filter: null })} count={categoryCounts.get(c.slug) ?? 0}>
                {c.name}
              </CategoryTab>
            ))}
        </div>
        {tabEdges.left ? <TabScroller side="left" onClick={() => scrollTabs(-1)} /> : null}
        {tabEdges.right ? <TabScroller side="right" onClick={() => scrollTabs(1)} /> : null}
      </nav>

      {/* Toolbar */}
      <div className="mt-5 flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
          <label htmlFor={embedded ? "home-library-search" : "library-search"} className="sr-only">
            Search skills
          </label>
          <input
            id={embedded ? "home-library-search" : "library-search"}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, author, tag or task"
            className={cx(inputClass, "h-10 pl-9 pr-9 text-[14px]")}
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded text-fg-subtle hover:text-fg"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>
        <div className="flex gap-2">
          <Select
            label="Collection"
            className="min-w-0 flex-1 lg:w-52 lg:flex-none"
            value={collectionSlug ?? ""}
            onChange={(v) => update({ collection: v || null, sort: null })}
          >
            <option value="">All collections</option>
            {collections.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </Select>
          <FiltersMenu
            count={filterCount}
            verdict={verdict}
            evalType={evalType}
            agent={agent}
            kind={kind}
            counts={facetCounts}
            onChange={(changes) => update(changes)}
          />
          <Select
            label="Sort"
            className="w-auto shrink-0 max-md:hidden"
            value={collection && !params.get("sort") ? "curated" : sort}
            onChange={(v) => update({ sort: v === "recommended" || v === "curated" ? null : v })}
          >
            {collection ? <option value="curated">Collection order</option> : null}
            {(Object.keys(SORT_LABELS) as Sort[]).map((k) => (
              <option key={k} value={k}>
                {SORT_LABELS[k]}
              </option>
            ))}
          </Select>
          <div role="radiogroup" aria-label="View" className="flex h-10 shrink-0 rounded-md border border-border p-0.5 max-md:hidden">
            {(
              [
                ["detailed", "Detailed view", Rows3],
                ["compact", "Compact view", LayoutList],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={view === value}
                aria-label={label}
                title={label}
                onClick={() => update({ view: value === "detailed" ? null : value })}
                className={cx(
                  "inline-flex w-9 items-center justify-center rounded-[5px] transition-colors",
                  view === value ? "bg-bg-muted text-fg" : "text-fg-subtle hover:text-fg",
                )}
              >
                <Icon className="size-4" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 flex min-h-7 flex-wrap items-center gap-x-2 gap-y-2 text-[14px] text-fg-muted" aria-live="polite">
        <span className="mr-1">
          <span className="font-medium text-fg tabular-nums">{results.length}</span> {results.length === 1 ? "skill" : "skills"}
        </span>
        {chips.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => update(chip.clear)}
            className="inline-flex h-7 items-center gap-1.5 rounded-md bg-bg-muted pl-2.5 pr-1.5 text-[12px] text-fg transition-colors hover:bg-border"
          >
            {chip.label}
            <X className="size-3 text-fg-subtle" aria-hidden />
            <span className="sr-only">(remove filter)</span>
          </button>
        ))}
        {query || chips.length ? (
          <button type="button" onClick={clearAll} className="ml-1 text-[14px] font-medium text-accent hover:underline">
            Clear all
          </button>
        ) : null}
        <Select
          label="Sort"
          className="ml-auto md:hidden"
          value={collection && !params.get("sort") ? "curated" : sort}
          onChange={(v) => update({ sort: v === "recommended" || v === "curated" ? null : v })}
          size="sm"
        >
          {collection ? <option value="curated">Collection order</option> : null}
          {(Object.keys(SORT_LABELS) as Sort[]).map((k) => (
            <option key={k} value={k}>
              {SORT_LABELS[k]}
            </option>
          ))}
        </Select>
      </div>

      {embedded && collection ? <p className="mt-3 max-w-2xl text-[14px] leading-6 text-fg-muted">{collection.description}</p> : null}

      {results.length === 0 ? (
        <Empty favorites={favorites} refined={Boolean(query || chips.length)} writable={writable} />
      ) : (
        <>
          <div className="mt-6">
            <SkillRowHeader variant={view} />
            <ul aria-label="Skills">
              {results.slice(0, visible).map((s) => (
                <SkillRow
                  key={s.slug}
                  skill={s}
                  category={category ? undefined : categoryMap.get(s.category)?.name}
                  note={notes.get(s.slug)}
                  writable={writable}
                  variant={view}
                />
              ))}
            </ul>
          </div>
          {results.length > visible ? (
            <div className="mt-10 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => setVisible((v) => v + pageSize)}
                className="h-10 rounded-md border border-border px-5 text-[14px] font-medium transition-colors hover:border-border-strong hover:bg-bg-subtle"
              >
                Show {Math.min(pageSize, results.length - visible)} more
              </button>
              <p className="text-[12px] text-fg-subtle tabular-nums">
                Showing {visible} of {results.length}
              </p>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function CategoryTab({ active, onClick, count, children }: { active: boolean; onClick: () => void; count: number; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "true" : undefined}
      className={cx(
        "inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 text-[14px] transition-colors",
        active ? "border-fg font-medium text-fg" : "border-transparent text-fg-muted hover:text-fg",
      )}
    >
      {children}
      <span className={cx("text-[12px] tabular-nums", active ? "text-fg-muted" : "text-fg-subtle")}>{count}</span>
    </button>
  );
}

/** Mouse affordance for hidden category tabs. Keyboard users reach every tab with Tab, which scrolls it into view. */
function TabScroller({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <div
      className={cx(
        "pointer-events-none absolute inset-y-0 flex w-20 items-center",
        side === "left" ? "left-0 justify-start bg-gradient-to-r" : "right-0 justify-end bg-gradient-to-l",
        "from-bg from-40% to-transparent",
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={onClick}
        className="pointer-events-auto grid size-7 place-items-center rounded-full border border-border bg-bg text-fg-muted shadow-sm transition-colors hover:text-fg"
      >
        <Icon className="size-4" />
      </button>
    </div>
  );
}

function FiltersMenu({
  count,
  verdict,
  evalType,
  agent,
  kind,
  counts,
  onChange,
}: {
  count: number;
  counts: Record<"verdict" | "eval" | "agent" | "kind", Record<string, number>>;
  verdict: Recommendation | null;
  evalType: EvaluationType | null;
  agent: Agent | null;
  kind: Kind | null;
  onChange: (changes: Record<string, string | null>) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const groups: Array<{ key: keyof typeof counts; title: string; value: string | null; options: Array<[string, string]> }> = [
    { key: "verdict", title: "Verdict", value: verdict, options: RECOMMENDATIONS.map((r) => [r, RECOMMENDATION_LABELS[r].label]) },
    { key: "eval", title: "Evidence", value: evalType, options: EVALUATION_TYPES.map((t) => [t, EVIDENCE_SHORT[t]]) },
    { key: "agent", title: "Works with", value: agent, options: AGENTS.filter((a) => a !== "other").map((a) => [a, AGENT_LABELS[a]]) },
    { key: "kind", title: "Type", value: kind, options: KINDS.map((k) => [k, KIND_LABELS[k]]) },
  ];

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="library-filters"
        className={cx(
          "inline-flex h-10 items-center gap-2 rounded-md border px-3 text-[14px] transition-colors hover:border-border-strong hover:text-fg",
          count ? "border-border-strong text-fg" : "border-border text-fg-muted",
        )}
      >
        <SlidersHorizontal className="size-3.5" aria-hidden />
        Filters
        {count ? <span className="inline-flex size-5 items-center justify-center rounded-full bg-accent text-[12px] font-medium text-accent-fg tabular-nums">{count}</span> : null}
      </button>
      {open ? (
        <div
          id="library-filters"
          className="absolute right-0 top-full z-40 mt-2 grid w-[min(46rem,calc(100vw-2rem))] grid-cols-2 gap-x-6 gap-y-5 rounded-xl border border-border bg-bg p-5 shadow-[0_16px_48px_rgb(0_0_0/0.12)] md:grid-cols-4 max-md:-right-px max-md:left-auto"
        >
          {groups.map((g) => (
            <fieldset key={g.key} className="min-w-0">
              <legend className="mb-2 text-[12px] font-medium text-fg-subtle">{g.title}</legend>
              <div className="flex flex-col">
                {g.options.map(([value, label]) => {
                  const selected = g.value === value;
                  const n = counts[g.key][value] ?? 0;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="checkbox"
                      aria-checked={selected}
                      aria-disabled={!selected && n === 0}
                      aria-label={`${label}, ${n} ${n === 1 ? "skill" : "skills"}`}
                      onClick={() => (selected || n > 0) && onChange({ [g.key]: selected ? null : value })}
                      className={cx(
                        "-mx-2 flex min-h-8 items-center gap-2 rounded-md px-2 text-left text-[14px] transition-colors",
                        selected ? "font-medium text-fg" : n === 0 ? "cursor-default text-fg-subtle/60" : "text-fg-muted hover:bg-bg-muted hover:text-fg",
                      )}
                    >
                      <span className="min-w-0 flex-1">{label}</span>
                      {selected ? (
                        <Check className="size-3.5 shrink-0 text-accent" aria-hidden />
                      ) : (
                        <span className="shrink-0 text-[12px] tabular-nums text-fg-subtle" aria-hidden>
                          {n}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  className,
  children,
  size = "md",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  className?: string;
  children: ReactNode;
  size?: "sm" | "md";
}) {
  return (
    <label className={cx("relative min-w-0", className)}>
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cx(
          "w-full appearance-none truncate rounded-md border bg-bg pl-3 pr-8 transition-colors hover:border-border-strong hover:text-fg focus:outline-none focus-visible:outline-2 focus-visible:outline-ring",
          size === "sm" ? "h-8 text-[12px]" : "h-10 text-[14px]",
          value && value !== "recommended" && value !== "curated" ? "border-border-strong text-fg" : "border-border text-fg-muted",
        )}
      >
        {children}
      </select>
      <svg aria-hidden viewBox="0 0 12 12" className="pointer-events-none absolute right-3 top-1/2 size-3 -translate-y-1/2 text-fg-subtle">
        <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </label>
  );
}

function Empty({ favorites, refined, writable }: { favorites: boolean; refined: boolean; writable: boolean }) {
  return (
    <div className="border-t border-border py-20 text-center">
      <p className="text-[16px] font-medium">{favorites && !refined ? "No favorites yet" : refined ? "No skills match" : "Nothing here yet"}</p>
      <p className="mx-auto mt-1.5 max-w-sm text-[14px] leading-6 text-fg-muted">
        {favorites && !refined
          ? "Star a skill and it will show up here."
          : refined
            ? "Try a broader search, or remove a filter."
            : "Check Discover for candidates, or add a skill you trust."}
      </p>
      {!refined && !favorites ? (
        <div className="mt-5 flex justify-center gap-2">
          <ButtonLink href="/discover" size="sm">
            Open Discover
          </ButtonLink>
          {writable ? (
            <ButtonLink href="/new" size="sm" variant="primary">
              Add skill
            </ButtonLink>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

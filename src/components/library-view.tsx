"use client";

import { ArrowDownWideNarrow, Check, ChevronDown, LayoutList, Library, Rows3, Search, Shapes, SlidersHorizontal, Star, ThumbsUp, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isFavorite, useLocalFavorites } from "@/lib/local-favorites";
import {
  AGENTS,
  AGENT_LABELS,
  EVALUATION_LABELS,
  EVALUATION_TYPES,
  KINDS,
  KIND_LABELS,
  RECOMMENDATIONS,
  RECOMMENDATION_LABELS,
  type Agent,
  type EvaluationType,
  type Kind,
  type Recommendation,
  type SkillMeta,
} from "@/lib/types";
import { SkillRow, SkillRowHeader, type RowVariant } from "./skill-row";
import { VERDICT_ICON_COLOR, VERDICT_STYLE } from "./skill-bits";
import { ButtonLink, cx, inputClass } from "./ui";

/** A skill without its SKILL.md body, with its library-wide score (lib/score.ts). */
export type LibraryItem = SkillMeta & { score: number | null };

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
  // On a read-only deployment favorites live in this browser, so they override the stored flag.
  const localFavorites = useLocalFavorites();
  const isFav = useCallback((s: LibraryItem) => (writable ? s.favorite : isFavorite(s.slug, s.favorite, localFavorites)), [writable, localFavorites]);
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
      if (favorites && !isFav(s)) return false;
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
  }, [deferredQuery, collection, category, favorites, isFav, source, agent, kind, verdict, evalType, categoryMap]);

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

  const results = useMemo(() => {
    const order = collection ? collection.items.map((i) => i.skill) : null;
    const list = skills.filter((s) => matches(s));
    const score = (s: LibraryItem) => s.score ?? -1;
    // Highest score first; at the same score, stronger evidence first (tested or community beats instruction review).
    const evidence = (s: LibraryItem) => ({ combined: 0, tested: 1, community: 2, analysis: 3, none: 4 })[s.evaluation.type];
    return list.sort((a, b) => {
      // A collection keeps its curated order unless a sort is chosen explicitly.
      if (order && !params.get("sort")) return order.indexOf(a.slug) - order.indexOf(b.slug);
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "updated") return (b.repo?.skillUpdatedAt ?? b.addedAt).localeCompare(a.repo?.skillUpdatedAt ?? a.addedAt) || a.name.localeCompare(b.name);
      if (sort === "evaluated")
        return (b.evaluation.evaluatedAt ?? "").localeCompare(a.evaluation.evaluatedAt ?? "") || Number(Boolean(b.evaluation.testing?.executed)) - Number(Boolean(a.evaluation.testing?.executed)) || a.name.localeCompare(b.name);
      if (sort === "recent") return b.addedAt.localeCompare(a.addedAt) || a.name.localeCompare(b.name);
      return score(b) - score(a) || evidence(a) - evidence(b) || a.name.localeCompare(b.name);
    });
  }, [skills, matches, collection, sort, params]);

  // Start from the first page whenever the result set changes.
  useEffect(() => setVisible(pageSize), [deferredQuery, collectionSlug, category, favorites, source, agent, kind, verdict, evalType, sort, pageSize]);

  const categoryCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of skills) m.set(s.category, (m.get(s.category) ?? 0) + 1);
    return m;
  }, [skills]);
  const visibleCategories = categories.filter((c) => (categoryCounts.get(c.slug) ?? 0) > 0 || c.slug === category);
  const favoriteCount = skills.filter(isFav).length;

  const chips: Array<{ label: string; clear: Record<string, null> }> = [
    ...(evalType ? [{ label: EVALUATION_LABELS[evalType].label, clear: { eval: null } }] : []),
    ...(agent ? [{ label: AGENT_LABELS[agent], clear: { agent: null } }] : []),
    ...(kind ? [{ label: KIND_LABELS[kind], clear: { kind: null } }] : []),
    ...(source ? [{ label: `From ${source}`, clear: { source: null } }] : []),
  ];
  const filterCount = [evalType, agent, kind].filter(Boolean).length;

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

      {/* Search, then five chips: category, rating, collection, more filters and sort. One list, no tabs, nothing scrolls sideways. */}
      <div className="relative mt-6">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
        <label htmlFor={embedded ? "home-library-search" : "library-search"} className="sr-only">
          Search skills
        </label>
        <input
          id={embedded ? "home-library-search" : "library-search"}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, author or tag"
          className={cx(inputClass, "h-11 pl-9 text-[15px] [&::-webkit-search-cancel-button]:appearance-none", query ? "pr-32" : "pr-24")}
        />
        {/* The result count sits inside the field as a quiet trailing hint, and updates as you filter. */}
        <span
          aria-hidden
          className={cx("pointer-events-none absolute top-1/2 -translate-y-1/2 text-[14px] tabular-nums text-fg-subtle", query ? "right-11" : "right-3.5")}
        >
          {results.length} {results.length === 1 ? "skill" : "skills"}
        </span>
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded text-fg-subtle hover:text-fg"
          >
            <X className="size-3.5" />
          </button>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <ChipMenu
          name="Category"
          icon={<Shapes />}
          value={favorites ? "__favorites" : category}
          clearLabel="All categories"
          options={[
            { value: "__favorites", label: "Favorites", count: favoriteCount, icon: <Star /> },
            ...visibleCategories.map((c, i) => ({ value: c.slug, label: c.name, count: categoryCounts.get(c.slug) ?? 0, divider: i === 0 })),
          ]}
          onChange={(v) => (v === "__favorites" ? update({ filter: "favorites", category: null }) : update({ category: v, filter: null }))}
        />
        <ChipMenu
          name="Rating"
          icon={<ThumbsUp />}
          value={verdict}
          clearLabel="Any rating"
          options={RECOMMENDATIONS.map((r) => {
            const Icon = VERDICT_STYLE[r].icon;
            return { value: r, label: RECOMMENDATION_LABELS[r].label, count: facetCounts.verdict[r] ?? 0, icon: <Icon className={VERDICT_ICON_COLOR[r]} /> };
          })}
          onChange={(v) => update({ verdict: v })}
        />
        <ChipMenu
          name="Collection"
          icon={<Library />}
          value={collectionSlug}
          clearLabel="All collections"
          options={collections.map((c) => ({ value: c.slug, label: c.name, count: c.items.length }))}
          onChange={(v) => update({ collection: v, sort: null })}
        />
        <FiltersMenu count={filterCount} evalType={evalType} agent={agent} kind={kind} counts={facetCounts} onChange={(changes) => update(changes)} />
        <ChipMenu
          name="Sort"
          icon={<ArrowDownWideNarrow />}
          value={collection && !params.get("sort") ? "curated" : sort}
          options={[
            ...(collection ? [{ value: "curated", label: "Collection order" }] : []),
            ...(Object.keys(SORT_LABELS) as Sort[]).map((k) => ({ value: k, label: SORT_LABELS[k] })),
          ]}
          onChange={(v) => update({ sort: !v || v === "recommended" || v === "curated" ? null : v })}
        />
        <div role="radiogroup" aria-label="View" className="ml-auto flex h-9 shrink-0 rounded-md border border-border p-0.5 max-md:hidden">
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
                "inline-flex w-8 items-center justify-center rounded-[5px] transition-colors",
                view === value ? "bg-bg-muted text-fg" : "text-fg-subtle hover:text-fg",
              )}
            >
              <Icon className="size-4" />
            </button>
          ))}
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {results.length} {results.length === 1 ? "skill" : "skills"}
      </p>
      {chips.length || category || verdict || favorites || collection ? (
      <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-2 text-[14px] text-fg-muted">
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
        {query || chips.length || category || verdict || favorites || collection ? (
          <button type="button" onClick={clearAll} className="ml-1 text-[14px] font-medium text-accent hover:underline">
            Clear all
          </button>
        ) : null}
      </div>
      ) : null}

      {embedded && collection ? <p className="mt-3 max-w-2xl text-[14px] leading-6 text-fg-muted">{collection.description}</p> : null}

      {results.length === 0 ? (
        <Empty favorites={favorites} refined={Boolean(query || chips.length || category || verdict || collection)} writable={writable} />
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

function FiltersMenu({
  count,
  evalType,
  agent,
  kind,
  counts,
  onChange,
}: {
  count: number;
  counts: Record<"verdict" | "eval" | "agent" | "kind", Record<string, number>>;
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
    { key: "eval", title: "Evidence", value: evalType, options: EVALUATION_TYPES.map((t) => [t, EVIDENCE_SHORT[t]]) },
    { key: "agent", title: "Works with", value: agent, options: AGENTS.filter((a) => a !== "other").map((a) => [a, AGENT_LABELS[a]]) },
    { key: "kind", title: "Format", value: kind, options: KINDS.map((k) => [k, KIND_LABELS[k]]) },
  ];

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="library-filters"
        className={cx(
          "inline-flex h-9 items-center gap-2 rounded-md border px-3 text-[14px] transition-colors hover:border-border-strong hover:text-fg",
          count ? "border-accent/40 bg-accent/[0.06] text-fg" : "border-border text-fg-muted",
        )}
      >
        <SlidersHorizontal className="size-3.5" aria-hidden />
        Filters
        {count ? <span className="inline-flex size-5 items-center justify-center rounded-full bg-accent text-[12px] font-medium text-accent-fg tabular-nums">{count}</span> : null}
      </button>
      {open ? (
        <div
          id="library-filters"
          className="absolute left-0 top-full z-40 mt-2 grid w-[min(36rem,calc(100vw-2rem))] grid-cols-2 gap-x-6 gap-y-5 rounded-xl border border-border bg-bg p-5 shadow-[0_16px_48px_rgb(0_0_0/0.12)] md:grid-cols-3 max-md:fixed max-md:inset-x-4 max-md:top-auto max-md:w-auto"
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

function Empty({ favorites, refined, writable }: { favorites: boolean; refined: boolean; writable: boolean }) {
  return (
    <div className="border-t border-border py-20 text-center">
      <p className="text-[16px] font-medium">{favorites && !refined ? "No favorites yet" : refined ? "No skills match" : "Nothing here yet"}</p>
      <p className="mx-auto mt-1.5 max-w-sm text-[14px] leading-6 text-fg-muted">
        {favorites && !refined
          ? "Star a skill and it will show up here."
          : refined
            ? "Try a broader search, or remove a filter."
            : "Add a skill you trust to start the library."}
      </p>
      {!refined && !favorites && writable ? (
        <div className="mt-5 flex justify-center">
          <ButtonLink href="/new" size="sm" variant="primary">
            Add skill
          </ButtonLink>
        </div>
      ) : null}
    </div>
  );
}

type ChipOption = { value: string; label: string; count?: number; icon?: ReactNode; divider?: boolean };

/**
 * A toolbar chip that opens a single-choice menu. Shows its name until a value is
 * picked, then the value. Closes on choice, Escape or a click outside.
 */
function ChipMenu({
  name,
  icon,
  value,
  options,
  onChange,
  align = "left",
  clearLabel,
}: {
  name: string;
  icon: ReactNode;
  value: string | null;
  options: ChipOption[];
  onChange: (value: string | null) => void;
  align?: "left" | "right";
  /** The option that clears the choice, e.g. "All categories". Omit when a value is always set. */
  clearLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = `chip-${name.toLowerCase().replace(/\W+/g, "-")}`;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const selected = options.find((o) => o.value === value);
  const active = Boolean(clearLabel && selected);
  const all: ChipOption[] = clearLabel ? [{ value: "", label: clearLabel }, ...options] : options;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${name}: ${selected ? selected.label : clearLabel ?? ""}`}
        className={cx(
          "inline-flex h-9 items-center gap-2 rounded-md border px-3 text-[14px] transition-colors hover:border-border-strong hover:text-fg",
          active ? "border-accent/40 bg-accent/[0.06] text-fg" : "border-border text-fg-muted",
        )}
      >
        <span aria-hidden className="flex shrink-0 items-center [&_svg]:size-3.5">
          {active && selected?.icon ? selected.icon : icon}
        </span>
        <span className="max-w-48 truncate">{active || !clearLabel ? selected?.label ?? name : name}</span>
        <ChevronDown aria-hidden className={cx("size-3.5 shrink-0 text-fg-subtle transition-transform", open && "rotate-180")} />
      </button>
      {open ? (
        <div
          id={id}
          role="menu"
          aria-label={name}
          className={cx(
            "absolute top-full z-40 mt-2 w-64 rounded-xl border border-border bg-bg p-1.5 shadow-[0_16px_48px_rgb(0_0_0/0.12)]",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {all.map((o) => {
            const checked = (o.value || null) === (value || null);
            return (
              <div key={o.value || "__all"}>
                {o.divider ? <div role="separator" className="mx-2 my-1.5 border-t border-border" /> : null}
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={checked}
                  disabled={o.count === 0 && !checked}
                  onClick={() => {
                    onChange(o.value || null);
                    setOpen(false);
                  }}
                  className={cx(
                    "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[14px] transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                    checked ? "bg-bg-muted text-fg" : "text-fg-muted hover:bg-bg-subtle hover:text-fg",
                  )}
                >
                  {o.icon ? <span aria-hidden className="flex shrink-0 items-center [&_svg]:size-3.5">{o.icon}</span> : null}
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {o.count !== undefined ? <span className="text-[12px] tabular-nums text-fg-subtle">{o.count}</span> : null}
                  <Check aria-hidden className={cx("size-3.5 shrink-0 text-accent", !checked && "invisible")} />
                </button>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

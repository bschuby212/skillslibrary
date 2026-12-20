"use client";

import { LayoutGrid, Rows3, Search, SlidersHorizontal, Star, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { recommendationRank } from "@/lib/analyze";
import {
  AGENTS,
  AGENT_LABELS,
  KINDS,
  KIND_LABELS,
  RECOMMENDATIONS,
  RECOMMENDATION_LABELS,
  type Agent,
  type Kind,
  type Recommendation,
  type SkillMeta,
} from "@/lib/types";
import { FavoriteButton } from "./favorite-button";
import { EvaluationTypeLabel, FlagList, RecommendationLabel, agentList, formatDate } from "./skill-bits";
import { ButtonLink, Kbd, cx, inputClass } from "./ui";

export type LibraryItem = SkillMeta;

type Props = {
  skills: LibraryItem[];
  categories: Array<{ slug: string; name: string; description: string }>;
  writable: boolean;
};

type Sort = "recommended" | "evaluated" | "recent" | "updated" | "name";
type View = "grid" | "table";

const RECENT_DAYS = 30;

export function LibraryView({ skills, categories, writable }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const category = params.get("category");
  const filter = params.get("filter");
  const added = params.get("added");
  const source = params.get("source");
  const agent = params.get("agent") as Agent | null;
  const kind = params.get("kind") as Kind | null;
  const verdict = params.get("verdict") as Recommendation | null;
  const sort = (params.get("sort") as Sort | null) ?? "recommended";
  // "list" was the old name for the table view; keep old links working.
  const view: View = params.get("view") === "table" || params.get("view") === "list" ? "table" : "grid";

  const [query, setQuery] = useState(params.get("q") ?? "");
  const deferredQuery = useDeferredValue(query);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const show = filter === "favorites" ? "favorites" : added === "30d" ? "recent" : "";

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }
  const setParam = (key: string, value: string | null) => update({ [key]: value });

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
        setParam("q", query || null);
      }
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.slug, c])), [categories]);
  const cutoff = useMemo(() => new Date(Date.now() - RECENT_DAYS * 86_400_000).toISOString().slice(0, 10), []);

  // Everything except the category, so the category row can show live counts.
  const refined = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return skills.filter((s) => {
      if (filter === "favorites" && !s.favorite) return false;
      if (added === "30d" && s.addedAt < cutoff) return false;
      if (source && s.source.repo !== source) return false;
      if (agent && !s.agents.includes(agent)) return false;
      if (kind && s.kind !== kind) return false;
      if (verdict && s.evaluation.recommendation !== verdict) return false;
      if (!q) return true;
      const haystack = [s.name, s.description, s.summary, s.author.name, s.source.repo, ...s.tags, categoryMap.get(s.category)?.name]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return q.split(/\s+/).every((term) => haystack.includes(term));
    });
  }, [skills, deferredQuery, filter, added, source, agent, kind, verdict, cutoff, categoryMap]);

  const results = useMemo(() => {
    const list = category ? refined.filter((s) => s.category === category) : [...refined];
    return list.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "updated") return (b.repo?.skillUpdatedAt ?? b.addedAt).localeCompare(a.repo?.skillUpdatedAt ?? a.addedAt) || a.name.localeCompare(b.name);
      if (sort === "evaluated")
        return (b.evaluation.evaluatedAt ?? "").localeCompare(a.evaluation.evaluatedAt ?? "") || Number(Boolean(b.evaluation.testing?.executed)) - Number(Boolean(a.evaluation.testing?.executed)) || a.name.localeCompare(b.name);
      if (sort === "recent") return b.addedAt.localeCompare(a.addedAt) || a.name.localeCompare(b.name);
      return recommendationRank(a.evaluation.recommendation) - recommendationRank(b.evaluation.recommendation) || a.name.localeCompare(b.name);
    });
  }, [refined, category, sort]);

  const categoryCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of refined) m.set(s.category, (m.get(s.category) ?? 0) + 1);
    return m;
  }, [refined]);

  const activeFilters = [show, agent, kind, verdict].filter(Boolean).length;
  const hasRefinements = Boolean(query || activeFilters || source);
  const currentCategory = category ? categoryMap.get(category) : undefined;

  const title = currentCategory?.name ?? (filter === "favorites" ? "Favorites" : added === "30d" ? "Recently added" : "Library");
  const description =
    currentCategory?.description ??
    (filter === "favorites"
      ? "Skills you reach for most."
      : added === "30d"
        ? `Added in the last ${RECENT_DAYS} days.`
        : "Every skill here was traced to its source and evaluated before it was added.");

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-10 lg:px-10 lg:pt-12">
      <div className="flex flex-col gap-1">
        <h1 className="text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[36px]">{title}</h1>
        <p className="max-w-xl text-[14.5px] leading-relaxed text-fg-muted">{description}</p>
      </div>

      {/* Categories */}
      <nav aria-label="Categories" className="relative mt-7 border-b border-border">
        <ul className="-mb-px flex gap-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <CategoryTab active={!category} count={refined.length} onSelect={() => setParam("category", null)}>
            All
          </CategoryTab>
          {categories
            .filter((c) => (categoryCounts.get(c.slug) ?? 0) > 0 || c.slug === category)
            .map((c) => (
              <CategoryTab key={c.slug} active={category === c.slug} count={categoryCounts.get(c.slug) ?? 0} onSelect={() => setParam("category", c.slug)}>
                {c.name}
              </CategoryTab>
            ))}
        </ul>
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-bg" />
      </nav>

      {/* Toolbar */}
      <div className="mt-4 flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="flex gap-2 lg:min-w-72 lg:flex-1">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden />
            <label htmlFor="library-search" className="sr-only">
              Search skills
            </label>
            <input
              id="library-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search skills, tags, authors"
              className={cx(inputClass, "h-9 pl-8 pr-8")}
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded text-fg-subtle hover:text-fg"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            aria-controls="library-filters"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-[13px] text-fg-muted hover:border-border-strong hover:text-fg lg:hidden"
          >
            <SlidersHorizontal className="size-3.5" />
            Filters
            {activeFilters ? <span className="font-mono text-[11px] tabular-nums text-accent">{activeFilters}</span> : null}
          </button>
          <ViewToggle view={view} onChange={(v) => setParam("view", v === "grid" ? null : v)} className="lg:hidden" />
        </div>

        <div id="library-filters" className={cx("grid grid-cols-2 gap-2 sm:grid-cols-5 lg:flex", !filtersOpen && "max-lg:hidden")}>
          <Select
            label="Show"
            value={show}
            onChange={(v) => update({ filter: v === "favorites" ? "favorites" : null, added: v === "recent" ? "30d" : null })}
          >
            <option value="">All skills</option>
            <option value="favorites">Favorites</option>
            <option value="recent">Added in {RECENT_DAYS} days</option>
          </Select>
          <Select label="Verdict" value={verdict ?? ""} onChange={(v) => setParam("verdict", v || null)}>
            <option value="">Any verdict</option>
            {RECOMMENDATIONS.map((r) => (
              <option key={r} value={r}>
                {RECOMMENDATION_LABELS[r].label}
              </option>
            ))}
          </Select>
          <Select label="Agent" value={agent ?? ""} onChange={(v) => setParam("agent", v || null)}>
            <option value="">Any agent</option>
            {AGENTS.filter((a) => a !== "other").map((a) => (
              <option key={a} value={a}>
                {AGENT_LABELS[a]}
              </option>
            ))}
          </Select>
          <Select label="Type" value={kind ?? ""} onChange={(v) => setParam("kind", v || null)}>
            <option value="">Any type</option>
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {KIND_LABELS[k]}
              </option>
            ))}
          </Select>
          <Select label="Sort" value={sort} onChange={(v) => setParam("sort", v === "recommended" ? null : v)}>
            <option value="recommended">By verdict</option>
            <option value="evaluated">Recently evaluated</option>
            <option value="recent">Recently added</option>
            <option value="updated">Recently updated</option>
            <option value="name">Name</option>
          </Select>
          <ViewToggle view={view} onChange={(v) => setParam("view", v === "grid" ? null : v)} className="max-lg:hidden" />
        </div>
      </div>

      {/* Result line */}
      <div className="mt-4 flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-fg-subtle" aria-live="polite">
        <span>
          {results.length} {results.length === 1 ? "skill" : "skills"}
        </span>
        {source ? (
          <button
            type="button"
            onClick={() => setParam("source", null)}
            className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 font-mono text-[11.5px] text-fg-muted hover:border-border-strong hover:text-fg"
            aria-label={`Remove source filter ${source}`}
          >
            {source}
            <X className="size-3" />
          </button>
        ) : null}
        {hasRefinements ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              lastQ.current = "";
              update({ q: null, filter: null, added: null, agent: null, kind: null, verdict: null, source: null });
            }}
            className="font-medium text-accent hover:underline"
          >
            Clear filters
          </button>
        ) : null}
      </div>

      <div className="mt-3">
        {results.length === 0 ? (
          <EmptyState filtered={hasRefinements || Boolean(category)} writable={writable} favorites={filter === "favorites"} />
        ) : view === "table" ? (
          <TableView items={results} categoryName={(slug) => categoryMap.get(slug)?.name ?? slug} writable={writable} />
        ) : (
          <GridView items={results} categoryName={(slug) => categoryMap.get(slug)?.name ?? slug} writable={writable} />
        )}
      </div>

      <p className="mt-8 hidden text-[12px] text-fg-subtle md:block">
        Press <Kbd>/</Kbd> to jump to any skill.
      </p>
    </div>
  );
}

function CategoryTab({ active, count, onSelect, children }: { active: boolean; count: number; onSelect: () => void; children: React.ReactNode }) {
  return (
    <li className="shrink-0">
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={active}
        className={cx(
          "inline-flex h-10 items-center gap-1.5 border-b-2 text-[13.5px] transition-colors",
          active ? "border-fg text-fg" : "border-transparent text-fg-muted hover:text-fg",
        )}
      >
        {children}
        <span className="font-mono text-[11px] tabular-nums text-fg-subtle">{count}</span>
      </button>
    </li>
  );
}

function ViewToggle({ view, onChange, className }: { view: View; onChange: (v: View) => void; className?: string }) {
  return (
    <div role="radiogroup" aria-label="View" className={cx("flex h-9 shrink-0 items-center rounded-md border border-border p-0.5", className)}>
      {(["grid", "table"] as const).map((v) => {
        const Icon = v === "grid" ? LayoutGrid : Rows3;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={view === v}
            aria-label={v === "grid" ? "Cards" : "Table"}
            title={v === "grid" ? "Cards" : "Table"}
            onClick={() => onChange(v)}
            className={cx(
              "inline-flex h-full w-8 items-center justify-center rounded-[4px] transition-colors",
              view === v ? "bg-bg-muted text-fg" : "text-fg-subtle hover:text-fg",
            )}
          >
            <Icon className="size-3.5" />
          </button>
        );
      })}
    </div>
  );
}

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <label className="relative min-w-0">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cx(
          "h-9 w-full appearance-none truncate rounded-md border bg-bg pl-2.5 pr-7 text-[13px] transition-colors hover:border-border-strong hover:text-fg focus:outline-none focus-visible:outline-2 focus-visible:outline-ring lg:w-auto",
          value && label !== "Sort" ? "border-border-strong text-fg" : "border-border text-fg-muted",
        )}
      >
        {children}
      </select>
      <svg aria-hidden viewBox="0 0 12 12" className="pointer-events-none absolute right-2 top-1/2 size-3 -translate-y-1/2 text-fg-subtle">
        <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </label>
  );
}

type ViewProps = { items: LibraryItem[]; categoryName: (slug: string) => string; writable: boolean };

function GridView({ items, categoryName, writable }: ViewProps) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((s) => (
        <li
          key={s.slug}
          className="group relative flex flex-col rounded-xl border border-border bg-bg p-5 transition-[border-color,box-shadow] hover:border-border-strong hover:shadow-[0_6px_24px_-12px_rgb(0_0_0/0.12)]"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="truncate pt-0.5 text-[12.5px] text-fg-subtle">{categoryName(s.category)}</p>
            <div className="-mr-1.5 -mt-1">
              <FavoriteButton slug={s.slug} favorite={s.favorite} disabled={!writable} />
            </div>
          </div>
          <h2 className="mt-3 flex min-w-0 items-center gap-2">
            <Link href={`/skills/${s.slug}`} className="truncate text-[16px] font-semibold tracking-[-0.01em] after:absolute after:inset-0">
              {s.name}
            </Link>
            {s.kind !== "skill" ? <span className="shrink-0 font-mono text-[11px] text-fg-subtle">{KIND_LABELS[s.kind]}</span> : null}
          </h2>
          <div className="flex-1">
            <p className="mt-1.5 line-clamp-3 text-[13.5px] leading-relaxed text-fg-muted">{s.summary || s.description}</p>
            <FlagList flags={s.flags} className="mt-3" />
          </div>
          <div className="mt-5 flex items-center justify-between gap-3">
            <RecommendationLabel recommendation={s.evaluation.recommendation} />
            <EvaluationTypeLabel type={s.evaluation.type} className="truncate" />
          </div>
          <p className="mt-3 truncate border-t border-border pt-3 font-mono text-[11.5px] text-fg-subtle">
            {s.source.repo ?? s.author.name}
          </p>
        </li>
      ))}
    </ul>
  );
}

function TableView({ items, categoryName, writable }: ViewProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <div className="hidden grid-cols-[minmax(0,1fr)_10rem_9.5rem_6.5rem_2rem] items-center gap-6 border-b border-border bg-bg-subtle px-4 py-2 text-[12px] font-medium text-fg-subtle md:grid">
        <span>Skill</span>
        <span>Category</span>
        <span>Verdict</span>
        <span>Updated</span>
        <span className="sr-only">Favorite</span>
      </div>
      <ul className="divide-y divide-border">
        {items.map((s) => (
          <li key={s.slug} className="group relative grid gap-x-6 gap-y-2 px-4 py-3.5 transition-colors hover:bg-bg-subtle md:grid-cols-[minmax(0,1fr)_10rem_9.5rem_6.5rem_2rem] md:items-center">
            <div className="min-w-0 pr-8 md:pr-0">
              <div className="flex items-center gap-2.5">
                <Link href={`/skills/${s.slug}`} className="truncate text-[14px] font-medium after:absolute after:inset-0">
                  {s.name}
                </Link>
                {s.kind !== "skill" ? <span className="shrink-0 font-mono text-[11px] text-fg-subtle">{KIND_LABELS[s.kind]}</span> : null}
                <FlagList flags={s.flags} className="shrink-0" />
              </div>
              <p className="mt-0.5 line-clamp-1 text-[13px] text-fg-muted">{s.description}</p>
              <p className="mt-1 flex min-w-0 items-center gap-2 text-[11.5px] text-fg-subtle">
                <RecommendationLabel recommendation={s.evaluation.recommendation} className="shrink-0 text-[12px] md:hidden" />
                <span className="truncate font-mono">
                  {s.source.repo ?? s.author.name} · {agentList(s.agents)}
                </span>
              </p>
            </div>
            <span className="text-[13px] text-fg-muted max-md:hidden">{categoryName(s.category)}</span>
            <RecommendationLabel recommendation={s.evaluation.recommendation} className="max-md:hidden" />
            <span className="text-[12.5px] tabular-nums text-fg-subtle max-md:hidden" title="Last commit to this skill">
              {formatDate(s.repo?.skillUpdatedAt ?? s.addedAt)}
            </span>
            <div className="absolute right-2 top-2.5 flex items-center md:static">
              <FavoriteButton slug={s.slug} favorite={s.favorite} disabled={!writable} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EmptyState({ filtered, writable, favorites }: { filtered: boolean; writable: boolean; favorites: boolean }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-border px-6 py-16 text-center">
      {favorites ? <Star aria-hidden className="mb-3 size-5 text-fg-subtle" /> : null}
      <p className="text-[14.5px] font-medium">
        {favorites ? "No favorites yet" : filtered ? "No skills match" : "Nothing here yet"}
      </p>
      <p className="mt-1 max-w-sm text-[13.5px] text-fg-muted">
        {favorites
          ? "Star a skill from its card or detail page and it will show up here."
          : filtered
            ? "Try a broader search or another category, or clear the filters."
            : "This is a gap in the library. Check Discover for candidates, or add one you trust."}
      </p>
      {!filtered || favorites ? (
        <div className="mt-5 flex gap-2">
          <ButtonLink href={favorites ? "/skills" : "/discover"} size="sm">
            {favorites ? "Browse the library" : "Open Discover"}
          </ButtonLink>
          {writable && !favorites ? (
            <ButtonLink href="/new" size="sm" variant="primary">
              Add skill
            </ButtonLink>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

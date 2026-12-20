"use client";

import { LayoutGrid, List, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { AGENTS, AGENT_LABELS, KINDS, KIND_LABELS, type Agent, type Kind, type SkillMeta } from "@/lib/types";
import { FavoriteButton } from "./favorite-button";
import { recommendationRank } from "@/lib/analyze";
import { FlagList, RecommendationLabel, agentList, formatDate } from "./skill-bits";
import { PageHeader } from "./page-header";
import { ButtonLink, Kbd, cx, inputClass } from "./ui";

export type LibraryItem = SkillMeta;

type Props = {
  skills: LibraryItem[];
  categories: Array<{ slug: string; name: string; description: string }>;
  writable: boolean;
};

type Sort = "recent" | "updated" | "name" | "recommended";
type View = "list" | "grid";

const RECENT_DAYS = 30;

export function LibraryView({ skills, categories, writable }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const category = params.get("category");
  const filter = params.get("filter");
  const added = params.get("added");
  const agent = params.get("agent") as Agent | null;
  const kind = params.get("kind") as Kind | null;
  const sort = (params.get("sort") as Sort | null) ?? "recommended";
  const view = (params.get("view") as View | null) ?? "list";

  const [query, setQuery] = useState(params.get("q") ?? "");
  const deferredQuery = useDeferredValue(query);

  function setParam(key: string, value: string | null) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  // Keep ?q= in sync without pushing history on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get("q") ?? "") !== query) setParam("q", query || null);
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.slug, c])), [categories]);

  const results = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    const cutoff = new Date(Date.now() - RECENT_DAYS * 86_400_000).toISOString().slice(0, 10);

    const filtered = skills.filter((s) => {
      if (category && s.category !== category) return false;
      if (filter === "favorites" && !s.favorite) return false;
      if (added === "30d" && s.addedAt < cutoff) return false;
      if (agent && !s.agents.includes(agent)) return false;
      if (kind && s.kind !== kind) return false;
      if (!q) return true;
      const haystack = [s.name, s.description, s.summary, s.author.name, s.source.repo, ...s.tags, categoryMap.get(s.category)?.name]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return q.split(/\s+/).every((term) => haystack.includes(term));
    });

    return filtered.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "updated") return (b.repo?.skillUpdatedAt ?? b.addedAt).localeCompare(a.repo?.skillUpdatedAt ?? a.addedAt) || a.name.localeCompare(b.name);
      if (sort === "recommended")
        return recommendationRank(a.evaluation.recommendation) - recommendationRank(b.evaluation.recommendation) || a.name.localeCompare(b.name);
      return b.addedAt.localeCompare(a.addedAt) || a.name.localeCompare(b.name);
    });
  }, [skills, deferredQuery, category, filter, added, agent, kind, sort, categoryMap]);

  const heading = category
    ? categoryMap.get(category)?.name ?? category
    : filter === "favorites"
      ? "Favorites"
      : added === "30d"
        ? "Recently added"
        : "All skills";

  const description = category
    ? categoryMap.get(category)?.description
    : filter === "favorites"
      ? "Skills you reach for most."
      : added === "30d"
        ? `Added in the last ${RECENT_DAYS} days.`
        : "Every skill in the library, verified and evaluated before it was added.";

  const hasRefinements = Boolean(query || agent || kind);

  return (
    <>
    <PageHeader
      eyebrow={category ? "Category" : "Library"}
      title={heading}
      description={description}
      stats={[
        { label: "Showing", value: results.length },
        { label: "Recommended", value: results.filter((s) => s.evaluation.recommendation === "recommended" || s.evaluation.recommendation === "highly-recommended").length },
        { label: "Sources", value: new Set(results.map((s) => s.source.repo ?? s.author.name)).size },
        { label: "Latest update", value: latestUpdate(results) },
      ]}
    />
    <div className="mx-auto max-w-6xl px-4 py-6 lg:px-10 lg:py-8">
      {/* Toolbar */}
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden />
          <label htmlFor="library-search" className="sr-only">
            Filter skills
          </label>
          <input
            id="library-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name, tag, author or repository"
            className={cx(inputClass, "h-8 pl-8 pr-8")}
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear filter"
              className="absolute right-1.5 top-1/2 inline-flex size-5 -translate-y-1/2 items-center justify-center rounded text-fg-subtle hover:text-fg"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-2 sm:flex">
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
            <option value="recommended">Recommendation</option>
            <option value="recent">Recently added</option>
            <option value="updated">Recently updated</option>
            <option value="name">Name</option>
          </Select>

          <div role="radiogroup" aria-label="View" className="flex h-8 items-center rounded-md border border-border p-0.5">
            {(["list", "grid"] as const).map((v) => {
              const Icon = v === "list" ? List : LayoutGrid;
              return (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={view === v}
                  aria-label={`${v} view`}
                  onClick={() => setParam("view", v === "list" ? null : v)}
                  className={cx(
                    "inline-flex h-full w-7 items-center justify-center rounded-[4px] transition-colors",
                    view === v ? "bg-bg-muted text-fg" : "text-fg-subtle hover:text-fg",
                  )}
                >
                  <Icon className="size-3.5" />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState
          filtered={hasRefinements}
          writable={writable}
          onClear={() => {
            setQuery("");
            router.replace(pathname + (category ? `?category=${category}` : ""), { scroll: false });
          }}
        />
      ) : view === "list" ? (
        <ListView items={results} categoryName={(slug) => categoryMap.get(slug)?.name ?? slug} writable={writable} />
      ) : (
        <GridView items={results} categoryName={(slug) => categoryMap.get(slug)?.name ?? slug} writable={writable} />
      )}

      <p className="mt-6 hidden text-[12px] text-fg-subtle md:block">
        Press <Kbd>/</Kbd> to search the whole library.
      </p>
    </div>
    </>
  );
}

function latestUpdate(items: LibraryItem[]): string {
  const latest = items.map((s) => s.repo?.skillUpdatedAt ?? s.addedAt).sort().at(-1);
  if (!latest) return "—";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(`${latest}T00:00:00`));
}

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <label className="relative min-w-0">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 w-full appearance-none truncate rounded-md border border-border bg-bg pl-2.5 pr-7 text-[13px] text-fg-muted transition-colors hover:border-border-strong hover:text-fg focus:outline-none focus-visible:outline-2 focus-visible:outline-ring"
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

function ListView({ items, categoryName, writable }: ViewProps) {
  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <div className="hidden grid-cols-[minmax(0,1fr)_10rem_9.5rem_6.5rem_2rem] items-center gap-6 border-b border-border bg-bg-subtle px-4 py-2 text-[11.5px] font-medium text-fg-subtle md:grid">
        <span>Skill</span>
        <span>Category</span>
        <span>Verdict</span>
        <span>Updated</span>
        <span className="sr-only">Favorite</span>
      </div>
      <ul className="divide-y divide-border">
        {items.map((s) => (
          <li key={s.slug} className="group relative grid gap-x-6 gap-y-2 px-4 py-3.5 transition-colors hover:bg-bg-subtle md:grid-cols-[minmax(0,1fr)_10rem_9.5rem_6.5rem_2rem] md:items-center">
            <div className="min-w-0">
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

function GridView({ items, categoryName, writable }: ViewProps) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((s) => (
        <li key={s.slug} className="group relative flex flex-col rounded-lg border border-border p-4 transition-colors hover:border-border-strong hover:bg-bg-subtle">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[11.5px] text-fg-subtle">{categoryName(s.category)}</p>
              <Link href={`/skills/${s.slug}`} className="mt-1 block truncate text-[14.5px] font-medium after:absolute after:inset-0">
                {s.name}
              </Link>
            </div>
            <div className="-mr-1.5 -mt-1">
              <FavoriteButton slug={s.slug} favorite={s.favorite} disabled={!writable} />
            </div>
          </div>
          <p className="mt-2 line-clamp-3 flex-1 text-[13px] leading-relaxed text-fg-muted">{s.description}</p>
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3">
            <span className="truncate font-mono text-[11.5px] text-fg-subtle">{s.source.repo ?? s.author.name}</span>
            <RecommendationLabel recommendation={s.evaluation.recommendation} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function EmptyState({ filtered, writable, onClear }: { filtered: boolean; writable: boolean; onClear: () => void }) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-16 text-center">
      <p className="text-[14px] font-medium">{filtered ? "No skills match these filters" : "Nothing here yet"}</p>
      <p className="mt-1 max-w-sm text-[13px] text-fg-muted">
        {filtered
          ? "Try a broader search, or clear the filters."
          : "This category is a gap in the library. Check Discover for candidates, or add one you trust."}
      </p>
      <div className="mt-5 flex gap-2">
        {filtered ? (
          <button type="button" onClick={onClear} className="text-[13px] font-medium text-accent hover:underline">
            Clear filters
          </button>
        ) : (
          <>
            <ButtonLink href="/discover" size="sm">
              Open Discover
            </ButtonLink>
            {writable ? (
              <ButtonLink href="/new" size="sm" variant="primary">
                Add skill
              </ButtonLink>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

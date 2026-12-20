import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DiscoveryActions } from "@/components/discovery-actions";
import { RiskLabel } from "@/components/skill-bits";
import { getCategories, isWritable, listDiscovery, listSkills } from "@/lib/store";
import type { DiscoveryEntry } from "@/lib/types";

export const metadata: Metadata = { title: "Discover" };

export default async function DiscoverPage() {
  const [entries, library, categories] = await Promise.all([listDiscovery(), listSkills(), getCategories()]);
  const writable = isWritable();
  const names = new Map(library.map((s) => [s.slug, s.name]));
  const categoryName = new Map(categories.map((c) => [c.slug, c.name]));

  // A candidate overlaps when it names, or is named by, a skill already in the library.
  const overlapsOf = (e: DiscoveryEntry) =>
    [...new Set([...e.alternatives.filter((a) => names.has(a)), ...library.filter((s) => s.alternatives.includes(e.slug)).map((s) => s.slug)])];

  const gap = entries.filter((e) => overlapsOf(e).length === 0);
  const overlap = entries.filter((e) => overlapsOf(e).length > 0);
  const concerns = entries.filter((e) => e.security.risk !== "low" || e.license.spdx === "UNKNOWN").length;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-12 lg:px-10 lg:pt-16">
      <h1 className="text-[32px] font-semibold leading-10 tracking-[-0.03em]">Discover</h1>
      <p className="mt-3 max-w-2xl text-[16px] leading-7 text-fg-muted">
        Skills found during research and verified at their source, but not yet evaluated. Nothing here has been tested or
        rated. Add the promising ones to the library to evaluate them; dismiss the rest.
      </p>

      {entries.length === 0 ? (
        <div className="mt-12 border-t border-border py-20 text-center">
          <p className="text-[16px] font-medium">Nothing waiting for review</p>
          <p className="mx-auto mt-1.5 max-w-sm text-[14px] leading-6 text-fg-muted">
            Add candidates as JSON files in <code className="font-mono text-[12px]">discovery/</code>, or ask your agent to research a category.
          </p>
        </div>
      ) : (
        <>
          <dl className="mt-10 grid max-w-2xl grid-cols-3 gap-6 border-y border-border py-5">
            <Stat label="Candidates" value={entries.length} />
            <Stat label="Fills a gap" value={gap.length} />
            <Stat label="Flagged" value={concerns} hint="Security review or no license" />
          </dl>

          <Group
            title="Fills a gap"
            description="Nothing in the library does this yet."
            entries={gap}
            overlapsOf={overlapsOf}
            names={names}
            categoryName={categoryName}
            writable={writable}
          />
          <Group
            title="Overlaps with the library"
            description="Compare against what you already have before adding. Keep it only if it does something better."
            entries={overlap}
            overlapsOf={overlapsOf}
            names={names}
            categoryName={categoryName}
            writable={writable}
          />
        </>
      )}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div>
      <dt className="text-[12px] text-fg-subtle">{label}</dt>
      <dd className="mt-1 text-[24px] font-semibold leading-8 tracking-[-0.02em] tabular-nums">{value}</dd>
      {hint ? <dd className="mt-1 text-[12px] leading-5 text-fg-subtle">{hint}</dd> : null}
    </div>
  );
}

function Group({
  title,
  description,
  entries,
  overlapsOf,
  names,
  categoryName,
  writable,
}: {
  title: string;
  description: string;
  entries: DiscoveryEntry[];
  overlapsOf: (e: DiscoveryEntry) => string[];
  names: Map<string, string>;
  categoryName: Map<string, string>;
  writable: boolean;
}) {
  if (!entries.length) return null;
  const id = title.toLowerCase().replace(/\s+/g, "-");
  return (
    <section aria-labelledby={id} className="mt-16">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={id} className="text-[20px] font-semibold leading-7 tracking-[-0.02em]">
          {title}
        </h2>
        <span className="text-[14px] text-fg-subtle tabular-nums">{entries.length}</span>
      </div>
      <p className="mt-1 text-[14px] text-fg-muted">{description}</p>

      <div aria-hidden className="mt-6 hidden gap-x-10 border-b border-border pb-3 text-[12px] text-fg-subtle lg:grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_9.5rem]">
        <span>Candidate</span>
        <span>Review status</span>
        <span />
      </div>
      <ul className="max-lg:mt-4 max-lg:border-t max-lg:border-border">
        {entries.map((e) => {
          const overlaps = overlapsOf(e);
          return (
            <li key={e.slug} className="grid gap-x-10 gap-y-5 border-b border-border py-7 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_9.5rem]">
              <div className="min-w-0">
                <h3 className="text-[16px] font-semibold leading-6 tracking-[-0.01em]">{e.name}</h3>
                <p className="text-[14px] leading-6 text-fg-subtle">
                  {e.author.name} · {categoryName.get(e.category) ?? e.category}
                </p>
                <p className="mt-3 text-[14px] leading-6 text-fg-muted">{e.summary || e.description}</p>
                <p className="mt-3 text-[14px] leading-6 text-fg">
                  <span className="font-medium">Why it may matter: </span>
                  {e.rationale}
                </p>
              </div>

              <div className="min-w-0 space-y-2.5 text-[14px]">
                <p className="flex items-center gap-2 font-medium">
                  <span aria-hidden className="inline-block size-[7px] rounded-full border border-fg-subtle" />
                  Not yet evaluated
                </p>
                {e.source.url ? (
                  <p>
                    <a href={e.source.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-fg-muted hover:text-fg hover:underline">
                      {e.source.repo ?? "Source"}
                      <ArrowUpRight className="size-3 shrink-0" aria-hidden />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </p>
                ) : null}
                {e.discoveredVia ? <p className="text-[12px] text-fg-subtle">{e.discoveredVia}</p> : null}
                {e.security.risk !== "low" || e.license.spdx === "UNKNOWN" || overlaps.length ? (
                  <ul className="space-y-1.5 pt-1">
                    {e.security.risk !== "low" ? (
                      <li>
                        <RiskLabel risk={e.security.risk} />
                        {e.security.notes[0] ? <span className="block pl-3.5 text-[12px] leading-5 text-fg-subtle">{e.security.notes[0]}</span> : null}
                      </li>
                    ) : null}
                    {e.license.spdx === "UNKNOWN" ? <li className="text-fg-muted">No license declared, so it can’t be mirrored</li> : null}
                    {overlaps.length ? (
                      <li className="text-fg-muted">
                        Compare with{" "}
                        {overlaps.map((slug, i) => (
                          <span key={slug}>
                            {i ? ", " : ""}
                            <Link href={`/skills/${slug}`} className="text-fg underline decoration-fg/30 underline-offset-2 hover:decoration-fg">
                              {names.get(slug) ?? slug}
                            </Link>
                          </span>
                        ))}
                      </li>
                    ) : null}
                  </ul>
                ) : null}
              </div>

              <DiscoveryActions slug={e.slug} name={e.name} writable={writable} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

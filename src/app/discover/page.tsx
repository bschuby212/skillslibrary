import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import { DiscoveryActions } from "@/components/discovery-actions";
import { PageHeader } from "@/components/page-header";
import { EvaluationTypeLabel, FlagList, RecommendationLabel, RiskLabel, agentList, formatDate } from "@/components/skill-bits";
import { getCategories, isWritable, listDiscovery } from "@/lib/store";
import { KIND_LABELS } from "@/lib/types";

export const metadata: Metadata = { title: "Discover" };

export default async function DiscoverPage() {
  const [entries, categories] = await Promise.all([listDiscovery(), getCategories()]);
  const categoryName = new Map(categories.map((c) => [c.slug, c.name]));
  const writable = isWritable();

  return (
    <>
    <PageHeader
      eyebrow="Review queue"
      title="Discover"
      description="Candidates found while researching, verified at the source but not yet evaluated. Each one says why it might earn a place."
      stats={[
        { label: "Waiting", value: entries.length },
        { label: "Sources", value: new Set(entries.map((e) => e.source.repo ?? e.author.name)).size },
      ]}
    />
    <div className="mx-auto max-w-6xl px-4 py-8 lg:px-10">

      {entries.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border px-6 py-16 text-center">
          <p className="text-[14px] font-medium">Inbox zero</p>
          <p className="mt-1 text-[13px] text-fg-muted">
            Add candidates as JSON files in <code className="font-mono text-[12.5px]">discovery/</code>, or ask your agent to research a category.
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {entries.map((entry) => (
            <li key={entry.slug} className="rounded-lg border border-border">
              <div className="p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="font-mono text-[11.5px] text-fg-subtle">
                    {categoryName.get(entry.category) ?? entry.category} · {KIND_LABELS[entry.kind]}
                  </p>
                  <p className="font-mono text-[11.5px] text-fg-subtle">Found {formatDate(entry.discoveredAt)}{entry.discoveredVia ? ` via ${entry.discoveredVia}` : ""}</p>
                </div>
                <h2 className="mt-1.5 text-[16px] font-semibold tracking-tight">{entry.name}</h2>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-fg-muted">{entry.description}</p>

                <div className="mt-4 border-l-2 border-accent/60 pl-4">
                  <p className="text-[11.5px] font-medium uppercase tracking-[0.08em] text-fg-subtle">Why it fits your workflow</p>
                  <p className="mt-1 text-[13.5px] leading-relaxed">{entry.rationale}</p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] text-fg-muted">
                  <RecommendationLabel recommendation={entry.evaluation.recommendation} />
                  <EvaluationTypeLabel type={entry.evaluation.type} />
                  <RiskLabel risk={entry.security.risk} />
                  <span>{agentList(entry.agents)}</span>
                  <span>{entry.license.spdx === "UNKNOWN" ? "No license" : entry.license.spdx}</span>
                  <FlagList flags={entry.flags} />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-bg-subtle px-5 py-2.5">
                {entry.source.url ? (
                  <a href={entry.source.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-mono text-[12px] text-fg-muted hover:text-fg">
                    {entry.source.repo ?? entry.source.url}
                    <ArrowUpRight className="size-3" />
                  </a>
                ) : (
                  <span />
                )}
                <DiscoveryActions slug={entry.slug} writable={writable} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
    </>
  );
}

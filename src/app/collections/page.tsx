import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { RecommendationLabel } from "@/components/skill-bits";
import { getCuration, listSkills } from "@/lib/store";

export const metadata: Metadata = { title: "Collections" };

export default async function CollectionsPage() {
  const [skills, curation] = await Promise.all([listSkills(), getCuration()]);
  const bySlug = new Map(skills.map((s) => [s.slug, s]));
  const collections = curation.collections
    .map((c) => ({ ...c, items: c.items.flatMap((i) => (bySlug.has(i.skill) ? [{ ...i, skill: bySlug.get(i.skill)! }] : [])) }))
    .filter((c) => c.items.length);

  return (
    <>
      <PageHeader
        title="Collections"
        description="Toolkits organised around a way of working. Each pick is in the library on its own merits; the note says what it does in the set."
      />
      <div className="mx-auto max-w-6xl px-4 py-10 lg:px-10 lg:py-12">
        {collections.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-6 py-14 text-center text-[14px] text-fg-muted">
            No collections yet. Collections live in <code className="font-mono text-[13px]">data/collections.json</code>.
          </p>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {collections.map((c) => (
              <li key={c.slug} className="group relative grid gap-4 py-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-12">
                <div>
                  <h2 className="text-[20px] font-semibold tracking-[-0.02em]">
                    <Link href={`/collections/${c.slug}`} className="after:absolute after:inset-0 group-hover:text-accent">
                      {c.name}
                    </Link>
                  </h2>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-fg-muted">{c.description}</p>
                  <p className="mt-3 text-[12.5px] text-fg-subtle">{c.items.length} skills</p>
                </div>
                <ol className="grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
                  {c.items.map(({ skill }) => (
                    <li key={skill.slug} className="flex min-w-0 items-center justify-between gap-3 text-[13.5px]">
                      <span className="truncate font-mono text-[12.5px] text-fg">{skill.name}</span>
                      <RecommendationLabel recommendation={skill.evaluation.recommendation} className="shrink-0" />
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

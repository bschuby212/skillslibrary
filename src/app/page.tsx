import { toListMeta } from "@/lib/list-item";
import { ArrowRight, Minus, Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { HeroSearch } from "@/components/hero-search";
import { HeroShader } from "@/components/hero-shader";
import { LibraryView, type LibraryItem } from "@/components/library-view";
import { VerdictChip } from "@/components/skill-bits";
import { libraryScores } from "@/lib/score";
import { getCategories, getCuration, isWritable, listSkills } from "@/lib/store";
import { EVALUATION_LABELS } from "@/lib/types";

export default async function HomePage() {
  const [skills, categories, curation] = await Promise.all([listSkills(), getCategories(), getCuration()]);
  const scores = libraryScores(skills);
  const items: LibraryItem[] = skills.map((s) => ({ ...toListMeta(s), score: scores.get(s.slug) ?? null }));
  const bySlug = new Map(items.map((s) => [s.slug, s]));

  const featured = curation.featured
    .map((f) => {
      const members = f.skills.map((slug) => bySlug.get(slug)).filter((s): s is LibraryItem => Boolean(s));
      if (!members.length) return null;
      // The lead is the strongest-rated member; its findings explain why the feature matters.
      const lead = [...members].sort((a, b) => (b.score ?? -1) - (a.score ?? -1))[0]!;
      const href = members.length === 1 ? `/skills/${members[0]!.slug}` : `/skills?source=${encodeURIComponent(f.source ?? "")}`;
      return { ...f, members, lead, href };
    })
    .filter((f): f is NonNullable<typeof f> => Boolean(f));

  return (
    <>
      <section className="mx-auto max-w-6xl px-3 pt-3 sm:px-4 sm:pt-6 lg:px-10">
        <div className="relative isolate overflow-hidden rounded-[20px] bg-[#0b0920] text-white">
          <HeroShader className="absolute inset-0 -z-10 size-full" />
          {/* Heading, copy and search are one block, centred vertically in the hero. */}
          <div className="flex min-h-[34rem] items-center px-6 py-16 sm:min-h-[36rem] sm:px-12 lg:min-h-[38rem] lg:px-16">
            <div className="w-full max-w-[43rem]">
              <h1 className="text-[40px] font-semibold leading-[1] tracking-[-0.045em] sm:text-[56px] lg:text-[64px]">
                <span className="block">Better skills.</span>
                <span className="block">Better outcomes.</span>
              </h1>
              <p className="mt-6 text-[16px] leading-7 text-white/80 text-pretty sm:text-[20px] sm:leading-8">
                A curated library of agent skills for designers and developers. Every skill is traced to its source, checked
                for safety, and given an honest verdict on whether it is worth installing.
              </p>
              <HeroSearch count={items.length} />
            </div>
          </div>
        </div>
      </section>

      {featured.length ? (
        <section aria-labelledby="featured" className="mx-auto max-w-6xl px-4 pb-20 pt-16 lg:px-10 lg:pb-24 lg:pt-20">
          <div className="flex items-baseline justify-between gap-6">
            <h2 id="featured" className="text-[24px] font-semibold leading-8 tracking-[-0.03em]">
              Featured
            </h2>
            <Link href="#library" className="group inline-flex items-center gap-1.5 text-[14px] font-medium text-accent">
              Browse all {items.length}
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </div>

          <ul className="mt-8 grid gap-4 md:grid-cols-2">
            {featured.map((f) => {
              const e = f.lead.evaluation;
              const bundle = f.members.length > 1;
              return (
                <li
                  key={f.title}
                  className="group relative flex flex-col rounded-2xl hover:z-20 bg-[color-mix(in_oklch,var(--accent)_4%,var(--bg))] p-6 transition-colors hover:bg-[color-mix(in_oklch,var(--accent)_7%,var(--bg))] sm:p-8 dark:bg-bg-subtle dark:hover:bg-bg-muted"
                >
                  <div className="flex items-start justify-between gap-6">
                    <div className="min-w-0">
                      <h3 className="text-[24px] font-semibold leading-8 tracking-[-0.03em]">
                        <Link href={f.href} className="after:absolute after:inset-0 after:rounded-2xl">
                          {f.title}
                        </Link>
                      </h3>
                      <p className="mt-0.5 text-[14px] text-fg-muted">
                        {f.author}
                        {bundle ? <> · {f.members.length} skills</> : null}
                      </p>
                    </div>
                    <ArrowRight aria-hidden className="mt-2 size-4 shrink-0 text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                  </div>
                  <p className="mt-4 text-[16px] leading-7 text-fg">{f.tagline}</p>

                  <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-fg/[0.07] pt-5">
                    <VerdictChip skill={f.lead} score={f.lead.score} className="relative z-10" />
                    <span className="text-[12px] text-fg-subtle">{EVALUATION_LABELS[e.type].label}</span>
                  </div>
                  {bundle ? <p className="mt-2 text-[12px] text-fg-subtle">Findings for {f.lead.name}, the bundle’s best-rated skill</p> : null}

                  <ul className="mt-4 space-y-2 text-[14px] leading-6">
                    {e.pros[0] ? (
                      <li className="flex gap-2.5 text-fg">
                        <Plus aria-hidden className="mt-[5px] size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={2.5} />
                        <span>
                          <span className="sr-only">Strength: </span>
                          {e.pros[0].text}
                        </span>
                      </li>
                    ) : null}
                    {e.cons[0] ? (
                      <li className="flex gap-2.5 text-fg">
                        <Minus aria-hidden className="mt-[5px] size-3.5 shrink-0 text-red-600 dark:text-red-400" strokeWidth={2.5} />
                        <span>
                          <span className="sr-only">Limitation: </span>
                          {e.cons[0].text}
                        </span>
                      </li>
                    ) : null}
                  </ul>

                  {bundle ? (
                    <p className="mt-auto pt-5 text-[12px] leading-5 text-fg-subtle">Includes {f.members.map((m) => m.name).join(", ")}</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <Suspense>
        <LibraryView
          skills={items}
          categories={categories.map(({ slug, name, description }) => ({ slug, name, description }))}
          collections={curation.collections}
          writable={isWritable()}
          embedded
          pageSize={10}
        />
      </Suspense>
    </>
  );
}

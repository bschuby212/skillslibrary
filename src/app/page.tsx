import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import { HeroShader } from "@/components/hero-shader";
import { EvaluationTypeLabel, RecommendationLabel } from "@/components/skill-bits";
import { buttonClass } from "@/components/ui";
import { recommendationRank } from "@/lib/analyze";
import { getCategories, getCuration, listSkills } from "@/lib/store";
import type { SkillMeta } from "@/lib/types";

export default async function HomePage() {
  const [skills, categories, curation] = await Promise.all([listSkills(), getCategories(), getCuration()]);
  const bySlug = new Map(skills.map((s) => [s.slug, s]));

  const featured = curation.featured
    .map((f) => ({ ...f, resolved: f.skills.map((slug) => bySlug.get(slug)).filter((s): s is NonNullable<typeof s> => Boolean(s)) }))
    .filter((f) => f.resolved.length > 0);

  const collections = curation.collections
    .map((c) => ({ ...c, resolved: c.items.map((i) => bySlug.get(i.skill)).filter((s): s is NonNullable<typeof s> => Boolean(s)) }))
    .filter((c) => c.resolved.length > 0);

  const recentlyEvaluated = skills
    .filter((s) => s.evaluation.evaluatedAt && s.evaluation.type !== "none")
    .sort(
      (a, b) =>
        (b.evaluation.evaluatedAt ?? "").localeCompare(a.evaluation.evaluatedAt ?? "") ||
        Number(b.evaluation.testing?.executed ?? false) - Number(a.evaluation.testing?.executed ?? false) ||
        recommendationRank(a.evaluation.recommendation) - recommendationRank(b.evaluation.recommendation) ||
        b.addedAt.localeCompare(a.addedAt),
    )
    .slice(0, 6);

  const counts = new Map<string, number>();
  for (const s of skills) counts.set(s.category, (counts.get(s.category) ?? 0) + 1);

  return (
    <>
      {/* 01 — Hero */}
      <section className="mx-auto max-w-6xl px-3 pt-3 sm:px-4 sm:pt-6 lg:px-10">
        <div className="relative isolate overflow-hidden rounded-[20px] bg-[#0b0920] text-white">
          <HeroShader className="absolute inset-0 -z-10 size-full" />
          <div className="px-6 pb-10 pt-16 sm:px-12 sm:pb-14 sm:pt-28 lg:px-16 lg:pt-32">
            <h1 className="text-[40px] font-semibold leading-[0.98] tracking-[-0.045em] sm:text-[64px] lg:text-[76px]">
              <span className="block">Better skills.</span>
              <span className="block">Better outcomes.</span>
            </h1>
            <p className="mt-6 max-w-[34rem] text-[17px] leading-[1.55] text-white/75 text-pretty sm:text-[19px]">
              A curated library of agent skills for designers and developers. Every skill is traced to its source, checked
              for safety, and given an honest verdict on whether it is worth installing.
            </p>

            <form action="/skills" role="search" className="mt-9 max-w-[34rem]">
              <label htmlFor="hero-search" className="sr-only">
                Search skills
              </label>
              <div className="relative">
                <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-neutral-500" />
                <input
                  id="hero-search"
                  name="q"
                  type="search"
                  autoComplete="off"
                  placeholder="Search skills, e.g. motion or Figma" enterKeyHint="search"
                  className="h-12 w-full rounded-xl border border-white/10 bg-white pl-10 pr-3 text-[15px] text-neutral-900 shadow-[0_8px_30px_-12px_rgb(0_0_0/0.5)] placeholder:text-neutral-500 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                />
              </div>
            </form>

            <p className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-[13px] text-white/65">
              <span>Try</span>
              {[
                ["Design review", "/skills?q=design-review"],
                ["Motion", "/skills?category=motion"],
                ["Accessibility", "/skills?q=accessibility"],
                ["Security", "/skills?category=security"],
              ].map(([label, href]) => (
                <Link key={href} href={href!} className="text-white/90 underline decoration-white/30 underline-offset-4 hover:decoration-white">
                  {label}
                </Link>
              ))}
            </p>
          </div>
        </div>
      </section>

      {/* 02 — Featured */}
      {featured.length ? (
        <section aria-labelledby="featured" className="mx-auto max-w-6xl px-4 pt-20 sm:pt-24 lg:px-10">
          <SectionIntro id="featured" title="Featured" description="The skills we would install first. Each verdict links to its evidence." />
          <ol className="mt-8 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((f, i) => {
              const single = f.resolved.length === 1 ? f.resolved[0] : undefined;
              const href = single ? `/skills/${single.slug}` : `/skills?source=${encodeURIComponent(f.source ?? "")}`;
              const recommended = f.resolved.filter((s) => recommendationRank(s.evaluation.recommendation) <= 1).length;
              return (
                <li
                  key={f.title}
                  className="group relative flex flex-col lg:min-h-64 bg-bg p-6 transition-colors hover:bg-bg-subtle sm:p-7"
                >
                  <span className="font-mono text-[12px] tabular-nums text-brand">{String(i + 1).padStart(2, "0")}</span>
                  <h3 className="mt-6 text-[22px] font-semibold leading-tight tracking-[-0.02em]">
                    <Link href={href} className="after:absolute after:inset-0 ">
                      {f.title}
                    </Link>
                  </h3>
                  <p className="mt-1 text-[13px] text-fg-subtle">{f.author}</p>
                  <p className="mt-4 flex-1 text-[15px] leading-relaxed text-fg-muted">{f.tagline}</p>
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12.5px]">
                    {single ? (
                      <>
                        <RecommendationLabel recommendation={single.evaluation.recommendation} />
                        <EvaluationTypeLabel type={single.evaluation.type} />
                      </>
                    ) : (
                      <>
                        <span className="text-fg">{f.resolved.length} skills</span>
                        <span className="font-mono text-[11.5px] text-fg-subtle">{recommended} recommended</span>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}

      {/* 03 — Collections */}
      {collections.length ? (
        <section aria-labelledby="collections" className="mt-20 border-y border-border bg-bg-subtle sm:mt-24">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20 lg:px-10">
            <SectionIntro
              id="collections"
              title="Collections"
              description="Toolkits for a way of working, not a technical category. Each pick says what it is for."
              link={{ href: "/collections", label: "All collections" }}
            />
            <ul className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {collections.map((c, i) => (
                <li
                  key={c.slug}
                  className="group relative flex flex-col rounded-xl border border-border bg-bg p-6 transition-colors hover:border-border-strong"
                >
                  <Slabs index={i} />
                  <h3 className="mt-8 text-[18px] font-semibold leading-snug tracking-[-0.015em]">
                    <Link href={`/collections/${c.slug}`} className="after:absolute after:inset-0">
                      {c.name}
                    </Link>
                  </h3>
                  <p className="mt-2 flex-1 text-[14px] leading-relaxed text-fg-muted">{c.description}</p>
                  <p className="mt-6 line-clamp-2 font-mono text-[11.5px] leading-relaxed text-fg-subtle">
                    {c.resolved.length} skills · {c.resolved.map((s) => s.name).join(", ")}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* 04 — Recently evaluated */}
      {recentlyEvaluated.length ? (
        <section aria-labelledby="recent" className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:py-24 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-16 lg:px-10">
          <div>
            <h2 id="recent" className="text-[26px] font-semibold tracking-[-0.025em]">
              Recently evaluated
            </h2>
            <p className="mt-3 text-[14.5px] leading-relaxed text-fg-muted">
              What the latest reviews found. Hands-on tests are labelled as such; everything else is an instruction-level reading.
            </p>
            <Link href="/skills?sort=evaluated" className="mt-5 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-accent hover:underline">
              See all evaluations <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <ul className="divide-y divide-border border-y border-border">
            {recentlyEvaluated.map((s) => (
              <Finding key={s.slug} skill={s} />
            ))}
          </ul>
        </section>
      ) : null}

      {/* 05 — Browse */}
      <section aria-labelledby="browse" className="border-t border-border">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20 lg:px-10">
          <SectionIntro
            id="browse"
            title="Browse the library"
            description="Search, filter and compare everything, in cards or a compact table."
            link={{ href: "/skills", label: `Open the library (${skills.length})` }}
          />
          <ul className="mt-8 grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((c) => {
              const n = counts.get(c.slug) ?? 0;
              return (
                <li key={c.slug} className="border-b border-border">
                  <Link href={`/skills?category=${c.slug}`} className="group flex h-12 items-center justify-between gap-3 text-[14.5px]">
                    <span className={n ? "text-fg group-hover:text-accent" : "text-fg-subtle"}>{c.name}</span>
                    <span className="font-mono text-[12px] tabular-nums text-fg-subtle">{n}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </>
  );
}

function SectionIntro({ id, title, description, link }: { id: string; title: string; description: string; link?: { href: string; label: string } }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 id={id} className="text-[26px] font-semibold tracking-[-0.025em]">
          {title}
        </h2>
        <p className="mt-2 max-w-lg text-[14.5px] leading-relaxed text-fg-muted">{description}</p>
      </div>
      {link ? (
        <Link href={link.href} className="inline-flex shrink-0 items-center gap-1.5 text-[13.5px] font-medium text-accent hover:underline">
          {link.label} <ArrowRight className="size-3.5" />
        </Link>
      ) : null}
    </div>
  );
}

function Finding({ skill: s }: { skill: SkillMeta }) {
  const tested = s.evaluation.testing?.executed;
  const finding = tested ? s.evaluation.testing?.scenarios[0] : s.evaluation.pros[0]?.text;
  const caveat = s.evaluation.cons[0]?.text;
  return (
    <li className="group relative grid gap-2 py-5 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] sm:gap-8">
      <div className="min-w-0">
        <Link href={`/skills/${s.slug}`} className="text-[15px] font-medium after:absolute after:inset-0 group-hover:text-accent">
          {s.name}
        </Link>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <RecommendationLabel recommendation={s.evaluation.recommendation} />
          <EvaluationTypeLabel type={s.evaluation.type} />
        </div>
      </div>
      <dl className="space-y-1.5 text-[13.5px] leading-relaxed">
        {finding ? (
          <div className="flex gap-2">
            <dt className="w-[4.5rem] shrink-0 text-fg-subtle">{tested ? "Test" : "Strength"}</dt>
            <dd className="line-clamp-2 text-fg">{finding}</dd>
          </div>
        ) : null}
        {caveat ? (
          <div className="flex gap-2">
            <dt className="w-[4.5rem] shrink-0 text-fg-subtle">Caveat</dt>
            <dd className="line-clamp-2 text-fg-muted">{caveat}</dd>
          </div>
        ) : null}
      </dl>
    </li>
  );
}

/** Three stepped slabs from the mark; the lit slab rotates per collection for quiet variety. */
function Slabs({ index }: { index: number }) {
  const lit = index % 3;
  return (
    <svg aria-hidden viewBox="0 0 44 28" className="h-7 w-11">
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          d={`M${i * 14} ${10 - i * 4} L${i * 14 + 10} ${6 - i * 4} L${i * 14 + 10} ${26 - i * 4} L${i * 14} ${28 - i * 2} Z`}
          className={i === lit ? "fill-brand" : "fill-border-strong"}
        />
      ))}
    </svg>
  );
}

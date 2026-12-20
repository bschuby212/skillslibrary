import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { FavoriteButton } from "@/components/favorite-button";
import { PageHeader } from "@/components/page-header";
import { EvaluationTypeLabel, RecommendationLabel, agentList } from "@/components/skill-bits";
import { getCuration, isWritable, listSkills } from "@/lib/store";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const collection = (await getCuration()).collections.find((c) => c.slug === slug);
  return { title: collection?.name ?? "Collection not found", description: collection?.description };
}

export default async function CollectionPage({ params }: Props) {
  const { slug } = await params;
  const [skills, curation] = await Promise.all([listSkills(), getCuration()]);
  const collection = curation.collections.find((c) => c.slug === slug);
  if (!collection) notFound();

  const bySlug = new Map(skills.map((s) => [s.slug, s]));
  const items = collection.items.flatMap((i) => {
    const skill = bySlug.get(i.skill);
    return skill ? [{ note: i.note, skill }] : [];
  });
  const missing = collection.items.length - items.length;
  const writable = isWritable();

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/collections" className="inline-flex items-center gap-1.5 hover:text-fg">
            <ArrowLeft className="size-3.5" /> Collections
          </Link>
        }
        title={collection.name}
        description={collection.description}
      />
      <div className="mx-auto max-w-6xl px-4 py-10 lg:px-10 lg:py-12">
        <ol className="divide-y divide-border border-y border-border">
          {items.map(({ skill, note }, i) => (
            <li key={skill.slug} className="group relative grid gap-3 py-6 sm:grid-cols-[3rem_minmax(0,1fr)_auto] sm:items-start sm:gap-6">
              <span className="font-mono text-[12px] tabular-nums text-fg-subtle sm:pt-1">{String(i + 1).padStart(2, "0")}</span>
              <div className="min-w-0">
                <h2 className="text-[17px] font-semibold tracking-[-0.01em]">
                  <Link href={`/skills/${skill.slug}`} className="after:absolute after:inset-0 group-hover:text-accent">
                    {skill.name}
                  </Link>
                </h2>
                {note ? <p className="mt-1 text-[15px] text-fg">{note}</p> : null}
                <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-relaxed text-fg-muted">{skill.evaluation.rationale || skill.description}</p>
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <RecommendationLabel recommendation={skill.evaluation.recommendation} />
                  <EvaluationTypeLabel type={skill.evaluation.type} />
                  <span className="font-mono text-[11.5px] text-fg-subtle">{skill.author.name} · {agentList(skill.agents)}</span>
                </p>
              </div>
              <div className="absolute right-0 top-5 sm:static">
                <FavoriteButton slug={skill.slug} favorite={skill.favorite} disabled={!writable} />
              </div>
            </li>
          ))}
        </ol>
        {missing > 0 ? (
          <p className="mt-4 text-[12.5px] text-fg-subtle">
            {missing === 1 ? "One skill in this collection is" : `${missing} skills in this collection are`} no longer in the library and{" "}
            {missing === 1 ? "is" : "are"} hidden.
          </p>
        ) : null}
      </div>
    </>
  );
}

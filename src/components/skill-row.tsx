import { Minus, Plus } from "lucide-react";
import Link from "next/link";
import { AGENT_LABELS, EVALUATION_LABELS, type SkillMeta } from "@/lib/types";
import { FavoriteButton } from "./favorite-button";
import { RatingMeter, RecommendationLabel } from "./skill-bits";
import { cx } from "./ui";

export type RowSkill = SkillMeta;
export type RowVariant = "detailed" | "compact";

/** First sentence of the human-written summary; raw SKILL.md descriptions are a fallback only. */
export function plainSummary(s: Pick<SkillMeta, "summary" | "description">): string {
  const text = s.summary || s.description;
  const match = text.match(/^.+?[.!?](?=\s|$)/);
  return (match ? match[0] : text).trim();
}

/**
 * Column grid shared by the header and every row, so verdicts, ratings and
 * trade-offs line up vertically and skills can be compared down the list.
 */
export const ROW_GRID = "lg:grid-cols-[minmax(0,1.1fr)_12.5rem_minmax(0,1fr)_2.25rem]";
const COMPACT_GRID = "sm:grid-cols-[minmax(0,1fr)_11rem_7.5rem_2.25rem]";

export function SkillRowHeader({ variant }: { variant: RowVariant }) {
  if (variant === "compact") {
    return (
      <div aria-hidden className={cx("hidden gap-x-8 border-b border-border pb-3 text-[12px] text-fg-subtle sm:grid", COMPACT_GRID)}>
        <span>Skill</span>
        <span>Verdict</span>
        <span>Ratings</span>
        <span />
      </div>
    );
  }
  return (
    <div aria-hidden className={cx("hidden gap-x-10 border-b border-border pb-3 text-[12px] text-fg-subtle lg:grid", ROW_GRID)}>
      <span>Skill</span>
      <span>Evaluation</span>
      <span>Strength and limitation</span>
      <span />
    </div>
  );
}

type Props = {
  skill: RowSkill;
  category?: string;
  /** A curator's note (e.g. why it's in a collection) replaces the summary. */
  note?: string;
  writable: boolean;
  variant?: RowVariant;
};

export function SkillRow({ skill: s, category, note, writable, variant = "detailed" }: Props) {
  const e = s.evaluation;
  const pro = e.pros[0]?.text;
  const con = e.cons[0]?.text;
  const favorite = (
    <div className={cx("relative z-10 -my-1 justify-self-end", !s.favorite && "lg:opacity-0 lg:transition-opacity lg:group-hover:opacity-100 lg:group-focus-within:opacity-100")}>
      <FavoriteButton slug={s.slug} favorite={s.favorite} disabled={!writable} />
    </div>
  );

  if (variant === "compact") {
    return (
      <li className={cx("group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 gap-y-1 border-b border-border py-3.5", COMPACT_GRID)}>
        <div className="min-w-0">
          <Link href={`/skills/${s.slug}`} className="text-[14px] font-medium after:absolute after:inset-0 hover:underline">
            {s.name}
          </Link>
          <span className="ml-2 text-[14px] text-fg-subtle">{s.author.name}</span>
        </div>
        <RecommendationLabel recommendation={e.recommendation} className="max-sm:hidden" />
        <RatingMeter ratings={e.ratings} showCount={false} className="relative z-10 max-sm:hidden" />
        {favorite}
      </li>
    );
  }

  return (
    <li className={cx("group relative isolate grid gap-x-10 gap-y-4 border-b border-border py-6", ROW_GRID)}>
      <span aria-hidden className="pointer-events-none absolute -inset-x-4 inset-y-0 -z-10 rounded-xl bg-bg-subtle opacity-0 transition-opacity group-hover:opacity-100" />
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-[16px] font-semibold leading-6 tracking-[-0.01em]">
              <Link href={`/skills/${s.slug}`} className="after:absolute after:inset-0">
                {s.name}
              </Link>
            </h3>
            <p className="text-[14px] leading-6 text-fg-subtle">
              {s.author.name}
              {category ? <> · {category}</> : null}
            </p>
          </div>
          <div className="lg:hidden">{favorite}</div>
        </div>
        <p className="mt-2 line-clamp-2 text-[14px] leading-6 text-fg-muted">{note || plainSummary(s)}</p>
        <p className="mt-2.5 text-[12px] text-fg-subtle">{s.agents.map((a) => AGENT_LABELS[a]).join(" · ")}</p>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 lg:block">
        <RecommendationLabel recommendation={e.recommendation} />
        <div className="lg:mt-2.5">
          <RatingMeter ratings={e.ratings} className="relative z-10" />
        </div>
        <p className="text-[12px] text-fg-subtle lg:mt-1.5">{EVALUATION_LABELS[e.type].label}</p>
      </div>

      {pro || con ? (
        <ul className="space-y-2 text-[14px] leading-6">
          {pro ? (
            <li className="flex gap-2.5">
              <Plus aria-hidden className="mt-[5px] size-3.5 shrink-0 text-accent" strokeWidth={2.25} />
              <span className="line-clamp-2">
                <span className="sr-only">Strength: </span>
                {pro}
              </span>
            </li>
          ) : null}
          {con ? (
            <li className="flex gap-2.5 text-fg-muted">
              <Minus aria-hidden className="mt-[5px] size-3.5 shrink-0 text-fg-subtle" strokeWidth={2.25} />
              <span className="line-clamp-2">
                <span className="sr-only">Limitation: </span>
                {con}
              </span>
            </li>
          ) : null}
        </ul>
      ) : (
        <p className="text-[14px] text-fg-subtle">No findings recorded yet.</p>
      )}

      <div className="hidden lg:block">{favorite}</div>
    </li>
  );
}

import {
  AGENT_LABELS,
  EVALUATION_LABELS,
  RATING_BASIS_LABELS,
  RATING_CRITERIA,
  RATING_LABELS,
  RATING_LEVEL_LABELS,
  RECOMMENDATION_LABELS,
  type Agent,
  type EvaluationType,
  type Flag,
  type Rating,
  type RatingLevel,
  type Ratings,
  type Recommendation,
  type RiskLevel,
} from "@/lib/types";
import { Ban, CircleAlert, CircleCheck, CircleDashed, CircleDot, FlaskConical, Scale, ThumbsUp, Trophy, type LucideIcon } from "lucide-react";
import { scorecard, type ScoreInput } from "@/lib/score";
import { Dot, cx } from "./ui";

/**
 * Verdict colors: the brand violet for the two positive verdicts, neutral for
 * situational, warning and danger for the rest. Never a generic green check.
 */
const RECOMMENDATION_TEXT: Record<Recommendation, string> = {
  "highly-recommended": "text-accent",
  recommended: "text-accent",
  situational: "text-fg",
  experimental: "text-warn-text",
  "not-recommended": "text-danger-text",
};

const RECOMMENDATION_MARK: Record<Recommendation, string> = {
  "highly-recommended": "bg-accent ring-2 ring-accent/25",
  recommended: "bg-accent",
  situational: "bg-fg-subtle",
  experimental: "bg-warn",
  "not-recommended": "bg-danger",
};

/** The verdict, as words. The number lives in ScoreChip. */
export function RecommendationLabel({ recommendation, className }: { recommendation?: Recommendation; className?: string }) {
  if (!recommendation) return <span className={cx("text-[14px] text-fg-subtle", className)}>Not yet evaluated</span>;
  return (
    <span className={cx("inline-flex items-center gap-2 text-[14px] font-medium", RECOMMENDATION_TEXT[recommendation], className)}>
      <span aria-hidden className={cx("inline-block size-[7px] shrink-0 rounded-full", RECOMMENDATION_MARK[recommendation])} />
      {RECOMMENDATION_LABELS[recommendation].label}
    </span>
  );
}

/* ----------------------------------------------------------------- Ratings */

function describe(ratings: Ratings): string {
  return RATING_CRITERIA.map((c) => `${RATING_LABELS[c].label}: ${ratings[c] ? RATING_LEVEL_LABELS[ratings[c].level].toLowerCase() : "not assessed"}`).join(", ");
}

/** One chip per verdict: a Lucide icon and a color, the same five everywhere. */
export const VERDICT_STYLE: Record<Recommendation, { icon: LucideIcon; chip: string; solid: string }> = {
  "highly-recommended": {
    icon: Trophy,
    chip: "bg-emerald-600/12 text-emerald-800 ring-emerald-600/25 dark:bg-emerald-400/15 dark:text-emerald-200 dark:ring-emerald-400/30",
    solid: "bg-emerald-700 text-white dark:bg-emerald-400 dark:text-emerald-950",
  },
  recommended: {
    icon: ThumbsUp,
    chip: "bg-green-600/10 text-green-800 ring-green-600/20 dark:bg-green-400/12 dark:text-green-200 dark:ring-green-400/25",
    solid: "bg-green-600 text-white dark:bg-green-400 dark:text-green-950",
  },
  situational: {
    icon: Scale,
    chip: "bg-amber-500/15 text-amber-900 ring-amber-600/25 dark:bg-amber-300/15 dark:text-amber-200 dark:ring-amber-300/30",
    solid: "bg-amber-400 text-amber-950 dark:bg-amber-300",
  },
  experimental: {
    icon: FlaskConical,
    chip: "bg-orange-500/12 text-orange-800 ring-orange-600/25 dark:bg-orange-400/15 dark:text-orange-200 dark:ring-orange-400/30",
    solid: "bg-orange-600 text-white dark:bg-orange-400 dark:text-orange-950",
  },
  "not-recommended": {
    icon: Ban,
    chip: "bg-red-600/10 text-red-800 ring-red-600/25 dark:bg-red-400/15 dark:text-red-200 dark:ring-red-400/30",
    solid: "bg-red-600 text-white dark:bg-red-400 dark:text-red-950",
  },
};

/** The icon's color alone, for menus and lists. */
export const VERDICT_ICON_COLOR: Record<Recommendation, string> = {
  "highly-recommended": "text-emerald-700 dark:text-emerald-300",
  recommended: "text-green-600 dark:text-green-300",
  situational: "text-amber-600 dark:text-amber-300",
  experimental: "text-orange-600 dark:text-orange-300",
  "not-recommended": "text-red-600 dark:text-red-300",
};

/**
 * The rating of a skill: its verdict's icon and color, the verdict, and the
 * Quiver score (0-5). Hovering shows the points behind the score;
 * docs/rating-methodology.md explains the scorecard.
 */
export function VerdictChip({
  skill,
  score,
  size = "sm",
  className,
}: {
  skill: ScoreInput;
  /** The library-wide score from libraryScores, so no two skills show the same number. */
  score?: number | null;
  size?: "sm" | "lg";
  className?: string;
}) {
  const recommendation = skill.evaluation.recommendation;
  if (!recommendation) return <span className={cx("text-[13px] text-fg-subtle", className)}>Not yet rated</span>;
  const card = scorecard(skill)!;
  const shown = score ?? card.score;
  const style = VERDICT_STYLE[recommendation];
  const Icon = style.icon;
  const label = RECOMMENDATION_LABELS[recommendation].label;
  return (
    <span className={cx("group/meter relative inline-flex", className)}>
      <span
        role="img"
        aria-label={`${label}, score ${shown.toFixed(2)} out of 5, from ${card.points} of 100 points.`}
        className={cx(
          "inline-flex items-center whitespace-nowrap rounded-md font-medium ring-1 ring-inset",
          size === "lg" ? "h-9 gap-2 px-3 text-[15px]" : "h-[26px] gap-1.5 px-2 text-[12.5px]",
          style.chip,
        )}
      >
        <Icon aria-hidden className={size === "lg" ? "size-4" : "size-3.5"} strokeWidth={2.25} />
        <span>{label}</span>
        <span className={cx("border-l border-current/25 font-semibold tabular-nums", size === "lg" ? "pl-2" : "pl-1.5")}>{shown.toFixed(2)}</span>
      </span>
      <span
        role="tooltip"
        className="pointer-events-none absolute left-0 top-full z-30 mt-2 hidden w-72 rounded-lg border border-border bg-bg p-3 text-[12px] font-normal shadow-[0_8px_30px_rgb(0_0_0/0.08)] group-hover/meter:block"
      >
        <span className="mb-2 flex items-baseline justify-between">
          <span className="font-medium text-fg">{label}</span>
          <span className="tabular-nums text-fg">
            {card.points} <span className="text-fg-subtle">/ 100 points</span>
          </span>
        </span>
        {[...card.lines, ...card.penalties].map((l) => (
          <span key={l.label} className="flex justify-between gap-3 py-0.5">
            <span className="text-fg-muted">{l.label}</span>
            <span className={cx("tabular-nums", l.points < 0 ? "text-red-600 dark:text-red-400" : "text-fg")}>
              {l.max ? `${l.points} / ${l.max}` : l.points}
            </span>
          </span>
        ))}
        <span className="mt-1.5 block border-t border-border pt-1.5 text-fg-subtle">The verdict sets the score's range; the points set its place in it.</span>
      </span>
    </span>
  );
}

const LEVEL_STYLE: Record<RatingLevel | "none", { icon: LucideIcon; className: string }> = {
  strong: { icon: CircleCheck, className: "text-emerald-700 dark:text-emerald-400" },
  adequate: { icon: CircleDot, className: "text-amber-700 dark:text-amber-400" },
  weak: { icon: CircleAlert, className: "text-red-600 dark:text-red-400" },
  none: { icon: CircleDashed, className: "text-fg-subtle" },
};

/** Full breakdown for the detail page: level, evidence basis and the reason. No meters or rules; spacing does the grouping. */
export function RatingBreakdown({ ratings }: { ratings: Ratings }) {
  return (
    <dl className="grid gap-x-12 gap-y-7 sm:grid-cols-2">
      {RATING_CRITERIA.map((c) => {
        const r: Rating | undefined = ratings[c];
        const style = LEVEL_STYLE[r?.level ?? "none"];
        const Icon = style.icon;
        return (
          <div key={c} className="min-w-0">
            <dt className="flex items-center justify-between gap-3">
              <span className="text-[15px] font-medium text-fg">{RATING_LABELS[c].label}</span>
              <span className={cx("inline-flex items-center gap-1.5 text-[14px] font-medium", style.className)}>
                <Icon className="size-4" aria-hidden />
                {r ? RATING_LEVEL_LABELS[r.level] : "Not assessed"}
              </span>
            </dt>
            <dd className="mt-1.5 text-[14px] leading-6 text-fg-muted">
              {r ? r.note : c === "outputQuality" || c === "reliability" ? "Rated only from a test or user reports; none yet." : "No evidence recorded yet."}
              {r ? <span className="mt-1 block text-[12px] text-fg-subtle">{RATING_BASIS_LABELS[r.basis]}</span> : null}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export function EvaluationTypeLabel({ type, className }: { type: EvaluationType; className?: string }) {
  return (
    <span className={cx("text-[12px] text-fg-subtle", className)} title={EVALUATION_LABELS[type].meaning}>
      {EVALUATION_LABELS[type].label}
    </span>
  );
}

export function RiskLabel({ risk }: { risk: RiskLevel }) {
  const tone = risk === "high" ? "danger" : risk === "medium" ? "warn" : "ok";
  const label = risk === "high" ? "High risk" : risk === "medium" ? "Review needed" : "Low risk";
  return (
    <span className="inline-flex items-center gap-1.5 text-[14px] text-fg-muted">
      <Dot tone={tone} />
      {label}
    </span>
  );
}

const FLAG_LABELS: Record<Flag, string> = {
  redundant: "Redundant",
  outdated: "Outdated",
  suspicious: "Suspicious",
  "poorly-documented": "Poorly documented",
  unlicensed: "No license",
};

export function FlagList({ flags, className }: { flags: Flag[]; className?: string }) {
  if (!flags.length) return null;
  return (
    <span className={cx("inline-flex flex-wrap gap-x-2 gap-y-1", className)}>
      {flags.map((flag) => (
        <span
          key={flag}
          className={cx(
            "inline-flex items-center gap-1.5 text-[12px]",
            flag === "suspicious" ? "text-danger" : "text-warn",
          )}
        >
          <Dot tone={flag === "suspicious" ? "danger" : "warn"} />
          {FLAG_LABELS[flag]}
        </span>
      ))}
    </span>
  );
}

export function agentList(agents: Agent[]): string {
  return agents.map((a) => AGENT_LABELS[a]).join(", ");
}

export function formatDate(iso?: string): string {
  if (!iso) return "—";
  const date = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

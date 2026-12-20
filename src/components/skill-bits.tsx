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

/** The verdict, as words. Never a number: the evidence rarely supports that precision. */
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

const LEVEL_HEIGHT: Record<RatingLevel, string> = { strong: "h-full", adequate: "h-[62%]", weak: "h-[30%]" };
const LEVEL_COLOR: Record<RatingLevel, string> = { strong: "bg-accent", adequate: "bg-accent/70", weak: "bg-warn" };

export function ratedCount(ratings: Ratings): number {
  return RATING_CRITERIA.filter((c) => ratings[c]).length;
}

function describe(ratings: Ratings): string {
  return RATING_CRITERIA.map((c) => `${RATING_LABELS[c].label}: ${ratings[c] ? RATING_LEVEL_LABELS[ratings[c].level].toLowerCase() : "not assessed"}`).join(", ");
}

/**
 * Six bars, one per criterion, in a fixed order. Height is the level; an empty
 * track means "not assessed". Reads like a signature, so skills compare at a glance.
 */
export function RatingMeter({ ratings, className, showCount = true }: { ratings: Ratings; className?: string; showCount?: boolean }) {
  const count = ratedCount(ratings);
  return (
    <span className={cx("group/meter relative inline-flex items-center gap-2.5", className)}>
      <span role="img" aria-label={`Ratings. ${describe(ratings)}.`} className="flex h-4 items-end gap-[3px]">
        {RATING_CRITERIA.map((c) => {
          const r = ratings[c];
          return (
            <span key={c} className="relative flex h-full w-[5px] items-end overflow-hidden rounded-[1.5px] bg-border">
              {r ? <span className={cx("w-full rounded-[1.5px]", LEVEL_HEIGHT[r.level], LEVEL_COLOR[r.level])} /> : null}
            </span>
          );
        })}
      </span>
      {showCount ? <span className="text-[12px] tabular-nums text-fg-subtle">{count} of 6 rated</span> : null}
      <span
        role="tooltip"
        className="pointer-events-none absolute left-0 top-full z-30 mt-2 hidden w-60 rounded-lg border border-border bg-bg p-3 text-[12px] shadow-[0_8px_30px_rgb(0_0_0/0.08)] group-hover/meter:block"
      >
        {RATING_CRITERIA.map((c) => (
          <span key={c} className="flex justify-between gap-3 py-0.5">
            <span className="text-fg-muted">{RATING_LABELS[c].label}</span>
            <span className={ratings[c] ? "text-fg" : "text-fg-subtle"}>{ratings[c] ? RATING_LEVEL_LABELS[ratings[c].level] : "Not assessed"}</span>
          </span>
        ))}
      </span>
    </span>
  );
}

function LevelScale({ level }: { level?: RatingLevel }) {
  const filled = level === "strong" ? 3 : level === "adequate" ? 2 : level === "weak" ? 1 : 0;
  return (
    <span aria-hidden className="flex gap-[3px]">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={cx(
            "h-1.5 w-5 rounded-full",
            i < filled ? (level === "weak" ? "bg-warn" : "bg-accent") : "bg-border",
          )}
        />
      ))}
    </span>
  );
}

/** Full breakdown for the detail page: level, evidence basis and the reason. */
export function RatingBreakdown({ ratings }: { ratings: Ratings }) {
  return (
    <dl className="divide-y divide-border border-y border-border">
      {RATING_CRITERIA.map((c) => {
        const r: Rating | undefined = ratings[c];
        return (
          <div key={c} className="grid gap-x-6 gap-y-1 py-3.5 sm:grid-cols-[10rem_1fr]">
            <dt className="text-[14px] font-medium">{RATING_LABELS[c].label}</dt>
            <dd className="min-w-0">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <LevelScale level={r?.level} />
                <span className={cx("text-[14px]", r ? "text-fg" : "text-fg-subtle")}>{r ? RATING_LEVEL_LABELS[r.level] : "Not assessed"}</span>
                {r ? <span className="text-[12px] text-fg-subtle">{RATING_BASIS_LABELS[r.basis]}</span> : null}
              </span>
              <span className="mt-1 block text-[14px] leading-6 text-fg-muted">
                {r ? r.note : c === "outputQuality" || c === "reliability" ? "Needs an executed test or independent user reports; neither exists yet." : "No evidence recorded yet."}
              </span>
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

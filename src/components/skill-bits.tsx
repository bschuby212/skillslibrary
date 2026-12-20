import {
  AGENT_LABELS,
  EVALUATION_LABELS,
  RECOMMENDATION_LABELS,
  type Agent,
  type EvaluationType,
  type Flag,
  type Recommendation,
  type RiskLevel,
} from "@/lib/types";
import { Dot, cx } from "./ui";

const RECOMMENDATION_TONE: Record<Recommendation, string> = {
  "highly-recommended": "bg-accent",
  recommended: "bg-ok",
  situational: "bg-fg-subtle",
  experimental: "bg-warn",
  "not-recommended": "bg-danger",
};

/** The verdict, as words. Never a number: the evidence rarely supports that precision. */
export function RecommendationLabel({ recommendation, className }: { recommendation?: Recommendation; className?: string }) {
  if (!recommendation) return <span className={cx("text-[12.5px] text-fg-subtle", className)}>Not yet evaluated</span>;
  return (
    <span className={cx("inline-flex items-center gap-1.5 text-[12.5px] text-fg", className)}>
      <span aria-hidden className={cx("inline-block size-1.5 shrink-0 rounded-full", RECOMMENDATION_TONE[recommendation])} />
      {RECOMMENDATION_LABELS[recommendation].label}
    </span>
  );
}

export function EvaluationTypeLabel({ type, className }: { type: EvaluationType; className?: string }) {
  return (
    <span className={cx("font-mono text-[11.5px] text-fg-subtle", className)} title={EVALUATION_LABELS[type].meaning}>
      {EVALUATION_LABELS[type].label}
    </span>
  );
}

export function RiskLabel({ risk }: { risk: RiskLevel }) {
  const tone = risk === "high" ? "danger" : risk === "medium" ? "warn" : "ok";
  const label = risk === "high" ? "High risk" : risk === "medium" ? "Review needed" : "Low risk";
  return (
    <span className="inline-flex items-center gap-1.5 text-[12.5px] text-fg-muted">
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

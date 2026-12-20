import type { ReactNode } from "react";
import { cx } from "./ui";

type Stat = { label: string; value: ReactNode };

/**
 * Page header on a hairline lattice: eyebrow, large tight title, lead text,
 * and an optional strip of stats separated by hairlines.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  stats,
  actions,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  stats?: Stat[];
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("relative border-b border-border", className)}>
      <div aria-hidden className="hairline-grid absolute inset-0" />
      <div className="relative mx-auto max-w-6xl px-4 pb-8 pt-10 lg:px-10 lg:pt-14">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            {eyebrow ? <p className="mb-3 font-mono text-[11.5px] uppercase tracking-[0.12em] text-fg-subtle">{eyebrow}</p> : null}
            <h1 className="text-[30px] font-semibold leading-[1.1] tracking-[-0.025em] sm:text-[38px]">{title}</h1>
            {description ? <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-fg-muted">{description}</p> : null}
          </div>
          {actions ? <div className="shrink-0">{actions}</div> : null}
        </div>
        {stats?.length ? (
          <dl className="mt-8 grid grid-cols-2 border-y border-border sm:flex">
            {stats.map((stat, i) => (
              <div
                key={stat.label}
                className={cx(
                  "relative px-4 py-3 sm:min-w-36 sm:flex-none",
                  i % 2 === 1 && "border-l border-border",
                  i > 0 && "sm:border-l",
                  i > 1 && "border-t border-border sm:border-t-0",
                )}
              >
                <dt className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-fg-subtle">{stat.label}</dt>
                <dd className="mt-1 text-[18px] font-medium tabular-nums tracking-tight">{stat.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
      <span aria-hidden className="crosshair -bottom-[6px] left-[calc(max(0px,(100%-72rem)/2)+10px)] hidden lg:block" />
      <span aria-hidden className="crosshair -bottom-[6px] right-[calc(max(0px,(100%-72rem)/2)+10px)] hidden lg:block" />
    </div>
  );
}

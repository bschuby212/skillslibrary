import type { ReactNode } from "react";
import { cx } from "./ui";

type Stat = { label: string; value: ReactNode };

/**
 * Page header for utility pages: a context line, a large tight title, lead
 * text, and an optional row of figures. Deliberately plain: the home page is
 * where the brand speaks.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  stats,
  actions,
  className,
  children,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  stats?: Stat[];
  actions?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={cx("mx-auto max-w-6xl px-4 pt-10 lg:px-10 lg:pt-14", className)}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow ? <p className="mb-2 text-[13px] text-fg-subtle">{eyebrow}</p> : null}
          <h1 className="text-[30px] font-semibold leading-[1.08] tracking-[-0.03em] text-balance sm:text-[40px]">{title}</h1>
          {description ? <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-fg-muted">{description}</p> : null}
        </div>
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </div>
      {stats?.length ? (
        <dl className="mt-7 flex flex-wrap gap-x-10 gap-y-4">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt className="text-[12.5px] text-fg-subtle">{stat.label}</dt>
              <dd className="mt-0.5 text-[20px] font-medium tabular-nums tracking-tight">{stat.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {children}
    </div>
  );
}

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

const base =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-3.5 [&_svg]:shrink-0";

const variants: Record<Variant, string> = {
  primary: "bg-fg text-bg hover:bg-fg/85",
  secondary: "border border-border bg-bg text-fg hover:bg-bg-muted",
  ghost: "text-fg-muted hover:bg-bg-muted hover:text-fg",
  danger: "border border-border bg-bg text-danger hover:border-danger/40 hover:bg-danger/5",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[14px]",
  md: "h-9 px-3.5 text-[14px]",
};

export function buttonClass(variant: Variant = "secondary", size: Size = "md", className?: string) {
  return cx(base, variants[variant], sizes[size], className);
}

export function Button({
  variant = "secondary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type="button" className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = "secondary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cx(
        "inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-bg-subtle px-1 font-mono text-[12px] text-fg-subtle",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

/** Plain text label; no pill backgrounds unless the meaning needs color. */
export function Tag({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx("font-mono text-[12px] text-fg-subtle", className)}>{children}</span>;
}

export function Dot({ tone }: { tone: "ok" | "warn" | "danger" | "muted" }) {
  const color = { ok: "bg-ok", warn: "bg-warn", danger: "bg-danger", muted: "bg-fg-subtle" }[tone];
  return <span aria-hidden className={cx("inline-block size-1.5 shrink-0 rounded-full", color)} />;
}

export function SectionHeading({ id, children, action }: { id: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <h2 id={id} className="scroll-mt-20 text-[20px] font-semibold leading-7 tracking-[-0.02em]">
        <a href={`#${id}`} className="group inline-flex items-center gap-2">
          {children}
          <span aria-hidden className="text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100">
            #
          </span>
        </a>
      </h2>
      {action}
    </div>
  );
}

export const inputClass =
  "w-full rounded-md border border-border bg-bg px-3 py-1.5 text-sm text-fg placeholder:text-fg-subtle transition-colors hover:border-border-strong focus:border-border-strong focus:outline-none focus-visible:outline-2 focus-visible:outline-ring aria-[invalid=true]:border-danger/60";

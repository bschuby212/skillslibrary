"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { cx } from "./ui";

type Props = {
  href: string;
  children: ReactNode;
  count?: number;
  icon?: ReactNode;
  /** Match on a query param (e.g. category) rather than the path alone. */
  match?: { param: string; value: string | null };
  exact?: boolean;
  onNavigate?: () => void;
};

export function NavLink({ href, children, count, icon, match, exact = false, onNavigate }: Props) {
  const pathname = usePathname();
  const params = useSearchParams();
  const [path] = href.split("?");

  let active: boolean;
  if (match) {
    const scoped = ["category", "filter", "added"];
    active =
      pathname === path &&
      (match.value === null
        ? scoped.every((key) => !params.get(key))
        : params.get(match.param) === match.value);
  } else {
    active = exact ? pathname === path : pathname === path || pathname.startsWith(`${path}/`);
  }

  const muted = count === 0;

  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cx(
        "group relative flex h-8 items-center gap-2.5 rounded-md px-2 text-[13.5px] transition-colors",
        active
          ? "bg-bg-muted font-medium text-fg before:absolute before:-left-3 before:top-1.5 before:h-5 before:w-[2px] before:rounded-r before:bg-brand"
          : "text-fg-muted hover:bg-bg-muted/60 hover:text-fg",
        muted && !active && "text-fg-subtle",
      )}
    >
      {icon ? <span className={cx("[&_svg]:size-4", active ? "text-fg" : "text-fg-subtle group-hover:text-fg-muted")}>{icon}</span> : null}
      <span className="flex-1 truncate">{children}</span>
      {typeof count === "number" ? (
        <span className="font-mono text-[11px] tabular-nums text-fg-subtle">{count}</span>
      ) : null}
    </Link>
  );
}

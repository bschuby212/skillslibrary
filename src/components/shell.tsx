"use client";

import { Menu, Plus, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CommandPalette, type PaletteItem } from "./command-palette";
import { QuiverLogo } from "./logo";
import { ThemeToggle } from "./theme";
import { buttonClass, cx } from "./ui";

export type ShellData = {
  total: number;
  discovery: number;
  palette: PaletteItem[];
  writable: boolean;
};

const NAV = [
  { href: "/skills", label: "Library" },
  { href: "/collections", label: "Collections" },
  { href: "/discover", label: "Discover" },
  { href: "/guide", label: "Guide" },
] as const;

export function Shell({ data, children }: { data: ShellData; children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-bg focus:px-3 focus:py-2 focus:text-sm focus:shadow"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-border bg-bg/85 backdrop-blur supports-[backdrop-filter]:bg-bg/72">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 lg:px-10">
          <Link href="/" className="-ml-1 flex h-9 items-center rounded-md px-1 text-brand" aria-label="Quiver, home">
            <QuiverLogo className="h-[19px] w-auto" />
          </Link>

          <nav aria-label="Primary" className="ml-6 hidden items-center gap-0.5 md:flex">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={cx(
                  "relative inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-[13.5px] transition-colors",
                  isActive(item.href) ? "text-fg" : "text-fg-muted hover:text-fg",
                )}
              >
                {item.label}
                {item.href === "/discover" && data.discovery ? (
                  <span className="font-mono text-[11px] tabular-nums text-fg-subtle">{data.discovery}</span>
                ) : null}
                {isActive(item.href) ? <span aria-hidden className="absolute inset-x-2.5 -bottom-[11px] h-px bg-fg" /> : null}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1.5">
            <CommandPalette items={data.palette} />
            <ThemeToggle />
            {data.writable ? (
              <Link href="/new" className={buttonClass("primary", "sm", "ml-1 hidden sm:inline-flex")}>
                <Plus />
                Add skill
              </Link>
            ) : null}
            <button
              ref={menuButton}
              type="button"
              className="inline-flex size-9 items-center justify-center rounded-md text-fg-muted hover:bg-bg-muted hover:text-fg md:hidden"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
            >
              {menuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>
          </div>
        </div>

        <nav
          id="mobile-menu"
          aria-label="Mobile"
          hidden={!menuOpen}
          className="border-t border-border bg-bg px-4 pb-4 pt-2 md:hidden"
        >
          <ul className="divide-y divide-border">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={cx("flex h-12 items-center justify-between text-[15px]", isActive(item.href) ? "font-medium text-fg" : "text-fg-muted")}
                >
                  {item.label}
                  {item.href === "/discover" && data.discovery ? (
                    <span className="font-mono text-[12px] tabular-nums text-fg-subtle">{data.discovery}</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
          {data.writable ? (
            <Link href="/new" className={buttonClass("primary", "md", "mt-3 w-full sm:hidden")}>
              <Plus />
              Add skill
            </Link>
          ) : null}
        </nav>
      </header>

      <main id="main" className="min-w-0 flex-1">
        {children}
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-[12.5px] text-fg-subtle sm:flex-row sm:items-center sm:justify-between lg:px-10">
          <p>
            {data.total} skills, each traced to its source. Evaluations say whether they were tested or only reviewed.
          </p>
          <nav aria-label="Footer" className="flex gap-4">
            <Link href="/guide#verdicts" className="hover:text-fg">How skills are evaluated</Link>
            <Link href="/discover" className="hover:text-fg">Discovery queue</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

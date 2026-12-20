"use client";

import { Clock, Compass, Layers, Menu, Plus, Star, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { QuiverLogo } from "./logo";
import { CommandPalette, type PaletteItem } from "./command-palette";
import { NavLink } from "./nav";
import { ThemeToggle } from "./theme";
import { buttonClass, cx } from "./ui";

export type ShellData = {
  total: number;
  favorites: number;
  recent: number;
  discovery: number;
  categories: Array<{ slug: string; name: string; count: number }>;
  palette: PaletteItem[];
  writable: boolean;
};

export function Shell({ data, children }: { data: ShellData; children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-bg focus:px-3 focus:py-2 focus:text-sm focus:shadow"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-border bg-bg/85 backdrop-blur supports-[backdrop-filter]:bg-bg/70">
        <div className="flex h-14 items-center gap-3 px-4 lg:px-6">
          <button
            type="button"
            className="-ml-1 inline-flex size-8 items-center justify-center rounded-md text-fg-muted hover:bg-bg-muted hover:text-fg lg:hidden"
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation"
            aria-expanded={menuOpen}
            aria-controls="sidebar"
          >
            <Menu className="size-4" />
          </button>

          <Link href="/skills" className="flex items-center text-brand" aria-label="Quiver, home">
            <QuiverLogo className="h-[19px] w-auto" />
          </Link>

          <nav aria-label="Primary" className="ml-6 hidden items-center gap-1 md:flex">
            <TopLink href="/skills" pathname={pathname}>Library</TopLink>
            <TopLink href="/discover" pathname={pathname} count={data.discovery}>Discover</TopLink>
            <TopLink href="/guide" pathname={pathname}>Guide</TopLink>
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
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Mobile drawer backdrop */}
        <div
          aria-hidden
          onClick={() => setMenuOpen(false)}
          className={cx(
            "fixed inset-0 z-40 bg-black/30 transition-opacity lg:hidden",
            menuOpen ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        />

        <aside
          id="sidebar"
          aria-label="Library navigation"
          className={cx(
            "fixed inset-y-0 left-0 z-50 w-72 overflow-y-auto border-r border-border bg-bg transition-transform lg:sticky lg:top-14 lg:z-0 lg:h-[calc(100dvh-3.5rem)] lg:w-64 lg:shrink-0 lg:translate-x-0",
            menuOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex h-14 items-center justify-between border-b border-border px-4 lg:hidden">
            <span className="text-sm font-semibold">Navigation</span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close navigation"
              className="inline-flex size-8 items-center justify-center rounded-md text-fg-muted hover:bg-bg-muted"
            >
              <X className="size-4" />
            </button>
          </div>
          <Suspense fallback={null}>
            <SidebarNav data={data} onNavigate={() => setMenuOpen(false)} />
          </Suspense>
        </aside>

        <main id="main" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}

function SidebarNav({ data, onNavigate }: { data: ShellData; onNavigate: () => void }) {
  return (
    <nav className="space-y-6 px-3 py-5">
      <NavGroup label="Library">
        <NavLink href="/skills" match={{ param: "category", value: null }} count={data.total} icon={<Layers />} onNavigate={onNavigate}>
          All skills
        </NavLink>
        <NavLink href="/skills?filter=favorites" match={{ param: "filter", value: "favorites" }} count={data.favorites} icon={<Star />} onNavigate={onNavigate}>
          Favorites
        </NavLink>
        <NavLink href="/skills?added=30d" match={{ param: "added", value: "30d" }} count={data.recent} icon={<Clock />} onNavigate={onNavigate}>
          Recently added
        </NavLink>
        <NavLink href="/discover" count={data.discovery} icon={<Compass />} onNavigate={onNavigate}>
          Discover
        </NavLink>
      </NavGroup>

      <NavGroup label="Categories">
        {data.categories.map((c) => (
          <NavLink
            key={c.slug}
            href={`/skills?category=${c.slug}`}
            match={{ param: "category", value: c.slug }}
            count={c.count}
            onNavigate={onNavigate}
          >
            {c.name}
          </NavLink>
        ))}
      </NavGroup>

      {data.writable ? (
        <div className="px-2 sm:hidden">
          <Link href="/new" onClick={onNavigate} className={buttonClass("primary", "md", "w-full")}>
            <Plus />
            Add skill
          </Link>
        </div>
      ) : null}
    </nav>
  );
}

function NavGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 px-2 text-[11px] font-medium uppercase tracking-[0.08em] text-fg-subtle">{label}</p>
      <div className="space-y-px">{children}</div>
    </div>
  );
}

function TopLink({ href, pathname, count, children }: { href: string; pathname: string; count?: number; children: ReactNode }) {
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx(
        "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13.5px] transition-colors",
        active ? "text-fg" : "text-fg-muted hover:text-fg",
      )}
    >
      {children}
      {count ? <span className="font-mono text-[11px] tabular-nums text-fg-subtle">{count}</span> : null}
    </Link>
  );
}

"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Searches the library embedded below the hero instead of leaving the page.
 * Without JavaScript the form still submits to the full library.
 */
export function HeroSearch({ count }: { count: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const [value, setValue] = useState("");

  function onSubmit(e: React.FormEvent) {
    const target = document.getElementById("library");
    if (!target) return;
    e.preventDefault();
    const q = value.trim();
    router.replace(q ? `${pathname}?q=${encodeURIComponent(q)}#library` : `${pathname}#library`, { scroll: false });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  return (
    <form action="/skills" role="search" onSubmit={onSubmit} className="mt-9 max-w-[34rem]">
      <label htmlFor="hero-search" className="sr-only">
        Search skills
      </label>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-neutral-500" />
        <input
          id="hero-search"
          name="q"
          type="search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoComplete="off"
          enterKeyHint="search"
          placeholder={`Search ${count} evaluated skills`}
          className="h-13 w-full rounded-xl bg-white pl-11 pr-4 text-[16px] text-neutral-900 shadow-[0_1px_0_rgb(255_255_255/0.3)_inset,0_12px_32px_rgb(0_0_0/0.25)] placeholder:text-neutral-500 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        />
      </div>
    </form>
  );
}

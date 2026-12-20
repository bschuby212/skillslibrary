"use client";

import { Check, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { acceptDiscovery, dismissDiscovery } from "@/app/actions";
import { Button } from "./ui";

/**
 * Adding moves a candidate into the library as "Not yet evaluated" and opens
 * it, so the evaluation can be recorded next. Dismissing removes it.
 */
export function DiscoveryActions({ slug, name, writable }: { slug: string; name: string; writable: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function add() {
    setError(null);
    startTransition(async () => {
      const result = await acceptDiscovery(slug);
      if (!result.ok) setError(result.error);
      else if (result.slug) router.push(`/skills/${result.slug}`);
    });
  }

  function dismiss() {
    setError(null);
    startTransition(async () => {
      const result = await dismissDiscovery(slug);
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2 lg:flex-col lg:items-stretch">
      <Button size="md" variant="secondary" disabled={!writable || pending} onClick={add}>
        <Check />
        Add to library
        <span className="sr-only">: {name}</span>
      </Button>
      <Button size="md" variant="ghost" disabled={!writable || pending} onClick={dismiss}>
        <X />
        Dismiss
        <span className="sr-only">: {name}</span>
      </Button>
      {error ? (
        <span role="alert" className="text-[12px] text-danger-text">
          {error}
        </span>
      ) : null}
    </div>
  );
}

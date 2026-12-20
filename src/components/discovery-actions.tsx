"use client";

import { Check, X } from "lucide-react";
import { useState, useTransition } from "react";
import { acceptDiscovery, dismissDiscovery } from "@/app/actions";
import { Button } from "./ui";

export function DiscoveryActions({ slug, writable }: { slug: string; writable: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: (slug: string) => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action(slug);
      if (!result.ok) setError(result.error ?? "Something went wrong.");
    });
  }

  return (
    <div className="flex items-center gap-2">
      {error ? <span role="alert" className="text-[12.5px] text-danger">{error}</span> : null}
      <Button size="sm" variant="ghost" disabled={!writable || pending} onClick={() => run(dismissDiscovery)}>
        <X />
        Dismiss
      </Button>
      <Button size="sm" variant="primary" disabled={!writable || pending} onClick={() => run(acceptDiscovery)}>
        <Check />
        Add to library
      </Button>
    </div>
  );
}

"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui";

/**
 * Shown when a page fails to render, most often because a skill.json or
 * SKILL.md no longer parses. The library files are untouched; fixing the file
 * (or `git checkout` on it) and retrying recovers.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
      <h1 className="text-[20px] font-semibold tracking-tight">This page couldn’t load</h1>
      <p className="mt-2 text-[14px] leading-6 text-fg-muted">
        Usually a skill file that no longer parses. Run <code className="font-mono text-[12px] text-fg">npm run validate</code> to find it; nothing was
        changed.
      </p>
      {error.digest ? <p className="mt-3 font-mono text-[12px] text-fg-subtle">Reference {error.digest}</p> : null}
      <div className="mt-6 flex gap-2">
        <Button size="sm" variant="primary" onClick={reset}>
          Try again
        </Button>
        <ButtonLink href="/skills" size="sm">
          Go to the library
        </ButtonLink>
      </div>
    </div>
  );
}

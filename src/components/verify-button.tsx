"use client";

import { useTransition } from "react";
import { markVerified } from "@/app/actions";

/** Stamps today's date as "last verified" after re-checking the source. */
export function VerifyButton({ slug }: { slug: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(async () => void (await markVerified(slug)))}
      className="text-[12px] text-fg-subtle underline-offset-2 hover:text-fg hover:underline disabled:opacity-50"
      title="I re-checked the source today"
    >
      {pending ? "Saving…" : "Mark verified"}
    </button>
  );
}

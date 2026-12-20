"use client";

import { Trash2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { removeSkill } from "@/app/actions";
import { Button } from "./ui";

export function DeleteSkillButton({ slug, name }: { slug: string; name: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function confirmDelete() {
    setError(null);
    startTransition(async () => {
      const result = await removeSkill(slug);
      // On success the action redirects; we only get here on failure.
      if (result && !result.ok) setError(result.error);
    });
  }

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => dialogRef.current?.showModal()} className="hover:text-danger">
        <Trash2 />
        <span className="max-sm:sr-only">Delete</span>
      </Button>

      <dialog
        ref={dialogRef}
        aria-labelledby="delete-title"
        onClick={(e) => e.target === dialogRef.current && dialogRef.current?.close()}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-xl border border-border bg-bg p-0 text-fg shadow-2xl backdrop:bg-black/30"
      >
        <div className="p-5">
          <h2 id="delete-title" className="text-[16px] font-semibold">
            Delete {name}?
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed text-fg-muted">
            This removes <code className="font-mono text-[12px] text-fg">skills/{slug}/</code> from the working tree, including its SKILL.md.
            You can restore it from git until the deletion is committed.
          </p>
          {error ? <p className="mt-3 text-[14px] text-danger">{error}</p> : null}
        </div>
        <div className="flex justify-end gap-2 border-t border-border bg-bg-subtle px-5 py-3">
          <Button size="sm" onClick={() => dialogRef.current?.close()} autoFocus>
            Cancel
          </Button>
          <Button size="sm" variant="danger" onClick={confirmDelete} disabled={pending}>
            {pending ? "Deleting…" : "Delete skill"}
          </Button>
        </div>
      </dialog>
    </>
  );
}

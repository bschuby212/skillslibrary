"use client";

import { AlertTriangle, ArrowLeft, FileUp, GitBranch, Loader2, PenLine, ClipboardPaste, AtSign } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { createSkill, importDraft, type ImportDraft, type ImportMethod } from "@/app/actions";
import { emptyForm, type SkillFormValues } from "@/lib/form";
import type { Category } from "@/lib/types";
import { SkillForm } from "./skill-form";
import { Button, Dot, cx, inputClass } from "./ui";

type MethodId = "github" | "x" | "upload" | "paste" | "scratch";

const METHODS: Array<{ id: MethodId; label: string; description: string; icon: typeof GitBranch }> = [
  { id: "github", label: "GitHub URL", description: "Fetch SKILL.md from a repository folder", icon: GitBranch },
  { id: "x", label: "Post on X", description: "Pull the author and any linked repo", icon: AtSign },
  { id: "upload", label: "Upload SKILL.md", description: "A file from your machine", icon: FileUp },
  { id: "paste", label: "Paste content", description: "SKILL.md text from anywhere", icon: ClipboardPaste },
  { id: "scratch", label: "From scratch", description: "Write your own skill", icon: PenLine },
];

const TO_IMPORT: Record<MethodId, ImportMethod> = { github: "github", x: "x", upload: "markdown", paste: "markdown", scratch: "scratch" };

export function AddSkill({ categories, initialMethod }: { categories: Category[]; initialMethod?: MethodId }) {
  const [method, setMethod] = useState<MethodId>(initialMethod ?? "github");
  const [input, setInput] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [draft, setDraft] = useState<ImportDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Focus the input only once a method has been picked: autofocus on load
  // scrolls past the page title and opens the keyboard on phones.
  const [picked, setPicked] = useState(Boolean(initialMethod));
  const [pending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  function run(value = input, m = method) {
    setError(null);
    startTransition(async () => {
      const result = await importDraft(TO_IMPORT[m], value);
      if (result.ok) setDraft(result.draft);
      else setError(result.error);
    });
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 512 * 1024) {
      setError("That file is larger than 512 KB. SKILL.md files are usually a few KB.");
      return;
    }
    const text = await file.text();
    setFileName(file.name);
    setInput(text);
    run(text, "upload");
  }

  if (draft) {
    const initial: SkillFormValues = { ...emptyForm, ...draft.values } as SkillFormValues;
    return (
      <div className="space-y-10">
        <button type="button" onClick={() => setDraft(null)} className="inline-flex items-center gap-1.5 text-[14px] text-fg-muted hover:text-fg">
          <ArrowLeft className="size-3.5" />
          Start over
        </button>

        <ReviewPanel draft={draft} />

        <SkillForm
          initial={initial}
          categories={categories}
          suggestedCategories={draft.suggestedCategories}
          submitLabel="Add to library"
          cancelHref="/skills"
          onSubmit={(values) => createSkill(values)}
        />
      </div>
    );
  }


  return (
    <div className="space-y-8">
      <div role="radiogroup" aria-label="How do you want to add it?" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {METHODS.map((m) => {
          const Icon = m.icon;
          const selected = method === m.id;
          return (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                setMethod(m.id);
                setPicked(true);
                setError(null);
                setInput("");
                setFileName(null);
              }}
              className={cx(
                "flex items-center gap-2.5 rounded-lg border p-3 text-left transition-colors sm:flex-col sm:items-start sm:gap-3",
                selected ? "border-fg/50 bg-bg-muted" : "border-border hover:border-border-strong hover:bg-bg-subtle",
              )}
            >
              <Icon className={cx("size-4", selected ? "text-fg" : "text-fg-subtle")} aria-hidden />
              <span>
                <span className="block text-[14px] font-medium">{m.label}</span>
                <span className="mt-0.5 block text-[12px] leading-snug text-fg-subtle max-sm:hidden">{m.description}</span>
              </span>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          run();
        }}
        className="max-w-2xl space-y-3"
      >
        {method === "github" || method === "x" ? (
          <>
            <label htmlFor="import-url" className="block text-[14px] font-medium">
              {method === "github" ? "Repository or skill folder URL" : "Post URL"}
            </label>
            <div className="flex gap-2">
              <input
                id="import-url"
                type="url"
                autoFocus={picked}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className={cx(inputClass, "h-9 font-mono text-[14px]")}
                placeholder={method === "github" ? "https://github.com/anthropics/skills/tree/main/skills/frontend-design" : "https://x.com/user/status/1234567890"}
              />
              <Button type="submit" variant="primary" className="h-9" disabled={pending || !input.trim()}>
                {pending ? <Loader2 className="animate-spin" /> : null}
                Fetch
              </Button>
            </div>
            <p className="text-[12px] text-fg-subtle">
              {method === "github"
                ? "Link to the folder that contains SKILL.md. Only text is downloaded; nothing is executed."
                : "Uses X’s public embed endpoint. If the post links to a GitHub skill, that’s imported instead."}
            </p>
          </>
        ) : null}

        {method === "upload" ? (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void onFile(e.dataTransfer.files[0]);
            }}
            className="flex flex-col items-center rounded-lg border border-dashed border-border-strong px-6 py-12 text-center"
          >
            <FileUp className="size-5 text-fg-subtle" aria-hidden />
            <p className="mt-3 text-[14px] font-medium">{fileName ?? "Drop a SKILL.md here"}</p>
            <p className="mt-1 text-[12px] text-fg-subtle">Markdown with YAML frontmatter, up to 512 KB.</p>
            <input ref={fileRef} type="file" accept=".md,.markdown,text/markdown,text/plain" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} id="skill-file" />
            <Button size="sm" className="mt-4" onClick={() => fileRef.current?.click()} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              Choose file
            </Button>
          </div>
        ) : null}

        {method === "paste" ? (
          <>
            <label htmlFor="import-md" className="block text-[14px] font-medium">
              SKILL.md content
            </label>
            <textarea
              id="import-md"
              rows={14}
              autoFocus={picked}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className={cx(inputClass, "font-mono text-[12px] leading-6")}
              spellCheck={false}
              placeholder={"---\nname: my-skill\ndescription: …\n---"}
            />
            <Button type="submit" variant="primary" disabled={pending || !input.trim()}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              Continue
            </Button>
          </>
        ) : null}

        {method === "scratch" ? (
          <div className="rounded-lg border border-border px-4 py-4">
            <p className="text-[14px] text-fg-muted">
              Start with an empty form. Your SKILL.md is saved to <code className="font-mono text-[12px] text-fg">skills/&lt;slug&gt;/SKILL.md</code>, so it works as a real skill the moment it’s
              saved.
            </p>
            <Button type="submit" variant="primary" size="sm" className="mt-4" disabled={pending}>
              Open the editor
            </Button>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="flex items-center gap-2 text-[14px] text-danger">
            <AlertTriangle className="size-3.5" />
            {error}
          </p>
        ) : null}
      </form>

      <p className="text-[12px] text-fg-subtle">
        Found it in a list or directory? Check <Link href="/discover" className="underline underline-offset-2 hover:text-fg">Discover</Link> first, it may already be queued.
      </p>
    </div>
  );
}

function ReviewPanel({ draft }: { draft: ImportDraft }) {
  const { duplicates, findings, notes } = draft;
  if (!duplicates.length && !findings.length && !notes.length) return null;

  return (
    <div className="divide-y divide-border rounded-lg border border-border">
      {duplicates.length ? (
        <div className="px-4 py-3">
          <p className="flex items-center gap-2 text-[14px] font-medium">
            <Dot tone="warn" />
            Possible duplicate
          </p>
          <ul className="mt-1.5 space-y-1 text-[14px] text-fg-muted">
            {duplicates.map((d) => (
              <li key={d.slug}>
                <Link href={`/skills/${d.slug}`} className="font-medium text-fg underline decoration-fg/30 underline-offset-2 hover:decoration-fg" target="_blank">
                  {d.name}
                </Link>{" "}
                · {d.reason}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {findings.length ? (
        <div className="px-4 py-3">
          <p className="flex items-center gap-2 text-[14px] font-medium">
            <Dot tone={findings.some((f) => f.severity === "high") ? "danger" : "warn"} />
            Review before installing
          </p>
          <ul className="mt-1.5 space-y-1 text-[14px] text-fg-muted">
            {findings.map((f) => (
              <li key={f.id}>
                {f.title} <span className="font-mono text-[12px] text-fg-subtle">line {f.line}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {notes.map((note) => (
        <p key={note} className="px-4 py-3 text-[14px] text-fg-muted">
          {note}
        </p>
      ))}
    </div>
  );
}

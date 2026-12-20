"use client";

import { Plus, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/app/actions";
import type { SkillFormValues } from "@/lib/form";
import { scanContent } from "@/lib/scan";
import {
  AGENTS,
  AGENT_LABELS,
  FLAGS,
  KINDS,
  KIND_LABELS,
  EVALUATION_LABELS,
  EVALUATION_TYPES,
  PLATFORMS,
  PLATFORM_LABELS,
  RECOMMENDATIONS,
  RECOMMENDATION_LABELS,
  RISK_LEVELS,
  SOURCE_TYPES,
  type Category,
} from "@/lib/types";
import { Button, Dot, buttonClass, cx, inputClass } from "./ui";

type Props = {
  initial: SkillFormValues;
  categories: Category[];
  suggestedCategories?: string[];
  submitLabel: string;
  cancelHref: string;
  onSubmit: (values: SkillFormValues) => Promise<ActionResult>;
};

const SOURCE_LABELS: Record<(typeof SOURCE_TYPES)[number], string> = {
  github: "GitHub",
  x: "X / Twitter",
  article: "Article",
  website: "Website",
  custom: "My own",
};

const FLAG_LABELS: Record<(typeof FLAGS)[number], string> = {
  redundant: "Redundant",
  outdated: "Outdated",
  suspicious: "Suspicious",
  "poorly-documented": "Poorly documented",
  unlicensed: "No license",
};

export function SkillForm({ initial, categories, suggestedCategories = [], submitLabel, cancelHref, onSubmit }: Props) {
  const [values, setValues] = useState<SkillFormValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const findings = useMemo(() => scanContent(values.content), [values.content]);

  function set<K extends keyof SkillFormValues>(key: K, value: SkillFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key as string]) setErrors(({ [key as string]: _, ...rest }) => rest);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    startTransition(async () => {
      const result = await onSubmit(values);
      if (result && !result.ok) {
        setFormError(result.error);
        setErrors(result.fieldErrors ?? {});
        document.querySelector("[aria-invalid=true]")?.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    });
  }

  const sortedCategories = [...categories].sort((a, b) => {
    const ia = suggestedCategories.indexOf(a.slug);
    const ib = suggestedCategories.indexOf(b.slug);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.name.localeCompare(b.name);
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-12">
      <FormSection title="Basics" description="How the skill shows up in the library and to agents.">
        <Field label="Name" error={errors.name} htmlFor="name">
          <input id="name" value={values.name} onChange={(e) => set("name", e.target.value)} className={inputClass} aria-invalid={!!errors.name} placeholder="frontend-design" autoComplete="off" />
        </Field>
        <Field label="Description" hint="One or two sentences: what it does and when an agent should use it." error={errors.description} htmlFor="description">
          <textarea id="description" rows={3} value={values.description} onChange={(e) => set("description", e.target.value)} className={inputClass} aria-invalid={!!errors.description} />
        </Field>
        <Field label="Overview" hint="Your own take: why it’s in the library and what makes it good." htmlFor="summary">
          <textarea id="summary" rows={4} value={values.summary} onChange={(e) => set("summary", e.target.value)} className={inputClass} />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Category" error={errors.category} htmlFor="category">
            <select id="category" value={values.category} onChange={(e) => set("category", e.target.value)} className={inputClass} aria-invalid={!!errors.category}>
              <option value="" disabled>
                Choose a category
              </option>
              {sortedCategories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                  {suggestedCategories.includes(c.slug) ? " · suggested" : ""}
                </option>
              ))}
              <option value="__new">New category…</option>
            </select>
          </Field>
          {values.category === "__new" ? (
            <Field label="New category name" htmlFor="newCategory">
              <input id="newCategory" value={values.newCategory ?? ""} onChange={(e) => set("newCategory", e.target.value)} className={inputClass} placeholder="Data Visualization" />
            </Field>
          ) : (
            <Field label="Type" htmlFor="kind">
              <select id="kind" value={values.kind} onChange={(e) => set("kind", e.target.value as SkillFormValues["kind"])} className={inputClass}>
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>

        <Field label="Tags" hint="Comma separated." htmlFor="tags">
          <input
            id="tags"
            value={values.tags.join(", ")}
            onChange={(e) => set("tags", e.target.value.split(",").map((t) => t.trimStart()))}
            onBlur={() => set("tags", values.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))}
            className={inputClass}
            placeholder="accessibility, react, review"
          />
        </Field>

        <fieldset>
          <legend className="mb-2 text-[13px] font-medium">Supported agents</legend>
          {errors.agents ? <p className="mb-2 text-[12.5px] text-danger">{errors.agents}</p> : null}
          <div className="flex flex-wrap gap-2">
            {AGENTS.map((a) => {
              const checked = values.agents.includes(a);
              return (
                <label
                  key={a}
                  className={cx(
                    "inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border px-3 text-[13px] transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
                    checked ? "border-fg/40 bg-bg-muted text-fg" : "border-border text-fg-muted hover:border-border-strong",
                  )}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={checked}
                    onChange={() => set("agents", checked ? values.agents.filter((x) => x !== a) : [...values.agents, a])}
                  />
                  {AGENT_LABELS[a]}
                </label>
              );
            })}
          </div>
        </fieldset>
      </FormSection>

      <FormSection title="Source & license" description="Where it came from, so you never have to remember.">
        <div className="grid gap-5 sm:grid-cols-[10rem_1fr]">
          <Field label="Source" htmlFor="sourceType">
            <select id="sourceType" value={values.sourceType} onChange={(e) => set("sourceType", e.target.value as SkillFormValues["sourceType"])} className={inputClass}>
              {SOURCE_TYPES.map((s) => (
                <option key={s} value={s}>
                  {SOURCE_LABELS[s]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Source URL" error={errors.sourceUrl} htmlFor="sourceUrl">
            <input id="sourceUrl" type="url" value={values.sourceUrl} onChange={(e) => set("sourceUrl", e.target.value)} className={inputClass} aria-invalid={!!errors.sourceUrl} placeholder="https://github.com/owner/repo/tree/main/skills/name" />
          </Field>
        </div>
        {values.sourceType === "github" ? (
          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Repository" htmlFor="sourceRepo">
              <input id="sourceRepo" value={values.sourceRepo} onChange={(e) => set("sourceRepo", e.target.value)} className={cx(inputClass, "font-mono text-[13px]")} placeholder="owner/repo" />
            </Field>
            <Field label="Path" htmlFor="sourcePath">
              <input id="sourcePath" value={values.sourcePath} onChange={(e) => set("sourcePath", e.target.value)} className={cx(inputClass, "font-mono text-[13px]")} placeholder="skills/name" />
            </Field>
            <Field label="Pinned ref" hint="Commit or tag you reviewed." htmlFor="sourceRef">
              <input id="sourceRef" value={values.sourceRef} onChange={(e) => set("sourceRef", e.target.value)} className={cx(inputClass, "font-mono text-[13px]")} placeholder="a1b2c3d" />
            </Field>
          </div>
        ) : null}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Author" htmlFor="authorName">
            <input id="authorName" value={values.authorName} onChange={(e) => set("authorName", e.target.value)} className={inputClass} />
          </Field>
          <Field label="Author URL" error={errors.authorUrl} htmlFor="authorUrl">
            <input id="authorUrl" type="url" value={values.authorUrl} onChange={(e) => set("authorUrl", e.target.value)} className={inputClass} aria-invalid={!!errors.authorUrl} />
          </Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-[10rem_1fr]">
          <Field label="License" hint="SPDX id" htmlFor="licenseSpdx">
            <input id="licenseSpdx" value={values.licenseSpdx} onChange={(e) => set("licenseSpdx", e.target.value)} className={cx(inputClass, "font-mono text-[13px]")} placeholder="MIT" />
          </Field>
          <Field label="License note" htmlFor="licenseNote">
            <input id="licenseNote" value={values.licenseNote} onChange={(e) => set("licenseNote", e.target.value)} className={inputClass} placeholder="Attribution required; mirrored unchanged." />
          </Field>
        </div>
      </FormSection>

      <FormSection title="Usage" description="Enough to install and use it without re-reading the source.">
        <Field label="When to use" hint="One situation per line." htmlFor="whenToUse">
          <LinesInput id="whenToUse" value={values.whenToUse} onChange={(v) => set("whenToUse", v)} rows={4} />
        </Field>
        <div>
          <p className="mb-2 text-[13px] font-medium">Install steps</p>
          <div className="space-y-2">
            {values.install.map((step, i) => (
              <div key={i} className="grid gap-2 rounded-lg border border-border p-2 sm:grid-cols-[10rem_1fr_auto]">
                <input
                  aria-label={`Install step ${i + 1} label`}
                  value={step.label}
                  onChange={(e) => set("install", values.install.map((s, j) => (j === i ? { ...s, label: e.target.value } : s)))}
                  className={inputClass}
                  placeholder="Claude Code"
                />
                <textarea
                  aria-label={`Install step ${i + 1} command`}
                  rows={Math.max(1, step.command.split("\n").length)}
                  value={step.command}
                  onChange={(e) => set("install", values.install.map((s, j) => (j === i ? { ...s, command: e.target.value } : s)))}
                  className={cx(inputClass, "resize-none font-mono text-[12.5px]")}
                  placeholder="npx skills add owner/repo --skill name"
                  spellCheck={false}
                />
                <Button variant="ghost" size="sm" aria-label={`Remove install step ${i + 1}`} onClick={() => set("install", values.install.filter((_, j) => j !== i))} className="self-start">
                  <X />
                </Button>
              </div>
            ))}
          </div>
          <Button size="sm" className="mt-2" onClick={() => set("install", [...values.install, { label: "", command: "" }])}>
            <Plus />
            Add install step
          </Button>
        </div>
        <Field label="Requirements" hint="Dependencies and prerequisites, one per line." htmlFor="dependencies">
          <LinesInput id="dependencies" value={values.dependencies} onChange={(v) => set("dependencies", v)} rows={3} />
        </Field>
        <Field label="Example prompts" hint="One per line." htmlFor="examples">
          <LinesInput id="examples" value={values.examples} onChange={(v) => set("examples", v)} rows={3} mono />
        </Field>
      </FormSection>

      <FormSection
        title="Evaluation"
        description="A verdict backed by evidence. Keep your own review separate from what real users report, and link every claim you can."
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Evaluation type" htmlFor="evaluationType">
            <select id="evaluationType" value={values.evaluationType} onChange={(e) => set("evaluationType", e.target.value as SkillFormValues["evaluationType"])} className={inputClass}>
              {EVALUATION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {EVALUATION_LABELS[t].label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Recommendation" htmlFor="recommendation">
            <select id="recommendation" value={values.recommendation} onChange={(e) => set("recommendation", e.target.value as SkillFormValues["recommendation"])} className={inputClass}>
              <option value="">No verdict yet</option>
              {RECOMMENDATIONS.map((r) => (
                <option key={r} value={r}>
                  {RECOMMENDATION_LABELS[r].label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <p className="-mt-2 text-[12.5px] text-fg-subtle">{EVALUATION_LABELS[values.evaluationType].meaning}</p>
        <Field label="Why" hint="A short explanation of the verdict." htmlFor="rationale">
          <textarea id="rationale" rows={3} value={values.rationale} onChange={(e) => set("rationale", e.target.value)} className={inputClass} />
        </Field>

        <PointsEditor label="Pros" rows={values.pros} onChange={(rows) => set("pros", rows)} errors={errors} />
        <PointsEditor label="Cons" rows={values.cons} onChange={(rows) => set("cons", rows)} errors={errors} />

        <div>
          <p className="mb-1 text-[13px] font-medium">Community feedback</p>
          <p className="mb-2 text-[12.5px] text-fg-subtle">Real discussions only: Reddit threads, GitHub issues, reviews. Mark posts by the author as promotional.</p>
          <div className="space-y-2">
            {values.community.map((item, i) => {
              const update = (patch: Partial<SkillFormValues["community"][number]>) =>
                set("community", values.community.map((c, j) => (j === i ? { ...c, ...patch } : c)));
              return (
                <div key={i} className="space-y-2 rounded-lg border border-border p-3">
                  <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <input aria-label={`Feedback ${i + 1} title`} value={item.title} onChange={(e) => update({ title: e.target.value })} className={inputClass} placeholder="Thread or issue title" />
                    <input aria-label={`Feedback ${i + 1} URL`} type="url" value={item.url} onChange={(e) => update({ url: e.target.value })} className={inputClass} placeholder="https://" />
                    <Button variant="ghost" size="sm" aria-label={`Remove feedback ${i + 1}`} onClick={() => set("community", values.community.filter((_, j) => j !== i))}>
                      <X />
                    </Button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-[9rem_9rem_1fr]">
                    <select aria-label={`Feedback ${i + 1} platform`} value={item.platform} onChange={(e) => update({ platform: e.target.value as typeof item.platform })} className={inputClass}>
                      {PLATFORMS.map((p) => (
                        <option key={p} value={p}>
                          {PLATFORM_LABELS[p]}
                        </option>
                      ))}
                    </select>
                    <select aria-label={`Feedback ${i + 1} sentiment`} value={item.sentiment} onChange={(e) => update({ sentiment: e.target.value as typeof item.sentiment })} className={inputClass}>
                      {(["positive", "mixed", "negative", "neutral"] as const).map((s) => (
                        <option key={s} value={s}>
                          {s[0]!.toUpperCase() + s.slice(1)}
                        </option>
                      ))}
                    </select>
                    <input aria-label={`Feedback ${i + 1} summary`} value={item.summary} onChange={(e) => update({ summary: e.target.value })} className={inputClass} placeholder="What they said, in a sentence" />
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] text-fg-muted">
                    <input type="checkbox" checked={item.byAuthor} onChange={(e) => update({ byAuthor: e.target.checked })} className="size-3.5 accent-[var(--fg)]" />
                    Posted by the author or maintainers
                  </label>
                </div>
              );
            })}
          </div>
          {errors.community ? <p className="mt-2 text-[12.5px] text-danger">{errors.community}</p> : null}
          <Button
            size="sm"
            className="mt-2"
            onClick={() => set("community", [...values.community, { title: "", url: "", platform: "github", sentiment: "neutral", summary: "", byAuthor: false }])}
          >
            <Plus />
            Add feedback source
          </Button>
        </div>

        <Field label="Independent testing" hint="What you tried, with and without the skill." htmlFor="testingSummary">
          <textarea id="testingSummary" rows={3} value={values.testingSummary} onChange={(e) => set("testingSummary", e.target.value)} className={inputClass} />
        </Field>
        <label className="-mt-2 inline-flex cursor-pointer items-center gap-2 text-[13px] text-fg-muted">
          <input type="checkbox" checked={values.testingExecuted} onChange={(e) => set("testingExecuted", e.target.checked)} className="size-3.5 accent-[var(--fg)]" />
          The skill was actually executed (not just read)
        </label>

        <Field label="Alternatives" hint="Slugs of overlapping skills, comma separated." htmlFor="alternatives">
          <input
            id="alternatives"
            value={values.alternatives.join(", ")}
            onChange={(e) => set("alternatives", e.target.value.split(",").map((t) => t.trimStart()))}
            className={cx(inputClass, "font-mono text-[13px]")}
            placeholder="frontend-design, web-design-guidelines"
          />
        </Field>

        <fieldset>
          <legend className="mb-2 text-[13px] font-medium">Flags</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {FLAGS.map((flag) => (
              <label key={flag} className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-fg-muted">
                <input
                  type="checkbox"
                  checked={values.flags.includes(flag)}
                  onChange={(e) => set("flags", e.target.checked ? [...values.flags, flag] : values.flags.filter((f) => f !== flag))}
                  className="size-3.5 accent-[var(--fg)]"
                />
                {FLAG_LABELS[flag]}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-[10rem_1fr]">
          <Field label="Risk" htmlFor="risk">
            <select id="risk" value={values.risk} onChange={(e) => set("risk", e.target.value as SkillFormValues["risk"])} className={inputClass}>
              {RISK_LEVELS.map((r) => (
                <option key={r} value={r}>
                  {r[0]!.toUpperCase() + r.slice(1)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Security notes" hint="Permissions, scripts, network access. One per line." htmlFor="securityNotes">
            <LinesInput id="securityNotes" value={values.securityNotes} onChange={(v) => set("securityNotes", v)} rows={3} />
          </Field>
        </div>
      </FormSection>

      <FormSection title="SKILL.md" description="The skill itself, in the open Agent Skills format. Leave empty to link to the source instead of mirroring it.">
        <textarea
          aria-label="SKILL.md content"
          rows={18}
          value={values.content}
          onChange={(e) => set("content", e.target.value)}
          className={cx(inputClass, "font-mono text-[12.5px] leading-6")}
          spellCheck={false}
          placeholder={"---\nname: my-skill\ndescription: What it does and when to use it.\n---\n\n# My Skill\n\nInstructions…"}
        />
        {values.content.trim() ? (
          <div className="rounded-lg border border-border px-4 py-3" aria-live="polite">
            <p className="text-[13px] font-medium">
              Automated scan · <span className="font-normal text-fg-muted">{findings.length ? `${findings.length} to review` : "nothing obvious found"}</span>
            </p>
            {findings.length ? (
              <ul className="mt-2 space-y-1.5">
                {findings.map((f) => (
                  <li key={f.id} className="flex items-center gap-2 text-[13px] text-fg-muted">
                    <Dot tone={f.severity === "high" ? "danger" : f.severity === "medium" ? "warn" : "muted"} />
                    {f.title}
                    <span className="font-mono text-[11.5px] text-fg-subtle">line {f.line}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </FormSection>

      <div className="sticky bottom-0 -mx-4 flex flex-col-reverse gap-3 border-t border-border bg-bg/90 px-4 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between lg:-mx-10 lg:px-10">
        <div className="flex flex-col gap-2 sm:flex-row sm:gap-5">
        <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-fg-muted">
          <input type="checkbox" checked={values.markEvaluated} onChange={(e) => set("markEvaluated", e.target.checked)} className="size-3.5 accent-[var(--fg)]" />
          Re-evaluated today
        </label>
        <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-fg-muted">
          <input type="checkbox" checked={values.markVerified} onChange={(e) => set("markVerified", e.target.checked)} className="size-3.5 accent-[var(--fg)]" />
          Source verified today
        </label>
        </div>
        <div className="flex items-center gap-2">
          {formError ? (
            <p role="alert" className="mr-2 text-[13px] text-danger">
              {formError}
            </p>
          ) : null}
          <Link href={cancelHref} className={buttonClass("ghost", "md")}>
            Cancel
          </Link>
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? "Saving…" : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}

function FormSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid gap-6 md:grid-cols-[13rem_1fr] md:gap-10">
      <div>
        <h2 className="text-[14px] font-semibold">{title}</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-fg-muted">{description}</p>
      </div>
      <div className="min-w-0 space-y-5">{children}</div>
    </section>
  );
}

function Field({ label, hint, error, htmlFor, children }: { label: string; hint?: string; error?: string; htmlFor: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="text-[13px] font-medium">
          {label}
        </label>
        {hint && !error ? <span className="text-[12px] text-fg-subtle">{hint}</span> : null}
        {error ? <span className="text-[12px] text-danger">{error}</span> : null}
      </div>
      {children}
    </div>
  );
}

function LinesInput({ id, value, onChange, rows, mono }: { id: string; value: string[]; onChange: (v: string[]) => void; rows: number; mono?: boolean }) {
  return (
    <textarea
      id={id}
      rows={rows}
      value={value.join("\n")}
      onChange={(e) => onChange(e.target.value.split("\n"))}
      className={cx(inputClass, mono && "font-mono text-[12.5px]")}
    />
  );
}

function PointsEditor({
  label,
  rows,
  onChange,
  errors,
}: {
  label: "Pros" | "Cons";
  rows: SkillFormValues["pros"];
  onChange: (rows: SkillFormValues["pros"]) => void;
  errors: Record<string, string>;
}) {
  const key = label.toLowerCase();
  return (
    <div>
      <p className="mb-1 text-[13px] font-medium">{label}</p>
      <p className="mb-2 text-[12.5px] text-fg-subtle">Add a source link when the point comes from someone else. Unlinked points read as your own assessment.</p>
      <div className="space-y-2">
        {rows.map((row, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[1fr_14rem_auto]">
            <input
              aria-label={`${label} ${i + 1}`}
              value={row.text}
              onChange={(e) => onChange(rows.map((r, j) => (j === i ? { ...r, text: e.target.value } : r)))}
              className={inputClass}
            />
            <input
              aria-label={`${label} ${i + 1} source URL`}
              type="url"
              value={row.sourceUrl}
              onChange={(e) => onChange(rows.map((r, j) => (j === i ? { ...r, sourceUrl: e.target.value } : r)))}
              className={cx(inputClass, "font-mono text-[12.5px]")}
              placeholder="Source URL (optional)"
            />
            <Button variant="ghost" size="sm" aria-label={`Remove ${label.toLowerCase()} ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))}>
              <X />
            </Button>
          </div>
        ))}
      </div>
      {errors[key] ? <p className="mt-2 text-[12.5px] text-danger">{errors[key]}</p> : null}
      <Button size="sm" className="mt-2" onClick={() => onChange([...rows, { text: "", sourceLabel: "", sourceUrl: "" }])}>
        <Plus />
        Add {label === "Pros" ? "pro" : "con"}
      </Button>
    </div>
  );
}

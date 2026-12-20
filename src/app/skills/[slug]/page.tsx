import matter from "gray-matter";
import { ArrowUpRight, ChevronRight, Pencil, ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { CodeBlock } from "@/components/code-block";
import { Collapsible } from "@/components/collapsible";
import { CopyButton } from "@/components/copy-button";
import { DeleteSkillButton } from "@/components/delete-button";
import { FavoriteButton } from "@/components/favorite-button";
import { Markdown } from "@/components/markdown";
import { EvaluationTypeLabel, FlagList, RecommendationLabel, RiskLabel, formatDate } from "@/components/skill-bits";
import { Tabs } from "@/components/tabs";
import { ButtonLink, Dot, SectionHeading, buttonClass, cx } from "@/components/ui";
import { VerifyButton } from "@/components/verify-button";
import { scanContent } from "@/lib/scan";
import { getCategories, getSkill, isWritable, listDiscovery, listSkills } from "@/lib/store";
import { AGENT_LABELS, EVALUATION_LABELS, KIND_LABELS, PLATFORM_LABELS, type Skill } from "@/lib/types";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const skill = await getSkill((await params).slug);
  return skill ? { title: skill.name, description: skill.description } : { title: "Not found" };
}

const KIND_NOTES: Record<Skill["kind"], string> = {
  skill: "Portable. Follows the open Agent Skills format (SKILL.md with name and description frontmatter), so the same folder works in any agent that supports skills.",
  plugin: "Agent-specific. Distributed as a plugin for a particular harness; the skills inside may still be portable.",
  "mcp-server": "Agent-specific integration. Runs as an MCP server process, which means it executes code on your machine.",
  instructions: "Instruction file (AGENTS.md, CLAUDE.md, .cursorrules). Loaded as project context rather than on demand.",
};

export default async function SkillPage({ params }: Params) {
  const { slug } = await params;
  const [skill, categories, library, discovery] = await Promise.all([getSkill(slug), getCategories(), listSkills(), listDiscovery()]);
  if (!skill) notFound();

  const writable = isWritable();
  const category = categories.find((c) => c.slug === skill.category);
  const evaluation = skill.evaluation;
  const alternatives = skill.alternatives
    .map((alt) => {
      const inLibrary = library.find((s) => s.slug === alt);
      if (inLibrary) return { slug: alt, name: inLibrary.name, description: inLibrary.description, recommendation: inLibrary.evaluation.recommendation, href: `/skills/${alt}`, queued: false };
      const queued = discovery.find((d) => d.slug === alt);
      if (queued) return { slug: alt, name: queued.name, description: queued.description, recommendation: queued.evaluation.recommendation, href: "/discover", queued: true };
      return null;
    })
    .filter((a): a is NonNullable<typeof a> => a !== null);
  // "No license" is already stated in the byline; the banner is for quality and trust concerns.
  const reviewFlags = skill.flags.filter((f) => f !== "unlicensed");
  const independentCommunity = evaluation.community.filter((c) => !c.byAuthor);
  const promotional = evaluation.community.filter((c) => c.byAuthor);
  const findings = scanContent(skill.content);
  const primaryInstall = skill.install[0]?.command;
  const sourceBase = githubFolderUrl(skill);

  let frontmatter: Record<string, unknown> = {};
  let body = "";
  if (skill.content) {
    try {
      const parsed = matter(skill.content);
      frontmatter = parsed.data;
      body = parsed.content;
    } catch {
      body = skill.content;
    }
  }

  const sections = [
    { id: "verdict", label: "Verdict", show: true },
    { id: "evidence", label: "Evidence", show: true },
    { id: "when-to-use", label: "When to use", show: skill.whenToUse.length > 0 },
    { id: "installation", label: "Installation", show: true },
    { id: "requirements", label: "Requirements", show: skill.dependencies.length > 0 },
    { id: "examples", label: "Examples", show: skill.examples.length > 0 },
    { id: "alternatives", label: "Alternatives", show: alternatives.length > 0 },
    { id: "repository", label: "Repository", show: Boolean(skill.repo) },
    { id: "security", label: "Security", show: true },
    { id: "skill-md", label: "SKILL.md", show: true },
    { id: "history", label: "History", show: evaluation.history.length > 0 },
  ].filter((s) => s.show);

  return (
    <div className="mx-auto flex max-w-6xl gap-12 px-4 py-8 lg:px-10 lg:py-10">
      <article className="min-w-0 flex-1">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1.5 text-[13px] text-fg-subtle">
          <Link href="/skills" className="hover:text-fg">
            Library
          </Link>
          <ChevronRight className="size-3.5" aria-hidden />
          <Link href={`/skills?category=${skill.category}`} className="hover:text-fg">
            {category?.name ?? skill.category}
          </Link>
        </nav>

        {/* Header */}
        <header className="border-b border-border pb-8">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-[28px] font-semibold leading-tight tracking-tight">{skill.name}</h1>
            <span className="font-mono text-[12px] text-fg-subtle">{KIND_LABELS[skill.kind]}</span>
          </div>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-fg-muted">{skill.description}</p>

          <div className="mt-6 max-w-2xl rounded-lg border border-border bg-bg-subtle px-4 py-3.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <RecommendationLabel recommendation={evaluation.recommendation} className="text-[13.5px] font-medium" />
              <span aria-hidden className="text-fg-subtle">·</span>
              <EvaluationTypeLabel type={evaluation.type} />
              {evaluation.evaluatedAt ? (
                <span className="font-mono text-[11.5px] text-fg-subtle">· {formatDate(evaluation.evaluatedAt)}</span>
              ) : null}
            </div>
            {evaluation.rationale ? <p className="mt-1.5 text-[13.5px] leading-6 text-fg/90">{evaluation.rationale}</p> : null}
          </div>

          <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-fg-muted">
            <span>
              by{" "}
              {skill.author.url ? (
                <a href={skill.author.url} target="_blank" rel="noreferrer noopener" className="font-medium text-fg hover:underline">
                  {skill.author.name}
                </a>
              ) : (
                <span className="font-medium text-fg">{skill.author.name}</span>
              )}
            </span>
            {skill.source.repo ? (
              <>
                <span aria-hidden className="text-fg-subtle">·</span>
                <span className="font-mono text-[12.5px]">{skill.source.repo}</span>
              </>
            ) : null}
            <span aria-hidden className="text-fg-subtle">·</span>
            <span>{skill.license.spdx === "UNKNOWN" ? "No license" : skill.license.spdx}</span>
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            {primaryInstall ? <CopyButton value={primaryInstall} label="Copy install" /> : null}
            {skill.content ? <CopyButton value={skill.content} label="Copy SKILL.md" /> : null}
            {skill.source.url ? (
              <a href={skill.source.url} target="_blank" rel="noreferrer noopener" className={buttonClass("secondary", "sm")}>
                View source
                <ArrowUpRight />
              </a>
            ) : null}
            <FavoriteButton slug={skill.slug} favorite={skill.favorite} disabled={!writable} variant="button" />
            {writable ? (
              <div className="ml-auto flex items-center gap-1">
                <ButtonLink href={`/skills/${skill.slug}/edit`} variant="ghost" size="sm">
                  <Pencil />
                  Edit
                </ButtonLink>
                <DeleteSkillButton slug={skill.slug} name={skill.name} />
              </div>
            ) : null}
          </div>

          {reviewFlags.length ? (
            <div className="mt-6 flex items-start gap-3 rounded-lg border border-warn/30 bg-warn/5 px-4 py-3">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
              <div className="text-[13px]">
                <p className="font-medium">Flagged during review</p>
                <FlagList flags={reviewFlags} className="mt-1" />
              </div>
            </div>
          ) : null}
          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 text-[13px] sm:grid-cols-3 xl:hidden">
            <Meta label="Agents">{skill.agents.map((a) => AGENT_LABELS[a]).join(", ")}</Meta>
            <Meta label="Last evaluated">{formatDate(evaluation.evaluatedAt)}</Meta>
            <Meta label="Skill last updated">{formatDate(skill.repo?.skillUpdatedAt)}</Meta>
            <Meta label="License">{skill.license.spdx === "UNKNOWN" ? "Not declared" : skill.license.spdx}</Meta>
            <Meta label="Last verified">{formatDate(skill.verifiedAt)}</Meta>
            {skill.source.ref ? (
              <Meta label="Pinned at">
                <span className="font-mono text-[12px]">{skill.source.ref}</span>
              </Meta>
            ) : null}
          </dl>
        </header>

        <div className="space-y-12 pt-10">
          <section aria-labelledby="verdict">
            <SectionHeading id="verdict">Verdict</SectionHeading>
            {skill.summary ? <p className="mb-6 max-w-2xl text-[14.5px] leading-7 text-fg/90">{skill.summary}</p> : null}
            <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-2">
              <PointList title="Pros" points={evaluation.pros} empty="No pros documented yet." />
              <PointList title="Cons" points={evaluation.cons} empty="No cons documented yet." />
            </div>
            <p className="mt-3 text-[12.5px] text-fg-subtle">
              Points with a source link come from that source. Unlinked points are Claude’s own assessment ({EVALUATION_LABELS[evaluation.type].label.toLowerCase()}), not user feedback.
            </p>
          </section>

          <section aria-labelledby="evidence">
            <SectionHeading id="evidence">Evidence</SectionHeading>
            <div className="space-y-6">
              <div>
                <h3 className="mb-2 text-[13px] font-medium">Community feedback</h3>
                {independentCommunity.length ? (
                  <ul className="divide-y divide-border rounded-lg border border-border">
                    {independentCommunity.map((c) => (
                      <CommunityRow key={c.url} item={c} />
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-lg border border-dashed border-border px-4 py-3 text-[13px] text-fg-muted">
                    No independent user feedback has been found and linked yet. Nothing on this page should be read as user sentiment.
                  </p>
                )}
                {promotional.length ? (
                  <>
                    <h4 className="mb-2 mt-4 text-[12.5px] font-medium text-fg-muted">From the author (promotional)</h4>
                    <ul className="divide-y divide-border rounded-lg border border-border">
                      {promotional.map((c) => (
                        <CommunityRow key={c.url} item={c} />
                      ))}
                    </ul>
                  </>
                ) : null}
              </div>
              <div>
                <h3 className="mb-2 text-[13px] font-medium">Independent testing</h3>
                {evaluation.testing ? (
                  <div className="rounded-lg border border-border px-4 py-3">
                    <p className="font-mono text-[11.5px] text-fg-subtle">
                      {evaluation.testing.executed ? "Executed" : "Not executed: instruction-level review"}
                      {evaluation.testing.date ? ` · ${formatDate(evaluation.testing.date)}` : ""}
                    </p>
                    <p className="mt-1.5 text-[13.5px] leading-6 text-fg/90">{evaluation.testing.summary}</p>
                    {evaluation.testing.scenarios.length ? (
                      <ul className="mt-2 space-y-1 text-[13px] text-fg-muted">
                        {evaluation.testing.scenarios.map((sc) => (
                          <li key={sc} className="flex gap-2">
                            <span aria-hidden className="text-fg-subtle">–</span>
                            {sc}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-border px-4 py-3 text-[13px] text-fg-muted">The skill hasn’t been run in a test environment yet.</p>
                )}
              </div>
            </div>
          </section>

          {skill.whenToUse.length ? (
            <section aria-labelledby="when-to-use">
              <SectionHeading id="when-to-use">When to use</SectionHeading>
              <ul className="max-w-2xl space-y-2">
                {skill.whenToUse.map((item) => (
                  <li key={item} className="flex gap-3 text-[14px] leading-6 text-fg/90">
                    <span aria-hidden className="mt-[11px] h-px w-3 shrink-0 bg-fg-subtle" />
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section aria-labelledby="installation">
            <SectionHeading id="installation">Installation</SectionHeading>
            <p className="mb-4 max-w-2xl text-[13.5px] leading-6 text-fg-muted">{KIND_NOTES[skill.kind]}</p>
            {skill.install.length ? (
              <Tabs
                items={await Promise.all(
                  skill.install.map(async (step, i) => ({
                    id: `install-${i}`,
                    label: step.label,
                    content: step.command.startsWith("/") ? (
                      <CodeBlock code={step.command} lang="text" title="Run inside Claude Code" />
                    ) : (
                      <CodeBlock code={step.command} lang="bash" title="Terminal" prompt />
                    ),
                  })),
                )}
              />
            ) : (
              <p className="text-[13.5px] text-fg-subtle">No install steps recorded.</p>
            )}
            <p className="mt-3 text-[12.5px] text-fg-subtle">
              Commands are shown for review and are never run by this library. Read the source before installing.
            </p>
          </section>

          {skill.dependencies.length ? (
            <section aria-labelledby="requirements">
              <SectionHeading id="requirements">Requirements</SectionHeading>
              <ul className="divide-y divide-border rounded-lg border border-border">
                {skill.dependencies.map((dep) => (
                  <li key={dep} className="px-4 py-2.5 text-[13.5px] text-fg/90">
                    {dep}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {skill.examples.length ? (
            <section aria-labelledby="examples">
              <SectionHeading id="examples">Examples</SectionHeading>
              <p className="mb-3 text-[13.5px] text-fg-muted">Prompts that should trigger this skill.</p>
              <div className="space-y-2">
                {skill.examples.map((example) => (
                  <div key={example} className="group flex items-start gap-3 rounded-lg border border-border bg-bg-subtle px-4 py-3">
                    <span aria-hidden className="select-none font-mono text-[13px] text-fg-subtle">
                      &gt;
                    </span>
                    <p className="flex-1 font-mono text-[13px] leading-6">{example}</p>
                    <CopyButton value={example} label="Copy prompt" compact className="-my-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100" />
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {alternatives.length ? (
            <section aria-labelledby="alternatives">
              <SectionHeading id="alternatives">Alternatives</SectionHeading>
              <ul className="divide-y divide-border rounded-lg border border-border">
                {alternatives.map((alt) => (
                  <li key={alt.slug} className="relative flex flex-col gap-1 px-4 py-3 transition-colors hover:bg-bg-subtle sm:flex-row sm:items-center sm:gap-6">
                    <div className="min-w-0 flex-1">
                      <Link href={alt.href} className="text-[13.5px] font-medium after:absolute after:inset-0">
                        {alt.name}
                      </Link>
                      {alt.queued ? <span className="ml-2 font-mono text-[11px] text-fg-subtle">in Discover</span> : null}
                      <p className="line-clamp-1 text-[13px] text-fg-muted">{alt.description}</p>
                    </div>
                    <RecommendationLabel recommendation={alt.recommendation} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {skill.repo ? (
            <section aria-labelledby="repository">
              <SectionHeading id="repository">Repository</SectionHeading>
              <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-4">
                <Stat label="Skill last updated" value={formatDate(skill.repo.skillUpdatedAt)} />
                <Stat label="Commits to this skill" value={skill.repo.skillCommits} />
                <Stat label="Skill contributors" value={skill.repo.skillContributors} />
                <Stat label="First published" value={formatDate(skill.repo.skillFirstCommit)} />
                <Stat label="Stars" value={skill.repo.stars} />
                <Stat label="Forks" value={skill.repo.forks} />
                <Stat label="Open issues" value={skill.repo.openIssues} />
                <Stat label="Repo contributors" value={skill.repo.repoContributors} />
              </dl>
              <p className="mt-3 text-[12.5px] text-fg-subtle">
                {skill.repo.method === "git-history"
                  ? "Counted from the repository’s git history"
                  : "From the GitHub API"}{" "}
                on {formatDate(skill.repo.fetchedAt)}
                {skill.repo.commit ? <> at <span className="font-mono">{skill.repo.commit}</span></> : null}.
                {skill.repo.stars === undefined ? " Stars, forks and issues need the GitHub API: run npm run refresh:stats locally." : ""}
                {" "}Popularity is one signal, never the verdict.
              </p>
            </section>
          ) : null}

          <section aria-labelledby="security">
            <SectionHeading id="security" action={<RiskLabel risk={skill.security.risk} />}>
              Security
            </SectionHeading>
            {skill.security.notes.length ? (
              <ul className="mb-6 max-w-2xl space-y-2">
                {skill.security.notes.map((note) => (
                  <li key={note} className="flex gap-3 text-[14px] leading-6 text-fg/90">
                    <span aria-hidden className="mt-[11px] h-px w-3 shrink-0 bg-fg-subtle" />
                    {note}
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="rounded-lg border border-border">
              <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                <p className="text-[13px] font-medium">Automated scan</p>
                <p className="font-mono text-[11.5px] text-fg-subtle">
                  {skill.content ? `${findings.length} ${findings.length === 1 ? "finding" : "findings"}` : "no content to scan"}
                </p>
              </div>
              {findings.length ? (
                <ul className="divide-y divide-border">
                  {findings.map((f) => (
                    <li key={f.id} className="px-4 py-3">
                      <p className="flex items-center gap-2 text-[13.5px] font-medium">
                        <Dot tone={f.severity === "high" ? "danger" : f.severity === "medium" ? "warn" : "muted"} />
                        {f.title}
                        <span className="font-mono text-[11.5px] font-normal text-fg-subtle">line {f.line}</span>
                      </p>
                      <p className="mt-1 text-[13px] text-fg-muted">{f.detail}</p>
                      <code className="mt-2 block truncate rounded bg-bg-muted px-2 py-1 font-mono text-[12px] text-fg-muted">{f.excerpt}</code>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-4 py-3 text-[13px] text-fg-muted">
                  {skill.content
                    ? "No risky patterns found in SKILL.md. Bundled scripts at the source are not scanned; review them before installing."
                    : "The original content isn’t mirrored here, so review it at the source."}
                </p>
              )}
            </div>
          </section>

          <section aria-labelledby="skill-md">
            <SectionHeading id="skill-md">SKILL.md</SectionHeading>
            {skill.content ? (
              <Tabs
                actions={<CopyButton value={skill.content} label="Copy SKILL.md" compact />}
                items={[
                  {
                    id: "preview",
                    label: "Preview",
                    content: (
                      <Collapsible label="SKILL.md">
                        <div className="rounded-lg border border-border px-5 py-6 sm:px-8">
                          {Object.keys(frontmatter).length ? <Frontmatter data={frontmatter} /> : null}
                          <Markdown baseUrl={sourceBase}>{body}</Markdown>
                        </div>
                      </Collapsible>
                    ),
                  },
                  {
                    id: "source",
                    label: "Source",
                    content: <CodeBlock code={skill.content} lang="markdown" title={`skills/${skill.slug}/SKILL.md`} lineNumbers maxHeight={640} />,
                  },
                ]}
              />
            ) : (
              <div className="rounded-lg border border-dashed border-border px-5 py-8 text-center">
                <p className="text-[14px] font-medium">Content not mirrored</p>
                <p className="mx-auto mt-1 max-w-md text-[13px] text-fg-muted">
                  {skill.license.note ?? "The upstream repository doesn’t declare a license that allows redistribution."}
                </p>
                {skill.source.url ? (
                  <a href={skill.source.url} target="_blank" rel="noreferrer noopener" className={buttonClass("secondary", "sm", "mt-4")}>
                    Read it at the source
                    <ArrowUpRight />
                  </a>
                ) : null}
              </div>
            )}
          </section>

          {evaluation.history.length ? (
            <section aria-labelledby="history">
              <SectionHeading id="history">Evaluation history</SectionHeading>
              <ol className="space-y-3 border-l border-border pl-5">
                {evaluation.history.map((h, i) => (
                  <li key={`${h.date}-${i}`} className="text-[13px]">
                    <p className="flex flex-wrap items-center gap-x-2 text-fg-muted">
                      <span className="font-mono text-[11.5px] text-fg-subtle">{formatDate(h.date)}</span>
                      <RecommendationLabel recommendation={h.recommendation} />
                      <EvaluationTypeLabel type={h.type} />
                    </p>
                    {h.note ? <p className="mt-1 text-fg-muted">{h.note}</p> : null}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>
      </article>

      {/* Aside */}
      <aside className="hidden w-60 shrink-0 xl:block">
        <div className="sticky top-24 space-y-8">
          <dl className="space-y-4 text-[13px]">
            <Meta label="Category">
              <Link href={`/skills?category=${skill.category}`} className="hover:underline">
                {category?.name ?? skill.category}
              </Link>
            </Meta>
            <Meta label="Agents">
              <ul className="space-y-0.5">
                {skill.agents.map((a) => (
                  <li key={a}>{AGENT_LABELS[a]}</li>
                ))}
              </ul>
            </Meta>
            {skill.tags.length ? (
              <Meta label="Tags">
                <span className="flex flex-wrap gap-x-2 gap-y-0.5 font-mono text-[12px] text-fg-muted">
                  {skill.tags.map((t) => (
                    <Link key={t} href={`/skills?q=${encodeURIComponent(t)}`} className="inline-flex min-h-6 items-center hover:text-fg">
                      #{t}
                    </Link>
                  ))}
                </span>
              </Meta>
            ) : null}
            <Meta label="License">
              {skill.license.spdx === "UNKNOWN" ? "Not declared" : skill.license.spdx}
              {skill.license.contentIncluded ? <span className="block text-[12px] text-fg-subtle">Mirrored with attribution</span> : null}
            </Meta>
            {skill.source.ref ? (
              <Meta label="Pinned at">
                <span className="font-mono text-[12px]">{skill.source.ref}</span>
              </Meta>
            ) : null}
            <Meta label="Recommendation">
              <RecommendationLabel recommendation={evaluation.recommendation} />
            </Meta>
            <Meta label="Last evaluated">{formatDate(evaluation.evaluatedAt)}</Meta>
            {skill.repo?.skillUpdatedAt ? <Meta label="Skill last updated">{formatDate(skill.repo.skillUpdatedAt)}</Meta> : null}
            <Meta label="Added">{formatDate(skill.addedAt)}</Meta>
            <Meta label="Last verified">
              <span className="flex items-center justify-between gap-2">
                {formatDate(skill.verifiedAt)}
                {writable ? <VerifyButton slug={skill.slug} /> : null}
              </span>
            </Meta>
          </dl>

          <nav aria-label="On this page" className="border-t border-border pt-6">
            <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-fg-subtle">On this page</p>
            <ul className="space-y-1.5 text-[13px]">
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="text-fg-muted transition-colors hover:text-fg">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </aside>
    </div>
  );
}

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="mb-0.5 text-[11.5px] text-fg-subtle">{label}</dt>
      <dd className="text-fg">{children}</dd>
    </div>
  );
}

function PointList({ title, points, empty }: { title: string; points: Skill["evaluation"]["pros"]; empty: string }) {
  return (
    <div className="bg-bg px-4 py-4">
      <h3 className="mb-3 text-[13px] font-medium">{title}</h3>
      {points.length ? (
        <ul className="space-y-2.5">
          {points.map((p) => (
            <li key={p.text} className="flex gap-2.5 text-[13.5px] leading-6 text-fg/90">
              <span aria-hidden className={cx("mt-[10px] size-1 shrink-0 rounded-full", title === "Pros" ? "bg-ok" : "bg-danger")} />
              <span>
                {p.text}
                {p.source ? (
                  <a href={p.source.url} target="_blank" rel="noreferrer noopener" className="ml-1.5 whitespace-nowrap font-mono text-[11.5px] text-fg-subtle underline-offset-2 hover:text-fg hover:underline">
                    {p.source.label} ↗
                  </a>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13px] text-fg-subtle">{empty}</p>
      )}
    </div>
  );
}

function CommunityRow({ item }: { item: Skill["evaluation"]["community"][number] }) {
  const tone = item.sentiment === "positive" ? "ok" : item.sentiment === "negative" ? "danger" : item.sentiment === "mixed" ? "warn" : "muted";
  return (
    <li className="px-4 py-3">
      <a href={item.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1.5 text-[13.5px] font-medium hover:underline">
        {item.title}
        <ArrowUpRight className="size-3 text-fg-subtle" />
      </a>
      <p className="mt-0.5 flex items-center gap-2 font-mono text-[11.5px] text-fg-subtle">
        <Dot tone={tone} />
        {PLATFORM_LABELS[item.platform]} · {item.sentiment}
        {item.date ? ` · ${formatDate(item.date)}` : ""}
      </p>
      {item.summary ? <p className="mt-1 text-[13px] text-fg-muted">{item.summary}</p> : null}
    </li>
  );
}

function Stat({ label, value }: { label: string; value: string | number | undefined }) {
  return (
    <div className="bg-bg px-4 py-3">
      <dt className="text-[11.5px] text-fg-subtle">{label}</dt>
      <dd className="mt-0.5 font-mono text-[14px] tabular-nums">{value === undefined || value === "—" ? <span className="text-fg-subtle">—</span> : typeof value === "number" ? value.toLocaleString("en") : value}</dd>
    </div>
  );
}

function Frontmatter({ data }: { data: Record<string, unknown> }) {
  return (
    <dl className="mb-8 divide-y divide-border overflow-hidden rounded-md border border-border bg-bg-subtle font-mono text-[12px]">
      {Object.entries(data).map(([key, value]) => (
        <div key={key} className="grid grid-cols-[7.5rem_1fr] gap-4 px-3 py-2">
          <dt className="text-fg-subtle">{key}</dt>
          <dd className="whitespace-pre-wrap break-words text-fg-muted">{typeof value === "string" ? value : JSON.stringify(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function githubFolderUrl(skill: Skill): string | undefined {
  if (skill.source.type !== "github" || !skill.source.repo) return undefined;
  const ref = skill.source.ref || "HEAD";
  return `https://github.com/${skill.source.repo}/blob/${ref}/${skill.source.path ?? ""}`.replace(/\/$/, "");
}

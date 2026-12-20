import matter from "gray-matter";
import { ArrowUpRight, ChevronRight, Minus, Pencil, Plus, ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { CodeBlock, InstallBlock } from "@/components/code-block";
import { Collapsible } from "@/components/collapsible";
import { CopyButton } from "@/components/copy-button";
import { DeleteSkillButton } from "@/components/delete-button";
import { FavoriteButton } from "@/components/favorite-button";
import { Markdown } from "@/components/markdown";
import { EvaluationTypeLabel, FlagList, RatingBreakdown, RatingMeter, RecommendationLabel, RiskLabel, formatDate } from "@/components/skill-bits";
import { plainSummary } from "@/components/skill-row";
import { Tabs } from "@/components/tabs";
import { ButtonLink, Dot, buttonClass, cx } from "@/components/ui";
import { VerifyButton } from "@/components/verify-button";
import { installTabs } from "@/lib/install";
import { scanContent } from "@/lib/scan";
import { getCategories, getSkill, isWritable, listDiscovery, listSkills } from "@/lib/store";
import { AGENT_LABELS, EVALUATION_LABELS, KIND_LABELS, PLATFORM_LABELS, type Ratings, type Recommendation, type Skill } from "@/lib/types";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const skill = await getSkill((await params).slug);
  return skill ? { title: skill.name, description: skill.summary || skill.description } : { title: "Not found" };
}

const KIND_NOTES: Record<Skill["kind"], string> = {
  skill: "Portable: follows the open Agent Skills format (SKILL.md with name and description frontmatter), so the same folder works in any agent that supports skills.",
  plugin: "Agent-specific: distributed as a plugin for a particular harness; the skills inside may still be portable.",
  "mcp-server": "Agent-specific integration: runs as an MCP server process, which means it executes code on your machine.",
  instructions: "Instruction file (AGENTS.md, CLAUDE.md, .cursorrules): loaded as project context rather than on demand.",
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
      if (inLibrary)
        return {
          slug: alt,
          name: inLibrary.name,
          author: inLibrary.author.name,
          recommendation: inLibrary.evaluation.recommendation as Recommendation | undefined,
          ratings: inLibrary.evaluation.ratings as Ratings,
          pro: inLibrary.evaluation.pros[0]?.text,
          summary: plainSummary(inLibrary),
          href: `/skills/${alt}`,
          queued: false,
        };
      const queued = discovery.find((d) => d.slug === alt);
      if (queued)
        return { slug: alt, name: queued.name, author: queued.author.name, recommendation: undefined, ratings: {} as Ratings, pro: undefined, summary: queued.rationale, href: "/discover", queued: true };
      return null;
    })
    .filter((a): a is NonNullable<typeof a> => a !== null);

  // "No license" is stated with the license itself; the banner is for quality and trust concerns.
  const reviewFlags = skill.flags.filter((f) => f !== "unlicensed");
  const independentCommunity = evaluation.community.filter((c) => !c.byAuthor);
  const promotional = evaluation.community.filter((c) => c.byAuthor);
  const findings = scanContent(skill.content);
  const sourceBase = githubFolderUrl(skill);
  const installs = installTabs(skill.install, skill.agents);
  const licensed = skill.license.spdx !== "UNKNOWN";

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

  const repoSentence = skill.repo
    ? [
        skill.repo.skillCommits !== undefined
          ? `${skill.repo.skillCommits.toLocaleString("en")} commits to this skill${skill.repo.skillContributors ? ` from ${skill.repo.skillContributors} contributor${skill.repo.skillContributors === 1 ? "" : "s"}` : ""}${skill.repo.skillFirstCommit ? ` since ${formatDate(skill.repo.skillFirstCommit)}` : ""}.`
          : "",
        skill.repo.repoContributors ? `${skill.repo.repoContributors.toLocaleString("en")} contributors across the repository.` : "",
        skill.repo.stars !== undefined ? `${skill.repo.stars.toLocaleString("en")} stars, ${skill.repo.forks?.toLocaleString("en") ?? "?"} forks, ${skill.repo.openIssues?.toLocaleString("en") ?? "?"} open issues.` : "",
      ]
        .filter(Boolean)
        .join(" ")
    : "";

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-8 lg:px-10 lg:pt-12">
      <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-1.5 text-[14px] text-fg-subtle">
        <Link href="/skills" className="hover:text-fg">
          Library
        </Link>
        <ChevronRight className="size-3.5" aria-hidden />
        <Link href={`/skills?category=${skill.category}`} className="hover:text-fg">
          {category?.name ?? skill.category}
        </Link>
      </nav>

      <div className="grid gap-x-14 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* ---------------------------------------------------- Overview, evaluation, pros and cons */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          <header>
            <h1 className="text-[32px] font-semibold leading-10 tracking-[-0.035em] sm:text-[40px] sm:leading-[48px]">{skill.name}</h1>
            <p className="mt-2 text-[16px] text-fg-muted">
              by{" "}
              {skill.author.url ? (
                <a href={skill.author.url} target="_blank" rel="noreferrer noopener" className="text-fg hover:underline">
                  {skill.author.name}
                </a>
              ) : (
                <span className="text-fg">{skill.author.name}</span>
              )}
              <span aria-hidden> · </span>
              <Link href={`/skills?category=${skill.category}`} className="hover:text-fg hover:underline">
                {category?.name ?? skill.category}
              </Link>
            </p>
            <p className="mt-6 max-w-2xl text-[20px] leading-8 tracking-[-0.01em] text-fg/85">{skill.summary || skill.description}</p>

            <div className="mt-8 flex flex-wrap items-center gap-2">
              <FavoriteButton slug={skill.slug} favorite={skill.favorite} disabled={!writable} variant="button" />
              {skill.source.url ? (
                <a href={skill.source.url} target="_blank" rel="noreferrer noopener" className={buttonClass("secondary", "sm")}>
                  View source
                  <ArrowUpRight />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              ) : null}
              {writable ? (
                <div className="ml-auto flex items-center gap-1">
                  <ButtonLink href={`/skills/${skill.slug}/edit`} variant="ghost" size="sm">
                    <Pencil />
                    <span className="max-sm:sr-only">Edit</span>
                  </ButtonLink>
                  <DeleteSkillButton slug={skill.slug} name={skill.name} />
                </div>
              ) : null}
            </div>

            {reviewFlags.length ? (
              <div className="mt-6 flex items-start gap-3 rounded-lg bg-warn/10 px-4 py-3 text-[14px]">
                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warn-text" aria-hidden />
                <div>
                  <p className="font-medium">Flagged during review</p>
                  <FlagList flags={reviewFlags} className="mt-1" />
                </div>
              </div>
            ) : null}
          </header>

          <Section id="evaluation" title="Evaluation" first>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <RecommendationLabel recommendation={evaluation.recommendation} className="text-[20px] [&>span:first-child]:size-2.5" />
              <RatingMeter ratings={evaluation.ratings} />
            </div>
            {evaluation.rationale ? <p className="mt-4 max-w-2xl text-[16px] leading-7 text-fg/90">{evaluation.rationale}</p> : null}
            <p className="mt-3 text-[14px] text-fg-subtle">
              <EvaluationTypeLabel type={evaluation.type} className="text-[14px]" />
              {evaluation.evaluatedAt ? <> · evaluated {formatDate(evaluation.evaluatedAt)}</> : null} ·{" "}
              <Link href="/guide#ratings" className="underline-offset-2 hover:text-fg hover:underline">
                How ratings work
              </Link>
            </p>
            <div className="mt-8">
              <RatingBreakdown ratings={evaluation.ratings} />
            </div>
            <p className="mt-4 text-[14px] leading-6 text-fg-muted">
              Security and compatibility are judged separately so strong ratings can’t hide them:{" "}
              <a href="#security" className="text-fg underline decoration-fg/30 underline-offset-2 hover:decoration-fg">
                {skill.security.risk === "high" ? "high risk" : skill.security.risk === "medium" ? "review needed" : "low risk"}
              </a>
              , works with {skill.agents.map((a) => AGENT_LABELS[a]).join(", ")}.
            </p>
          </Section>

          <Section id="pros-cons" title="Pros and cons">
            <div className="grid gap-10 md:grid-cols-2">
              <PointList kind="pros" points={evaluation.pros} />
              <PointList kind="cons" points={evaluation.cons} />
            </div>
            <p className="mt-8 text-[14px] leading-6 text-fg-subtle">
              {independentCommunity.length
                ? "Points with a source link cite that source. Unlinked points are Claude’s own assessment."
                : `No independent user feedback has been found yet, so these points are Claude’s own assessment (${EVALUATION_LABELS[evaluation.type].label.toLowerCase()}), not user experiences. Linked points cite their source.`}
            </p>
          </Section>
        </div>

        {/* ---------------------------------------------------- Install and essentials */}
        <aside aria-label="Install and details" className="mt-16 min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0">
          <div className="space-y-8 lg:sticky lg:top-24">
            <div>
              <h2 id="install" className="scroll-mt-24 text-[16px] font-semibold">
                Install
              </h2>
              <div className="mt-3">
                {installs.length ? (
                  <InstallBlock items={installs} />
                ) : (
                  <p className="text-[14px] text-fg-subtle">No install steps recorded. Follow the source’s README.</p>
                )}
              </div>
              <p className="mt-2.5 text-[12px] leading-5 text-fg-subtle">Shown for review and never run by Quiver. Read the source before installing.</p>
            </div>

            {skill.dependencies.length ? (
              <div>
                <h3 className="text-[14px] font-semibold">Requirements</h3>
                <ul className="mt-2 space-y-1.5">
                  {skill.dependencies.map((d) => (
                    <li key={d} className="flex gap-2.5 text-[14px] leading-6 text-fg-muted">
                      <span aria-hidden className="mt-[11px] h-px w-2.5 shrink-0 bg-fg-subtle" />
                      {d}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {skill.content ? <CopyButton value={skill.content} label="Copy SKILL.md" className="w-full justify-center" /> : null}

            <dl className="border-t border-border text-[14px]">
              <Fact label="Security">
                <a href="#security" className="hover:underline">
                  <RiskLabel risk={skill.security.risk} />
                </a>
              </Fact>
              <Fact label="Works with">{skill.agents.map((a) => AGENT_LABELS[a]).join(", ")}</Fact>
              <Fact label="Type">{KIND_LABELS[skill.kind]}</Fact>
              <Fact label="License">{licensed ? skill.license.spdx : "Not declared"}</Fact>
              {skill.repo?.skillUpdatedAt ? <Fact label="Updated">{formatDate(skill.repo.skillUpdatedAt)}</Fact> : null}
              <Fact label="Evaluated">{formatDate(evaluation.evaluatedAt)}</Fact>
              <Fact label="Verified">
                <span className="flex flex-wrap items-center justify-end gap-x-3">
                  {formatDate(skill.verifiedAt)}
                  {writable ? <VerifyButton slug={skill.slug} /> : null}
                </span>
              </Fact>
            </dl>
          </div>
        </aside>

        {/* ---------------------------------------------------- Everything else, in reading order */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          {skill.whenToUse.length || skill.examples.length ? (
            <Section id="usage" title="Usage">
              {skill.whenToUse.length ? (
                <>
                  <h3 className="text-[16px] font-semibold">When to use it</h3>
                  <Bullets items={skill.whenToUse} className="mt-3" />
                </>
              ) : null}
              {skill.examples.length ? (
                <>
                  <h3 className="mt-10 text-[16px] font-semibold">Example prompts</h3>
                  <ul className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border bg-code">
                    {skill.examples.map((example) => (
                      <li key={example} className="flex items-start justify-between gap-3 py-1.5 pl-4 pr-1.5">
                        <code className="min-w-0 whitespace-pre-wrap break-words py-0.5 font-mono text-[14px] leading-6 text-fg">{example}</code>
                        <CopyButton value={example} label={`Copy prompt: ${example}`} code />
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </Section>
          ) : null}

          <Section id="testing" title="Testing results">
            {evaluation.testing ? (
              <>
                <p className="flex flex-wrap items-center gap-x-2 text-[14px]">
                  <Dot tone={evaluation.testing.executed ? "ok" : "muted"} />
                  <span className="font-medium">{evaluation.testing.executed ? "Executed in an isolated environment" : "Not executed: instruction-level review"}</span>
                  {evaluation.testing.date ? <span className="text-fg-subtle">· {formatDate(evaluation.testing.date)}</span> : null}
                </p>
                <p className="mt-3 max-w-2xl text-[16px] leading-7 text-fg/90">{evaluation.testing.summary}</p>
                {evaluation.testing.scenarios.length ? <Bullets items={evaluation.testing.scenarios} className="mt-4" muted /> : null}
              </>
            ) : (
              <p className="text-[16px] leading-7 text-fg-muted">The skill hasn’t been run in a test environment yet.</p>
            )}
          </Section>

          <Section id="community" title="Community feedback">
            {independentCommunity.length ? (
              <ul className="space-y-5">
                {independentCommunity.map((c) => (
                  <CommunityRow key={c.url} item={c} />
                ))}
              </ul>
            ) : (
              <p className="max-w-2xl text-[16px] leading-7 text-fg-muted">
                No independent user feedback has been found and linked yet. Nothing on this page should be read as user sentiment.
              </p>
            )}
            {promotional.length ? (
              <>
                <h3 className="mt-8 text-[14px] font-semibold">From the author</h3>
                <ul className="mt-3 space-y-5">
                  {promotional.map((c) => (
                    <CommunityRow key={c.url} item={c} />
                  ))}
                </ul>
              </>
            ) : null}
          </Section>

          {alternatives.length ? (
            <Section id="alternatives" title="Alternatives">
              <ul className="border-t border-border">
                {alternatives.map((alt) => (
                  <li key={alt.slug} className="group relative grid gap-x-8 gap-y-2 border-b border-border py-5 sm:grid-cols-[minmax(0,1fr)_11rem]">
                    <div className="min-w-0">
                      <p className="text-[16px] font-semibold">
                        <Link href={alt.href} className="after:absolute after:inset-0 group-hover:underline">
                          {alt.name}
                        </Link>
                        <span className="ml-2 text-[14px] font-normal text-fg-subtle">
                          {alt.author}
                          {alt.queued ? " · in Discover" : ""}
                        </span>
                      </p>
                      <p className="mt-1 text-[14px] leading-6 text-fg-muted">{alt.pro ? <>Stands out for: {alt.pro.charAt(0).toLowerCase() + alt.pro.slice(1)}</> : alt.summary}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 sm:block sm:space-y-2">
                      <RecommendationLabel recommendation={alt.recommendation} />
                      {!alt.queued ? <RatingMeter ratings={alt.ratings} showCount={false} className="relative z-10 sm:flex" /> : null}
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          <Section id="security" title="Security" action={<RiskLabel risk={skill.security.risk} />}>
            {skill.security.notes.length ? <Bullets items={skill.security.notes} /> : null}
            <h3 className="mt-8 text-[14px] font-semibold">
              Automated scan
              <span className="ml-2 font-normal text-fg-subtle">
                {skill.content ? `${findings.length} ${findings.length === 1 ? "finding" : "findings"}` : "nothing mirrored to scan"}
              </span>
            </h3>
            {findings.length ? (
              <ul className="mt-3 space-y-4">
                {findings.map((f) => (
                  <li key={f.id}>
                    <p className="flex items-center gap-2 text-[14px] font-medium">
                      <Dot tone={f.severity === "high" ? "danger" : f.severity === "medium" ? "warn" : "muted"} />
                      {f.title}
                      <span className="text-[12px] font-normal text-fg-subtle">line {f.line}</span>
                    </p>
                    <p className="mt-0.5 text-[14px] text-fg-muted">{f.detail}</p>
                    <code className="mt-1.5 block truncate font-mono text-[12px] text-fg-muted">{f.excerpt}</code>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-[14px] leading-6 text-fg-muted">
                {skill.content
                  ? "No risky patterns found in SKILL.md. Bundled scripts at the source are not scanned; review them before installing."
                  : "The original content isn’t mirrored here, so review it at the source."}
              </p>
            )}
          </Section>

          <Section id="details" title="Technical details">
            <p className="max-w-2xl text-[14px] leading-6 text-fg-muted">{KIND_NOTES[skill.kind]}</p>
            <dl className="mt-6 border-t border-border text-[14px]">
              <Row label="Source">
                {skill.source.url ? (
                  <a href={skill.source.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 break-all hover:underline">
                    {skill.source.repo ? `${skill.source.repo}${skill.source.path ? `/${skill.source.path}` : ""}` : skill.source.url}
                    <ArrowUpRight className="size-3 shrink-0 text-fg-subtle" aria-hidden />
                  </a>
                ) : (
                  "Custom"
                )}
              </Row>
              {skill.source.ref ? (
                <Row label="Pinned revision">
                  <span className="font-mono text-[14px]">{skill.source.ref}</span>
                </Row>
              ) : null}
              <Row label="License">
                {licensed ? skill.license.spdx : "Not declared"}
                {skill.license.contentIncluded ? <span className="text-fg-subtle"> · SKILL.md mirrored with attribution</span> : null}
                {skill.license.note ? <span className="block text-fg-subtle">{skill.license.note}</span> : null}
              </Row>
              <Row label="Compatibility">{skill.agents.map((a) => AGENT_LABELS[a]).join(", ")}</Row>
              <Row label="Added to Quiver">{formatDate(skill.addedAt)}</Row>
              {skill.tags.length ? (
                <Row label="Tags">
                  <span className="flex flex-wrap gap-x-3">
                    {skill.tags.map((t) => (
                      <Link key={t} href={`/skills?q=${encodeURIComponent(t)}`} className="text-fg-muted hover:text-fg hover:underline">
                        {t}
                      </Link>
                    ))}
                  </span>
                </Row>
              ) : null}
            </dl>
            {skill.repo ? (
              <p className="mt-5 max-w-2xl text-[14px] leading-6 text-fg-muted">
                {repoSentence}{" "}
                <span className="text-fg-subtle">
                  Counted {skill.repo.method === "git-history" ? "from git history" : "from the GitHub API"} on {formatDate(skill.repo.fetchedAt)}.
                  {skill.repo.stars === undefined ? " Stars and issue counts weren’t reachable from the research environment." : ""}
                </span>
              </p>
            ) : null}
          </Section>

          <Section id="skill-md" title="Original instructions">
            {skill.content ? (
              <Tabs
                actions={<CopyButton value={skill.content} label="Copy SKILL.md" code />}
                items={[
                  {
                    id: "preview",
                    label: "Formatted",
                    content: (
                      <Collapsible label="SKILL.md">
                        {Object.keys(frontmatter).length ? <Frontmatter data={frontmatter} /> : null}
                        <Markdown baseUrl={sourceBase}>{body}</Markdown>
                      </Collapsible>
                    ),
                  },
                  {
                    id: "source",
                    label: "SKILL.md source",
                    content: <CodeBlock code={skill.content} lang="markdown" title={`skills/${skill.slug}/SKILL.md`} lineNumbers maxHeight={640} />,
                  },
                ]}
              />
            ) : (
              <div>
                <p className="max-w-2xl text-[16px] leading-7 text-fg-muted">
                  Not mirrored. {skill.license.note ?? "The upstream repository doesn’t declare a license that allows redistribution."}
                </p>
                {skill.source.url ? (
                  <a href={skill.source.url} target="_blank" rel="noreferrer noopener" className={buttonClass("secondary", "sm", "mt-4")}>
                    Read it at the source
                    <ArrowUpRight />
                  </a>
                ) : null}
              </div>
            )}
          </Section>

          {evaluation.history.length ? (
            <Section id="history" title="Evaluation history">
              <ol className="space-y-4">
                {evaluation.history.map((h, i) => (
                  <li key={`${h.date}-${i}`} className="text-[14px]">
                    <p className="flex flex-wrap items-center gap-x-3 text-fg-muted">
                      <span className="text-fg-subtle">{formatDate(h.date)}</span>
                      <RecommendationLabel recommendation={h.recommendation} />
                      <EvaluationTypeLabel type={h.type} />
                    </p>
                    {h.note ? <p className="mt-1 text-fg-muted">{h.note}</p> : null}
                  </li>
                ))}
              </ol>
            </Section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Section({ id, title, action, first, children }: { id: string; title: string; action?: ReactNode; first?: boolean; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={cx(first ? "mt-14" : "mt-16", "border-t border-border pt-10")}>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h2 id={id} className="scroll-mt-24 text-[20px] font-semibold leading-7 tracking-[-0.02em]">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Bullets({ items, className, muted }: { items: string[]; className?: string; muted?: boolean }) {
  return (
    <ul className={cx("space-y-2.5", className)}>
      {items.map((item) => (
        <li key={item} className={cx("flex gap-3 text-[16px] leading-7", muted ? "text-fg-muted" : "text-fg/90")}>
          <span aria-hidden className="mt-[13px] h-px w-3 shrink-0 bg-fg-subtle" />
          {item}
        </li>
      ))}
    </ul>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border py-2.5">
      <dt className="shrink-0 text-fg-subtle">{label}</dt>
      <dd className="min-w-0 text-right text-fg">{children}</dd>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-0.5 border-b border-border py-3 sm:grid-cols-[10rem_1fr]">
      <dt className="text-fg-subtle">{label}</dt>
      <dd className="min-w-0 text-fg">{children}</dd>
    </div>
  );
}

function PointList({ kind, points }: { kind: "pros" | "cons"; points: Skill["evaluation"]["pros"] }) {
  const Icon = kind === "pros" ? Plus : Minus;
  return (
    <div>
      <h3 className="flex items-center gap-2 text-[16px] font-semibold">
        <span aria-hidden className={cx("inline-flex size-5 items-center justify-center rounded-full", kind === "pros" ? "bg-accent/10 text-accent" : "bg-fg/[0.06] text-fg-muted")}>
          <Icon className="size-3" strokeWidth={2.5} />
        </span>
        {kind === "pros" ? "Pros" : "Cons"}
      </h3>
      {points.length ? (
        <ul className="mt-4 space-y-3">
          {points.map((p) => (
            <li key={p.text} className="flex gap-3 text-[16px] leading-7 text-fg/90">
              <span aria-hidden className={cx("mt-[13px] h-px w-3 shrink-0", kind === "pros" ? "bg-accent" : "bg-fg-subtle")} />
              <span>
                {p.text}
                {p.source ? (
                  <a href={p.source.url} target="_blank" rel="noreferrer noopener" className="ml-2 whitespace-nowrap text-[14px] text-fg-subtle underline-offset-2 hover:text-fg hover:underline">
                    {p.source.label} ↗
                  </a>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-[14px] text-fg-subtle">None documented yet.</p>
      )}
    </div>
  );
}

function CommunityRow({ item }: { item: Skill["evaluation"]["community"][number] }) {
  const tone = item.sentiment === "positive" ? "ok" : item.sentiment === "negative" ? "danger" : item.sentiment === "mixed" ? "warn" : "muted";
  return (
    <li>
      <a href={item.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1.5 text-[16px] font-medium hover:underline">
        {item.title}
        <ArrowUpRight className="size-3.5 text-fg-subtle" aria-hidden />
      </a>
      <p className="mt-0.5 flex items-center gap-2 text-[14px] text-fg-subtle">
        <Dot tone={tone} />
        {PLATFORM_LABELS[item.platform]} · {item.sentiment}
        {item.date ? ` · ${formatDate(item.date)}` : ""}
      </p>
      {item.summary ? <p className="mt-1 text-[14px] leading-6 text-fg-muted">{item.summary}</p> : null}
    </li>
  );
}

function Frontmatter({ data }: { data: Record<string, unknown> }) {
  return (
    <dl className="mb-8 divide-y divide-border overflow-hidden rounded-xl border border-border bg-code font-mono text-[12px]">
      {Object.entries(data).map(([key, value]) => (
        <div key={key} className="grid grid-cols-[7.5rem_1fr] gap-4 px-4 py-2">
          <dt className="text-fg-subtle">{key}</dt>
          <dd className="min-w-0 whitespace-pre-wrap break-words text-fg-muted [overflow-wrap:anywhere]">{typeof value === "string" ? value : JSON.stringify(value)}</dd>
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

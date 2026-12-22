import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CodeBlock } from "@/components/code-block";
import { PageHeader } from "@/components/page-header";
import { SectionHeading } from "@/components/ui";
import { EVALUATION_LABELS, EVALUATION_TYPES, RATING_CRITERIA, RATING_LABELS, RECOMMENDATIONS, RECOMMENDATION_LABELS } from "@/lib/types";

export const metadata: Metadata = { title: "Guide" };

const TREE = `quiver/
├── skills/
│   └── frontend-design/
│       ├── SKILL.md      # the skill, in the open Agent Skills format
│       └── skill.json    # Quiver's metadata: source, evaluation, install steps
└── data/
    ├── categories.json
    └── collections.json  # featured skills and curated collections`;

const SKILL_MD = `---
name: my-skill
description: What the skill does and when an agent should use it.
---

# My Skill

Step-by-step instructions the agent follows when the skill is active.`;

const sections = [
  { id: "how-it-works", label: "How Quiver works" },
  { id: "adding", label: "Adding skills" },
  { id: "managing", label: "Editing and deleting" },
  { id: "verdicts", label: "Reading a verdict" },
  { id: "ratings", label: "How ratings work" },
  { id: "installing", label: "Installing a skill" },
  { id: "safety", label: "Safety" },
  { id: "maintenance", label: "Keeping it current" },
];

export default function GuidePage() {
  return (
    <>
    <PageHeader
      title="Guide"
      description="Quiver is a personal library of AI agent skills, curated for design and engineering work. Every skill records where it came from, what it’s good and bad at, and whether it’s worth installing."
    />
    <div className="mx-auto flex max-w-6xl gap-12 px-4 py-8 lg:px-10 lg:py-10">
      <article className="min-w-0 max-w-3xl flex-1">
        <div className="space-y-14 text-[16px] leading-7 text-fg/90">
          <Section id="how-it-works" title="How Quiver works">
            <p>
              The repository is the database. Each skill is a folder under <Code>skills/</Code> with the original <Code>SKILL.md</Code> and a <Code>skill.json</Code> for
              everything Quiver knows about it. That means the folder you browse here is the same folder an agent can load.
            </p>
            <CodeBlock code={TREE} lang="text" title="Repository layout" />
            <p>
              Changes you make in the app are written to these files. Commit them with git to keep a history, or to undo a deletion.
            </p>
          </Section>

          <Section id="adding" title="Adding skills">
            <p>
              Open <Link href="/new" className="text-accent underline underline-offset-2">Add skill</Link> and choose how you found it:
            </p>
            <List
              items={[
                <><strong>GitHub URL.</strong> Link to the folder that contains SKILL.md. Quiver fetches the file and its license, fills in the author and install commands, and suggests a category.</>,
                <><strong>Post on X.</strong> Quiver reads the post through X’s public embed. If it links to a GitHub skill, that skill is imported instead.</>,
                <><strong>Upload or paste.</strong> Any SKILL.md file or text. Frontmatter is parsed for the name and description.</>,
                <><strong>From scratch.</strong> Write your own. It becomes a working skill as soon as it’s saved.</>,
              ]}
            />
            <p>Before anything is saved you see possible duplicates already in the library and anything the automated scan wants you to look at.</p>
            <p>The minimum a SKILL.md needs:</p>
            <CodeBlock code={SKILL_MD} lang="markdown" title="SKILL.md" lineNumbers />
          </Section>

          <Section id="managing" title="Editing and deleting">
            <List
              items={[
                <><strong>Edit</strong> any field from a skill’s page. Changing a verdict keeps the previous one in the skill’s evaluation history.</>,
                <><strong>Delete</strong> removes the skill’s folder. It’s recoverable from git until you commit.</>,
                <><strong>Favorite</strong> with the star on any row, card or skill page.</>,
                <><strong>Mark verified</strong> in a skill’s sidebar after re-checking the source.</>,
                <><strong>Categories</strong> can be added from the form (“New category…”) or by editing <Code>data/categories.json</Code>.</>,
              ]}
            />
          </Section>

          <Section id="verdicts" title="Reading a verdict">
            <p>Each verdict is one of five recommendations, with a short explanation:</p>
            <Table rows={RECOMMENDATIONS.map((r) => [RECOMMENDATION_LABELS[r].label, RECOMMENDATION_LABELS[r].criteria])} />
            <p>Every verdict also says where its evidence came from:</p>
            <Table rows={EVALUATION_TYPES.map((t) => [EVALUATION_LABELS[t].label, EVALUATION_LABELS[t].meaning])} />
            <p>
              Pros and cons with a source link come from that source. Points without a link are Claude’s own assessment and never stand in for what users have said.
              Posts by a skill’s author are listed separately as promotional.
            </p>
          </Section>

          <Section id="ratings" title="How ratings work">
            <p>
              Alongside the verdict, each skill is rated on six criteria. A rating is <strong>Strong</strong>, <strong>Adequate</strong> or <strong>Weak</strong>, or
              left as <strong>Not assessed</strong>. It always names its evidence (an independent test, community reports, instruction review or git history) and
              gives a one-line reason.
            </p>
            <Table rows={RATING_CRITERIA.map((c) => [RATING_LABELS[c].label, RATING_LABELS[c].question])} />
            <p>
              Output quality and reliability can’t be judged by reading instructions, so they stay Not assessed until a skill has been executed or real users have
              reported on it.
            </p>
            <p>
              The <strong>score</strong> (0 to 5, on the colored chip) comes from a 100-point scorecard. The ratings give up to 50 points, the kind of evidence 15,
              independent user reports 10, maintenance 15 and GitHub stars 10. Flags and security risk take points away. The verdict sets the range: 4.50 to 5 for
              Highly recommended, 3.50 to 4.49 for Recommended, 2.50 to 3.49 for Situational, and lower for the rest. So a score never contradicts its verdict,
              and the points set where it falls inside the range. No two skills show the same score. Hover a chip to see its points line by line, and treat the
              decimals as a way to rank skills, not as a measurement.
            </p>
            <p>
              Security and agent compatibility are kept out of the ratings on purpose and shown separately, so strong ratings can’t hide a risky install. The full
              rules for each level are in <Code>docs/rating-methodology.md</Code>, and <Code>npm run validate</Code> rejects a rating whose evidence doesn’t exist.
            </p>
          </Section>

          <Section id="installing" title="Installing a skill">
            <p>
              Each skill page has install commands to copy. Quiver never runs them. For Claude Code, a skill is a folder in <Code>~/.claude/skills/</Code> (all projects) or{" "}
              <Code>.claude/skills/</Code> (one project):
            </p>
            <CodeBlock code={"mkdir -p ~/.claude/skills\ncp -r skills/frontend-design ~/.claude/skills/"} lang="bash" title="Terminal" prompt />
            <p>
              The <Code>skills</Code> CLI installs from GitHub into several agents at once. Pass <Code>-a</Code> to pick an agent:
            </p>
            <CodeBlock code="npx skills add anthropics/skills --skill frontend-design -a claude-code" lang="bash" title="Terminal" prompt />
            <p>
              Portable skills follow the open Agent Skills format and work wherever skills are supported. Plugins, MCP servers and instruction files are tied to a
              particular agent, and each skill page says which kind it is.
            </p>
          </Section>

          <Section id="safety" title="Safety">
            <List
              items={[
                "External skills are untrusted until reviewed. Quiver downloads text only and never executes anything from a source.",
                "The automated scan looks for patterns like piped remote scripts, credential paths, prompt injection and permission bypasses. A clean scan means nothing obvious was found, not that a skill is safe.",
                "Only SKILL.md is mirrored. Scripts that a skill bundles stay at the source; read them there before installing.",
                "Content is mirrored only when the license allows it. Otherwise Quiver links to the source.",
              ]}
            />
          </Section>

          <Section id="maintenance" title="Keeping it current">
            <p>Two scripts refresh the evidence. Nothing runs on a schedule; run them when you want fresh data.</p>
            <CodeBlock code={"npm run refresh:stats   # stars, forks, issues and activity from GitHub\nnpm run validate        # check every skill's files and metadata"} lang="bash" title="Terminal" prompt />
            <p>
              <Code>refresh:stats</Code> uses the GitHub API and reads <Code>GITHUB_TOKEN</Code> if set. The research process for finding and evaluating new skills is written
              up in <Code>docs/research-process.md</Code>.
            </p>
          </Section>
        </div>
      </article>

      <aside className="hidden w-52 shrink-0 xl:block">
        <nav aria-label="On this page" className="sticky top-24">
          <p className="mb-3 text-[12px] font-medium text-fg-subtle">On this page</p>
          <ul className="space-y-1.5 text-[14px]">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-fg-muted transition-colors hover:text-fg">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
    </div>
    </>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <SectionHeading id={id}>{title}</SectionHeading>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Code({ children }: { children: ReactNode }) {
  return <code className="rounded border border-border bg-bg-muted px-1 py-0.5 font-mono text-[0.84em]">{children}</code>;
}

function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3">
          <span aria-hidden className="mt-[13px] h-px w-3 shrink-0 bg-fg-subtle" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Table({ rows }: { rows: string[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[14px]">
        <tbody className="divide-y divide-border border-y border-border">
          {rows.map(([a, b]) => (
            <tr key={a}>
              <th scope="row" className="w-48 py-3 pr-6 text-left align-top font-medium">
                {a}
              </th>
              <td className="py-3 text-fg-muted">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

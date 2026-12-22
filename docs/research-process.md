# Research process

How skills get into Quiver, how they are evaluated, and what the most recent research pass did and did not manage to check. Ratings have their own rules in [rating-methodology.md](rating-methodology.md).

Nothing here runs on a schedule. A research pass is a manual session, by you or by an agent, following these steps.

## 1. Find candidates

Sources, in rough order of signal:

1. Repositories you name, and the repositories of practitioners already in the library.
2. Official skill collections from tool and platform makers (Anthropic, Vercel, Supabase, Cloudflare, Sentry, Expo, Figma, Google, OpenAI, Stripe).
3. Directories and awesome lists. Use these to find candidates only, never to import in bulk.
4. Community discussion (Reddit, GitHub issues and discussions, X, blogs), mainly as evidence about skills already found.

Look past popularity. A small repository with precise instructions beats a starred one with vague prompts.

## 2. Verify the source

Before a candidate goes anywhere:

- Clone the repository with full history (`git clone --filter=blob:none`) so stats come from git, not from a page someone wrote.
- Confirm the `SKILL.md` exists at the path you record, with `name` and `description` frontmatter.
- Record the commit you reviewed as the pinned ref.
- Read the license. If it doesn't allow redistribution, or attaches conditions such as NonCommercial or ShareAlike, set `contentIncluded: false` and link to the source instead of mirroring.
- Evaluate each skill on its own, even when a repository holds dozens. Don't give a whole repository one verdict.

Candidates that are verified but not worth evaluating yet aren't added to the app. They're listed under *Considered, not added* in the latest pass below, with a one-line reason.

## 3. Review for safety

Never run an install command, script or hook from a skill outside an isolated sandbox. Review by reading first:

- **Frontmatter hooks.** These run code when the agent stops or a tool is called.
- **Bundled scripts.** Also check what they download at first run.
- **Instructions and permissions.** Look for prompt injection, requests for credentials or home-directory paths, and permission bypasses.
- **Dependencies.** Check pinning, and whether any are fetched over the network.

Quiver's importer runs a static scan (`src/lib/scan.ts`) on every `SKILL.md`. A clean scan means nothing obvious was found, not that a skill is safe.

## 4. Gather evidence

Three kinds, always kept apart on the page:

| Evidence | What counts | What doesn't |
| --- | --- | --- |
| Community feedback | Reports from people who used the skill, each linked to the original post or issue | Anything the author or vendor published, which is recorded but marked `byAuthor` |
| Independent test | Running the skill, or its tooling, in an isolated sandbox on a realistic task, ideally with and without it | Reading the instructions and imagining the output |
| Instruction review | A structured reading of the instructions, structure, dependencies and history | Any claim about output quality or reliability |

Never write feedback that wasn't found. If none exists, say so; the detail page shows that disclosure automatically.

## 5. Decide

- **Ratings:** six criteria, each with a level, the evidence behind it and a one-line reason. `npm run validate` rejects a rating whose evidence isn't recorded.
- **Verdict:** Highly recommended, Recommended, Situational, Experimental or Not recommended, with a short explanation.
- **Pros and cons:** specific and checkable. "Long (678 lines), so it costs context" is useful; "very powerful" is not.
- **Alternatives:** when two skills overlap, link them and say which is stronger for which job. Don't keep redundant skills just to fill a category.

## 6. Refresh

When asked to refresh:

1. Pull each source repository and compare against the pinned ref.
2. Re-run `npm run refresh:stats` (GitHub API; reads `GITHUB_TOKEN`) or recompute git-history stats.
3. Look for new skills in known repositories and new repositories from the sources above.
4. Re-check community sources for new reports.
5. When a verdict changes, keep the old one: the edit form's "Re-evaluated today" appends to the evaluation history instead of overwriting it.

## Pass of 2026-12-21

Scope: the work the previous pass couldn't do: repository statistics, community feedback, and with/without tests.

### What was checked

- **Stars, forks and open issues** for all 22 source repositories, read through GitHub's search API on 21 Dec 2026. Open issues exclude pull requests. None of the repositories is archived. Each detail page says which figures come from git history and which from the API.
- **GitHub issues for every skill.** Each skill's repository was searched for issues naming the skill (for single-skill repositories, the most-reacted issues). Of about 300 results, 78 reports were linked: ones that describe using the skill or a concrete defect in it. Spam, marketplace promotions, translations and repository-wide audits were left out.
  - Reports filed by maintainers are marked as from the author and carry no sentiment.
  - Every defect that changed a rating or a con was checked against the skill's files at the pinned commit. Reports already fixed there (for example a secret-printing example in systematic-debugging) were not linked as current problems.
  - 35 skills now have linked reports. Seven have none: accessibility-audit, figma-design-to-code, ios-design-guidelines, property-based-testing, sharp-edges, differential-review and web-perf.
- **With/without tests** of four skills in headless Claude Code. Each run used a throwaway folder holding only the skill under test, project-only settings and no MCP servers, with shell and web access off unless the task needed tests. Each condition ran twice, and the prompts were identical apart from naming the skill.

| Skill | Task | Result |
| --- | --- | --- |
| frontend-design | Build a landing page with pricing and a billing toggle | Both skill pages ranked above both baselines in a blinded review and had fewer generated-UI tells. Accessibility was mixed. |
| impeccable | Critique and fix a page planted with generated-UI problems | Both skill pages won the blinded review, but Impeccable's own detector flagged one of them more heavily than either baseline. |
| review-animations | Review and fix a dialog with nine planted motion problems | Both conditions fixed all nine. Asking for the skill by name fails: it only loads via `/review-animations`. |
| systematic-debugging | Fix a failing test caused by a time-zone bug | Both conditions fixed the root cause; the skill doubled turns and cost. |
| make-interfaces-feel-better | Review and fix a file panel with 11 planted interface-detail problems, checked in a browser | Both conditions fixed all 11. The skill's runs used its review format (coverage table, rejected candidates, unverified checks) and cost a little more. |
| property-based-testing | Test and fix a money module with four planted bugs | Both conditions found all four and both used fast-check. Skill runs wrote more properties (7-9 versus 4-5) and fewer examples, at the same cost. |
| differential-review | Security review of a feature branch with five planted vulnerabilities | Both conditions found all five in the same severity order. Skill reports added coverage, blast-radius and history sections at about 1.5 times the cost. |

The last three were run later the same day. Like review-animations, they show no gain in what was found, because the baseline already caught every planted problem. A harder task with subtler problems would be needed to show a difference in results.

### Harder tests

A second round used subtler tasks, vaguer prompts and 3 runs per condition. Each scorer was checked first: 0 on the untouched fixture and full marks on a hand-fixed copy.

| Skill | Task | With the skill | Without |
| --- | --- | --- | --- |
| make-interfaces-feel-better | "Polish pass" on a bottom bar with nine subtle problems, checked in a browser | 9, 8 and 9 of 9 | 6, 4 and 5 of 9 |
| review-animations | Same task, as a third condition | 6, 5 and 5 of 9: fixed motion problems no baseline run fixed, but left non-motion ones | 6, 4 and 5 of 9 |
| systematic-debugging | A failure that appears only when tests run together, caused by an in-place sort in another file, with a time-zone decoy | 3 of 3 fixed at the source, at about twice the turns and cost | 3 of 3, none took the decoy |
| property-based-testing | Five edge-case bugs in interval and truncation helpers, fast-check not installed | 3 of 3 fixed all five; every run installed fast-check | 3 of 3 fixed all five with example tests only |
| differential-review | Four-commit branch with six subtle vulnerabilities and four risky-looking but safe changes | 3 of 3 found all six, no false alarms; fuller reports | 3 of 3 found all six, no false alarms |

### More skills on the same fixtures

Three more skills ran later the same day on fixtures that were already checked, compared with the baselines recorded above.

| Skill | Task | With the skill | Without |
| --- | --- | --- | --- |
| emil-design-eng | Subtle "polish pass" (9 problems) | 9, 9 and 8 of 9, at no extra cost | 6, 4 and 5 |
| emil-design-eng | Easier polish task (11 problems) | 11 of 11 in both runs | 11 of 11 |
| web-design-guidelines | Subtle "polish pass" (9 problems) | 7, 7 and 7 of 9 | 6, 4 and 5 |
| web-design-guidelines | Easier polish task (11 problems) | 11 of 11 in both runs | 11 of 11 |
| test-driven-development | Five edge-case bugs in interval and truncation helpers | All five in 3 of 3 runs, each writing failing tests first | All five in 3 of 3, fixing code before writing tests |

A scorer flaw surfaced here: the easier task's keyboard check read a fading button before its transition finished. It now waits 300 ms, and every run on that task, old and new, was rescored. All score 11 of 11, so earlier records were unaffected.

**What changed as a result:**
- emil-design-eng matched make-interfaces-feel-better on the subtle task for about a quarter less per run. Both are recorded as the strongest options for interaction polish.
- make-interfaces-feel-better shows the clearest measured gain in any Quiver test. It stays Recommended. Output quality stays Adequate, because the rating rules need a clear gain in more than one scenario, and it tied on the easier task.
- systematic-debugging moved from Recommended to **Situational**. In two tests the baseline found the root cause every time, and the skill roughly doubled turns and cost; its one linked user report describes a limitation.
- The other verdicts are unchanged. Each record now describes both tests.

**Limits:**
- One fixture per skill in each round, written for this test, so results may not carry over to other codebases.
- In the security review, chained shell commands were blocked by the git-only permission in both conditions; the agents fell back to single commands.

  Test fixtures, transcripts and scoring scripts were kept outside the repository; the method and numbers are on each skill's detail page.

## Pass of 2026-12-22

Four more skills were tested with and without the skill.

| Skill | Task | With the skill | Without |
| --- | --- | --- | --- |
| anti-ui-slop | Landing page, ten pages ranked blind together | 1st and 2nd of 10, no accessibility violations, $1.00 per run | 9th and 10th, $0.59-0.61 |
| hallmark | Same | 3rd and 6th; one page had a definition-list error; $1.70 per run, 51-59 turns | Same |
| ui-ux-pro-max | Same | 4th and 8th, no accessibility violations, $0.83 per run | Same |
| vercel-react-best-practices | Next.js dashboard with nine planted performance problems | 8 of 9 in every run; the ninth (server-side fetching) explained but held back | 9 of 9 in every run |

The two earlier frontend-design pages were ranked in the same blind review and came 5th and 7th.

**What this does and doesn't show:**
- On the landing page, all three design skills beat the baseline, and anti-ui-slop did best. But their runs could use a shell to run the skill's scripts and screenshot their own page, while the baseline and frontend-design runs could not.
- **Fairer rerun.** The no-skill and frontend-design conditions were run again (2 runs each) with the same shell access, and all ten shell-equipped pages were ranked together: anti-ui-slop 1st and 2nd, frontend-design 3rd and 5th, hallmark 4th and 8th, ui-ux-pro-max 6th and 10th, no skill 7th and 9th. With a shell, the no-skill pages had no accessibility violations and none of the generic patterns. So hallmark's and ui-ux-pro-max's earlier lead came mostly from seeing the render; anti-ui-slop's held. The reviewer had seen six of the pages before, so this ranking was blind only for the four new ones. 
- **Fully blind review.** A separate reviewing agent, given only the shuffled first-screen screenshots (desktop and phone) and the brief, ranked the same ten pages: anti-ui-slop 1st and 2nd, frontend-design 3rd and 6th, hallmark 4th and 5th, no skill 7th and 8th, ui-ux-pro-max 9th and 10th. It was told nothing about skills or conditions, and the key was kept in a folder it was not shown. Its limits: first screens only, and it is a model, not a human designer.
- **What changed:** anti-ui-slop ranked first and second in all three reviews, so it moved from Situational to Recommended (output quality stays Adequate: one task). The reviewers disagreed on hallmark (above no skill in the blind review, level in the other) and ui-ux-pro-max (last in the blind review), and both pages say so.
- The shell was wider than intended: the runs also used `ls`, `sed` and headless Chrome, and wrote screenshot helpers to temporary folders. Nothing reached outside their own files and temporary folders; one hallmark run installed puppeteer-core into its run folder, as hallmark's render step expects. Future runs should block other commands explicitly.
- While the runs were in progress, the network proxy refused 20 connections to huggingface.co. No run's transcript or bundled script refers to that host, and another refused connection came while only the scoring scripts were running, so they come from something else in this environment, not from the skills under test.
- The React rules gave no gain: the model already knew all nine fixes. Runs with the skill were more cautious about the riskiest change and cost about 20% more.
- design-taste-frontend was not tested. It installs a Stop hook that runs a 1,800-line script from a large toolkit of browser and process helpers, too much to review line by line for a test run.

### The two X posts

Read through X's oEmbed service, with each short link resolved to its real target. Both posts were dated 20 Dec 2026.

- **@stopslopai, "Install taste. 7 skills":** Impeccable, Vercel's web interface guidelines, Anti UI Slop, Make Interfaces Feel Better, Taste Skill and Emil Kowalski's skill. The seventh is cut off in the embed. Four were already in the library; the post links Vercel's guidelines repository, whose rules Quiver's web-design-guidelines skill already bundles.
  - **Added: make-interfaces-feel-better** (`jakubkrehel/make-interfaces-feel-better`, MIT). The post links Jakub Krehel's article; this is his skill of the same name. Instruction-only, specific, and complementary to emil-design-eng. Recommended.
  - **Added: anti-ui-slop** (`uizze/uizze`, Apache-2.0). The post links uizze.com; this is UIZZE's skill of that name. Its finish gate is useful, but most playbooks are adapted from Impeccable and it points to a paid MCP. Situational, flagged as redundant.
- **@saurra3h, "craft":** nine design skills sold with a paid product (pro.beui.dev). There is no public source to verify or mirror, so nothing was added. The post's with/without video is the seller's own material, not independent evidence.


- **Ratings from evidence:** output quality and reliability are now rated for the four tested skills (Adequate: one task each), and from linked reports for mcp-builder, web-artifacts-builder and webapp-testing (reliability Weak) and supabase-postgres-best-practices (output quality Weak).
- **Verdicts:** supabase-postgres-best-practices moved from Recommended to Situational, because of reported correctness errors, one confirmed at the pinned commit. Every other verdict held; rationales were rewritten where the evidence changed the reasoning.
- **Data corrections:**
  - doc-coauthoring has no license file or field, so its license is now Unknown and its content is no longer mirrored.
  - security-threat-model comes from a repository now marked deprecated, with no maintained copy found; it is flagged Outdated.
  - AccessLint's MIT license is declared only in its README and marketplace file; that is now noted.
- Each changed evaluation keeps its previous verdict in its history.

### Replication from a second session

A separate cloud session, with no network beyond GitHub clones, re-ran five of the tested skills on different tasks:
- frontend-design and impeccable: build a pricing page
- impeccable: critique and fix a flawed pricing page
- emil-design-eng and review-animations: fix a janky modal with 14 planted problems
- systematic-debugging: find a seeded shared-state bug

Each ran twice, with and without the skill, in isolated folders without shell access. The debugging task was the one exception: it allowed `node` and `npm test`.

The results agree with the earlier tests, and no verdict or rating changed:
- **frontend-design and impeccable:** produced less templated pages than the baseline, and fewer accessibility and phone-layout failures.
- **The two motion skills:** added precision, not coverage. The baseline also fixed all 14 planted problems.
- **systematic-debugging:** showed no gain.

Each skill page gets one line under *Testing results*. The briefs, outputs, grading and scripts are in [docs/testing/2026-12-22](testing/2026-12-22/README.md).

### What could not be checked

- **Hacker News** (22 December). Searched with the public Hacker News search API (hn.algolia.com) for each skill's repository and name. Kept only comments that name the skill distinctively, read each one, and linked 57 across 16 skills, each with its own date and sentiment. Comments about Superpowers as a whole were filed under the skill they discuss; where none was named, under writing-plans, its planning core. Verdicts were reviewed and none changed; four skills gained an Adequate output-quality rating based on user reports.
- **Reddit and X.** Still not searched. Reddit can't be allowed from inside a session; it has to be added in the environment's network settings. X's search needs a signed-in browser or a paid API key.
- **SwiftUI and Expo skills.** No Xcode or simulator on Linux.
- **A screen-reader pass.** Not possible in this container.

## Pass of 2026-12-20

Scope: the 32 repositories you listed, plus five found while researching them.

### What was checked

- All 37 repositories cloned with full history. Commit counts, contributors and last-change dates come from git, for the repository and for each skill's folder.
- Each `SKILL.md`, its frontmatter, bundled files and license read; hooks and scripts reviewed by reading.
- 42 skills evaluated into the library. 24 more verified and considered, but not added (listed below).
- Two skills partly executed in an isolated sandbox with an empty environment:
  - **Impeccable:** its detector ran on Quiver's own source.
  - **Sentry's skill-scanner:** ran against five real skills and a planted malicious fixture.

  The results, including what each tool missed, are on their detail pages.

### What could not be checked

- **Community feedback.** This environment's network blocks Reddit, X and the GitHub API for repositories outside the session, so no user reports could be collected. Every skill is marked as having none, and its pros and cons are labelled as Claude's own assessment.
- **Stars, forks and issue counts.** These need the GitHub API, which was blocked for the same reason. Maintenance is judged from git history instead, and stars are left empty rather than guessed. Run `npm run refresh:stats` where the API is reachable.
- **With/without comparisons of generated UI.** No agent could be run against a design task here, so output quality and reliability stay "Not assessed" for 40 of 42 skills.
- **Native platforms.** No Xcode or simulator, so the SwiftUI and iOS skills are instruction-reviewed only.

### Repository coverage

| Repository | In library | Considered | Notes |
| --- | --- | --- | --- |
| anthropics/skills | 8 | 1 | Evaluated skill by skill; the bundle installs as one plugin |
| pbakaus/impeccable | 1 | 0 | Detector executed |
| nextlevelbuilder/ui-ux-pro-max-skill | 1 | 0 | |
| emilkowalski/skills | 2 | 1 | |
| figma/mcp-server-guide | 1 | 0 | No root license, so nothing mirrored |
| Nutlope/hallmark | 1 | 0 | |
| Leonxlnx/taste-skill | 1 | 0 | Ships a frontmatter Stop hook; flagged |
| ehmo/platform-design-skills | 1 | 0 | |
| google-labs-code/stitch-skills | 0 | 1 | Most sibling skills need the Stitch MCP server |
| AvdLee/SwiftUI-Agent-Skill | 1 | 0 | |
| mattpocock/skills | 1 | 1 | |
| obra/superpowers | 7 | 1 | |
| addyosmani/agent-skills | 1 | 2 | |
| vercel-labs/agent-skills | 4 | 3 | |
| openai/skills | 1 | 1 | |
| OthmanAdi/planning-with-files | 1 | 0 | Five lifecycle hooks; flagged |
| supabase/agent-skills | 1 | 0 | |
| cloudflare/skills | 1 | 0 | |
| stripe/ai | 0 | 1 | Only relevant once a project takes payments |
| getsentry/skills | 1 | 1 | Scanner executed |
| trailofbits/skills | 4 | 1 | |
| trailofbits/claude-code-config | 0 | 0 | Claude Code rules, commands, hooks and settings, not skills |
| vercel-labs/agent-browser | 1 | 0 | A browser CLI; the skill is a thin pointer to it |
| expo/skills | 1 | 0 | |
| remotion-dev/skills | 0 | 1 | No root license |
| deanpeters/Product-Manager-Skills | 0 | 2 | 97 skills, CC BY-NC-SA 4.0; two picked for PRDs and research synthesis, not mirrored |
| coreyhaines31/marketingskills | 0 | 1 | |
| AccessLint/skills | 1 | 0 | |
| smukh/a11y-agent-skills | 0 | 1 | Overlaps AccessLint |
| VoltAgent/claude-code-skills | 0 | 0 | A README-only directory; used to find candidates |
| finfin/awesome-frontend-skills | 0 | 0 | A README-only list with no license; used to find candidates |
| agentskills/agentskills | 0 | 0 | The Agent Skills specification, which Quiver's format follows |
| storybookjs/skills | 0 | 1 | Found beyond the list |
| greensock/gsap-skills | 0 | 1 | Found beyond the list |
| cloudai-x/threejs-skills | 0 | 1 | Found beyond the list |
| addyosmani/web-quality-skills | 0 | 1 | Found beyond the list |
| GoogleChrome/modern-web-guidance | 0 | 1 | Found beyond the list |

### Considered, not added

Verified at their source but not evaluated: each overlaps a stronger skill already in the library, serves a narrow case, or has a license that stops it being mirrored. The reasons below were written at review time. To add one, import it from its link and evaluate it like any other skill.

| Skill | Repository | Why it was considered |
| --- | --- | --- |
| [accessibility-engineering](https://github.com/addyosmani/agent-skills/tree/main/skills/accessibility-engineering) | addyosmani/agent-skills | Audits and fixes WCAG 2.2 AA issues with axe-core or pa11y via a bundled script. Overlaps with the AccessLint audit; compare remediation quality before adding. |
| [animate](https://github.com/emilkowalski/skills/tree/main/skills/animate) | emilkowalski/skills | Construction counterpart to review-animations: builds motion in the order that decides whether it feels right, and sometimes concludes nothing should animate. |
| [canvas-design](https://github.com/anthropics/skills/tree/main/skills/canvas-design) | anthropics/skills | Static visual pieces (posters, covers) with a design-philosophy-first approach. Possibly redundant with frontend-design for your work; worth comparing before adding. |
| [copywriting](https://github.com/coreyhaines31/marketingskills/tree/main/skills/copywriting) | coreyhaines31/marketingskills | Landing-page copy is often what makes AI-built sites feel generic. One of 40+ marketing skills in a very active repo; worth testing on a real page. |
| [deploy-to-vercel](https://github.com/vercel-labs/agent-skills/tree/main/skills/deploy-to-vercel) | vercel-labs/agent-skills | Shortens the gap between a finished prototype and a shareable URL. Overlaps with doing it by hand, so it needs testing before earning a place. |
| [find-bugs](https://github.com/getsentry/skills/tree/main/skills/find-bugs) | getsentry/skills | Short branch-review checklist from Sentry. Likely redundant with requesting-code-review and differential-review; keep only if it finds things they miss. |
| [frontend-ui-engineering](https://github.com/addyosmani/agent-skills/tree/main/skills/frontend-ui-engineering) | addyosmani/agent-skills | Broad production-UI guidance (layout, state, WCAG). Heavy overlap with frontend-design plus impeccable; evaluate whether it adds anything distinct. |
| [gsap-core](https://github.com/greensock/gsap-skills/tree/main/skills/gsap-core) | greensock/gsap-skills | Found beyond the provided list (via awesome-frontend-skills). Official GreenSock skill; covers matchMedia for reduced motion. Last updated March 2026. |
| [improve-codebase-architecture](https://github.com/mattpocock/skills/tree/main/skills/engineering/improve-codebase-architecture) | mattpocock/skills | Finds 'deepening' refactors and renders an HTML report. Depends on sibling skills (codebase-design, grilling), so it only works with the bundle installed. |
| [modern-web-guidance](https://github.com/GoogleChrome/modern-web-guidance/tree/main/skills/modern-web-guidance) | GoogleChrome/modern-web-guidance | Found beyond the provided list. Chrome team's searchable guides on current web-platform features (popover, anchor positioning, view transitions). Its description demands to run first on every frontend task, which is pushy. |
| [playwright](https://github.com/openai/skills/tree/main/skills/.curated/playwright) | openai/skills | Drives a real browser through playwright-cli for agent-led QA. Third option alongside webapp-testing and agent-browser; worth a side-by-side. |
| [prd-development](https://github.com/deanpeters/Product-Manager-Skills/tree/main/skills/prd-development) | deanpeters/Product-Manager-Skills | Writing PRDs is part of your own workflow, and nothing in the library covers it end to end. A 675-line workflow with a template and examples, iterated over 10 commits; the license means it's read at the source rather than mirrored. |
| [remotion-best-practices](https://github.com/remotion-dev/skills/tree/main/skills/remotion-best-practices) | remotion-dev/skills | Official router for programmatic video in React. Relevant for product demo videos; Remotion requires a company license for larger teams, and the repo declares no license for the skills. |
| [research-synthesis](https://github.com/deanpeters/Product-Manager-Skills/tree/main/skills/research-synthesis) | deanpeters/Product-Manager-Skills | UX research synthesis is a gap in the library. Traces every insight back to the notes behind it and lists what the research doesn't show, which suits evidence-first work. New (one commit, November 2026), so it needs testing on real notes. |
| [semgrep-rule-creator](https://github.com/trailofbits/skills/tree/main/plugins/semgrep-rule-creator/skills/semgrep-rule-creator) | trailofbits/skills | Turns a security or code-quality concern you keep catching in review into an automated Semgrep rule with test cases. |
| [accessibility-audit](https://github.com/smukh/a11y-agent-skills/tree/main/skills/accessibility-audit) | smukh/a11y-agent-skills | A compact (48 lines) audit skill that insists on deterministic browser evidence and explicit manual-review limits. Small project (10 commits), so maintenance is a question. |
| [design-md](https://github.com/google-labs-code/stitch-skills/tree/main/plugins/stitch-utilities/skills/design-md) | google-labs-code/stitch-skills | Generates a DESIGN.md design-system file, a format impeccable and hallmark also read. Useful if you adopt Google Stitch; most other Stitch skills need the Stitch MCP server. |
| [stripe-best-practices](https://github.com/stripe/ai/tree/main/providers/agent-plugins/plugin/skills/stripe-best-practices) | stripe/ai | Official, updated the day before review (2026-12-19). Only relevant once a project takes payments. |
| [threejs-shaders](https://github.com/cloudai-x/threejs-skills/tree/main/skills/threejs-shaders) | cloudai-x/threejs-skills | Found beyond the provided list. Part of a Three.js skill set covering shaders, materials and performance, relevant to WebGL work like Quiver's hero. Small project. |
| [using-git-worktrees](https://github.com/obra/superpowers/tree/main/skills/using-git-worktrees) | obra/superpowers | Lets agents work on a feature in isolation without disturbing your main checkout, useful when running several agent tasks at once. |
| [vercel-optimize](https://github.com/vercel-labs/agent-skills/tree/main/skills/vercel-optimize) | vercel-labs/agent-skills | Most of your shipped sites will likely deploy on Vercel. This audits real metrics (Core Web Vitals, function usage, caching) before touching code, which matches Quiver's evidence-first stance. |
| [web-quality-audit](https://github.com/addyosmani/web-quality-skills/tree/main/skills/web-quality-audit) | addyosmani/web-quality-skills | Found beyond the provided list. Umbrella audit across performance, accessibility, SEO and best practices. Overlaps web-perf; may suit a single pre-launch pass. |
| [write-stories](https://github.com/storybookjs/skills/tree/main/plugins/claude/skills/write-stories) | storybookjs/skills | Found beyond the provided list. Official Storybook skills for writing stories and component docs. Only five commits so far and no declared license. |
| [writing-guidelines](https://github.com/vercel-labs/agent-skills/tree/main/skills/writing-guidelines) | vercel-labs/agent-skills | UI copy and documentation quality matter to design work. Reviews prose against Vercel's handbook (voice, structure, typography). Upstream declares no license. |

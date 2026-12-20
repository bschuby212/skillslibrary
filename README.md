# Quiver

A personal, curated library of AI agent skills for design and engineering work. Every skill records where it came from, what it's good and bad at, how that was established, and whether it's worth installing.

The repository is the database. Each skill is a folder under `skills/` holding the original `SKILL.md` and a `skill.json` with everything Quiver knows about it. The folder you browse in the app is the same folder an agent can load.

## Quick start

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000. Changes you make in the app (adding, editing, favoriting, deleting) are written to the files under `skills/`, `discovery/` and `data/`. Commit them to keep a history or to undo a deletion.

## What's in it

- **Library:** search, category tabs, a Filters menu (verdict, evidence, agent, type) with live counts, collections, sorting, and detailed or compact rows. Each row shows the verdict, a six-bar rating meter, and the skill's main strength and limitation.
- **Skill pages:**
  - Main column: evaluation (verdict, rationale and per-criterion ratings with their evidence), pros and cons, usage, testing results, community feedback, alternatives, security, technical details, the original `SKILL.md`, and evaluation history.
  - Side column: install commands for each supported agent, requirements and key facts.
- **Discover:** verified candidates that haven't been evaluated yet. Each says why it might matter, what it overlaps with, and any safety or license concerns.
- **Add a skill:** from a GitHub folder, a post on X, an uploaded or pasted `SKILL.md`, or from scratch. Metadata, category and tags are suggested; duplicates and risky patterns are flagged before anything is saved.

## How skills are judged

- **Verdict:** Highly recommended, Recommended, Situational, Experimental or Not recommended, with a written reason.
- **Ratings:** six criteria (usefulness, output quality, reliability, ease of use, documentation, maintenance). Each is rated Strong, Adequate or Weak, or left Not assessed, and always names its evidence: an independent test, community reports, instruction review or git history. There are no numeric scores. Output quality and reliability can only be rated from a test or user reports. See [docs/rating-methodology.md](docs/rating-methodology.md).
- **Evidence types stay separate.** Community feedback, independent execution and Claude's instruction-level assessment are labelled differently, and never presented as each other.

`npm run validate` enforces these rules. It fails if a rating claims evidence that isn't recorded.

## Safety

Quiver never runs a skill's install command, script or hook. It downloads text only, mirrors `SKILL.md` only when the license allows it, and runs a static scan for piped remote scripts, credential paths, prompt injection and permission bypasses. A clean scan means nothing obvious was found, not that a skill is safe: read the source before installing.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` then `npm start` | Production build and server |
| `npm run typecheck` | TypeScript, for the app and the e2e tests |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end and accessibility tests (Playwright and axe) against a throwaway copy of the data. Run `npm run build` first |
| `npm run validate` | Checks every skill and discovery entry against the schema and evaluation rules |
| `npm run refresh:stats` | Refreshes GitHub stars, forks, issues and activity. Reads `GITHUB_TOKEN` if set |

Nothing runs on a schedule.

## Layout

```text
skills/<slug>/SKILL.md      original skill, mirrored when the license allows
skills/<slug>/skill.json    metadata, evaluation, ratings, install steps
discovery/<slug>.json       candidates awaiting evaluation
data/categories.json        categories (add more from the app)
data/collections.json       featured skills and curated collections
docs/                       rating methodology, research process, requirements
src/                        Next.js app (App Router, TypeScript, Tailwind)
tests/                      unit and end-to-end tests
```

## Stack

Next.js, React, TypeScript, Tailwind CSS, Geist and Geist Mono, Shiki for code highlighting, react-markdown, and zod for the data schema. No database, paid services or tracking.

## Docs

- [Rating methodology](docs/rating-methodology.md)
- [Research process](docs/research-process.md), including what the last research pass could and couldn't check
- [Requirements inventory](docs/requirements-inventory.md)
- [QA report](QA_REPORT.md)

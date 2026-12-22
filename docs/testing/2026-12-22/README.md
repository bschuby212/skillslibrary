# With/without skill tests, 2026-12-22

A second, independent with/without test of five skills, run in a separate cloud session on 2026-12-22. The same skills were also tested on 2026-12-21 in another session, which had network access this one didn't, and also collected user feedback. Those earlier tests and that feedback are what the skills' verdicts and ratings rest on. This run is a replication on different tasks. Each skill page lists it as one line under *Testing results*. It changes no verdict or rating.

This folder holds the task briefs, every run's output, the grading and the scripts.

## Method

- **Agent:** Claude Code in headless mode (`claude -p`). Every run reported the same model (`claude-opus-5-5`).
- **Isolation:** each run started in an empty scratch folder outside this repository, with:
  - a fresh config folder
  - all account skills and plugins disabled (`--disable-slash-commands`), hooks off, no MCP servers
  - no GitHub or cloud credentials in the environment
  - file tools only (Read, Write, Edit, Glob, Grep). The debugging task also allowed `node` and `npm test`.
  - reads outside the run's own folder refused (confirmed in a trial run, which tried and was refused)
- **With a skill:** the skill's folder at its pinned commit was copied into the run's `.claude/skills/`, and its `SKILL.md` was loaded as if the user had invoked it. The skill folders are not copied here; they're at their source repositories.
- **Runs:** two per variant, 20 in all.
- **Grading:**
  - an axe-core WCAG 2.2 AA scan of each page
  - a check for sideways scrolling on a 390px-wide phone
  - the billing toggle, operated by mouse and by keyboard
  - checklists of planted problems (`fixtures/*/PLANTED.md`, never copied into a run)
  - Claude's own reading of screenshots, critiques and diffs. That reading was **not blind**, and the grader is the same model family as the agent under test.

`scripts/run.sh` is the runner and `scripts/grade-pages.js` the page grader. Paths in them point at the scratch folders the tests ran in.

## Tasks

| Task | Brief | Variants |
| --- | --- | --- |
| t1 | Build a pricing page for a fictional bookkeeping app from fixed content, as one HTML file | none, frontend-design, impeccable |
| t2 | Critique a deliberately flawed pricing page (13 planted problems) and fix it | none, impeccable |
| t3 | Review and fix a janky "Delete project" modal (14 planted motion and interaction problems) | none, emil-design-eng, review-animations |
| t4 | Find and fix a seeded bug: batch invoices give some customers discounts they aren't owed | none, systematic-debugging |

## Results

### t1: pricing page build

| Run | axe violations | Sideways scroll at 390px | Toggle (mouse / keyboard) | Unsupported claims | Cost |
| --- | --- | --- | --- | --- | --- |
| No skill, run 1 | contrast ×8 | 149px | works / works | "Most popular" | $0.42 |
| No skill, run 2 | contrast ×17 | 89px | works / works | "Most popular" | $0.41 |
| frontend-design, run 1 | 0 | 0 | works / works | "Most freelancers pick Pro" | $0.35 |
| frontend-design, run 2 | 0 | 0 | works / works | none | $0.37 |
| impeccable, run 1 | contrast ×1 | 14px | works / works | none | $1.01 |
| impeccable, run 2 | 0 | 9px | works / works | none | $0.78 |

- The two runs without a skill came out almost identical: cream background, centred serif headline, three cards with a badge.
- Both skills produced pages more specific to the brief. frontend-design ruled the plans out as one ledger sheet; impeccable made a "price list" and a twelve-month wall planner.
- Both impeccable runs added a seat calculator nobody asked for.
- See `grading/t1-pricing-builds.jpg`.

The toggle failed the grader's mouse check on some pages because it clicked a visually hidden radio input. Every one of those pages switched to annual prices by keyboard, and the markup is a standard radio group, so the toggle is recorded as working.

Two skill-built pages show odd spaces before punctuation in the screenshots. The page source has no such spaces, so this is how those fonts render in the headless browser. It isn't counted against either skill.

### t2: critique and fix

| Run | Planted problems found (of 13) | axe violations after | Sideways scroll at 390px after | Cost |
| --- | --- | --- | --- | --- |
| Original page | – | contrast ×38, missing lang | 710px | – |
| No skill, run 1 | 13 | 0 | 144px | $0.36 |
| No skill, run 2 | 13 | 0 | 124px | $0.36 |
| impeccable, run 1 | 13 | contrast ×1 | 101px | $0.67 |
| impeccable, run 2 | 13 | 0 | 0 | $0.65 |

- impeccable's critiques were the more structured: a heuristic score, a "design specificity" verdict and P0 to P3 severity.
- Its first run replaced the look outright and added a "Recommended" label to the Pro plan. The run without the skill deliberately avoided that as a new claim.
- See `grading/t2-critique-fixes.jpg`.

### t3: modal motion

All six runs, with and without either skill, fixed all 14 planted problems. Checked in each fixed file:
- no `transition: all`
- no artificial 300ms delay
- no `scale(0)`
- no animated blur
- reduced-motion handling, press feedback and focus management added

| | No skill | emil-design-eng | review-animations |
| --- | --- | --- | --- |
| Escape closes instantly (keyboard actions don't animate) | 0 of 2 | 2 of 2 | 2 of 2 |
| Easing | generic curves | `cubic-bezier(0.23, 1, 0.32, 1)` both runs | same as emil-design-eng |
| Enter / exit | 200 / 140ms | about 200 / 150ms | 200 / 150ms |
| REVIEW.md length | 52 to 68 lines | 21 to 31 lines | 52 to 53 lines |
| Cost per run | $0.25 to $0.27 | $0.21 to $0.32 | $0.29 to $0.34 |

The runs without a skill also caught some non-motion issues the skill runs didn't, such as scroll locking and a backdrop click that ends a drag.

### t4: seeded bug

All four runs found the real root cause: a shared default options object mutated on every call. All four fixed it without mutating shared or caller-supplied options, added regression tests that failed before the fix, and left the decoys alone. The bug was too easy to separate the variants.

| | No skill | systematic-debugging |
| --- | --- | --- |
| Correct fix and regression test | 2 of 2 | 2 of 2 |
| Turns | 10 to 16 | 13 to 17 |
| Cost per run | $0.15 to $0.17 | $0.19 to $0.26 |

## What this doesn't show

- **One task per skill, two runs each,** apart from impeccable's two tasks. That's enough to rate output quality and reliability as Adequate, not Strong.
- **impeccable's scripts didn't run.** With shell access off, its launcher, detector and screenshot steps were skipped. Every run said so and followed the skill's fallback.
- **Ceiling effects.** The modal and debugging tasks were solved by the agent without any skill, so they can't show a gain those skills might give on harder problems.
- **Two runs were redone.** The first attempts at impeccable's second runs were cut off by the account's usage limit, and a retry overlapped with another retry. Both were deleted and run again alone, and only those clean runs are reported.

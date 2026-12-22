# Quiver QA report

**Date:** 2026-12-20
**Scope:** the whole app after the recovery redesign: every route, the library data, the research and the automated tests.
**Environment:** production build (`next build` and `next start`), Chromium through Playwright, Linux container.

Read this report with the [requirements inventory](docs/requirements-inventory.md), which tracks every brief's requirements, and with the [research process](docs/research-process.md), which covers how skills were found and judged.

## Changed since this report

- **Discover removed** at your request. The page, its data and its add/dismiss actions are gone, and `/discover` redirects to the library. The 24 candidates and their reasons are kept in [docs/research-process.md](docs/research-process.md) under *Considered, not added*. Alternatives that pointed only at Discover candidates were dropped from four skills.
- **Test counts:** 57 end-to-end tests, down from 59. The two axe scans of `/discover` are gone, and the Discover test was replaced by a redirect test. The 50 unit tests are unchanged, and all pass.

### Research pass of 2026-12-21

- **Stars, forks and open issues** are now filled for all 22 source repositories from the GitHub API. Detail pages say which figures come from git history and which from the API.
- **Community feedback:** 78 GitHub issue reports are linked across 35 skills, and 57 Hacker News comments linked across 16 skills (searched with the public Hacker News search API on 22 December, keeping only comments that name the skill; none are from a skill's author). Maintainer posts are marked as from the author. Reddit and X are still not searched: Reddit is blocked by this environment, and X search needs a login or a paid API key.
- **With/without tests** ran for seven skills, two runs per condition: frontend-design, impeccable, review-animations, systematic-debugging, make-interfaces-feel-better, property-based-testing and differential-review. In five of them the baseline caught every planted problem too, so the skill's gain was in method and reporting, not results. A second, harder round (3 runs per condition) found one clear gain: make-interfaces-feel-better fixed 8.7 of 9 subtle problems on average, against 5.0 without. systematic-debugging moved to Situational after showing no gain at twice the cost in both rounds. Three more skills were then tested on the same fixtures: emil-design-eng matched make-interfaces-feel-better (8.7 of 9) at lower cost, web-design-guidelines fixed 7 of 9 in every run, and test-driven-development changed the order of work (failing tests first) but not the result. On 22 December four more were tested: on a landing page anti-ui-slop, hallmark and ui-ux-pro-max all ranked above the baseline in a blinded review ; a fairer rerun that gave the baseline the same shell access left anti-ui-slop on top, and a fully blind review by a separate agent confirmed it (1st and 2nd of ten), so anti-ui-slop moved to Recommended; that review put hallmark above no skill and ui-ux-pro-max below it, and Vercel's React rules gave no gain on a dashboard where the model already found all nine problems. A fifth batch on 22 December (3 runs per condition, [docs/testing/2026-12-22-batch5](docs/testing/2026-12-22-batch5/README.md)) tested three more: sharp-edges found nothing a plain review missed at twice the cost; supabase-postgres-best-practices made slightly more complete, more consistent schema fixes; security-threat-model found the same threats but always in a full AppSec structure. Seventeen skills now have with/without tests. Results and limits are on each detail page and in [docs/research-process.md](docs/research-process.md).
- **Data errors fixed:** doc-coauthoring was listed as Apache-2.0 with its content mirrored, but it has no license file or field. It is now Unknown and not mirrored. security-threat-model's source repository is deprecated, and it is now flagged Outdated.
- **Verdict change:** supabase-postgres-best-practices moved from Recommended to Situational.
- **Two skills added from your X posts:** make-interfaces-feel-better (Recommended) and anti-ui-slop (Situational). The library now has 44 skills. The paid "craft" pack was not added: it has no public source.

### Second session, 2026-12-22

- **Skill pages show missing evidence once.** An untested skill's evaluation reads "Not tested · No user feedback found". Its empty *Testing results* and *Community feedback* sections are left out instead of showing placeholder text, and *Technical details* no longer mentions the research environment. The e2e detail test checks all three. Inspected at 1440px for an untested and a tested skill.
- **X import fix:** entities were decoded twice, so a post that showed `&lt;` came out as `<`. `&amp;` is now decoded last, and a unit test covers it.
- **Replication:** five skills were re-tested with and without on different tasks. See [docs/testing/2026-12-22](docs/testing/2026-12-22/README.md). The results agree with the earlier tests, and no verdict changed.

The rest of this report describes the app as audited, including Discover.

## Summary

- **Tests and checks:** everything passes.
  - 50 unit tests, 59 end-to-end tests (including 22 axe accessibility scans).
  - Data validation, type checking and a production build.
  - `npm audit`: 0 vulnerabilities.
- **Issues:** 18 issues were found during this audit, 1 critical and 4 high among them, and all are fixed. Each has a regression test where one is practical.
- **Skill sources:** all 66 checked, which is the 42 library skills plus the 24 Discover candidates.
  - Each repository was cloned.
  - The recorded revision exists.
  - The skill file exists at the recorded path.
  - Each install command matches the repository's own manifest or README.
- **The main gap is evidence, not the app:**
  - No community feedback was collected. Reddit, X and the GitHub API are blocked from this environment.
  - Only 2 of 42 skills were executed.
  - The app says both of these on every skill page, and no rating claims more than its evidence supports.

## Issues

Severity follows the QA brief:

| Severity | Meaning |
| --- | --- |
| Critical | Security risk, data loss, or a core feature failing |
| High | A broken feature or a significant usability problem |
| Medium | An inconsistency, or a problem in secondary functionality |
| Low | A minor visual or technical refinement |

### Found during this audit

| # | Severity | Issue | Fix | Regression test |
| --- | --- | --- | --- | --- |
| 1 | Critical | One malformed `skill.json` crashed every page. The root layout lists all skills, and error boundaries can't catch layout errors. A hand edit or a bad import could take the whole app down. | Lists skip a broken skill and log why. The broken skill's own page shows an error explaining which file is wrong and how to check it. A global fallback covers anything else. Verified against a deliberately corrupted copy of the data: the library showed 41 skills and the broken page showed the error. | Unit: `store.test.ts` |
| 2 | High | Missing pages returned HTTP 200, a "soft 404". The loading state made Next stream a 200 before it knew the page didn't exist. | Removed the route-level loading state, which wasn't needed because pages render from local files in about 200ms. `/skills/nope` and `/settings` now return 404. | e2e: `unknown pages return a real 404` |
| 3 | High | Impeccable's Claude Code install was missing its second step (`/plugin install impeccable@impeccable`). Following it added the marketplace but didn't install the skill. | Both steps added, verified against the repository's `.claude-plugin/marketplace.json`. All 66 install commands were then re-checked against their sources (see Skills below). | None automated: the check needs fresh clones of every source repository. It was run once by script for this report. |
| 4 | High | WCAG 2.2 AA failures. axe reported 4 rules: links in text distinguished only by color; example prompts in a scroll box keyboard users couldn't reach; Discover buttons whose accessible name didn't contain their visible label; and two syntax colors below 4.5:1 (`#22863A` at 4.4:1, comments at 4.32:1). | Links are underlined. Example prompts wrap instead of scrolling. Buttons keep their visible text and add a screen-reader-only suffix. Switched to the `github-light-default` theme and overrode comment color to `#59636e`. | e2e: axe on 11 pages in light and dark |
| 5 | High | At 768px the library toolbar squeezed the search field to an unusable width. | The toolbar stacks below 1024px. | e2e: `pages fit a 375px screen`; inspected at 768 |
| 6 | Medium | Filter options gave no hint of how many results they'd leave, so it was easy to filter down to nothing. | Each option shows a live count. Options that would leave no results are disabled and say so to screen readers. | e2e: `filters show counts, disable dead ends` |
| 7 | Medium | The import page footer showed an internal string ("Adding from github url"). | Rewritten to point people to Discover. | Inspected |
| 8 | Medium | On a 375px phone, `/new` autofocused a field and scrolled past the page title before a method was chosen. | Autofocus waits until a method is picked. On phones the method grid is compact. | Inspected at 375 |
| 9 | Medium | The edit page's sticky save bar was translucent, so form text showed through it. The page was also narrower than the others. | Opaque bar; standard page width. | Inspected |
| 10 | Medium | Discover's flag hint lived in a hover tooltip, which touch and keyboard users can't reach, and its label wrapped at 375px. | The hint is shown inline; the label is shorter ("Flagged"). | Inspected |
| 11 | Low | On phones the detail page's Edit and Delete buttons wrapped onto a line of their own. | Icons only below 640px, with labels kept for screen readers. | Inspected at 375 |
| 12 | Low | The Favorites empty state offered "Clear all" when nothing was filtered. | Shown only when a search or filter is active. | e2e: `favorite persists across reloads` |
| 13 | Low | A collection's description appeared twice in the library. | Shown once. | Inspected |
| 14 | Low | `/new` and `/guide` still had eyebrow labels after you asked for them to be removed from the hero. | Removed, for consistency. | Inspected |
| 15 | Medium | Coverage gaps found while checking this report: there was no automated test for Mark verified, for copying example prompts, or for any sort order except name. | Added e2e tests for all three. The sort test checks all five orders against an independent statement of each. | e2e: three new tests |
| 16 | Low | The e2e tests didn't typecheck: `@axe-core/playwright` resolved its Playwright peer dependency to 1.66 while the project uses 1.63. Tests still ran, but type errors in them went unreported. | Pinned `playwright-core` to 1.63.0. `npm run typecheck` now checks the e2e project too. | `npm run typecheck` |
| 17 | Medium | Found in the final screenshots: the category tabs overflowed sideways with no visible cue. The cut fell between two tabs, so 8 categories looked absent. A category opened from a link could also start out offscreen. | Arrow buttons appear only while categories are hidden, over a fade, and scroll the row. The active category is scrolled into view on load. Keyboard users reach every tab with Tab, as before. | e2e: `hidden categories are reachable with arrows` |
| 18 | Low | Discover's stat read "Fill a gap" while its section heading read "Fills a gap". | Matched. | Inspected |

### Raised in your reviews

These came from your feedback, not from my own QA. They're listed so the record is complete.

| Feedback | What changed |
| --- | --- |
| Two hero shaders rejected, plus "you don't have to use this logo over and over" | Replaced with an abstract light field that doesn't use the logo. The logo now appears only in the navigation. |
| "Try a different shader format for our hero" | The soft light field was replaced with an animated halftone: a grid of violet dots sized by a slowly moving field. It stays clear of the copy and has a narrower bright edge on phones. Dots are capped so they never merge. Checked at 1440px and 390px across two frames. |
| "Make sure the ratings are actually unique … give real points" | The score is now a 100-point scorecard: ratings 50, evidence 15, independent user reports 10, maintenance 15 and stars 10, minus deductions for flags and risk. It is shown to two decimals inside the verdict's range. Scores now run from 2.50 to 4.47 instead of mostly 4.1-4.2. All 44 differ, which a unit test checks. Hovering a score shows its points. |
| Green plus, red minus, black copy for strengths and limitations | Applied on library rows, featured cards and skill pages, in light and dark |
| Hero: one unit, centered vertically, body copy on three lines | The heading, copy and search are now one block, centered in the hero. The copy is 43rem wide, which fits three lines at 1100px and wider. Phones need five lines at that text size. |
| The first redesign was a generic landing page: too long, redundant sections, decorative numbering, a spreadsheet-like Collections page | The homepage was cut to the hero, featured skills and a way into the library. Collections became a library filter. |
| The simplified version overcorrected and buried ratings, pros and cons | Recovery redesign. Verdicts, rating meters, pros and cons are on every row and at the top of every detail page. |

## Features tested

"e2e" means an automated Playwright test against the production build. "Inspected" means I looked at a rendered screenshot at actual resolution.

| Feature | Evidence |
| --- | --- |
| Search: library, hero (Enter submits), ⌘K and `/` palette | e2e |
| Category chip menu (seven categories, Favorites) scopes the list, heading and URL; no tab bar | e2e |
| Rating chip menu filters by verdict, with counts and empty verdicts disabled | e2e |
| Filters menu: evidence, agent, format; removable pills; Clear all | e2e |
| Collections as a library filter in curated order; `/collections` redirects | e2e |
| Sorting: recommended (default), recently evaluated, recently added, recently updated, name; curated order within a collection | e2e, each order checked row by row |
| Detailed and compact views | e2e |
| Progressive loading ("Show 12 more") | e2e |
| Favorites: toggle on rows and detail pages; Favorites tab; persistence | e2e |
| Detail page: all sections, the evaluation and the rating chip | e2e |
| Install blocks: per-agent tabs or picker, copy feedback, clipboard contents | e2e |
| Original SKILL.md: formatted and source tabs; link-out when unlicensed | e2e |
| Example prompts copy | e2e |
| Mark verified | e2e |
| Add: paste, from scratch, with a new category; validation errors | e2e |
| Import from GitHub: a real network fetch; duplicate detection on re-import | e2e |
| GitHub and X URL validation; a GitHub folder with no SKILL.md | e2e |
| Edit and delete | e2e |
| Discover: dismiss and add to library | e2e |
| Theme toggle | e2e |
| Mobile menu; no horizontal overflow at 375px | e2e |
| 404 pages return a real 404 status | e2e |
| Error boundary on a corrupted skill file | Manual, against a corrupted data copy |
| Hero shader: still frame under reduced motion; pauses offscreen and in hidden tabs | Code review and inspection |
| Security scan of imported content: catches planted prompt injection, `curl \| bash`, and secret paths | Unit: `scan.test.ts` |
| Hostile markup in imported skills is escaped in code blocks | Unit: `highlight.test.ts` |

### Visual inspection

Every screenshot was inspected at actual resolution, not as a compressed full page.

| Width | Theme | Pages and states |
| --- | --- | --- |
| 1440 | Light and dark | Home, library, filters open and applied, no results, favorites empty, collection scope, compact view, detail (evaluation, install, original instructions), Discover, `/new`, guide, edit, 404, command palette |
| 375 and 390 | Light (home also dark) | Home, library, detail, Discover, `/new`, guide |
| 768, 1024, 1920 | Light | Home, library, detail |

No page overflows horizontally at any of these widths.

## Skills

### Source verification

All 66 sources were checked by a script against fresh clones of their repositories: 42 library skills and 24 Discover candidates.

- **Revision:** the recorded commit exists in the repository.
- **Location:** a `SKILL.md` exists at the recorded path for all 66, including the CLI and plugin entries, which also ship one.
- **Install commands:**
  - Every `npx skills add` command names the right repository.
  - Its `--skill` value matches the skill's `name:`.
  - Every Claude Code plugin command matches the repository's marketplace manifest or README.
  - Two commands differ from the repository name only in letter case (`nutlope/hallmark`, `avdlee/swiftui-agent-skill`). Both are copied verbatim from those repositories' READMEs, and GitHub treats names case-insensitively.
- **Licenses:**
  - Read from each repository.
  - Two skills come from repositories that declare no license (`web-design-guidelines`, `figma-design-to-code`), so their content isn't mirrored and the app links to the source instead.
  - Four Trail of Bits skills are CC BY-SA 4.0 and are mirrored unchanged with attribution.
  - The two Dean Peters candidates are CC BY-NC-SA 4.0 and are not mirrored.

### Executed

| Skill | What ran | Result |
| --- | --- | --- |
| Impeccable (`pbakaus/impeccable`) | Its deterministic anti-pattern detector, in a sandbox with an empty environment, on 40 files of Quiver's own source | 0 anti-patterns, 1 accurate advisory. The agent-side critique and polish commands were not run. |
| Skill scanner (`getsentry/skills`) | Its scanner against a planted malicious skill and against Impeccable | Caught the prompt injection. Missed `curl \| bash` and an `~/.ssh` read written in prose. Gave 3 false positives on Impeccable. |

### Not independently tested

The other 40 skills received an instruction-level review only, and say so: "Not executed: instruction-level review".

- **Why:** comparing a skill with and without it needs a coding agent to run real tasks. This environment can't drive one.
- **Consequence:** output quality and reliability stay *Not assessed* for these skills. The validator refuses those two ratings without a tested or community basis.
- **SwiftUI and Expo skills:** these would need Xcode or a simulator, and neither is available here.

### Community feedback

None was collected. Reddit, X and the GitHub API (issues, discussions, stars) are blocked by this environment's network. No review, quote or sentiment was written in their place: every skill's Community section says it has none.

## Accessibility

- **axe-core:** checks WCAG 2.0, 2.1 and 2.2 A/AA. 0 violations on 11 pages in both light and dark (22 scans):
  - home
  - library: detailed, compact and favorites
  - three detail pages, including an unlicensed skill
  - edit, add, Discover and Guide
- **Keyboard:**
  - The skip link moves focus to the content.
  - The command palette opens with `/`, moves with the arrow keys and closes on Escape.
  - Toolbar chips are buttons with `aria-expanded`; their menus use `menuitemradio` with `aria-checked`, and close on Escape.
  - Each rating chip is announced as its verdict, score and the six ratings.
  - Every detail section is a labelled region.
- **Motion:** the hero shader shows a still frame when reduced motion is requested.
- **Not done:** a screen-reader pass with VoiceOver or NVDA, which isn't available here.

## Performance

Measured on the production build on this machine. These are lab numbers, not field data.

| Page | LCP | CLS | JS (compressed) | HTML |
| --- | --- | --- | --- | --- |
| `/` | 248 ms | 0 | 203 KB | 74 KB |
| `/skills` | 160 ms | 0 | 201 KB | 68 KB |
| `/skills/impeccable` | 232 ms | 0 | 165 KB | 59 KB |
| `/discover` | 128 ms | 0 | 162 KB | 41 KB |

- The app makes no external requests at runtime.
- The shader stops rendering when it's offscreen or the tab is hidden.
- Search and filtering run in memory over 42 skills and respond immediately.
- Pagination keeps the DOM small as the library grows.

## Security

- **The app never runs install commands or scripts.** Imported content is scanned for prompt injection, piped shell installs, secret paths and broad permissions, and the findings are shown on the skill page.
- **Rendering imported content:**
  - Markdown is rendered with raw HTML disabled.
  - Code blocks escape all markup. This is tested with hostile input in five languages.
  - External links open with `rel="noopener noreferrer"`.
- **Importer requests:**
  - The GitHub importer only requests `raw.githubusercontent.com` and `api.github.com`.
  - The X importer only uses X's public oEmbed endpoint.
  - The URLs are validated before any request.
- **Testing in isolation:** the two executed skills ran in a scratch directory with an empty environment, no credentials and no access to the project.
- **Dependencies:** `npm audit` reports 0 vulnerabilities, including dev dependencies.
- **Security check of 22 December:** all 44 skills (1,539 files) were scanned for risky patterns, and the hits were read in context. Nothing malicious was found, and one disclosure was added to hallmark (its optional settings hook). In the app, stored links are now limited to http(s), which closes a `javascript:` link path. Full results are in [docs/security/2026-12-22.md](docs/security/2026-12-22.md).
- **Deploying elsewhere:** writes are on everywhere except Vercel, so set `SKILLS_LIBRARY_READ_ONLY=true` on any other public host.

## Automated test results

| Check | Result |
| --- | --- |
| `npx vitest run` | 64 passed, in 8 files (22 December) |
| `npx playwright test` | 57 passed (22 December) |
| `npm run validate` | 44 skills, 0 errors, 0 warnings |
| `npm run typecheck` (app and e2e projects) | No errors |
| `npm run build` | Succeeds |
| `npm audit` | 0 vulnerabilities |

## Remaining limitations

- **Community evidence comes from GitHub issues and Hacker News.** Reddit is blocked here, and X search needs a login or a paid API key. GitHub stars, forks and open issues are now filled (see *Changed since this report*).
- **No skill is rated "Highly recommended".** That verdict would claim proven value, and 40 skills have only an instruction-level review while the other 2 were only partly executed. This is my judgment, not a rule the validator enforces.
- **X import was verified live on 21 Dec 2026** against both posts you sent, once X's embed hosts were allowed. Fixed along the way: links ran into the preceding word and showed t.co addresses; the post text now shows each link's real target.
- **No loading skeleton.** Pages render from local files quickly. A route-level skeleton caused soft 404s, so it was removed.
- **Single user, file-backed.** Edits write to the repository's files, which suits a personal library in git. Deploying it for several people would need a database.
- **Discover is a manual queue.** Nothing runs on a schedule, and the app doesn't claim otherwise.

## Recommended next steps

1. **Widen the with/without tests.** Four skills were tested on one task each, with two runs per condition. More tasks per skill would allow Strong ratings, and planning skills (writing-plans, brainstorming) are untested.
2. **Collect Reddit and X feedback** once Reddit is allowed in the environment's settings and an X API key is available. GitHub issue and Hacker News reports are already linked.
3. **Add a scheduled refresh** that runs `refresh:stats` and `validate` and opens a pull request with any changes, if you want ongoing upkeep.
4. **Do a screen-reader pass** on the detail page and the filters menu.

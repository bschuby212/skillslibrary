# Requirements inventory

Every requirement from the project's briefs, with its current status. Where a later brief changed an earlier one, the later brief wins and the row says so.

**Status key**

- **Done:** implemented and verified, by an automated test or by inspecting the rendered app.
- **Restored:** removed in an earlier redesign and brought back.
- **Changed:** replaced on purpose by a later brief.
- **Partial:** implemented, with a stated gap.
- **Blocked:** couldn't be done in this environment; the reason is given.

Briefs, oldest first:

1. Agent Skills Library PRD
2. Discovery, Research and Evaluation PRD
3. QA and Product Refinement PRD
4. 32-repository research request
5. Curated marketplace redesign
6. Hero edits
7. Simplification brief
8. Installation and code-block brief
9. Complete Product Redesign and Quality Recovery PRD

## Library and navigation

| Requirement | Brief | Status | Where or how verified |
| --- | --- | --- | --- |
| Add and delete your own skills at will | 1 | Done | e2e `add from pasted content, edit, then delete` |
| Basic navigation | 1 | Done | Header: Library, Guide, search, theme, Add skill; mobile menu (e2e) |
| Keyword search | 1, 9 | Done | Library search, hero search and ⌘K palette (e2e) |
| Category filtering | 1, 9 | Done | A Category chip menu with counts. Categories merged from 15 to 7 at your request, and the tab bar removed so nothing scrolls sideways (e2e) |
| Favorites | 1, 9 | Done | Star on rows and pages, plus a Favorites tab; persists to `skill.json` (e2e) |
| Recently added | 1 | Changed | The homepage section was removed by brief 7; available as "Recently added" and "Recently evaluated" sorts |
| Quality indicators | 1, 9 | Done | One rating chip on every row and page: the verdict's Lucide icon and color, plus a score out of 5 with a documented formula (`docs/rating-methodology.md`); hover shows the six ratings |
| Compatibility information | 1, 6 | Done | Agents on rows; "Works with" and type on the detail page |
| Tags | 1 | Done | Searchable; listed under Technical details |
| Grid and list views | 1, 5 | Changed | Briefs 7 and 9 replaced the card grid with detailed and compact rows (e2e `compact view`) |
| Categories expandable | 1 | Done | New category from the skill form (e2e `create from scratch with a new category`) |
| No permanent left sidebar | 5 | Done | Removed; one list with a chip toolbar instead |
| Filters consolidated into one toolbar | 7, 9 | Done | Search, Collection, Filters menu (verdict, evidence, agent, type, with live counts), Sort and View |
| Progressive loading instead of 40+ rows at once | 7 | Done | 12 per page with "Show 12 more" (e2e) |
| Collections integrated into browsing | 5, 7, 9 | Done | Collection selector in the library keeps curated order; `/collections` redirects (e2e) |

## Skill detail

| Requirement | Brief | Status | Where or how verified |
| --- | --- | --- | --- |
| Name, description, author, source, repository | 1, 2 | Done | Header and Technical details |
| What it does, when to use it, examples | 1 | Done | Lead summary; Usage section with copyable example prompts |
| Supported agents and tools | 1 | Done | Facts list |
| Installation instructions with copy | 1, 8 | Done | Install block with a tab or picker per agent (e2e clipboard tests) |
| Dependencies and prerequisites | 1 | Done | Requirements, in the side column |
| Original skill content, where licensing permits | 1 | Done | Formatted and source tabs; unlicensed skills link out instead (e2e) |
| License, security considerations | 1, 2 | Done | Facts list; Security section with the automated scan |
| Date added and last verified, with a Mark verified action | 1 | Done | Facts list |
| Pros and cons, prominent | 2, 9 | Restored | Its own section directly after Evaluation |
| Community feedback with sources, kept separate from Claude's assessment | 2, 9 | Partial | 78 GitHub issue reports across 35 skills and 57 Hacker News comments across 16 skills; maintainer posts marked. Reddit and X still not searched |
| Independent testing results | 2 | Partial | With/without tests for seventeen skills (seven on two tasks) plus two detector/scanner runs; the rest are labelled "Not executed: instruction-level review" |
| GitHub statistics | 2 | Done | Commits, contributors and activity from git history; stars, forks and open issues from the GitHub API (21 Dec 2026) |
| Alternatives | 2 | Done | Section showing each alternative's verdict, ratings and standout strength |
| Overall recommendation with explanation | 2 | Done | Verdict plus rationale |
| Evaluation history preserved | 2 | Done | History section; edits append to it |
| Wide main column, compact side column, logical mobile order | 9 | Done | Inspected at 375, 768, 1024, 1440 and 1920 |

## Adding and curating

| Requirement | Brief | Status | Where or how verified |
| --- | --- | --- | --- |
| GitHub URL import | 1 | Done | e2e imports a real skill from GitHub |
| X/Twitter URL import | 1 | Done | Uses X's public oEmbed endpoint and resolves t.co links. Verified live on 21 Dec 2026 against both posts you sent; text parsing and URL validation are unit-tested |
| Upload SKILL.md, paste content, create from scratch | 1 | Done | e2e covers paste and scratch; upload uses the same parser |
| Metadata extraction, category and tag suggestions | 1 | Done | Unit tests (`analyze`, `importers`) |
| Duplicate detection | 1, 2 | Done | e2e `Possible duplicate` on re-import |
| Discovery queue with why each skill matters | 1, 2, 9 | Changed | You removed the Discover page as not useful. The 24 candidates and the reasons they were considered are in [research-process.md](research-process.md) under *Considered, not added*. `/discover` redirects to the library (e2e) |
| Unevaluated skills never look tested | 9 | Done | "Not yet evaluated" with a hollow marker; no ratings shown |

## Evaluation and research

| Requirement | Brief | Status | Where or how verified |
| --- | --- | --- | --- |
| Don't invent skills, repositories, URLs or reviews | 1, 2, 4 | Done | Every source cloned and verified; community items link real GitHub issues, with defects checked at the pinned commit |
| Evaluate individual skills, not whole repositories | 2, 4 | Done | See [research-process.md](research-process.md) |
| Rating system with documented methodology, no arbitrary numbers | 2, 9 | Restored | Levels with an evidence basis per criterion; methodology doc; validator rules with unit tests |
| Research all 32 repositories | 4 | Done | Coverage table in [research-process.md](research-process.md), including the four repositories that hold no skills |
| Search beyond the list | 2, 4 | Done | Five more repositories found; their candidates are listed in the research doc |
| Reddit, X and GitHub issue feedback | 2, 4 | Partial | GitHub issues done (78 reports across 35 skills). Hacker News done: 57 comments across 16 skills. Reddit can't be allowed from this session (it must be added in the environment's settings), and X search needs a login or a paid API key |
| Independent testing in isolation, with and without the skill | 2, 4 | Partial | Seventeen skills compared with and without in isolated headless runs. Seven of them were tested on two tasks (2 or 3 runs per condition); the other ten on one task |
| Flag redundant, suspicious or poorly documented skills | 1 | Done | Review flags, risk levels and security notes; overlaps listed as alternatives on each skill |
| No automatic execution of untrusted code | 1, 2, 3 | Done | The app never runs install commands. Testing used an isolated sandbox with an empty environment |
| Repeatable refresh, no fake automation | 2 | Done | `refresh:stats`, `validate` and the documented process; nothing scheduled, and the app says so |

## Design

| Requirement | Brief | Status | Where or how verified |
| --- | --- | --- | --- |
| Geist and Geist Mono, light and dark, responsive | 1, 9 | Done | Screenshots in both themes at five widths; e2e 375px overflow check |
| Purple brand mark, only in the navigation | 7, 9 | Done | No other use of the logo |
| Hero with restrained shader, search, no extra buttons | 5, 6, 9 | Done | Shader pauses offscreen and when hidden; still frame under reduced motion |
| No eyebrow and no search button in the hero; longer body copy | 6 | Done | |
| Featured skills showing verdict, ratings, a strength and a limitation | 5, 9 | Done | Homepage featured cards |
| Type scale 40/32/24/20/16/14/12 | 9 | Done | One exception: the hero headline at 56–64px |
| Code blocks: Geist Mono, copy in the top-right, label, highlighting, copied feedback, per-agent commands, long commands handled | 8 | Done | Wrapped commands use a hanging indent; e2e clipboard tests |
| Loading, empty and error states | 9 | Done | Empty states for no results, no favorites and empty categories; error boundary (verified with a corrupted file); real 404s. No loading skeleton: pages render from local files, and a skeleton made Next return 200 for missing pages |
| WCAG 2.2 AA | 3 | Done | axe on 11 pages in light and dark (e2e) |

## QA

| Requirement | Brief | Status | Where or how verified |
| --- | --- | --- | --- |
| Visual QA from rendered screenshots | 3, 9 | Done | Several rounds at actual resolution; see [QA_REPORT.md](../QA_REPORT.md) |
| Automated tests, production build | 3 | Done | 50 unit and 57 e2e tests, plus validate, typecheck and build |
| QA report with severities | 3 | Done | [QA_REPORT.md](../QA_REPORT.md) |

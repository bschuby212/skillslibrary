# Rating methodology

Quiver gives each skill three kinds of judgment:

1. A **verdict**: Highly recommended, Recommended, Situational, Experimental or Not recommended, with a written rationale.
2. **Criterion ratings**: six criteria, each rated Strong, Adequate or Weak, or left as *Not assessed*.
3. A **score** from 0 to 5, shown as a colored chip, calculated from the first two (see [Score](#score)).

Each rating records the evidence it rests on (its basis) and a one-line note explaining it. `npm run validate` rejects a rating whose basis doesn't exist, such as a "tested" rating with no executed test.

Security and agent compatibility are kept out of the ratings on purpose. They are shown separately, so a strong set of ratings can't hide a security concern or a narrow compatibility list.

## Criteria

| Criterion | Question | Allowed bases |
| --- | --- | --- |
| Usefulness | How much does it improve real design and engineering work? | Instruction review, tests, community |
| Output quality | Are the results it produces good? | Tests, community **only** |
| Reliability | Does it behave consistently? | Tests, community **only** |
| Ease of use | How much setup, tooling and learning does it need? | Instruction review, tests, community |
| Documentation | Are the instructions clear, specific and complete? | Instruction review |
| Maintenance | Is it actively maintained, by more than one person? | Git history |

Output quality and reliability can't be judged by reading instructions. Unless a skill was executed or real users have reported on it, those two criteria stay *Not assessed*. That's why most skills show four of six criteria rated.

## Levels

### Usefulness (instruction review)
- **Strong:** addresses a frequent, high-impact task in design or product engineering, with no simpler substitute already in the library.
- **Adequate:** valuable for a specific workflow or platform, or overlaps with a stronger alternative.
- **Weak:** rarely applicable to design and product engineering, or works against good results (e.g. generic presets).

### Output quality (tests or community)
- **Strong:** results were clearly better than the same task without the skill, across more than one scenario.
- **Adequate:** results were correct or helpful within a limited test scope.
- **Weak:** notable misses or false positives in testing, or consistent negative reports.

### Reliability (tests or community)
- **Strong:** consistent across repeated runs or many independent reports.
- **Adequate:** ran without failure in the tested scenarios; too few runs to say more.
- **Weak:** crashes, flaky behavior or frequent reports of breakage.

### Ease of use (instruction review)
- **Strong:** instruction-only, or needs only tools the task already implies (e.g. Xcode for SwiftUI).
- **Adequate:** needs a runtime, CLI, plugin, hooks, subagent support or files fetched from the source.
- **Weak:** needs accounts, API keys or external servers before it does anything.

### Documentation (instruction review)
- **Strong:** clear trigger, explicit steps, and specific guidance or examples.
- **Adequate:** usable, but thin, index-only, or dependent on files outside SKILL.md.
- **Weak:** vague, cryptic or incomplete.

### Maintenance (git history, computed)
Computed from the skill folder's git history at the pinned revision, on the evaluation date:
- **Strong:** changed in the last 90 days, with 3 or more contributors to the skill or 20 or more to the repository.
- **Weak:** unchanged for over a year, or a single-maintainer repository unchanged for over six months.
- **Adequate:** everything else.

## Score

The score is one number per skill, so skills can be compared at a glance. It is calculated, never entered by hand (`src/lib/score.ts`), and its unit tests check every rule below.

### Points

Each skill earns up to 100 points, only from what Quiver has recorded about it:

| Part | Points | How it's earned |
| --- | --- | --- |
| Ratings | 50 | Usefulness 12, output quality 12, reliability 8, ease of use 6, documentation 6, maintenance 6. A criterion rated Strong earns all of its points, Adequate 65% and Weak 25%. Not assessed earns 40%, below Adequate, so missing evidence never raises a score. |
| Evidence | 15 | Tested plus user reports 15, tested 12, user reports 7, instruction review only 3. |
| User reports | 10 | Independent reports only, not the author's own posts. Positive counts 1, mixed or neutral ½ and negative 0, smoothed toward the middle: (favourable + 2) ÷ (reports + 4) × 10. A skill with no reports earns 5. |
| Maintenance | 15 | 9 for how recently the skill changed: full if within a month of the stats check, falling to none after a year. 6 for the repository's contributors, on a log scale where 100 earns all 6. An archived repository earns none. |
| Adoption | 10 | GitHub stars on a log scale. 100,000 stars earns all 10, and 10,000 earns 8. |

Deductions: suspicious −20, outdated −8, redundant −5, poorly documented −5, unlicensed −3. Medium security risk is −3 and high is −10.

Adoption counts for at most 10 of 100, so popularity can lift a score a little but can't carry a weak skill.

### From points to score

The verdict sets the range, so a score never contradicts its verdict:

| Verdict | Score | Chip |
| --- | --- | --- |
| Highly recommended | 4.50-5.00 | Trophy, dark green |
| Recommended | 3.50-4.49 | Thumbs up, green |
| Situational | 2.50-3.49 | Scales, amber |
| Experimental | 1.50-2.49 | Flask, orange |
| Not recommended | 0.50-1.49 | Ban sign, red |

The points set the position inside that range. 45 points or fewer sits at the bottom, and 85 or more at the top, because nearly every skill lands between the two. The score is shown to two decimals.

**No two skills show the same score.** Skills are ranked by their exact points. When two would round to the same number, the one with fewer points is shown 0.01 lower, never below its range. The order on screen always follows the points.

Hover any score to see its points line by line.

**Read it as a ranking aid, not a measurement.** The second decimal separates skills; it doesn't mean the evidence is that precise. The verdict and its rationale remain the main judgment.

## What the levels are not

- They aren't a substitute for the verdict. A skill can be Recommended with a Weak output-quality rating when the rationale explains why. For example, skill-scanner's script misses prose-level threats, but its agent review step covers them.
- A rating based on instruction review isn't feedback from users. The basis is shown next to every rating.

## Refreshing

Ratings change only when the evidence changes:
- After executing a skill, add `tested` ratings for output quality and reliability.
- When independent user reports are linked, `community` ratings can be added.
- Maintenance is recomputed whenever repository stats are refreshed.

Earlier verdicts stay in the evaluation history.

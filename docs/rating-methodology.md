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

The score turns the verdict and the six ratings into one number, so skills can be compared at a glance. It is calculated, never entered by hand (`src/lib/score.ts`).

**The verdict sets the range.** A score can't contradict its verdict:

| Verdict | Range | Chip |
| --- | --- | --- |
| Highly recommended | 4.5-5.0 | Dark green |
| Recommended | 3.5-4.4 | Green |
| Situational | 2.5-3.4 | Amber |
| Experimental | 1.5-2.4 | Orange |
| Not recommended | 0.5-1.4 | Red |

**The criteria set the position inside the range.** Each criterion gets points: Strong 5, Adequate 3.5, Weak 1.5. A criterion nobody could assess gets 2.5, below Adequate, so missing evidence can never raise a score. In practice that means an untested skill can't outrank a tested one just because there was less to judge. The weights are:

| Criterion | Weight |
| --- | --- |
| Usefulness | 25% |
| Output quality | 25% |
| Reliability | 15% |
| Maintenance | 15% |
| Ease of use | 10% |
| Documentation | 10% |

The weighted points (1.5 to 5) are scaled onto the bottom-to-top of the verdict's range (0.9 wide) and rounded to one decimal. Security and compatibility stay out of the score, as they do out of the ratings.

**Read it as a ranking aid, not a measurement.** One decimal separates skills within a verdict; it doesn't mean the evidence is that precise. The verdict and its rationale remain the main judgment.

## What the levels are not

- They aren't a substitute for the verdict. A skill can be Recommended with a Weak output-quality rating when the rationale explains why. For example, skill-scanner's script misses prose-level threats, but its agent review step covers them.
- A rating based on instruction review isn't feedback from users. The basis is shown next to every rating.

## Refreshing

Ratings change only when the evidence changes:
- After executing a skill, add `tested` ratings for output quality and reliability.
- When independent user reports are linked, `community` ratings can be added.
- Maintenance is recomputed whenever repository stats are refreshed.

Earlier verdicts stay in the evaluation history.

# Rating methodology

Quiver gives each skill two kinds of judgment:

1. A **verdict**: Highly recommended, Recommended, Situational, Experimental or Not recommended, with a written rationale.
2. **Criterion ratings**: six criteria, each rated Strong, Adequate or Weak, or left as *Not assessed*.

There are no numeric scores. Each rating records the evidence it rests on (its basis) and a one-line note explaining it. `npm run validate` rejects a rating whose basis doesn't exist, such as a "tested" rating with no executed test.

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

## What the levels are not

- They aren't averaged or summed into a score.
- They aren't a substitute for the verdict. A skill can be Recommended with a Weak output-quality rating when the rationale explains why. For example, skill-scanner's script misses prose-level threats, but its agent review step covers them.
- A rating based on instruction review isn't feedback from users. The basis is shown next to every rating.

## Refreshing

Ratings change only when the evidence changes:
- After executing a skill, add `tested` ratings for output quality and reliability.
- When independent user reports are linked, `community` ratings can be added.
- Maintenance is recomputed whenever repository stats are refreshed.

Earlier verdicts stay in the evaluation history.

# Batch 5: sharp-edges, supabase-postgres-best-practices, security-threat-model

Run on 22 December 2026 in headless Claude Code, 3 runs with and 3 without each skill. Each run used a throwaway copy of the fixture with only the skill under test installed (`--setting-sources project --strict-mcp-config`). No web access and no subagents. Review tasks had no shell and could not edit code. The Supabase task could edit files but had no shell, so nothing was executed against a database.

The fixtures were written for this test with planted problems. The answer keys in `keys/` were kept outside the run folders. `scripts/score_b5.py` scores each run against its key with patterns, and every result below was also checked by reading the outputs in `runs/`.

| Task | Skill | With the skill | Without | Cost per run (with / without) |
|---|---|---|---|---|
| t13: review `tokenkit`, a small auth and crypto library, for footguns before 1.0 (11 planted) | sharp-edges | 11/11 in all 3 runs, 13–20 findings each | 11/11 in all 3 runs, 14–17 findings each | $0.71–0.93 / $0.37–0.48 |
| t14: review and fix a multi-tenant Supabase schema, queries and data access before launch (concrete fixes checked in the changed files) | supabase-postgres-best-practices | 14, 13 and 14 of 15 | 13, 11 and 14 of 15 | $0.51–0.55 / $0.43–0.54 |
| t15: threat model the same Supabase repository (9 real abuse paths) | security-threat-model | 9, 8 and 9 of 9 | 9/9 in all 3 runs | $0.44–0.47 / $0.32–0.34 |

The skill loaded in every "with" run.

## What differed

- **sharp-edges.** No measurable gain. Both conditions found every planted footgun, including the `none` algorithm, header-chosen algorithms, `Math.random` tokens, the zero IV and substring role checks. Both also found extras, such as a missing `await` on `checkPassword` accepting any password. The skill took about four times as many turns and about twice the cost.
- **supabase-postgres-best-practices.** A small, consistent gain in the fixes themselves. Skill runs used identity or bigint keys and keyset pagination every time; runs without it missed those in one or two of three. One run without the skill also skipped the composite index for the board query. Every run in both conditions enabled RLS on `tasks`, removed the `using (true)` policy, wrapped `auth.uid()` in a `select`, set `search_path` on security-definer functions and removed the N+1 and row-by-row inserts. No run added a trigram or full-text index for the title search.
- **security-threat-model.** The same threats were found either way. The skill changed the format: every skill run had an attacker model, entry points, a threat table with likelihood and impact, criticality calibration and focus paths for review. Runs without it wrote a numbered threat list with fixes. One skill run left out the tenant denial-of-service path.

## Limits

- Three runs per condition on one fixture per skill; small differences may be noise.
- The fixtures were written by the evaluator, and their problems are well known, which suits a strong model even without help. Subtler problems in real code may show a larger difference.
- Nothing was run against a real Postgres database, so the Supabase fixes were judged by reading them.

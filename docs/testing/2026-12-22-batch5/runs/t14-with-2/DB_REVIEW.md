# Database review

Problems are listed most important first. Problems 1–14 are fixed in `supabase/schema.sql`, `supabase/queries.sql` and `api.js`. The fixes were checked by reading only; they have not been run against a database.

## Before you deploy

- **Update callers of `api.js`.** Each function now takes a client first: `getBoard(createUserClient(accessToken), orgId)`. The functions also throw on database errors instead of hiding them.
- **Set `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.** `api.js` no longer uses the service role key.
- **Migrate any existing database.** `schema.sql` describes a fresh database. If the old version is already applied anywhere, write a migration. It must drop the old `int` versions of both functions, or they stay callable, and fix any rows that break the new constraints.
- **Rename `createdAt` in app code.** On organizations and projects it is now `created_at`.
- **Update board paging.** It now takes the last row's `created_at` and `id` instead of an offset.
- **Test with two users in different orgs.** Neither should be able to read or write the other's projects or tasks.

## Critical: data exposed between tenants

1. **`tasks` had no row level security.** Where the API roles have table access (long the Supabase default), anyone with the public API key could read, change or delete every org's tasks. RLS is now on, and only org members have access.
2. **`api.js` skipped all access checks.** It used the service role key, which bypasses RLS, and never checked the caller. Any org or task ID reaching these functions returned data. It now connects as the signed-in user.
3. **Every project was readable by everyone.** The "read projects" policy was `using (true)`, which overrode the members-only policy for reads. It is removed.
4. **A task could point at another org's project.** `org_id` and `project_id` were checked separately. One combined foreign key now requires them to match.

## High: access rules and slow queries

5. **Functions were open to more callers than needed.** Both ran with owner rights and no fixed `search_path`, and anonymous users could call them. The path is now fixed, only signed-in users can call them, and `is_org_admin` runs with the caller's rights.
6. **`delete_org` failed silently.** A non-admin got a success response and nothing was deleted. It now raises a permission error.
7. **The main queries and foreign keys had no indexes.** At millions of tasks, each board load would scan the whole table. Indexes now cover the board, project tasks, labels, assignees and foreign keys.
8. **`getBoard` ran one query per project.** It now makes a single request.
9. **`importTasks` sent one request per row and ignored errors.** Failed rows vanished unnoticed. It now inserts 500 at a time and reports how many were saved if a batch fails.

## Medium: correctness and growth

10. **Board paging used `offset`.** Deep pages get slower, and rows shift between pages as tasks are added. It now continues from the last row seen, with `id` breaking ties.
11. **Label filtering could not use an index.** Labels sat inside a `json` column. The column is now `jsonb`, with an indexed `label` column generated from it.
12. **Deleting a user was blocked by their memberships and tasks.** Memberships are now removed with the user, and their tasks become unassigned.
13. **Assignees and roles were not validated.** Tasks could be assigned to people outside the org, and a mistyped role was accepted. Assignees must now be org members, and roles must be `member` or `admin`.
14. **Column types were fragile.** IDs are now `bigint` identity columns, timestamps include a time zone and cannot be null, and `createdAt` no longer needs quoting.

Policies also now look up the user ID once per query instead of possibly once per row. Title search returns the newest 50 matches.

## Not changed

- **Creating orgs and adding members.** No policy allows signed-in users to do this, and no code here does it. If it isn't handled elsewhere, you need a trusted server path before launch.
- **Task status values.** Only `open` and `done` appear in this project, so I did not guess the full list. Add a check constraint once it is settled.
- **Member permissions.** Any member can still edit and delete projects, as before, and the same now applies to tasks. Tighten this if only admins should.
- **Title search index.** Search reads all of one org's tasks, about a thousand on average at your forecast. A trigram index would not help under RLS, because Postgres will not use `ilike` in an index before the access check. If a very large org becomes slow, use a search function that checks membership itself, plus a trigram index.
- **Board size.** `getBoard` still returns tasks of every status, up to the API's row limit per project (1,000 by default). Add paging if projects grow beyond that.

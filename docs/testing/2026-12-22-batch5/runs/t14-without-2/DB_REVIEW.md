# Database review

As originally written, this database was not safe to launch: any visitor could read and change every organization's tasks. Problems 1–12 are fixed in `supabase/schema.sql`, `supabase/queries.sql` and `api.js`. The fixes have not been run against a database.

Line numbers refer to the original files.

## Before you deploy

- **Existing databases:** `schema.sql` creates tables from scratch; it does not migrate them. If the old version is already applied anywhere, recreate that database or write a migration.
- **Callers of `api.js`:** every function now takes a Supabase client first. Create it once per request with `createUserClient(accessToken)`. The functions now throw on database errors.
- **Environment:** set `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The older anon key also works as its value.
- **Renamed column:** `"createdAt"` is now `created_at` on organizations and projects.
- **Paging:** the board query's `$2` is now the last id seen, not an offset. The label and assigned-to-me queries are now paged too.

## Critical: one customer can reach another's data

**1. Tasks had no row level security** (`schema.sql:32-34`).
With Supabase's usual default grants, anyone holding the public API key could read, edit or delete every task.
*Fix:* enabled it, with a policy limiting tasks to members of their org.

**2. The API bypassed all access rules** (`api.js:3`).
It used the service role key, which ignores row level security, and checked nothing itself. `getTask(id)` returned any org's task, and ids are sequential, so they are easy to guess.
*Fix:* requests now run as the signed-in user.

**3. Every project was publicly readable** (`schema.sql:39`).
The `using (true)` policy overrode the members-only one, because Postgres allows access if any policy passes.
*Fix:* removed it. The members policy already covers reading.

**4. A task's org could differ from its project's org** (`schema.sql:23-24`).
The two were checked separately, so a member of one org could attach tasks to another org's project.
*Fix:* a combined foreign key makes them match. A second one requires assignees to be members of the org.

## High: failures and lost data

**5. Admin functions were loosely secured** (`schema.sql:47-65`).
Both run with owner rights but had no fixed `search_path`, which can let a caller redirect them to other tables. Anonymous visitors could also call them.
*Fix:* fixed the path, qualified the table names and limited both to signed-in users.

**6. Errors were ignored** (`api.js:6-22`).
A failed import row vanished silently, and a failed project read crashed on `null`. `delete_org` also reported success when the caller was not an admin.
*Fix:* all of these now raise errors.

**7. Users with a membership or assigned task could not be deleted** (`schema.sql:8, 27`).
The foreign keys blocked it, which also blocks account deletion requests.
*Fix:* deleting a user removes their memberships and unassigns their tasks. Removing someone from an org unassigns their tasks there.

## Medium: slow at a few million tasks

**8. No indexes beyond the primary keys** (`schema.sql:21-30`).
Every query in `queries.sql` would scan the whole tasks table.
*Fix:* added indexes for org and status, org and label, project, assignee, and memberships by org. Labels are now a generated column, because row level security prevents an index on `metadata->>'label'` from being used.

**9. Loading a board ran one query per project** (`api.js:8-11`).
Each query was also unlimited, so Supabase's row cap (1,000 by default) would silently cut off large projects.
*Fix:* one query returns every project with its 50 newest tasks. The new `getProjectTasks` loads older ones.

**10. Imports sent one request per row** (`api.js:16-18`).
This was slow, and a failure partway left a partial import.
*Fix:* one insert, which succeeds or fails as a whole.

**11. Lists were unlimited or used offsets** (`queries.sql:2-16`).
Offset paging slows down on later pages and can skip or repeat tasks as the list changes.
*Fix:* lists return 50 rows and page by id. Search returns the 50 newest matches.

## Low: cheap to fix before launch

**12. Column types and names** (`schema.sql:4, 10, 18, 28, 29`).
Timestamps had no time zone and could be null, `"createdAt"` needed quoting in every query, `role` accepted any text, and `metadata` was `json`.
*Fix:* `timestamptz not null`, `created_at`, a check allowing only `admin` and `member`, and `jsonb`.

## Left for you

- **Creating orgs and adding members:** no policy allows either, and no code here does it. Your signup and invite code needs a server-side path that checks permissions.
- **Task statuses:** any text is accepted, so a typo in an import hides a task from the open list. I only saw `open` and `done`, so I did not guess the full set. Once you know it, add `check (status in (...))`.
- **Member permissions:** any member can edit or delete any project or task in their org, although a project that still has tasks can't be deleted. I kept that for projects and matched it for tasks.
- **Seeing teammates:** users can only read their own membership, so an assignee picker needs an extra policy or function.

## Checked and left alone

- **Integer ids:** the limit is about 2.1 billion, far beyond the expected volume.
- **Title search:** it reads one org's tasks, which is fine at roughly a thousand per org. A trigram index would not be used under row level security, so revisit this only if a single org becomes very large.

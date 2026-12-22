# Database review

**Don't launch on the original schema: any visitor could read and change every organization's tasks.** Problems 1–12 are fixed in `supabase/schema.sql`, `supabase/queries.sql` and `api.js`. The fixes were made by reading the code; nothing has been run against a database yet.

## Before you deploy

1. **Update callers of `api.js`.** Each function now takes the user's client first: `getBoard(client, orgId)`, `importTasks(client, orgId, projectId, rows)`, `getTask(client, id)`. Get one from `createUserClient(accessToken)`. The functions also now throw on database errors.
2. **Set `NEXT_PUBLIC_SUPABASE_ANON_KEY`.** `api.js` no longer uses the service role key.
3. **Apply the schema to an empty database.** `schema.sql` creates tables from scratch. If you already have data to keep, write a migration instead.
4. **Update any code outside this repo** that uses `"createdAt"` on organizations or projects (now `created_at`), or calls `is_org_admin` through the API (now private). `getBoard` still returns `createdAt` for projects.
5. **Test with two users in different organizations.** Neither should be able to read or write the other's projects or tasks, and a signed-out request should be refused.

## Critical: data exposed across organizations

**1. `tasks` had no row level security.** With Supabase's usual grants, anyone holding the public anon key could read, edit or delete every task.
*Fix:* RLS is on, with member-only policies for each operation.

**2. Every project was public.** The "read projects" policy was `using (true)`, and it overrode the member check because policies are combined with OR.
*Fix:* replaced with a member-only read policy.

**3. `api.js` bypassed all security.** It used the service role key, which ignores RLS, and never checked the user. `getTask(id)` returned any organization's task, and IDs are sequential, so they are easy to guess.
*Fix:* the functions now run as the signed-in user.

**4. A task's organization could differ from its project's.** Nothing tied `tasks.org_id` to `project_id`, so a user could attach a task to another organization's project.
*Fix:* a composite foreign key requires them to match, and `org_id` can't be changed after insert.

## High: privileged functions and slow queries

**5. The `security definer` functions were loosely locked down.** They had no fixed `search_path`, and signed-out users could call them. `delete_org` also did nothing, without an error, when the caller wasn't an admin.
*Fix:* `search_path` is empty, `is_org_admin` is in a private schema, only signed-in users can call `delete_org`, and it now raises an error for non-admins.

**6. There were no indexes beyond the primary keys.** At millions of tasks, the board, label, project and "assigned to me" queries would each scan the whole table, as would foreign key checks on deletes.
*Fix:* added indexes that match those queries and cover the foreign keys.

**7. Label lookup couldn't use an index.** `metadata` was `json`, and under RLS Postgres won't use an index on `metadata->>'label'` for normal users, because `->>` isn't marked leakproof.
*Fix:* `metadata` is `jsonb`, and a generated `label` column is indexed. Keep writing labels to `metadata`.

**8. `getBoard` ran one query per project, and `importTasks` one insert per row.** Both also ignored errors, so failed imports lost rows silently.
*Fix:* the board is one request. Imports go in batches of 1,000, and errors are reported.

**9. Board paging used `OFFSET`.** Later pages get slower, and new tasks cause rows to repeat between pages.
*Fix:* paging now uses a `(created_at, id)` cursor. Label results use the same paging, and search returns the 50 newest matches.

## Medium: correctness and maintenance

**10. Deleting a user failed** if they had a membership or an assigned task.
*Fix:* their memberships are deleted and their tasks become unassigned.

**11. Policies and grants were broader than needed.** Policies applied to every role and could call `auth.uid()` once per row.
*Fix:* policies apply to signed-in users only and evaluate `auth.uid()` once per query. Signed-out users have no table access.

**12. Some column types would cause trouble later.**
- IDs were 32-bit `serial`; they are now `bigint` identity columns.
- Timestamps had no time zone and could be null; they are now `timestamptz not null`.
- `"createdAt"` needed quoting everywhere; it is now `created_at`.
- `varchar(n)` is now `text` with the same length limits.
- `role` accepted any text; it now allows only `member` or `admin`, the two values the code uses.

## Not changed

- **Title search has no trigram index.** `ILIKE` isn't leakproof either, so signed-in users wouldn't benefit from one. Search reads only one organization's tasks, roughly 1,000 on average at your forecast. If a very large organization finds it slow, move search into a carefully checked `security definer` function with a `pg_trgm` index.
- **`getBoard` still returns all tasks in each project**, up to the API row limit (1,000 by default on Supabase). Larger projects will be cut off, so page them before any get that big.
- **`status` accepts any text up to 20 characters.** The code only shows `open` and `done`, and guessing the full list could reject valid tasks. Add a `check` once the list is settled.
- **Any member can delete projects and tasks.** The original policy allowed this for projects, and tasks now match. Restrict it to admins if that isn't what you want.
- **A task can be assigned to someone outside the organization.** They still can't see it.
- **Users can't create organizations or memberships directly.** This was already the case, so that code still needs the service role on the server.

# Database review

Before these fixes, any visitor could read and change every organization's tasks. Problems 1–3 had to be fixed before launch. All 13 problems below are now fixed in `supabase/schema.sql`, `supabase/queries.sql` and `api.js`.

The fixes come from reading the code. Nothing has been run against a database or the app.

## Before you deploy

1. **Install `@supabase/ssr`** and set `NEXT_PUBLIC_SUPABASE_ANON_KEY`. `api.js` now needs both. It also assumes the Next.js App Router with Supabase sessions stored in cookies.
2. **Call `api.js` only from a signed-in user's request.** A background job or script has no session, so its calls will now fail.
3. **Update the code that runs two of the queries.** The board query takes a cursor (`$2`, `$3`) instead of an offset. The search, label and "assigned to me" queries now return at most 50 rows.
4. **Write a migration if the database already exists.** `schema.sql` creates tables from scratch and won't upgrade existing ones. When converting timestamps, use `at time zone 'UTC'`. Check first for tasks whose `org_id` differs from their project's, because they will block the new foreign key.
5. **Test access with two users in different organizations.** Neither should be able to read or change the other's projects or tasks, and a signed-out client should get nothing.

## Critical: data exposed across organizations

**1. `tasks` had no row level security.** With Supabase's usual default grants, anyone holding the public anon key could read, change or delete every task.
*Fix:* enabled row level security, with a policy limiting access to members of the task's organization.

**2. `api.js` bypassed all access rules.** It used the service role key, which ignores row level security, and never checked who was calling. `getTask(id)` returned any organization's task, and ids are sequential, so they are easy to guess. `getBoard` and `importTasks` trusted whatever `orgId` they were given.
*Fix:* each call now acts as the signed-in user, so the database policies apply. Function signatures are unchanged. If nothing else uses `SUPABASE_SERVICE_ROLE_KEY`, remove it from the app's environment.

**3. Every project was publicly readable.** The "read projects" policy was `using (true)`, which overrode the members-only policy.
*Fix:* removed it. The members policy already covers reads.

## High: wrong or lost data

**4. A task could belong to one organization and its project to another.** Nothing tied `tasks.org_id` to the project's `org_id`, and access rules depend on `org_id`.
*Fix:* a combined foreign key on `(org_id, project_id)`.

**5. Database errors were ignored.** `importTasks` dropped failed rows silently and could stop halfway. `getBoard` crashed with an unrelated error if its first query failed.
*Fix:* all functions throw on error. An import is now a single insert, so one bad row rejects the whole import instead of being skipped.

**6. `getBoard` could silently lose rows.** Supabase returns at most 1,000 rows per request by default, so larger projects were cut off.
*Fix:* it now reads in pages until it has everything.

**7. The privileged functions were loosely locked down.** `is_org_admin` and `delete_org` run with owner rights but had no fixed `search_path`, and signed-out users could call them. `delete_org` also reported success when it refused to delete.
*Fix:* fixed `search_path`, only signed-in users can call them, and `delete_org` raises an error for non-admins.

**8. Users with memberships or assigned tasks couldn't be deleted.** The foreign keys to `auth.users` blocked it.
*Fix:* deleting a user removes their memberships and unassigns their tasks.

## Medium: slow at the expected size

**9. No indexes beyond the primary keys.** Every board, label and "assigned to me" query would scan the whole `tasks` table, as would deleting a project or user.
*Fix:* added indexes matched to each query and foreign key. Labels got a generated `tasks.label` column, because Postgres can't use an index on `metadata->>'label'` under row level security.

**10. `getBoard` ran one query per project, and `importTasks` one per row.**
*Fix:* the board takes two queries for most organizations, and an import takes one.

**11. Queries were unbounded or paged by offset.** Offset pages get slower with depth, and can skip or repeat tasks as new ones arrive. Three queries had no limit.
*Fix:* cursor paging on the board, and a stable order and 50-row limit on every query. Search also now treats `%` and `_` as ordinary characters, and "assigned to me" leaves out organizations the user has left.

**12. Policies called `auth.uid()` for every row.**
*Fix:* wrapped it as `(select auth.uid())`, which runs once per query.

## Low: cheaper to change now than later

**13. Column types and names.** Timestamps had no time zone and allowed nulls, `metadata` was `json`, and `"createdAt"` needed quoting in every query.
*Fix:* `timestamptz not null`, `jsonb`, and `created_at` everywhere. `getBoard` still returns `createdAt` on projects. Any other code that reads `"createdAt"` from the database needs updating.

## Left for you to decide

- **Allowed `status` and `role` values.** Both accept any text, so a typo in `status` hides a task from the board. I only saw `open`, `done`, `admin` and `member`, and didn't want to guess the rest. Once you have the full list, add a constraint such as `check (status in ('open', 'done'))`.
- **Creating organizations and managing members.** No policy allows either from a user's session. That is safe, but the app needs a trusted server path or a database function for it.
- **What ordinary members can do.** Any member can delete any project or task in their organization, as before. A project that still has tasks can't be deleted.
- **Assignees outside the organization.** A task can be assigned to someone who isn't a member. They won't be able to see it.
- **`getBoard` loads every task, including finished ones.** This will get heavy for large organizations. The paged board query is the better long-term choice.

## Checked and left alone

- **Integer ids:** the limit is about 2.1 billion, far above a few million tasks.
- **No text search index on titles:** search covers one organization at a time, about a thousand tasks on average. Row level security would also stop Postgres using a trigram index here.

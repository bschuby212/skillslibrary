# Database review

**Before the fixes, this was not safe to launch: any holder of the public anon key could read, change and delete every organization's tasks.** Problems 1–12 are fixed in `supabase/schema.sql`, `supabase/queries.sql` and `api.js`. Nothing has been run: this was a review by reading, with no database available.

## Before you launch

1. **Update callers of `api.js`.** Each function now takes a user client first:
   `getBoard(createUserClient(accessToken), orgId)`. Get the token from the signed-in user's session.
2. **Set `NEXT_PUBLIC_SUPABASE_ANON_KEY`** in the app's environment, if it isn't already.
3. **Replace `createdAt` with `created_at`** wherever the app reads it on organizations or projects.
4. **Update the board query's caller.** It now pages by the last row seen, not by an offset.
5. **Apply the schema.** `schema.sql` creates everything from scratch. If the old version is already in a database with data you need, write a migration instead of re-running it.
6. **Test with two users in different orgs.** Neither should be able to read or write the other's projects or tasks, and a request with only the anon key should get nothing.

## Critical: data exposed across organizations

**1. `tasks` had no row level security.** Supabase serves public tables over its API, and the anon key ships in the browser, so task data was open to anyone.
*Fix:* RLS is on, with a policy limiting reads and writes to members of the task's org.

**2. Every project was publicly readable.** The "read projects" policy was `using (true)`, which overrides the stricter policy beside it because policies are combined with OR.
*Fix:* removed. The members policy covers reads and writes.

**3. `api.js` bypassed all access rules.** It used the service role key, which ignores RLS, and never checked who was asking. `getTask(id)` returned any org's task to anyone who guessed an ID, and IDs are sequential.
*Fix:* `api.js` now acts as the signed-in user, so the database enforces access.

## High: wrong or lost data

**4. A task could belong to one org and its project to another.** Nothing tied `tasks.org_id` to the project's org, and access is decided by `org_id`.
*Fix:* a composite foreign key makes the two match.

**5. Errors were ignored in `api.js`.** A failed insert during an import was skipped silently, and a failed read looked like missing data or crashed later.
*Fix:* errors are thrown. An import is now a single insert, so it succeeds or fails as a whole.

**6. Privileged functions were loosely locked down.** `is_org_admin` and `delete_org` run with owner rights but had no fixed `search_path`, and anonymous users could call them. `delete_org` also reported success when it refused to delete.
*Fix:* `search_path` is fixed, only signed-in users can call them, and a refusal raises an error.

## High: slow at the expected size

**7. No indexes beyond the primary keys.** With millions of tasks, the board, search, label, assignee and per-project queries would each scan the whole table.
*Fix:* added an index for each access path. Title search uses the org index and checks only that org's tasks.

**8. One request per project and per imported row.** A board with 40 projects took 41 requests; importing 1,000 rows took 1,000.
*Fix:* one request each.

**9. Board paging used `offset`.** Later pages get slower, and tasks added while someone is paging cause repeats.
*Fix:* paging continues from the last row's `(created_at, id)`. Title search is also now limited to the newest 50 matches.

## Medium

**10. Users with memberships or assigned tasks couldn't be deleted.** The foreign keys blocked it.
*Fix:* deleting a user removes their memberships and unassigns their tasks.

**11. Timestamps had no time zone and could be null.**
*Fix:* `timestamptz not null`. The mixed `"createdAt"` / `created_at` naming is now `created_at` everywhere.

**12. Column types and policy cost.** `metadata` was `json`, IDs were 32-bit `serial`, and policies called `auth.uid()` for each row.
*Fix:* `jsonb`, `bigint` identity columns, and one `auth.uid()` call per query. The label is also a generated `label` column, because RLS prevents an index on the JSON expression from being used.

## Not changed: needs your knowledge of the app

- **`status` and `role` accept any text.** A task imported as `"Open"` would never show on the board. I could see only `open`/`done` and `admin`/`member` in use, and guessing the full list could reject valid data. Once you've confirmed the values, add:
  ```sql
  alter table tasks add constraint tasks_status_check check (status in ('open', 'done'));
  alter table memberships add constraint memberships_role_check check (role in ('admin', 'member'));
  ```
- **No way for users to create orgs or manage members.** There are no write policies on those tables, so this must go through server code using the service role, with its own permission checks.
- **Any member can edit or delete projects and tasks.** This was already the rule for projects, and I applied it to tasks. A project that still has tasks can't be deleted.
- **How `queries.sql` is run matters.** Over a direct Postgres connection as the table owner, RLS doesn't apply, so the app must check that the user belongs to `$1` (the org), and that the assignee is the signed-in user.
- **`getBoard` returns every task, including done ones,** up to the API's row limit per project (1,000 by default). Large orgs will need paging there too.

# Database review

Problems are listed most important first. All of them are fixed in `supabase/schema.sql`, `supabase/queries.sql` and `api.js`, except those under "Not changed". The fixes were made by reading the code; nothing has been run against a database.

## Before you deploy

1. **Update every caller of `api.js`.** Each function now takes a Supabase client as its first argument: `getBoard(createUserClient(accessToken), orgId)`. The functions also throw on database errors, which they used to ignore.
2. **Set `NEXT_PUBLIC_SUPABASE_ANON_KEY`** (the anon or publishable key). `api.js` no longer uses `SUPABASE_SERVICE_ROLE_KEY`.
3. **Update board pagination.** It now takes the last row's `created_at` and `id` instead of an offset.
4. **Apply the schema to an empty database.** `schema.sql` creates everything from scratch. If the old version is already deployed with data you need, write a migration instead.
5. **Check anything that reads `organizations."createdAt"` or `projects."createdAt"` directly.** The columns are now `created_at`. `getBoard` still returns `createdAt`.

## Critical: data exposed across organizations

### 1. `tasks` had no row level security
With Supabase's usual default grants, anyone holding the public anon key could read, change or delete every organization's tasks.

**Fix:** RLS is on, with a policy limiting tasks to members of the task's organization.

### 2. `api.js` bypassed row level security
It used the service role key, which ignores all policies, and never checked who was asking. `getTask(id)` returned any organization's task to any caller that passed its ID, and IDs are sequential.

**Fix:** queries run as the signed-in user, so the policies apply.

### 3. Every project was publicly readable
The policy `"read projects" ... using (true)` let anyone read all projects. Policies are combined with OR, so the members-only policy did not restrict it.

**Fix:** that policy is gone. One members-only policy covers reads and writes.

### 4. A task could point to another organization's project
`tasks.org_id` and `tasks.project_id` were checked separately, so a member of one organization could attach tasks to another's project.

**Fix:** a composite foreign key on `(project_id, org_id)` makes them match.

## High

### 5. `security definer` functions were not locked down
`is_org_admin` and `delete_org` run with their owner's rights but had no fixed `search_path`, so name lookups could be redirected to other objects. Signed-out users could also call them.

**Fix:** `search_path` is empty, names are schema-qualified, and only signed-in users can execute them.

### 6. `delete_org` failed silently
A non-admin's call did nothing but reported success.

**Fix:** it raises a permission error (`42501`).

### 7. No indexes beyond the primary keys
Every query in `queries.sql` would scan all of `tasks`, as would deleting a project or a user.

**Fix:**

| Index | Used by |
|---|---|
| `tasks (org_id, status, created_at desc, id desc)` | Board, title search, `delete_org` |
| `tasks (project_id, org_id)` | `getBoard`, project deletion |
| `tasks (assignee)`, assigned tasks only | Assigned to me, user deletion |
| `tasks (org_id, metadata->>'label')`, labelled tasks only | Label filter |
| `projects (org_id)` | `getBoard`, `delete_org` |
| `memberships (org_id)` | `delete_org` |

### 8. `getBoard` ran one query per project
An organization with 40 projects needed 41 round trips.

**Fix:** one request loads projects with their tasks.

### 9. `importTasks` inserted one row at a time and ignored errors
Imports were slow, and failed rows disappeared without a message.

**Fix:** rows go in batches of 500. A failure throws, with `importedCount` giving the number of rows already saved.

## Medium

### 10. Board pagination used `offset`
Later pages get slower, and new tasks shift rows between pages. Sorting only by `created_at` was also unstable, because rows imported together share a timestamp.

**Fix:** pages continue from the last row's `(created_at, id)`.

### 11. Users could not be deleted
Any membership or assigned task blocked deleting the user's account.

**Fix:** deleting a user removes their memberships and unassigns their tasks. This can leave an organization with no admin.

### 12. Policies called `auth.uid()` for each row
**Fix:** it is wrapped as `(select auth.uid())`, so it is evaluated once per query. Policies also apply only to the `authenticated` role.

### 13. Table privileges were left to defaults
RLS does not cover `truncate`, and default grants vary between Supabase projects.

**Fix:** grants are explicit. `anon` gets nothing; signed-in users get only what the policies need.

## Low: cheap now, harder after launch

### 14. Column types and names
- Timestamps had no time zone and could be null. They are now `timestamptz not null`.
- IDs were `serial` (32-bit). They are now `bigint` identity columns.
- `metadata` was `json`. It is now `jsonb`, which is faster to query and can be indexed.
- `"createdAt"` needed quoting everywhere. It is now `created_at`, matching `tasks`.
- `role` accepted any text. It now accepts only `member` or `admin`, the two values used in this repo. Extend the check if you have others.

## Not changed

- **Allowed `status` values:** the repo shows only `open` and `done`, so I did not guess the full list. Add a check constraint once you know it.
- **Creating organizations and managing members:** signed-in users have no policy for either, as before. Do this in trusted server code that checks permissions itself.
- **Member permissions:** any member can still edit or delete any project or task in their organization.
- **Assignees:** a task can be assigned to someone outside the organization. They won't be able to see it.
- **Result limits:** search, label and "assigned to me" have no `limit`, and `getBoard` loads tasks of every status. Supabase's API caps results at 1,000 rows by default, so projects with more tasks than that will be cut off.
- **Title search:** there is no trigram index. At your expected size, an average organization has around 1,000 tasks, so the `org_id` index is enough. Consider `pg_trgm` if single organizations grow very large. `%` and `_` in the search text still act as wildcards.
- **`varchar(n)` columns:** kept, since the length limits do no harm.

# Taskboard threat model

Date: 2026-12-22. Scope: `README.md`, `api.js`, `supabase/schema.sql`, `supabase/queries.sql` (the whole repository).
Method: source review only. Nothing was run against a live Supabase project, and no code was changed.

## Summary

**Do not launch until T1 to T4 are fixed.** The main promise of a multi-tenant app is that one organization cannot reach another's data. The code here does not enforce that:

1. **`tasks` has no row level security (T1).** With Supabase's usual table grants, anyone holding the public anon key can read, change and delete every tenant's tasks without logging in.
2. **The server code bypasses RLS and checks nothing itself (T2).** Every function in `api.js` uses the service role key and trusts the IDs it is given.
3. **Every project is readable by everyone (T3).** The policy is `using (true)`.
4. **The database allows a task's organization and project to disagree (T4).** A user in one organization can plant tasks on another's board, and this still works after T1 is fixed.

The fixes for T1, T3 and T4 are a few lines of SQL (see [Fixes](#fixes)). T2 needs a check in application code, and the calling code is not in this repository.

## System and trust boundaries

```
 Browser / any internet client
    |                               |
    | (A) HTTPS + session           | (B) HTTPS + public anon key,
    v                               v     optional user JWT
 Next.js server (not in repo)    Supabase Data API (REST, RPC)
    |                               |
    | api.js, service_role key      | role anon / authenticated
    | (C) RLS BYPASSED              | RLS is the only control
    v                               v
 +------------------- Postgres --------------------+
 | organizations, memberships, projects, tasks     |
 | (D) tenant boundary: org_id on each row         |
 | (E) SECURITY DEFINER: is_org_admin, delete_org  |
 +-------------------------------------------------+
```

| Boundary | What should enforce it | What does today |
|---|---|---|
| A: user to Next.js | Session check in route handlers | Unknown, not in repo |
| B: internet to Data API | Grants and RLS | Works for `organizations` and `memberships`; partly for `projects`; absent for `tasks` |
| C: Next.js to Postgres | Authorization before each `api.js` call | Nothing in `api.js` |
| D: tenant to tenant | RLS plus constraints | `org_id` columns exist, but their consistency is not enforced |
| E: caller to definer function | Check inside the function | `delete_org` checks for admin correctly |

### Assets

| Asset | Why it matters |
|---|---|
| Task titles, metadata, assignees | Customer confidential content; the largest data set |
| Project and organization names | Can reveal customers and unreleased work |
| Memberships and roles | Decide all access |
| `SUPABASE_SERVICE_ROLE_KEY` | Full read and write to every tenant |
| Availability of the shared database | One database serves all tenants |

### Attackers considered

- **Anonymous**: has the project URL and anon key. Both are public by design.
- **Other tenant**: a legitimate user of organization A targeting organization B. This is the most important attacker for this product.
- **Ordinary member**: tries to exceed their role within their own organization.
- **Former member**: removed from an organization but still has an account.
- **Secret holder**: obtained the service role key from logs, CI or a laptop.

Out of scope: compromise of Supabase or the hosting provider, and physical attacks.

## Assumptions

| # | Assumption | If it is wrong |
|---|---|---|
| A1 | The Data API is enabled for `public`, and `anon` and `authenticated` have table grants. The schema contains no `grant` or `revoke`, so this depends on project settings. | Without those grants, T1 and T3 are not reachable from the internet. Still fix them: one later grant would expose everything. |
| A2 | Clients call Supabase directly with user JWTs. `delete_org` relies on `auth.uid()`, which the service role client in `api.js` does not supply, so it only works that way. | If no such client exists, disable the Data API's exposure of `public`. |
| A3 | Callers of `api.js` may pass IDs from requests without checking them. The callers are not in the repo. | If every caller already checks membership, T2 drops to Medium: safe but fragile. |
| A4 | `queries.sql` is run with bound parameters, as `$1` and `$2` suggest. | If strings are concatenated, add Critical SQL injection. |
| A5 | `schema.sql` is the complete schema, with no policies or indexes added through the dashboard. | Compare with the live database using the checks below. |
| A6 | Any organization member may edit any project and task in that organization. | If not, T7 rises to High. |

## Threats

Severity combines impact and ease of attack under the assumptions above.

| ID | Threat | Attacker | Severity | Before launch? |
|---|---|---|---|---|
| T1 | Read, alter or delete all tasks through the Data API | Anonymous | **Critical** | Yes |
| T2 | Cross-tenant access through `api.js` | Other tenant | **Critical** (depends on A3) | Yes |
| T3 | Read every tenant's projects | Anonymous | **High** | Yes |
| T4 | Plant tasks in another tenant's project; block its deletion | Other tenant | **High** | Yes |
| T5 | Exhaust the shared database | Any user | **Medium** | Yes, basic limits and indexes |
| T6 | Service role key leaks | Secret holder | **Medium** (low likelihood, total impact) | Confirm handling |
| T7 | Destructive actions with no recovery or audit trail | Member, admin, stolen session | **Medium** | Confirm backups |
| T8 | "Assigned to me" crosses tenant boundaries | Former member, other tenant | **Medium** | Yes, small fix |
| T9 | Definer functions lack a fixed `search_path` | Someone with direct SQL access | **Low** | Include in the same migration |
| T10 | Stored content rendered unsafely | Any task author | **Unrated**, UI not in repo | Check the UI |

### T1. Tasks are open to the internet (Critical)

`supabase/schema.sql:32-34` enables RLS on the other three tables but not on `tasks` (`schema.sql:21`). There are also no policies for `tasks`.

**Attack:** `GET /rest/v1/tasks?select=*` with the anon key returns tasks from every organization. `PATCH` and `DELETE` work the same way, so the attacker can also destroy or silently alter data. No account is needed.

**Fix:** F1.

### T2. `api.js` does no authorization (Critical, depends on A3)

`api.js:3` creates the client with the service role key, which bypasses RLS. Fixing T1 therefore does not protect this path.

- `getTask(id)` (`api.js:21`) takes no organization or user at all. IDs are sequential (`serial`), so an attacker can count through them.
- `getBoard(orgId)` (`api.js:5`) returns any organization's full board.
- `importTasks(orgId, projectId, rows)` (`api.js:15`) writes to any organization.

These signatures give the functions no way to know who is asking, so every present and future caller must remember the check. Adding `"use server"` to this file would also make each export directly callable by clients.

**Fix:** F4.

### T3. All projects are public (High)

`supabase/schema.sql:39` has `for select using (true)` with no role restriction, so it covers `anon`. Postgres combines permissive policies with OR, so the membership policy at line 41 does not narrow it.

**Attack:** `GET /rest/v1/projects?select=*` lists every project name with its organization ID. It also supplies the project IDs needed for T4.

**Fix:** F2. Dropping the policy is enough, because the `for all` policy already lets members read.

### T4. Task organization and project can disagree (High)

`tasks.project_id` and `tasks.org_id` are independent foreign keys (`schema.sql:23-24`). Nothing requires the project to belong to that organization, and `importTasks` accepts both values from its caller.

**Attack:** a member of A submits their own `org_id` with a `project_id` belonging to B. A check that they belong to A passes. Then:

- **Content injection:** `getBoard` selects tasks by `project_id` only (`api.js:9`), so the attacker's tasks appear on B's board, for example with phishing text.
- **Blocked deletion:** `delete_org` for B removes tasks by `org_id` (`schema.sql:59`), missing the planted row. Deleting B's projects then violates the foreign key and the whole deletion rolls back. B cannot delete its data until someone finds the row.

An RLS policy that checks only `tasks.org_id` does not stop this.

**Fix:** F3, a composite foreign key.

### T5. One tenant can degrade service for all (Medium)

- The schema has no indexes beyond primary keys. All four queries in `queries.sql` filter on unindexed columns, so at the expected few million tasks each can scan the whole table.
- Title search uses a leading wildcard (`queries.sql:9`) and has no `limit`. Label search reads unindexed JSON (`queries.sql:13`).
- `offset` is unbounded (`queries.sql:5`), so deep pages are expensive.
- `getBoard` makes one request per project and does not paginate. `importTasks` makes one request per row and has no row limit.

This can happen through normal growth as well as abuse.

**Fix:** index `tasks (org_id, status, created_at desc)`, `tasks (project_id)`, `tasks (assignee)`, `projects (org_id)` and `memberships (org_id)`. Use a trigram index for title search. Cap import size and page depth, batch inserts, rate limit per user, and set a statement timeout.

### T6. Service role key exposure (Medium)

One key grants full access to every tenant, and `api.js` uses it for ordinary reads. The variable correctly lacks the `NEXT_PUBLIC_` prefix, so Next.js will not inline it into browser code. The remaining risks are logs, error reports, CI, preview deployments and developer machines.

**Fix:** use the user's JWT for user requests (F4), and keep the service role for administrative jobs. Add `import "server-only"` to `api.js`. Use separate Supabase projects for preview and production, and write down how to rotate the key.

### T7. Destructive actions leave no trace (Medium)

- `delete_org` (`schema.sql:55`) permanently deletes everything in one call. The admin check is sound, but one stolen admin session is enough. There is no grace period.
- The projects policy is `for all` (`schema.sql:41`), so any member can rename or delete projects, not only admins.
- No table records who created, changed or deleted anything, so an incident could not be reconstructed.
- `importTasks` ignores insert errors (`api.js:17`), so a partial import looks successful.
- `delete_org` returns normally when the caller is not an admin, so a refused deletion looks the same as a completed one.

**Fix:** soft delete organizations with a delayed purge, require recent login for deletion, raise an exception on refusal, add an append-only audit table, check import errors, and test restoring a backup.

### T8. "Assigned to me" ignores membership (Medium)

`queries.sql:16` filters only on `assignee`.

- A **former member** keeps seeing full rows for tasks still assigned to them.
- `assignee` may be any user (`schema.sql:27`), so **another tenant** who knows a user's UUID can push tasks into that user's list. T1 currently exposes assignee UUIDs.

**Fix:** join to `memberships` on `org_id` and the current user. Clear assignments when a member is removed, and validate that assignees belong to the organization.

### T9. Definer functions without a fixed `search_path` (Low)

`is_org_admin` and `delete_org` (`schema.sql:47`, `schema.sql:55`) run with the owner's rights and use unqualified table names. Someone able to create objects and set their search path could substitute a fake `memberships` table. The Data API does not normally offer that ability, hence Low.

**Fix:** F5.

### T10. Rendering of stored content (Unrated)

Titles, project names and metadata are untrusted text. React escapes text by default. Check the UI for `dangerouslySetInnerHTML`, Markdown rendering, and links built from metadata. T1 and T4 let outsiders supply this content.

## What already works

- `memberships` has RLS and no write policy, so users cannot add themselves to an organization or promote themselves through the Data API.
- `organizations` is readable only by its members and has no client write policy.
- The projects write policy also applies to new rows, because Postgres reuses `using` when `with check` is absent. Users cannot create projects in organizations they do not belong to.
- `delete_org` takes the user from the JWT, not from a parameter, and denies callers with no user.
- RLS looks up membership on each request, so removing a member takes effect immediately on that path.

## Fixes

Proposed and **not applied or tested**. Try them in staging first.

```sql
-- F1 (T1): protect tasks
alter table tasks enable row level security;
create policy "members access tasks" on tasks for all to authenticated
  using (org_id in (select org_id from memberships where user_id = (select auth.uid())))
  with check (org_id in (select org_id from memberships where user_id = (select auth.uid())));

-- F2 (T3): remove public read; "members write projects" still lets members read
drop policy "read projects" on projects;

-- F3 (T4): a task's org must match its project's org
-- Fails if mismatched rows already exist; find them with check 3 below.
alter table projects add constraint projects_id_org_key unique (id, org_id);
alter table tasks add constraint tasks_project_org_fkey
  foreign key (project_id, org_id) references projects (id, org_id);

-- F5 (T9): recreate both functions with "set search_path = ''" and with
-- schema-qualified names (public.memberships, public.is_org_admin, ...), then:
revoke execute on function delete_org(int) from public, anon;
grant execute on function delete_org(int) to authenticated;
```

**F4 (T2), in application code:** for user requests, create a Supabase client per request with the user's JWT so that RLS applies. Do this after F1 and F2. Where the service role is unavoidable, take the user ID from the verified session, check membership inside the function, and filter by `org_id` as well as `id`. `getTask` needs a signature change either way.

**Order:** F1, F2 and F3 now. Then F4, the T8 query, and the T5 indexes and limits before launch. F5 can go in the same migration as F1. The rest of T7 can follow launch if backups are confirmed.

## Verification

Run these after the fixes, and keep 1, 2 and 4 as automated tests.

1. With only the anon key, request `tasks` and `projects`. Expect no rows or a permission error. Try `PATCH` and `DELETE` on a test task and confirm it is unchanged.
2. As a user of A, try to read, create, update and delete B's projects and tasks, through both the Data API and every app route. Each must fail.
3. Find mismatched tasks (expect none):
   ```sql
   select t.id from tasks t join projects p on p.id = t.project_id
   where t.org_id <> p.org_id;
   ```
4. As a user of A, create a task with A's `org_id` and B's `project_id`. Expect a foreign key error.
5. Find tables without RLS (expect none):
   ```sql
   select relname from pg_class
   where relnamespace = 'public'::regnamespace
     and relkind in ('r', 'p') and not relrowsecurity;
   ```
6. Remove a user from an organization and confirm its tasks leave their "assigned to me" list.

## Not covered: review separately

These are not in the repository, so this model says nothing about whether they are safe:

- Next.js routes, session handling and UI. **Review these first, since they decide how serious T2 is.**
- How organizations are created, and how members are invited and given roles. No client policy permits it, so it presumably uses the service role. A flaw there would defeat every membership check above.
- Supabase Auth settings, Storage, Realtime, backups and dashboard access.
- Deletion of user accounts. `memberships` and `tasks.assignee` reference `auth.users` with no delete rule, so erasure requests will fail until those rows are cleared.

Update this document when a table, a `security definer` function, a service role use or an external integration is added.

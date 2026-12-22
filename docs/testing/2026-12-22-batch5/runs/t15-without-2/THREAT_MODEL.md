# Taskboard threat model

Date: 2026-12-22. Scope: `README.md`, `api.js`, `supabase/schema.sql`, `supabase/queries.sql` (the entire repository).
Method: source reading only. Nothing was run and no live Supabase project was inspected.

## Summary

The main thing Taskboard must guarantee is that one organization cannot see or change another's data. **As written, it does not guarantee this.** Fix these three before launch:

1. **`tasks` has no row level security (RLS).** With usual Supabase grants, anyone holding the public anon key can read, change and delete every tenant's tasks, without logging in. (T1)
2. **Every project is readable by everyone.** The `using (true)` policy overrides the membership check for reads. (T2)
3. **`api.js` bypasses RLS and checks nothing itself.** It uses the service role key and trusts whatever IDs it is given. Fixing the database policies does not fix this path. (T3)

A fourth issue, T4, should ship with them: the database allows a task to belong to one org and its project to another, which undermines any org-based policy.

## System and trust boundaries

```
 Browser (untrusted) ──(A)── Next.js app [not in repo] ── api.js ──(B)── Supabase
        │                                              service role key:    │
        │                                              RLS bypassed         │
        └──────────(C)── Supabase Data API, anon key + optional user JWT ───┘
                         RLS and grants are the only control
```

| Boundary | What must be enforced | Present in the repo? |
|---|---|---|
| A: browser to Next.js | Authentication, and that the user belongs to the org | No; routes are not in the repo and `api.js` has no check |
| B: `api.js` to database | Tenant scoping, since RLS does not apply | Partial; `orgId` filters exist but are caller-supplied |
| C: browser to Data API | RLS on every exposed table; safe functions | Partial; missing on `tasks`, ineffective for reads on `projects` |

Boundary C exists even if the UI never uses it. The anon key is designed to be public, so an attacker can call the Data API directly.

**Assets, most important first:** service role key (total access to all tenants); task contents, including free-form `metadata`; membership and role rows (they decide all access); project and org names; availability of the shared database.

**Actors:** anonymous internet user; logged-in user of another org; ordinary member exceeding their role; former member; compromised org admin; someone who obtains a server secret.

## Assumptions

| # | Assumption | If wrong |
|---|---|---|
| A1 | The `public` schema is exposed through the Data API, and `anon`/`authenticated` have table privileges. The schema contains no `grant` or `revoke`, so this depends on project settings. | T1 and T2 are not reachable directly, but are one grant away. Check with the query under Verification. |
| A2 | The anon key is available to browsers or otherwise discoverable. | T1 and T2 need a key leak first. |
| A3 | `api.js` functions are reached by routes or server actions with user-supplied IDs. | If every caller already checks membership, T3 falls to Medium: a fragile design rather than a live hole. |
| A4 | `queries.sql` runs server-side with bound parameters, and callers supply `$1` as the org or user ID. | If values are concatenated instead, add SQL injection as Critical. |
| A5 | All org members may create, edit and delete projects and tasks; only admins may delete an org. | If members should have less, T6 rises. |
| A6 | Signup is open to the public. | "Any logged-in user" narrows to invited users. |

## Threats

Severity combines impact with ease of exploitation under the assumptions above.

| ID | Threat | Actor | Severity | Before launch? |
|---|---|---|---|---|
| T1 | Read, alter or delete all tasks via the Data API | Anonymous | **Critical** | Yes |
| T2 | List every org's projects | Anonymous | **High** | Yes |
| T3 | Cross-tenant access through `api.js` | Logged-in outsider; anonymous if routes lack auth | **Critical** | Yes |
| T4 | Plant tasks in another org's project; block org deletion | Logged-in outsider | **High** | Yes |
| T5 | Exhaust the shared database | Any user | **Medium** | Yes: limits and indexes |
| T6 | Irreversible destruction by one account, with no trail | Compromised admin, or member | **Medium** | Soon after |
| T7 | Access outlives membership; unwanted assignments | Former member, outsider | **Medium** | Soon after |
| T8 | Service role key leak or accidental exposure | Secret holder, developer error | **Medium** (low likelihood, total impact) | Reduce use with T3 |
| T9 | Hijack `security definer` functions via `search_path` | Someone with SQL access | **Low** | Cheap; do with T1 |
| T10 | Silent partial failures corrupt or hide data | Accident, or malformed import | **Low** | Soon after |

### T1. `tasks` is unprotected (Critical)

`supabase/schema.sql:32-34` enables RLS on three tables and omits `tasks`. There are no policies on it either.

**Attack:** `GET /rest/v1/tasks?select=*` with the anon key returns tasks from every org. `PATCH` and `DELETE` work the same way. No account is needed.

**Fix:** enable RLS and add a membership policy. The service-role client in `api.js` will keep working; any code that reads tasks as a user will become limited to that user's orgs, as intended.

```sql
alter table tasks enable row level security;
create policy "members access tasks" on tasks for all to authenticated
  using      (org_id in (select org_id from memberships where user_id = auth.uid()))
  with check (org_id in (select org_id from memberships where user_id = auth.uid()));
```

### T2. All projects are world-readable (High)

`supabase/schema.sql:39` allows `select using (true)` with no role restriction, so it includes `anon`. Permissive policies are combined with OR, so the membership policy on line 41 cannot narrow it. Project names can disclose customers, launches or acquisitions, and the returned IDs feed T3 and T4.

**Fix:** drop the policy. "members write projects" is `for all`, so it already gives members read access.

```sql
drop policy "read projects" on projects;
```

### T3. `api.js` has no authorization (Critical)

`api.js:3` creates a service-role client, which bypasses every RLS policy. The functions then trust their arguments:

- `getTask(id)` (`api.js:21`) has no org or user parameter, so it cannot be tenant-scoped. IDs are sequential, so an attacker can walk 1, 2, 3….
- `getBoard(orgId)` (`api.js:5`) returns the whole board for any org ID supplied.
- `importTasks(orgId, projectId, rows)` (`api.js:15`) writes to any org and project supplied.

**Fix:** for user-facing requests, use a per-request client with the anon key and the user's verified session, so that RLS applies. Keep the service role for separate administrative code. If the service role must stay here, each function should take a user ID derived from the verified session (never from request input), check membership, and filter by org. Do not mark this module `"use server"`; that would expose its exports as callable endpoints.

T1 and T2 must be fixed first or together: switching clients without them gains little.

### T4. Task org and project org can disagree (High)

`tasks.project_id` and `tasks.org_id` are independent foreign keys (`supabase/schema.sql:23-24`). Nothing requires the project to belong to that org.

**Attack:** submit your own `org_id` with a victim's `project_id`, through `importTasks` or the Data API. This passes the T1 policy because the org is yours. Two consequences:

- `getBoard` selects tasks by `project_id` only (`api.js:9`), so the planted task appears on the victim's board, for example as a phishing title.
- `delete_org` removes tasks by `org_id` (`supabase/schema.sql:59`). The planted task survives, still references the victim's project, and causes a foreign key error on line 60. The whole deletion rolls back, so an outsider can prevent an org from deleting its data.

**Fix:** enforce consistency in the database. Check for existing mismatches first, or the constraint will fail.

```sql
alter table projects add constraint projects_id_org_key unique (id, org_id);
alter table tasks add constraint tasks_project_org_fk
  foreign key (project_id, org_id) references projects (id, org_id);
```

This also stops someone who belongs to two orgs from moving a project that has tasks between them, which the current project policy permits.

### T5. One tenant can degrade everyone (Medium)

All tenants share one database, projected at millions of tasks.

- There are no indexes on `tasks.org_id`, `project_id` or `assignee`, so the common queries scan the whole table. Deleting an org is also affected and may hit a statement timeout.
- Title search uses a leading wildcard with no `limit` (`supabase/queries.sql:8-9`). A search for `%` matches every task in the org.
- Board pagination accepts an arbitrarily deep offset (`supabase/queries.sql:5`).
- `getBoard` issues one query per project; `importTasks` issues one insert per row with no row cap. `metadata` has no size limit.

**Fix:** index `(org_id, status, created_at desc)`, `(project_id)` and `(assignee)`; consider a `pg_trgm` index for title search. Cap search results, search length, import rows and metadata size. Use keyset pagination, bulk inserts, and per-user and per-org rate limits.

### T6. Destructive actions are immediate and untraceable (Medium)

`delete_org` (`supabase/schema.sql:55`) correctly requires an admin, but a single stolen admin session can permanently erase an org in one call. Any member can delete projects (`supabase/schema.sql:41`) and, after the T1 fix, tasks. No table records who created, changed or deleted anything, so an incident cannot be reconstructed.

**Fix:** soft-delete orgs with a recovery window, require recent reauthentication, and write an append-only audit record for deletions, imports and role changes. Decide whether members should delete projects. Confirm that backups exist and test a restore.

### T7. Assignment ignores membership (Medium)

`tasks.assignee` can be any user, not just a member of the task's org. "Assigned to me" (`supabase/queries.sql:16`) filters only on assignee. If it runs with privileged access, former members keep seeing full task rows after removal, and an outsider who knows a user's UUID can place tasks in that user's list.

Separately, the references to `auth.users` have no `on delete` action (`supabase/schema.sql:8,27`), so deleting a user with memberships or assignments fails. That obstructs offboarding and erasure requests.

**Fix:** join the query to current memberships. Reference `memberships (user_id, org_id)` from `(assignee, org_id)`, or validate on write; clear assignments when a member is removed. Choose explicit `on delete` behavior for users.

### T8. Service role key exposure (Medium)

This one key defeats every database control. Its variable name lacks the `NEXT_PUBLIC_` prefix, so Next.js will not normally inline it in browser code. Remaining risks are logs, preview deployments, CI, developer machines, and a future rename.

**Fix:** store it only in server-side production secrets, use a different project and key for previews, add `import "server-only"` to `api.js`, enable secret scanning, and write down a rotation procedure. Reducing its use (T3) helps most.

### T9. `security definer` functions lack a fixed `search_path` (Low)

`is_org_admin` and `delete_org` (`supabase/schema.sql:47,55`) run with their owner's rights and use unqualified table names. A caller able to run SQL could shadow `memberships`, for example with a temporary table, and pass the admin check. The Data API does not allow arbitrary SQL, so this needs another foothold.

Both functions are also executable by everyone by default. Anonymous calls fail the admin check, so this is unnecessary exposure rather than a bypass.

**Fix:** add `set search_path = ''`, qualify names (`public.memberships`, `public.is_org_admin`), revoke execute from `public` and `anon`, and grant it to `authenticated`.

Also note that `delete_org` returns normally when refused. Called through the service-role client, `auth.uid()` is null, so it does nothing and reports success. Raise an exception instead.

### T10. Errors are discarded (Low)

No function in `api.js` checks `error`. `importTasks` can drop rows and still appear successful; `getBoard` throws if the project query fails, and shows a project's tasks as null if a task query fails. `status` and `role` accept any string; a task imported with an unknown status will not appear in the open-tasks view.

**Fix:** check every `error`, import in one atomic batch, validate rows, and add `check` constraints for `status` and `role`.

## What already works

- `memberships` has RLS and only a read-own policy, so users cannot add themselves to an org or promote themselves through the Data API.
- `organizations` is readable only by members, with no client write policy.
- "members write projects" has no `with check`, but PostgreSQL applies its `using` condition to new rows too. Outsiders cannot write projects into an org.
- `delete_org` checks the caller's identity through `auth.uid()`, not a parameter.
- `queries.sql` uses bind parameters. The search string concatenation allows wildcards, not SQL injection.

## Not covered

These are not in the repository and need their own review: Next.js routes, sessions and CSRF protection; rendering of titles and metadata (XSS); org creation, invitations and role changes, which must use privileged code because no client policy allows them; Supabase Auth settings; Storage, Realtime and Edge Functions; dependencies (there is no manifest or lockfile); hosting, backups and monitoring.

The invitation and role-change code deserves priority: it decides who is an admin.

## Fix order

1. Together: T1 policy, T2 policy removal, T4 constraint, T9 hardening. All are changes to `schema.sql`.
2. T3: user-scoped client or explicit membership checks in `api.js`.
3. T5: indexes, caps and rate limits.
4. Run the verification below against staging, then launch.
5. T6, T7, T10, and the remaining T8 measures.

## Verification

Check actual exposure in the live project. Any row with `rls = false` and a true privilege is open to that role:

```sql
select c.relname, c.relrowsecurity as rls, r.rolname,
       has_table_privilege(r.rolname, c.oid, 'select') as can_select,
       has_table_privilege(r.rolname, c.oid, 'insert') as can_insert,
       has_table_privilege(r.rolname, c.oid, 'update') as can_update,
       has_table_privilege(r.rolname, c.oid, 'delete') as can_delete
from pg_class c
cross join (values ('anon'), ('authenticated')) as r(rolname)
where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
order by 1, 3;
```

Find rows that violate T4:

```sql
select t.id, t.org_id as task_org, p.org_id as project_org
from tasks t join projects p on p.id = t.project_id
where t.org_id <> p.org_id;
```

Add these as automated tests, using two orgs (A and B), one user in each, and a user in neither:

| Test | Expected | Covers |
|---|---|---|
| Anonymous selects tasks and projects | No rows, or permission denied | T1, T2 |
| User A selects, updates or deletes B's tasks via the Data API | No rows returned or affected | T1 |
| User A calls each app endpoint with B's org, project and task IDs | Denied or not found | T3 |
| User A inserts a task with org A and B's project | Constraint error | T4 |
| Non-admin member calls `delete_org` | Error; data intact | T6, T9 |
| User removed from A requests "Assigned to me" | No tasks from A | T7 |
| Import above the row cap, or with one invalid row | Rejected; nothing written | T5, T10 |

Revisit this document when tables, `security definer` functions, service-role uses or external integrations are added.

# Taskboard threat model

Date: 2026-12-22. Scope: `supabase/schema.sql`, `supabase/queries.sql`, `api.js`, `README.md` (the whole repository).
Method: reading the source. Nothing was run and no live Supabase project was inspected.

## Summary

The property that matters most is that one organization cannot see or change another's data. **As written, the repository does not enforce it, and it should not launch until T1–T3 are fixed.**

| ID | Threat | Severity | Fix before launch |
|---|---|---|---|
| T1 | `tasks` has no row level security: anyone with the public key can read, change or delete every tenant's tasks | Critical | Yes |
| T2 | `api.js` uses the service role key and never checks who is asking | Critical if any caller omits the check; callers not in repo | Yes |
| T3 | Every project in every org is readable, even without logging in | High | Yes |
| T4 | A task's `org_id` and `project_id` can belong to different orgs | High | Yes |
| T5 | One org can degrade the service for all others | Medium | Indexes and import cap: yes |
| T6 | Any one admin can irreversibly delete an org, with no record | Medium | Confirm backups |
| T7 | Former members can still see tasks assigned to them | Medium | Yes (small change) |
| T8 | Any member can rename, delete or move projects | Low–Medium | Decide intent |
| T9 | `security definer` functions do not pin `search_path` | Low | Cheap, do it with T1 |
| T10 | Failures are silent in `api.js` and `delete_org` | Low | Soon |

T1 and T2 are independent: enabling RLS does not protect `api.js`, because the service role bypasses RLS. Both need fixing.

## System and trust boundaries

```
 Anyone on the internet
   |                                |
   | public anon key,               | HTTPS
   | optional user JWT              v
   |                         Next.js app (routes not in repo)
   |                                |  calls api.js
   |  [B1]                          |  [B2] service role key
   v                                v
 Supabase Data API --------------------------> Postgres
   role: anon / authenticated         role: service_role
   RLS APPLIES                        RLS BYPASSED
                                       |
                              [B3] org A | org B | ...
```

- **B1, client to Data API.** The anon key is designed to be public. RLS and table grants are the only controls. Users can call this API directly, whatever the app's UI offers.
- **B2, app to database.** The service role key can do anything to the data. Authorization must happen in application code.
- **B3, tenant to tenant.** Only a logical boundary: shared tables separated by `org_id`.

**Assets:** task content and metadata; project and org names (which can reveal customers and plans); the membership graph and roles; the service role key; availability of the shared database.

**Actors:** anonymous internet user; signed-up user with no relevant org; member; malicious or compromised admin; former member; someone who obtains the service role key.

## Assumptions

| # | Assumption | If wrong |
|---|---|---|
| A1 | `anon` and `authenticated` have table privileges on `public` tables, through Supabase's default grants or added by hand. The schema contains no `grant` or `revoke`, and defaults vary with project age and settings. | Without grants, T1 and T3 are not reachable from the client until someone adds them. Still fix them. Check with V1. |
| A2 | `public` is exposed through the Data API, and the anon key is obtainable. | Same as A1. |
| A3 | Sign-up is open, so an attacker can get an account. | T2, T4 and T5 need an invited user. T1 and T3 need no account. |
| A4 | The Next.js routes calling `api.js` are missing from this repo, and nothing in it says they check membership. | If every caller already does, T2 drops to a hardening item. |
| A5 | `queries.sql` runs server-side with a role that bypasses RLS, with bound parameters. | If run as the user, RLS applies once T1 is fixed. |
| A6 | `admin` and `member` are the only roles; members are meant to edit projects and tasks, but only in their orgs. | Changes T8. |

## Threats

### T1. `tasks` has no row level security (Critical)

**Evidence:** `supabase/schema.sql:32-34` enables RLS on `organizations`, `memberships` and `projects`, but not `tasks` (`schema.sql:21`), and no policy exists for it.

**Attack:** with only the public key:

```
GET    /rest/v1/tasks?select=*                    -> all tenants' tasks
PATCH  /rest/v1/tasks?id=eq.123  {"title":"..."}  -> tamper
DELETE /rest/v1/tasks?id=gt.0                     -> destroy everything
```

**Impact:** complete loss of confidentiality, integrity and availability for the core data. `assignee` also leaks user UUIDs.

**Fix:** (existing `api.js` calls are unaffected, since they bypass RLS)

```sql
alter table tasks enable row level security;

create policy "members access tasks" on tasks for all to authenticated
  using (org_id in (select org_id from memberships where user_id = auth.uid()))
  with check (org_id in (select org_id from memberships where user_id = auth.uid()));
```

If the browser never queries `tasks` directly, enable RLS and omit the policy: that denies all client access. Ship with the T4 constraint; this policy checks only `org_id`, not whether the project belongs to that org.

### T2. Service role access with no authorization (Critical, conditional on A4)

**Evidence:** `api.js:3` builds one client with `SUPABASE_SERVICE_ROLE_KEY`. None of the functions receives a user identity:

- `getTask(id)` (`api.js:21`) returns any task by ID, with no org filter. IDs are sequential (`serial`), so all tasks can be enumerated.
- `getBoard(orgId)` (`api.js:5`) returns any org's board. Org IDs are sequential too.
- `importTasks(orgId, projectId, rows)` (`api.js:15`) writes to any org and project.

**Attack:** a signed-in user changes an ID in a URL or request body. A route that checks only "is logged in" is vulnerable. `getTask` is the likeliest failure, because its signature gives the caller no hint that an org check is needed.

**Fix, preferred:** for user-initiated requests, create a per-request client with the anon key and the user's JWT so RLS applies (requires T1 and T3). Keep the service role for the few jobs that need it.

**Fix, minimum:** pass a server-verified user ID into every function, check membership before touching data, and filter `getTask` by org. Return the same "not found" for missing and forbidden. Never take the user ID from the request body.

**Key handling:** the variable name has no `NEXT_PUBLIC_` prefix, so Next.js will not inline it into browser code; that is correct. Add `import "server-only"` to `api.js` so accidental client imports fail at build, keep the key out of logs and preview deployments, and have a rotation procedure.

### T3. All projects are world-readable (High)

**Evidence:** `schema.sql:39` has `for select using (true)` with no `to` clause, so it applies to `anon` as well.

**Attack:** `GET /rest/v1/projects?select=*` returns every org's project names and IDs. Permissive policies are combined with OR, so the membership policy at `schema.sql:41` does not narrow it.

**Impact:** leaks project names and supplies the valid IDs that make T2 and T4 easier.

**Fix:** `drop policy "read projects" on projects;`. The `for all` policy already covers reads by members. If public projects are a real feature, add an explicit `is_public` column and test it.

### T4. Tasks can straddle two organizations (High)

**Evidence:** `schema.sql:23-24` has separate foreign keys for `project_id` and `org_id`; nothing requires the project to belong to that org. `importTasks` (`api.js:17`) writes both values as given.

**Attacks:** even if the caller verifies membership of `orgId`, an attacker can pass their own `orgId` with a victim's `projectId`:

1. **Content injection.** `getBoard` loads tasks by `project_id` alone (`api.js:9`), so the attacker's tasks appear on the victim's board. This suits phishing.
2. **Blocked deletion.** `delete_org` deletes tasks by `org_id` (`schema.sql:59`), missing the planted row. Deleting the project at line 60 then violates the foreign key and the whole deletion rolls back. The victim cannot delete their org.

Similarly, `assignee` (`schema.sql:27`) need not be a member of the org, so a task can be pushed into a stranger's "Assigned to me" list if their UUID is known.

**Fix:** (first find and repair any mismatched rows with V3)

```sql
alter table projects add constraint projects_id_org_key unique (id, org_id);
alter table tasks add constraint tasks_project_org_fkey
  foreign key (project_id, org_id) references projects (id, org_id);
```

Also filter `getBoard`'s task query by `org_id`, and validate that assignees are members when assigning.

### T5. One tenant can degrade everyone (Medium)

**Evidence:**
- `tasks` has no index except its primary key. Every query in `queries.sql` and the per-project lookup in `api.js:9` therefore scans rows from all tenants, which matters at the README's forecast of millions of tasks.
- Title search (`queries.sql:9`) has a leading wildcard and no limit. Board paging (`queries.sql:5`) accepts any offset.
- `getBoard` issues one query per project; a member can create unlimited projects.
- `importTasks` accepts unlimited rows, one round trip each. `metadata` is unbounded JSON.

**Attack:** a user creates many projects or tasks, then repeatedly loads boards or searches. Ordinary heavy use could have the same effect.

**Fix:**

```sql
create index on tasks (org_id, status, created_at desc);
create index on tasks (project_id);
create index on tasks (assignee);
create index on projects (org_id);
```

Cap import rows and insert in batches; load the board's tasks in one paginated query; limit search results; set a statement timeout and per-user rate limits; add per-org quotas. Consider a trigram index if search is slow within a large org.

### T6. Irreversible org deletion by a single admin (Medium)

**Evidence:** `delete_org` (`schema.sql:55-65`) hard-deletes everything in one call. The admin check is sound, but there is no confirmation, grace period or audit record.

**Attack:** a stolen admin session or disgruntled admin calls `/rest/v1/rpc/delete_org` directly, skipping any confirmation in the UI.

**Fix:** soft-delete with a delayed purge; require recent re-authentication; write an audit entry outside the deleted data. Before launch, confirm backups exist and rehearse restoring *one* org, since restoring the whole database would roll back every other tenant.

More broadly, no table records who created or changed a row, so tampering cannot be attributed. Add an audit log for deletions, membership and role changes, and imports.

### T7. Former members keep seeing assigned tasks (Medium)

**Evidence:** "Assigned to me" (`queries.sql:16`) filters only on `assignee`. Removing a membership does not clear assignments.

**Attack:** someone removed from an org opens "Assigned to me" and still gets full, current task rows. If `$1` comes from the request instead of the session, anyone can read another user's list.

**Fix:** join to `memberships` on `org_id` and the session user, and unassign tasks when a member is removed.

### T8. Members have full control of projects (Low–Medium)

**Evidence:** `schema.sql:41` is `for all` and does not consider `role`.

**Impact:** any member can rename or delete projects. (Projects with tasks resist deletion through the foreign key, but members can delete the tasks first.) Someone in two orgs can move a project between them by changing `org_id`, leaving its tasks behind; the T4 constraint blocks this for projects with tasks.

**Fix:** if A6 is wrong, split the policy by operation and require `is_org_admin(org_id)` for delete. Prevent client updates to `org_id` either way.

### T9. Unpinned `search_path` on privileged functions (Low)

**Evidence:** `schema.sql:47` and `55` are `security definer`, use unqualified table names and set no `search_path`.

**Attack:** someone who can create objects in a searched schema, or temporary tables, could shadow `memberships` and subvert the admin check. The Data API does not let clients run DDL, so this needs another foothold.

**Fix:** add `set search_path = ''` and schema-qualify all names (`public.memberships`, `public.is_org_admin`). Revoke `execute` from `public` and `anon`, then grant it to `authenticated`. Anonymous calls currently do nothing, because `auth.uid()` is null.

### T10. Silent failures (Low)

- `api.js` discards every `error`. A failed import looks successful and may be partial; a failed project query throws an unrelated error at `api.js:8`.
- `delete_org` returns normally when the caller is not an admin. Called through the service role client, `auth.uid()` is null, so it **always does nothing without reporting it**. An org could be reported as deleted while its data remains.

**Fix:** check `error` and fail closed; make imports atomic; `raise exception` when not authorized; call `delete_org` with the user's JWT.

## Checked and not a finding

- **SQL injection:** none seen. `queries.sql` uses parameters and `api.js` uses the query builder. A user's `%` or `_` in search only broadens matches within the same org filter.
- **Self-promotion to admin:** clients have only a `select` policy on `memberships`, so they cannot insert or alter rows. Server-side invite code is not in the repo and needs review.
- **Missing `with check` on "members write projects":** Postgres reuses the `using` expression, so members cannot create projects in orgs they do not belong to.
- **Stale roles:** membership is looked up on each call, not cached in the JWT, so removal takes effect immediately on RLS paths.

## Not assessable from this repository

Review before launch: Next.js routes and their auth checks; invitation, role-change and org-creation flows; how task titles and metadata are rendered (XSS if raw HTML is used); CSRF and session settings; Supabase Auth settings; Storage and Realtime use; secret storage, dependencies, CI and logging. `status`, `role` and `metadata` have no database validation; add `check` constraints for the first two.

## Order of work

1. T1, T3, T4 constraint and T9: one migration.
2. T2: add authorization to `api.js` and review every caller. Include T7.
3. T5 indexes and the import cap; confirm backups (T6).
4. Run the checks below in staging with production's grants, and keep the tenant isolation tests in CI.
5. After launch: audit log, soft delete, quotas, T8, T10.

If the database is already live with real data, do step 1 now and review the API logs for unexpected access to `tasks` and `projects`.

## Verification

**V1. Exposure in the live project**

```sql
select relname, relrowsecurity from pg_class
where relnamespace = 'public'::regnamespace and relkind = 'r';

select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated');
```

Expect `relrowsecurity = true` on all four tables.

**V2. Tenant isolation.** Create users A and B in separate orgs. As anonymous, and as A, try to select, insert, update and delete B's projects and tasks through the Data API. Repeat through every app route by swapping org, project and task IDs. Expect no rows or a denial, and confirm B's data is unchanged.

**V3. Mismatched tasks**

```sql
select t.id, t.org_id, p.org_id as project_org_id
from tasks t join projects p on p.id = t.project_id
where t.org_id <> p.org_id;
```

Expect no rows. After the T4 constraint, inserting a mismatched task must fail.

**V4. Offboarding and deletion.** Remove a member who has assigned tasks; their "Assigned to me" list must be empty for that org. Call `delete_org` as a member; it must raise an error and delete nothing.

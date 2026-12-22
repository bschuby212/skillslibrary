# Taskboard threat model

Date: 2026-12-22. Based on reading the source only. Nothing was run, and no live Supabase project was inspected.

## Executive summary

The main risk is one organization reading or changing another's data. Tenant isolation depends on Postgres row level security (RLS), and it fails in three places. `tasks`, the table with the most customer content, has no RLS at all. `projects` has a policy that lets anyone read every row. `api.js` uses the service role key, which bypasses RLS, and none of its functions check who is calling.

**Fix before launch:** TM-001, TM-002 and TM-003. Fix TM-004 in the same migration, because enabling RLS on `tasks` does not close it. SQL for the database fixes follows the [threat model table](#threat-model-table).

## Scope and assumptions

**In scope:** `supabase/schema.sql`, `supabase/queries.sql`, `api.js`, and the context in `README.md`.

**Out of scope:** Supabase and hosting provider internals, and `.claude/` (developer tooling, not shipped).

**Not in the repo, so not reviewed:** the Next.js routes and UI, sign-in and sign-up, organization creation and invitations, dependency manifests, CI and deployment config.

**Assumptions**

| # | Assumption | Effect if wrong |
|---|---|---|
| A1 | The app is internet-facing and anyone can sign up. | If invite-only, threats needing an account (TM-002, TM-004) become less likely. TM-001 and TM-003 need no account. |
| A2 | The Supabase Data API is enabled for the `public` schema, and `anon` and `authenticated` have table privileges on it. The repo has no `grant` or `revoke`, so this depends on project defaults, which differ by project age and settings. | Without grants on `tasks`, TM-001 is latent rather than exploitable. The same applies to `projects` and TM-003. |
| A3 | Attackers can get the project URL and anon key. The URL is in a `NEXT_PUBLIC_` variable (`api.js:3`), and the anon key is designed to be public. | If the key never reaches a browser, TM-001 and TM-003 are harder to exploit, but it should not be treated as a secret. |
| A4 | Next.js handlers call the `api.js` functions with IDs taken from requests. | If every handler already checks membership, TM-002 drops to medium. |
| A5 | Tasks hold confidential business data, but not regulated data. | Regulated data raises the impact of TM-001 and TM-002, and adds notification duties. |

**Open questions that would change the ranking**

1. What privileges do `anon` and `authenticated` hold on `public.tasks` and `public.projects` in production?
2. Do the callers of `api.js` check organization membership before each call?
3. Should ordinary members be able to edit and delete projects, or only admins?

## System model

### Primary components

- **Next.js app (server side).** Uses `api.js` for data access (`README.md:7`). Its handlers are not in the repo.
- **Data access module.** `getBoard`, `importTasks` and `getTask`, all using one service role client (`api.js:3-24`).
- **Supabase Data API.** Exposes tables and functions over HTTPS, subject to grants and RLS (A2).
- **Postgres.** Four tables, four policies and two `security definer` functions (`supabase/schema.sql`).
- **Supabase Auth.** Supplies `auth.users` and `auth.uid()` (`supabase/schema.sql:8,37`).

### Data flows and trust boundaries

- **TB1: Internet → Next.js app**
  - Data: session, organization, project and task IDs, import rows, search text.
  - Channel: HTTPS (assumed).
  - Security guarantees: unknown, because the handlers are not in the repo.
  - Validation: none visible.
- **TB2: Internet → Supabase Data API → Postgres**
  - Data: direct reads and writes on tables, and function calls.
  - Channel: HTTPS with the anon key, plus a user token if signed in.
  - Security guarantees: grants and RLS only. RLS is on for `organizations`, `memberships` and `projects` (`schema.sql:32-34`) and off for `tasks`.
  - Validation: column types, lengths and foreign keys.
- **TB3: Next.js app → Postgres through the service role**
  - Data: all tenant data.
  - Channel: HTTPS with the service role key.
  - Security guarantees: the key authenticates the server, not the user. RLS is bypassed.
  - Validation: `importTasks` copies only `title` and `status`. IDs are not checked.
- **TB4: Tenant → tenant, inside shared tables**
  - Data: projects, tasks and memberships.
  - Channel: shared tables, separated by `org_id`.
  - Security guarantees: RLS policies where they exist.
  - Validation: nothing makes `tasks.org_id` match the organization of `tasks.project_id` (`schema.sql:23-24`).
- **TB5: Caller → `security definer` function**
  - Data: an organization ID.
  - Channel: function call through the Data API.
  - Security guarantees: `delete_org` checks `is_org_admin` (`schema.sql:58`), which uses `auth.uid()`.
  - Validation: typed `int` parameter.

#### Diagram

```mermaid
flowchart LR
  subgraph Untrusted
    U["User or attacker"]
  end
  subgraph AppServer
    N["Next.js handlers"]
    D["Data access module"]
  end
  subgraph Supabase
    A["Data API"]
    F["Definer functions"]
    R["Orgs memberships projects with RLS"]
    T["Tasks without RLS"]
  end
  U -->|app requests| N
  N -->|unchecked ids| D
  D -->|service role| A
  U -->|anon key or user token| A
  A --> R
  A --> T
  A --> F
  F --> R
  F --> T
```

## Assets and security objectives

| Asset | Why it matters | Objective |
|---|---|---|
| Task content (`title`, `metadata`, `assignee`) | The core customer data. A leak between tenants breaks the product's basic promise. | C, I |
| Project names and organization IDs | Can reveal clients, launches or deals, and supply the IDs used in other attacks. | C, I |
| Memberships and roles | Every policy and the admin check rely on them. | I |
| Service role key | Gives full read and write access to every tenant. | C |
| Organization data as a whole | `delete_org` removes it permanently. | A, I |
| Database capacity | One database serves all tenants. | A |

## Attacker model

### Capabilities

- **Anonymous visitor:** can call the Data API directly with the anon key.
- **Any signed-up user:** has a valid token and can run their own organization.
- **Low-privilege or former member:** knows real IDs and may hold a live session.
- **Hijacked admin session:** can do anything that admin can.
- All of them can guess IDs, because organizations, projects and tasks use `serial` keys.

### Non-capabilities

- **No arbitrary SQL.** The Data API does not offer it, and `queries.sql` uses bound parameters, including in the `ilike` search. SQL injection is not a finding here.
- **No self-promotion to admin through the Data API.** `memberships` has RLS and only a `select` policy, so client writes are denied.
- **No adding projects to another organization through the Data API.** "members write projects" has no `with check`, but Postgres then applies its `using` expression to new rows.
- **No deleting another organization with `delete_org`.** A caller who is not an admin of the target gets a no-op.
- No access to the server's environment or the Supabase dashboard without a separate compromise.

## Entry points and attack surfaces

| Surface | How reached | Trust boundary | Notes | Evidence |
|---|---|---|---|---|
| `tasks` table | Data API | TB2, TB4 | No RLS, so grants are the only control | `supabase/schema.sql:21-34` |
| `projects` table | Data API | TB2, TB4 | Readable by all; writable by any member | `supabase/schema.sql:39-42` |
| `organizations`, `memberships` tables | Data API | TB2 | Read-only and correctly scoped | `supabase/schema.sql:36-37,44-45` |
| `delete_org` | Function call | TB5 | Permanent; admin check present | `supabase/schema.sql:55-65` |
| `is_org_admin` | Function call | TB5 | Reveals only the caller's own status | `supabase/schema.sql:47-53` |
| `getBoard(orgId)` | Next.js handler | TB1, TB3 | No caller check; one query per project | `api.js:5-13` |
| `importTasks(orgId, projectId, rows)` | Next.js handler | TB1, TB3 | IDs not checked; no row limit; errors ignored | `api.js:15-19` |
| `getTask(id)` | Next.js handler | TB1, TB3 | Looks up by ID only, with no organization filter | `api.js:21-24` |
| App queries | App; execution role unknown | TB1, TB4 | "Assigned to me" has no organization filter | `supabase/queries.sql:15-16` |

## Top abuse paths

1. **Dump or destroy every tenant's tasks (TM-001).** Get the URL and anon key from the browser → request `tasks` from the Data API → page through all rows → update or delete them the same way.
2. **Read another tenant's tasks through the app (TM-002).** Sign up → open a task in your own organization → change the ID in the request → `getTask` returns another tenant's row.
3. **Map the customer base (TM-003).** Request `projects` with only the anon key → collect every project name and `org_id` → use the IDs in paths 2 and 4.
4. **Plant tasks on another tenant's board (TM-004).** Find a victim's project ID → import tasks with your own `orgId` and their `projectId` → `getBoard` selects by `project_id` only, so they appear on the victim's board, for example as phishing text.
5. **Stop a tenant deleting its data (TM-004).** Plant a task as in path 4 → the victim's admin runs `delete_org` → it removes tasks by `org_id` and misses the planted one → the foreign key blocks deletion of the project and the whole call rolls back.
6. **Wipe an organization (TM-006).** Steal an admin session → call `delete_org` once → all data is gone, with no undo and no record of who did it.
7. **Slow the service for everyone (TM-007).** Create many projects or import a huge file → load the board repeatedly → each load runs one unindexed `tasks` query per project.

## Threat model table

| Threat ID | Threat source | Prerequisites | Threat action | Impact | Impacted assets | Existing controls (evidence) | Gaps | Recommended mitigations | Detection ideas | Likelihood | Impact severity | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TM-001 | Anonymous visitor | Anon key, and API grants on `tasks` (A2, A3). | Reads, changes or deletes `tasks` rows directly. | All tenants' task data is exposed or lost. | Task content | None in the repo; RLS covers only the other three tables (`schema.sql:32-34`) | RLS never enabled on `tasks` | Enable RLS with a membership policy; revoke `anon` access; add a CI check that fails if a `public` table lacks RLS | Alert on `anon` requests to `tasks` and on large reads | High: one request, no account | High: all tenants, read and write | critical |
| TM-002 | Any signed-up user | A handler passes request IDs to `api.js` unchecked (A4). | Calls `getTask`, `getBoard` or `importTasks` with another tenant's IDs. | Cross-tenant reads and writes. | Task content, projects | None in `api.js` | Service role bypasses RLS; no function accepts a caller identity; IDs are guessable | Use a per-request client with the user's token so RLS applies; keep the service role for admin jobs; until then, require a user ID and check membership in each function | Log user, organization and object ID; alert on many denied or missing IDs | Medium: the functions invite it, but handlers are unseen | High: any tenant's data | high |
| TM-003 | Anonymous visitor | Anon key, and API grants on `projects`. | Lists all projects. | Leaks project names and which organization owns them; supplies IDs for TM-002 and TM-004. | Project names, organization IDs | RLS is on, but "read projects" is `using (true)` (`schema.sql:39`) | Policy applies to every role and row | Drop "read projects"; "members write projects" is `for all`, so members keep read access | Alert on `anon` reads of `projects` | High: one request, no account | Medium: names and IDs, not task content | high |
| TM-004 | Any signed-up user | A victim's project ID, and a path to insert tasks. | Inserts a task with their own `org_id` and the victim's `project_id`. | Planted content on the victim's board; `delete_org` fails for the victim. | Task integrity, organization deletion | Separate foreign keys only (`schema.sql:23-24`) | The two IDs need not agree; `getBoard` filters tasks by project only (`api.js:9`) | Composite foreign key on `(project_id, org_id)`; also filter by `org_id` in `getBoard` | Scheduled query for tasks whose `org_id` differs from their project's | Medium: IDs are easy to get, but needs an insert path | Medium: limited content injection, blocked deletion | medium |
| TM-005 | Low-privilege member | Membership in the organization. | Renames or deletes projects directly through the Data API. | Loss or tampering within one organization. | Projects | Limited to own organizations (`schema.sql:41-42`); projects that still have tasks cannot be deleted | Policy ignores `role` | If admin-only is intended, split the policy by operation and require `is_org_admin(org_id)` for update and delete | Log project updates and deletes with the user ID | Medium: any member can do it | Medium: one tenant, partly recoverable | medium |
| TM-006 | Hijacked or malicious admin | An admin session. | Calls `delete_org`. | Permanent loss of one organization's data. | Organization data | `is_org_admin` check (`schema.sql:58`) | No recent sign-in check, grace period or audit record; refusals are silent | Soft delete with delayed purge; require recent sign-in; write an audit row; raise an error on refusal | Alert on each call; notify all admins | Low: needs an admin account | High: total loss for that tenant | medium |
| TM-007 | Any signed-up user | An account. | Uses huge imports, many projects, broad searches or deep offsets. | Slow or unavailable service for all tenants. | Database capacity | `limit 50` on the board query (`queries.sql:5`); title length limit (`schema.sql:25`) | No indexes on `tasks` beyond its primary key; one query per project; one insert per row; no import cap | Index `(org_id, status, created_at)`, `project_id` and `assignee`; trigram index on `title`; fetch the board in one query; cap and batch imports; rate limit per user | Slow-query log; import size per organization | Medium: normal growth may trigger it too | Medium: shared outage, no data loss | medium |
| TM-008 | External attacker or insider | Access to the server environment, logs or build settings. | Steals the service role key. | Full access to all tenants. | Service role key | Read from an environment variable without the `NEXT_PUBLIC_` prefix, so Next.js does not put it in browser code (`api.js:3`) | Used for every query, so it must be present wherever the app runs; nothing stops client code importing the module | Import `server-only` in `api.js`; limit the key to admin jobs; document rotation; add secret scanning | Alert on service role use from unexpected sources | Low: needs a separate compromise | High: complete breach | medium |
| TM-009 | Former member, or a user assigned a task by mistake | Still set as `assignee` on a task. | Opens "Assigned to me". | Continued access to some tasks after leaving. | Task content | None | Query has no organization filter (`queries.sql:16`); assignee need not be a member | Join to `memberships` in the query; clear assignments when a member leaves; take `$1` from the session only | Scheduled query for assignees who are not members | Medium: ordinary staff turnover causes it | Low: only that user's assigned tasks | low |
| TM-010 | Attacker who already has a direct SQL connection | A database role that can create temporary or shadowing objects. | Shadows `memberships` to fool the admin check. | Could subvert `is_org_admin` and functions that rely on it. | Roles, organization data | The Data API does not allow arbitrary SQL | Both `security definer` functions lack a fixed `search_path` (`schema.sql:47-56`) | Set `search_path = ''` and use schema-qualified names; revoke `execute` from `public` and `anon` | Review function definitions in CI | Low: users have no SQL access | Medium: undermines the admin check | low |

### Suggested database fixes (TM-001, TM-003, TM-004)

This is a proposal and has not been run. Test it on a staging copy first.

```sql
-- TM-004: list mismatched rows first. The constraint fails if any exist.
select t.id, t.org_id, p.org_id as project_org
from tasks t join projects p on p.id = t.project_id
where t.org_id <> p.org_id;

begin;

-- TM-001
alter table tasks enable row level security;
revoke all on tasks from anon;
create policy "members access tasks" on tasks for all to authenticated
  using (org_id in (select org_id from memberships where user_id = auth.uid()))
  with check (org_id in (select org_id from memberships where user_id = auth.uid()));

-- TM-003: members can still read through "members write projects"
drop policy "read projects" on projects;

-- TM-004
alter table projects add constraint projects_id_org_key unique (id, org_id);
alter table tasks add constraint tasks_project_org_fk
  foreign key (project_id, org_id) references projects (id, org_id);

commit;
```

If TM-005 is fixed by splitting "members write projects", add a member `select` policy at the same time, or members lose read access.

**How to verify:** with only the anon key, requests for `tasks` and `projects` should return an error or no rows. Signed in as a member of organization A, requests for B's rows should return nothing, and inserting a task with A's `org_id` and B's `project_id` should fail. These fixes do not affect `api.js`, which bypasses RLS; TM-002 needs its own code change.

## Criticality calibration

| Level | Meaning here | Examples |
|---|---|---|
| Critical | Anyone can read or change many tenants' task data. | TM-001; the service role key published in browser code |
| High | A signed-up user can cross tenants, or anonymous users can read limited data from all tenants. | TM-002; TM-003 |
| Medium | Damage is limited to one tenant, needs a privileged foothold, or affects availability only. | TM-005; TM-006; TM-007 |
| Low | Small exposure, or needs access that users do not have. | TM-009; TM-010 |

A2 and A4 affect the ranking most. If `anon` and `authenticated` have no grants on `tasks`, TM-001 drops to medium, but it should still be fixed because a single later grant would expose everything.

## Focus paths for security review

| Path | Why it matters | Related Threat IDs |
|---|---|---|
| `supabase/schema.sql` | Holds all tenant isolation rules and the privileged functions. | TM-001, TM-003, TM-004, TM-005, TM-006, TM-010 |
| `api.js` | Bypasses RLS and has no caller checks. | TM-002, TM-004, TM-007, TM-008 |
| `supabase/queries.sql` | Has an unscoped query and expensive query patterns. | TM-007, TM-009 |

Also review these, which are not in this repo: every handler that calls `api.js`, the organization creation and invitation flow (it must write `memberships` by some privileged route), and production grants.

### Quality check

- [x] Every entry point found is listed and either tied to a threat or noted as correctly scoped.
- [x] Each trust boundary appears in at least one threat: TB1 (TM-002, TM-007), TB2 (TM-001, TM-003), TB3 (TM-002, TM-008), TB4 (TM-004, TM-009), TB5 (TM-006, TM-010).
- [x] Runtime code is separated from developer tooling. No CI config exists in the repo.
- [x] No clarifications were requested, as instructed. Assumptions and open questions are listed instead.

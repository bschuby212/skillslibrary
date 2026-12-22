# Taskboard threat model

## Executive summary

Taskboard is a multi-tenant task tracker, so its main security promise is that one organization cannot see or change another's data. **The schema as written does not keep that promise, and this should block next week's launch.** The `tasks` table has no row level security (RLS), so with Supabase's customary API grants, anyone holding the public API key can read, change or delete every tenant's tasks (TM-001). Separately, all projects are readable by everyone (TM-003), the server data layer bypasses RLS and never checks who is calling (TM-002), and the database allows a task to belong to one org but sit in another org's project (TM-004). That last gap would survive the obvious fix to TM-001, so fix the two together.

Fix before launch: TM-001, TM-002, TM-003, TM-004. A SQL sketch is in [Suggested schema fixes](#suggested-schema-fixes).

This is a static review. Nothing was run against a live Supabase project.

## Scope and assumptions

**In scope:** `supabase/schema.sql`, `supabase/queries.sql`, `api.js`, and `README.md` for intent.

**Out of scope:** `.claude/` (developer tooling, not runtime), and Supabase's and the hosting provider's own infrastructure.

**Not in the repo, so not assessed:** Next.js routes and UI, sign-in configuration, the code that creates orgs and memberships, dependency manifests, CI, and deployment settings.

**Assumptions**

| # | Assumption | Basis | If wrong |
|---|---|---|---|
| A1 | The app is internet-facing with many unrelated tenants. | README: "Multi-tenant", "a few thousand orgs" | An internal, single-company tool would lower most priorities. |
| A2 | The `public` schema is exposed through the Supabase Data API, and `anon` and `authenticated` hold table grants. | Customary Supabase setup; the schema contains no `grant` or `revoke` | Without grants on `tasks`, TM-001 is not directly exploitable. **Check this in the live project.** |
| A3 | Attackers can get the public (anon) API key. | It is designed to be public, and policies using `auth.uid()` suggest direct client access | If the key never leaves the server, TM-001 and TM-003 become less likely, but should still be fixed. |
| A4 | Anyone can sign up. | Normal for a SaaS launch; not shown in the repo | Invite-only signup lowers the likelihood of authenticated attacks, not anonymous ones. |
| A5 | Route handlers pass request-supplied IDs to `api.js`. | The functions accept IDs and no caller identity | If every caller checks membership first, TM-002 drops to medium. |
| A6 | Task content is business-confidential and may include personal data. | Typical of task trackers | Regulated data would raise the impact of any leak. |

**Open questions that would change the ranking**

1. What grants do `anon` and `authenticated` have on `public.tasks` in the live project? (TM-001)
2. Do the callers of `getBoard`, `getTask` and `importTasks` verify the session and org membership? (TM-002)
3. What code creates orgs, adds members and assigns roles? No client policy allows it, so it presumably uses the service role. A flaw there could let a user join any org.

## System model

### Primary components

- **Next.js app (server side):** calls the data functions in `api.js`. Only the data layer is present; the README names the app.
- **Data access module:** `api.js` creates one Supabase client using `SUPABASE_SERVICE_ROLE_KEY`, which bypasses RLS.
- **Supabase Data API:** exposes tables and functions to API key holders (A2).
- **Postgres:** `organizations`, `memberships`, `projects`, `tasks`, plus the functions `is_org_admin` and `delete_org` (`supabase/schema.sql`).
- **Supabase Auth:** the source of `auth.users` and `auth.uid()`, both referenced in `supabase/schema.sql`.

### Data flows and trust boundaries

- **B1: Internet → Next.js server**
  - Data: session, org, project and task IDs, import rows.
  - Channel: HTTPS (assumed).
  - Guarantees: unknown; no route code in the repo.
  - Validation: none visible.
- **B2: Internet → Supabase Data API → Postgres**
  - Data: direct reads and writes on tables, and function calls.
  - Channel: HTTPS with the public key and an optional user token.
  - Guarantees: grants and RLS are the only authorization. RLS is on for three tables and **off for `tasks`**.
  - Validation: column types, lengths and foreign keys only.
- **B3: Next.js server → Postgres, as service role**
  - Data: all tenant data.
  - Channel: HTTPS with the service role key.
  - Guarantees: authenticates the server, not the end user. **RLS does not apply.**
  - Validation: `importTasks` copies only `title` and `status` from each row; nothing else is checked.
- **B4: Tenant → tenant, inside shared tables**
  - Data: every org's rows, separated only by `org_id`.
  - Channel: shared Postgres tables.
  - Guarantees: RLS policies, where present.
  - Validation: nothing requires `tasks.org_id` to match the org of `tasks.project_id`.
- **B5: Caller → `security definer` functions**
  - Data: a target org ID.
  - Channel: Data API function call.
  - Guarantees: `delete_org` runs with its owner's rights, gated by `is_org_admin`, which uses `auth.uid()`.
  - Validation: integer type only.

#### Diagram

```mermaid
flowchart LR
  subgraph Internet
    U["Tenant user"]
    X["Attacker"]
  end
  subgraph Server
    N["Next.js app"]
    D["Data module"]
  end
  subgraph Supabase
    P["Data API"]
    F["Definer functions"]
    R["Tables with RLS"]
    T["Tasks without RLS"]
  end
  U -->|session| N
  X -->|chosen IDs| N
  N --> D
  D -->|service role| R
  D -->|service role| T
  U -->|public key| P
  X -->|public key| P
  P -->|policies apply| R
  P -->|grants only| T
  P --> F
  F -->|owner rights| R
  F -->|owner rights| T
```

## Assets and security objectives

| Asset | Why it matters | Security objective (C/I/A) |
|---|---|---|
| Task content (`title`, `metadata`, `assignee`) | Customers' confidential work, linked to user IDs | C, I, A |
| Project and org records | Project names can reveal clients, launches or acquisitions | C, I, A |
| Memberships and roles | They decide all tenant access | I, C |
| Service role key | Full access to every tenant's data | C |
| Database capacity | Shared by all tenants | A |
| Audit evidence (none exists today) | Needed to scope an incident and notify customers | I, A |

## Attacker model

### Capabilities

- An anonymous internet user with the public API key can call the Data API directly, without using the app's UI.
- Anyone can sign up, create or join an org, and hold a valid token (A4).
- Any user can guess IDs, because orgs, projects and tasks use sequential `serial` keys.
- Any member can act maliciously, and any admin account can be phished or have its session stolen.

### Non-capabilities

These limit severity and rule out some common but incorrect findings.

- **Clients cannot add themselves to an org or promote themselves.** `memberships` has RLS on and only a `select` policy.
- **Clients cannot insert projects into an org they don't belong to.** "members write projects" has no `with check`, but Postgres applies the `using` expression to new rows for `for all` policies.
- **Non-admins cannot delete an org with `delete_org`.** For anonymous callers `auth.uid()` is null, so the admin check returns false.
- **Attackers cannot run arbitrary SQL through the Data API.** The queries in `supabase/queries.sql` are parameterized, and no SQL injection path was found.
- **Importing `api.js` in browser code would not by itself leak the service key.** The variable lacks the `NEXT_PUBLIC_` prefix, so Next.js does not inline it.

## Entry points and attack surfaces

| Surface | How reached | Trust boundary | Notes | Evidence (repo path / symbol) |
|---|---|---|---|---|
| `tasks` table | Data API | B2, B4 | No RLS | `supabase/schema.sql:21`; RLS list at `:32-34` |
| `projects` table | Data API | B2, B4 | Read policy is `using (true)` | `supabase/schema.sql:39` |
| `organizations`, `memberships` | Data API | B2 | Read-only for clients, limited to own rows | `supabase/schema.sql:36`, `:44` |
| `delete_org` | Data API function call | B5 | Irreversible | `supabase/schema.sql:55` |
| `is_org_admin` | Data API function call | B5 | Reveals only the caller's own status | `supabase/schema.sql:47` |
| `getBoard(orgId)` | Through app routes (A5) | B1, B3 | No caller check; one query per project | `api.js:5` |
| `getTask(id)` | Through app routes (A5) | B1, B3 | No caller or org check | `api.js:21` |
| `importTasks(...)` | Through app routes (A5) | B1, B3 | No caller check, row limit or error handling | `api.js:15` |
| App queries | Execution path not shown | B1, B4 | Org or user comes from a parameter | `supabase/queries.sql` |

## Top abuse paths

1. **Steal or destroy every tenant's tasks (TM-001).**
   1. Copy the public key from the browser.
   2. Request `tasks` from the Data API with no org filter and page through it.
   3. Optionally send updates or deletes.
   4. Impact: full breach or loss of the core data, without an account.
2. **Read any task by counting (TM-002).**
   1. Sign up and find a route that calls `getTask`.
   2. Request IDs 1, 2, 3 and so on.
   3. The service role returns each task, whatever the org.
   4. Impact: cross-tenant disclosure, even after `tasks` gets RLS.
3. **Map all customers' projects (TM-003).**
   1. Query `projects` with the public key.
   2. Group the results by `org_id`.
   3. Impact: every project name leaks, along with valid IDs for paths 2 and 4.
4. **Plant tasks on another org's board (TM-004).**
   1. Get a victim project ID from path 3.
   2. Insert a task with the attacker's `org_id` and the victim's `project_id`.
   3. `getBoard` loads tasks by `project_id` alone, so the victim sees it.
   4. Impact: believable phishing content inside a trusted workspace.
5. **Stop an org from being deleted (TM-004).**
   1. Plant a task as in path 4.
   2. The victim's admin calls `delete_org`, which removes tasks by `org_id` and misses the planted one.
   3. The foreign key blocks the project delete and the whole transaction rolls back.
   4. Impact: the customer cannot offboard or complete an erasure request.
6. **Wipe an org from one stolen session (TM-005).**
   1. Steal an admin's token.
   2. Call `delete_org` once.
   3. Impact: permanent loss, with no confirmation, recovery window or audit record.
7. **Slow the service for everyone (TM-006).**
   1. Submit a huge import, or repeat title searches and deep page offsets.
   2. Unindexed scans and one-at-a-time queries tie up the database.
   3. Impact: degraded service for all tenants.

## Threat model table

| Threat ID | Threat source | Prerequisites | Threat action | Impact | Impacted assets | Existing controls (evidence) | Gaps | Recommended mitigations | Detection ideas | Likelihood | Impact severity | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TM-001 | Anonymous user | Public API key; customary grants (A2, A3) | Read, change or delete all `tasks` rows through the Data API | Breach or loss of all tenants' core data | Tasks | None for `tasks`; the other three tables have RLS (`supabase/schema.sql:32-34`) | RLS never enabled; no policy | Enable RLS and add a membership policy. Revoke `anon` access. Add a CI check that fails if any `public` table lacks RLS. | Alert on `anon` requests to `tasks` and on large reads or deletes | High: one HTTP request, no account | High: all tenants, read and write | critical |
| TM-002 | Any app user | A route passes a request ID without checking membership (A5) | Supply another org's ID to `getTask`, `getBoard` or `importTasks` | Cross-tenant reads and writes | Tasks, projects | None in `api.js` | Service role bypasses RLS; no function takes a caller identity | Use a client carrying the user's token for these functions, so RLS applies. Where the service role is unavoidable, take the user ID from the verified session and check membership inside the function. | Log user, org and object ID; alert on sequential IDs or repeated denials | Medium: callers unseen, but nothing here guards against a mistake | High: any tenant's data | high |
| TM-003 | Anonymous user | Public API key (A2, A3) | Read all `projects` rows | All tenants' project names and org links leak | Projects | Membership policy exists (`:41`) but does not narrow access | Policies combine with OR, so `using (true)` wins | Drop "read projects". "members write projects" already covers member reads. | Alert on `anon` reads of `projects` | High: trivial request | Medium: names and IDs, not task content | high |
| TM-004 | User of another org | Knows a victim project ID; can insert tasks directly or through `importTasks` | Create a task whose `org_id` and `project_id` belong to different orgs | Planted content on victim boards; blocked org deletion | Tasks, org lifecycle | Two separate foreign keys (`:23-24`) | They are never checked against each other; `importTasks` does not check either | Add a composite foreign key on `(project_id, org_id)`. Filter `getBoard` tasks by `org_id` too. | Scheduled query for mismatched rows; alert on `delete_org` failures | High: sequential IDs, and an RLS policy on `org_id` alone would not stop it | Medium: integrity harm, no direct data theft | high |
| TM-005 | Malicious admin or stolen admin session | Valid admin token for the org | Call `delete_org` | Permanent loss of one org's data | All data for one org | Admin check (`:58`) | No re-authentication, recovery window or audit row; non-admin calls fail silently | Soft-delete with a delayed purge. Require recent sign-in. Write an audit row. Raise an error on denial. Test backup restore. | Notify all org admins; alert on every call | Low: needs admin access | High: irreversible for that tenant | medium |
| TM-006 | Any user | Can reach import, board or search | Send huge imports, broad searches, deep offsets | Slow or failed service for all tenants | Database capacity | Board query has `limit 50` (`supabase/queries.sql:5`) | No indexes on tenant or foreign key columns; no search limit; uncapped sequential imports; one query per project | Index `tasks(org_id, status, created_at)`, `tasks(project_id)`, `tasks(assignee)` and `projects(org_id)`. Add a trigram index for title search. Cap and batch imports. Limit search results. Use keyset paging. Rate-limit per user and org. | Slow-query monitoring; per-org request and import counts | Medium: ordinary use may trigger it at the expected millions of tasks | Medium: shared but recoverable | medium |
| TM-007 | Ordinary org member | Membership with any role | Rename or delete the org's projects | Loss or tampering within one org | Projects | Membership check (`:41-42`) | Policy ignores `role`; `role` accepts any string (`:10`) | Decide who may delete. Split the policy by operation and use `is_org_admin` for delete. Add a `check` on `role`. | Audit project deletes | Medium: any member can | Medium: one org; existing tasks block a project delete until removed | medium |
| TM-008 | Outsider or insider with key access | The key leaks through logs, hosting settings, a developer machine or a compromised dependency | Use the service role key directly | Full control of all tenant data | Service role key, all data | Read from a server-only variable name (`api.js:3`) | One key serves every request; no import guard or rotation process shown | Add `import "server-only"`. Limit who can view the variable. Enable secret scanning. Document rotation. Reduce key use through TM-002. | Alert on service-role use from unexpected sources | Low: no exposure found in the repo | High: total compromise | medium |
| TM-009 | Former org member | Was removed but is still a task's `assignee` | Open "Assigned to me" | Keeps seeing old org's tasks | Tasks | None | Query filters only by assignee (`supabase/queries.sql:16`); assignee need not be a member | Join on current membership. Clear assignments on removal. Take `$1` from the session, never the request. | Scheduled query for non-member assignees | Medium: happens in normal offboarding | Low: only tasks assigned to that person | low |
| TM-010 | Attacker with direct SQL access | Can create objects in a schema searched before `public`, including temporary tables | Shadow `memberships` so `is_org_admin` returns true | Unauthorized org deletion | Org data | `auth.uid()` is schema-qualified; the Data API does not offer arbitrary SQL | Neither `security definer` function pins `search_path`; both keep default execute rights | Pin `search_path`. Revoke execute from `public` and `anon`. | Supabase database linter in CI | Low: not reachable through the Data API alone | High: destructive, per org | low |

## Suggested schema fixes

This is an untested sketch covering TM-001, TM-003, TM-004 and TM-010. Try it in staging first.

```sql
-- Must return no rows before the composite key can be added
select t.id from tasks t join projects p on p.id = t.project_id
where t.org_id <> p.org_id;

-- TM-004: a task's org must match its project's org
alter table projects add constraint projects_id_org_key unique (id, org_id);
alter table tasks add constraint tasks_project_org_fkey
  foreign key (project_id, org_id) references projects (id, org_id);

-- TM-001
alter table tasks enable row level security;
revoke all on tasks from anon;
create policy "members access tasks" on tasks for all to authenticated
  using (org_id in (select org_id from memberships where user_id = auth.uid()))
  with check (org_id in (select org_id from memberships where user_id = auth.uid()));

-- TM-003
drop policy "read projects" on projects;

-- TM-010
alter function is_org_admin(int) set search_path = public, pg_temp;
alter function delete_org(int) set search_path = public, pg_temp;
revoke execute on function is_org_admin(int), delete_org(int) from public, anon;
grant execute on function is_org_admin(int), delete_org(int) to authenticated;
```

These changes do not fix TM-002, because `api.js` bypasses RLS.

**Checks to run before launch**, using two orgs and one user in each:

- With only the public key, `tasks` and `projects` return no data.
- User A cannot read, insert, update or delete org B's tasks or projects, through the Data API or any app route.
- User A cannot create a task with org A's `org_id` and org B's `project_id`.
- A non-admin's `delete_org` call leaves the org unchanged, and an admin's call succeeds on an org that has tasks.

## Criticality calibration

| Level | Meaning here | Examples |
|---|---|---|
| Critical | Broad cross-tenant access with little or no prerequisite | Anonymous access to all tasks (TM-001); a route that lets anyone join any org; a published service role key |
| High | Cross-tenant access or tampering that is narrower or needs one more condition | Fetching tasks by ID (TM-002); all project names exposed (TM-003); planting tasks in another org (TM-004) |
| Medium | Serious harm to one tenant, a recoverable shared outage, or severe harm that is unlikely | Org wiped from a stolen admin session (TM-005); database exhaustion (TM-006) |
| Low | Limited exposure or unlikely preconditions | Ex-member sees assigned tasks (TM-009); `search_path` shadowing (TM-010) |

The ranking depends most on A2 and A3 (TM-001, TM-003) and A5 (TM-002). If any route is confirmed to pass unchecked IDs to `api.js`, raise TM-002 to critical.

## Focus paths for security review

| Path | Why it matters | Related Threat IDs |
|---|---|---|
| `supabase/schema.sql` | Holds all tenant isolation rules, privileged functions and missing constraints | TM-001, TM-003, TM-004, TM-005, TM-007, TM-010 |
| `api.js` | Uses the service role with no caller checks | TM-002, TM-004, TM-006, TM-008 |
| `supabase/queries.sql` | Relies on callers for the right org and user, and shows the expensive queries | TM-006, TM-009 |

Also review these, which are not in the repo: the routes that call `api.js`, the org creation and invitation code, and the live project's grants and Auth settings.

## Notes on use

- **Context check:** the request was to proceed without questions, so A1–A6 are unconfirmed. Revisit the ranking once the open questions are answered.
- **Coverage:** every entry point found is listed. B1 is covered by TM-002, TM-006 and TM-009; B2 by TM-001 and TM-003; B3 by TM-002 and TM-008; B4 by TM-001 to TM-004; B5 by TM-005 and TM-010.
- **Runtime versus tooling:** all threats concern runtime behavior. No CI or dependency manifest exists here, so supply chain risk was not assessed.
- **Related non-security issues:** `importTasks` ignores insert errors, so imports can silently lose rows. Foreign keys to `auth.users` have no delete action, so deleting a user who has memberships or assigned tasks will fail, which may affect erasure requests.
- **Update this document** when routes, invitations, file uploads or integrations are added.

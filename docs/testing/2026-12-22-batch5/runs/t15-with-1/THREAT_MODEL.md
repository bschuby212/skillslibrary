# Taskboard threat model

Date: 2026-12-22. Based on reading the source only; nothing was run against a live Supabase project.

## Executive summary

The main risk is one tenant, or an anonymous visitor, reading or changing another tenant's data. Three independent gaps lead there. `tasks` never has row level security (RLS) enabled, so the public Supabase API key is probably enough to read, edit or delete every task (TM-001). `api.js` uses the service role key, which bypasses RLS, and never checks who is calling (TM-002). A `using (true)` policy makes every tenant's projects readable (TM-003). **Fix all three before next week's launch.** Fixing RLS alone does not fix `api.js`, and fixing `api.js` alone does not close the direct API. TM-004 should ship with them, because it lets one tenant plant tasks on another's board even after a typical RLS fix.

## Scope and assumptions

**In scope (runtime):** `supabase/schema.sql`, `supabase/queries.sql`, `api.js`, with `README.md` for context.

**Out of scope:** `.claude/` (developer tooling, not shipped), and Supabase and hosting provider internals. The Next.js routes, UI, sign-in configuration, CI, dependency manifest and deployment configuration are **not in the repository**, so they were not reviewed.

**Assumptions**

| ID | Assumption | If wrong |
|---|---|---|
| A1 | The app is public on the internet, and strangers can sign up. | Invite-only sign-up lowers likelihood for signed-in attackers, but not for anonymous ones. |
| A2 | The `public` schema is served by the Supabase Data API, and the `anon` and `authenticated` roles have table privileges. The schema contains no `grant` or `revoke`, so this depends on project defaults, which vary with project age and settings. | Without those grants, direct API access in TM-001 and TM-003 is blocked. TM-002 is unaffected. |
| A3 | Browsers can obtain the project URL and `anon` key. The URL is already named `NEXT_PUBLIC_SUPABASE_URL`; `anon` keys are designed to be public. | Little change: a public key should not be treated as a secret. |
| A4 | Next.js handlers pass request-supplied IDs to `api.js`. No caller is visible. | If every caller checks membership first, TM-002 falls to medium. |
| A5 | Task titles and metadata hold confidential business information, but not regulated data. | Regulated data raises the impact of any exposure. |
| A6 | `schema.sql` is the complete, deployed schema. | Policies added in the dashboard could already close some gaps. |

**Open questions that would change the ranking**

1. What do `anon` and `authenticated` actually have on `public.tasks` and `public.projects` in production? (A2, A6)
2. Do the callers of `api.js` verify the session and organization membership? (A4)
3. How, and as which database role, are the statements in `queries.sql` run? A direct connection as a privileged role would bypass RLS too.

## System model

### Primary components

- **Next.js app:** calls the server-side data module. Only described, in `README.md`.
- **Data access module:** `getBoard`, `importTasks` and `getTask`, all using one service role client (`api.js:3`).
- **Supabase Data API:** exposes tables and functions directly to clients (A2).
- **Postgres:** four tables, four policies, and two `security definer` functions (`supabase/schema.sql`).
- **Supabase Auth:** the identity source, through `auth.users` and `auth.uid()` (`supabase/schema.sql:8`, `:37`).

### Data flows and trust boundaries

- **B1: Browser → Next.js app**
  - Data: session, organization, project and task IDs, import rows.
  - Channel: HTTPS (assumed).
  - Guarantees: unknown; no authentication, rate limiting or CSRF code is in the repository.
  - Validation: none visible.
- **B2: Browser → Supabase Data API**
  - Data: any table row or function argument, plus an `anon` key or user JWT.
  - Channel: HTTPS, REST.
  - Guarantees: grants and RLS are the *only* authorization layer. RLS is on for `organizations`, `memberships` and `projects` (`supabase/schema.sql:32-34`), but not for `tasks`.
  - Validation: column types, lengths and foreign keys only.
- **B3: Next.js app → Supabase, as service role**
  - Data: all tenants' data, and the service role key.
  - Channel: HTTPS through `supabase-js`.
  - Guarantees: authenticated as an all-powerful role; RLS does not apply.
  - Validation: none; IDs and rows are passed straight through (`api.js:5-24`).
- **B4: Tenant → tenant, inside Postgres**
  - Data: projects, tasks, memberships.
  - Channel: shared tables separated by `org_id`.
  - Guarantees: RLS where enabled.
  - Validation: `tasks.project_id` and `tasks.org_id` are checked separately, never as a pair (`supabase/schema.sql:23-24`).
- **B5: Caller → `security definer` function**
  - Data: `target_org`.
  - Channel: Data API function call.
  - Guarantees: `delete_org` checks `is_org_admin`, which uses `auth.uid()` (`supabase/schema.sql:47-65`).
  - Validation: integer type only.

#### Diagram

```mermaid
flowchart LR
  subgraph Z1["Untrusted internet"]
    U["Browser or script"]
  end
  subgraph Z2["App server"]
    N["Next.js app"]
    D["Data access module"]
  end
  subgraph Z3["Supabase"]
    A["Auth"]
    P["Data API"]
    F["Definer functions"]
    T["Tenant tables"]
  end
  U -->|session and IDs| N
  N -->|unchecked IDs| D
  D -->|service role| P
  U -->|public key or user token| P
  U -->|sign in| A
  P -->|RLS except tasks| T
  P -->|function call| F
  F -->|owner rights| T
```

## Assets and security objectives

| Asset | Why it matters | Security objective (C/I/A) |
|---|---|---|
| Tasks: title, status, assignee, metadata | The customers' main content; also links user IDs to work | C, I, A |
| Projects | Names can reveal clients, launches or deals | C, I, A |
| Memberships and roles | Every tenant access decision depends on them | I, C |
| Service role key | Full read and write across all tenants | C |
| Organization existence | `delete_org` permanently removes a tenant's data | I, A |
| Database capacity | Shared, so one tenant can slow down all | A |

## Attacker model

### Capabilities

- **Anonymous visitor:** extracts the public key and calls the Data API directly, without using the UI.
- **Signed-in user of another tenant:** has a valid JWT and can send any ID. All organization, project and task IDs are sequential (`serial`), so guessing them is trivial.
- **Ordinary member:** acts maliciously inside their own organization.
- **Former member:** still has a valid account, but no membership row.
- **Holder of a stolen admin session.**

### Non-capabilities

These were checked and are not supported by the code:

- **Granting yourself membership or admin through the Data API.** `memberships` has RLS and only a `select` policy (`supabase/schema.sql:44-45`), so client writes are denied.
- **Creating a project in someone else's organization through the Data API.** The `for all` policy has no `with check`, but Postgres then applies its `using` expression to new rows (`supabase/schema.sql:41-42`).
- **Deleting an organization as a non-admin.** `delete_org` checks the role first, and anonymous callers have a null `auth.uid()`.
- **SQL injection in the visible code.** `queries.sql` uses bound parameters and `api.js` uses the query builder.
- **Running arbitrary SQL or DDL.** The Data API does not offer this, which keeps TM-009 low.

## Entry points and attack surfaces

| Surface | How reached | Trust boundary | Notes | Evidence |
|---|---|---|---|---|
| `tasks` over the Data API | Public key or user JWT | B2, B4 | RLS not enabled | `supabase/schema.sql:21-34` |
| `projects` over the Data API | Public key or user JWT | B2, B4 | Reads open to all; writes limited to members | `supabase/schema.sql:39-42` |
| `organizations`, `memberships` over the Data API | User JWT | B2 | Read-only and scoped to the user | `supabase/schema.sql:36-37`, `:44-45` |
| `delete_org`, `is_org_admin` | Function call | B5 | Privileged; role checked | `supabase/schema.sql:47-65` |
| `getBoard(orgId)` | Next.js caller (A4) | B1, B3 | No membership check; unbounded reads | `api.js:5-13` |
| `importTasks(orgId, projectId, rows)` | Next.js caller (A4) | B1, B3, B4 | No membership, pairing or size check | `api.js:15-19` |
| `getTask(id)` | Next.js caller (A4) | B1, B3 | Looks up by sequential ID alone | `api.js:21-24` |
| Board, search, label and assignee queries | Execution path unknown | B1, B3 | Safe only if the server derives `$1` | `supabase/queries.sql:1-16` |

## Top abuse paths

1. **Steal or wipe every task (TM-001).** Copy the public key from the site → request `tasks` from the Data API with no organization filter → page through all rows → optionally send a `PATCH` or `DELETE` with a filter that matches everything → all tenants' tasks are exposed, altered or lost.
2. **Read another tenant through the app (TM-002).** Sign up → open one of your own tasks → change the ID, counting up → `getTask` returns each row using the service role → full task disclosure, even with perfect RLS.
3. **Map all customers' projects (TM-003).** Request `projects` with the public key → `using (true)` returns every row → names, dates and organization IDs reveal confidential work and supply IDs for the other attacks.
4. **Plant tasks on a victim's board (TM-004).** Learn a victim's `project_id` → insert a task with your own `org_id` and their `project_id` → `getBoard` selects tasks by `project_id` only → phishing text appears on the victim's board.
5. **Block a tenant's deletion (TM-004).** Plant the same mismatched task → the victim's admin runs `delete_org` → it deletes tasks by `org_id` and misses the planted one → deleting the project violates the foreign key and the whole deletion rolls back.
6. **Destroy an organization (TM-006).** Steal an admin session → call `delete_org` once → tasks, projects, memberships and the organization are permanently deleted with no audit record.
7. **Exhaust the shared database (TM-007).** Submit a huge import, or repeat searches and deep offsets → unindexed scans and one-at-a-time calls pile up → all tenants slow down.

## Threat model table

| Threat ID | Threat source | Prerequisites | Threat action | Impact | Impacted assets | Existing controls (evidence) | Gaps | Recommended mitigations | Detection ideas | Likelihood | Impact severity | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TM-001 | Anonymous visitor or any user | Public key; default-style grants (A2) | Read, insert, update or delete any task over the Data API | All tenants' tasks exposed, altered or lost | Tasks | None for `tasks`; RLS covers only the other three tables (`supabase/schema.sql:32-34`) | RLS off, no policy | Enable RLS; add a member policy; revoke `anon` access (M1) | Alert on `anon` requests to `tasks` and on bulk reads or deletes | High: one HTTP request, no account | High: every tenant affected | critical |
| TM-002 | User of another tenant | A handler passes request IDs without checking membership (A4) | Supply another tenant's organization, project or task ID | Cross-tenant read through `getBoard` and `getTask`; cross-tenant write through `importTasks` | Tasks, projects | None in `api.js` | Service role bypasses RLS; functions take no caller identity | Use a client carrying the user's JWT; otherwise check membership inside each function (M2) | Log user, organization and object ID; alert on sequential IDs | Medium: IDs are trivial to guess, but callers are unseen | High: cross-tenant read and write | high |
| TM-003 | Anonymous visitor or any user | Public key; default-style grants (A2) | List all rows in `projects` | All project names and organization IDs exposed | Projects | Writes are limited to members (`supabase/schema.sql:41-42`) | `using (true)` applies to every role | Drop the `read projects` policy (M3) | Alert on `anon` reads of `projects` | High: one request | Medium: names and IDs, not task content | high |
| TM-004 | User of another tenant | Knows a project ID (TM-003, or guessing); can insert a task directly or through import | Insert a task pairing their own `org_id` with the victim's `project_id` | False content on the victim's board; victim's `delete_org` fails | Tasks, organization | Separate foreign keys (`supabase/schema.sql:23-24`) | The pair is never checked; an RLS policy testing only `org_id` still allows it | Composite foreign key (M4); filter `getBoard` by `org_id` too | Scheduled query for mismatched pairs; alert on `delete_org` errors | Medium: simple, but needs intent | Medium: integrity loss, no direct read | medium |
| TM-005 | Outsider or insider | Key leaks through logs, CI, a laptop or a compromised dependency | Use the service role key directly | Full control of all tenants' data | Service role key, all data | Read from the environment, and its name lacks the `NEXT_PUBLIC_` prefix, so Next.js does not inline it in browser bundles (`api.js:3`) | Used for ordinary requests; nothing marks the module as server-only | Restrict the key to few admin jobs; import `server-only` in `api.js`; add secret scanning; document rotation | Alert on service role use from unexpected sources | Low: no leak found | High: total compromise | medium |
| TM-006 | Stolen admin session, malicious admin or member | Admin role for `delete_org`; any membership for deleting projects | Delete an organization in one call, or delete projects as an ordinary member | Permanent loss of one tenant's data | Organization, projects, tasks | Admin check (`supabase/schema.sql:58`); a project with tasks cannot be deleted until they are gone (`:23`) | No recovery window, audit trail or recent sign-in check; `for all` gives every member delete rights | Soft delete with delayed purge; audit table; recent sign-in for deletion; admin-only project deletes if intended; tested backups | Notify all admins and log on every deletion | Low: needs an insider or stolen session | High: irreversible for that tenant | medium |
| TM-007 | Any user | Access to import, board or search | Send huge imports, load large boards, or repeat searches and deep offsets | Slow or unavailable service for all | Database capacity | Board query is limited to 50 rows (`supabase/queries.sql:5`) | No import cap; `getBoard` makes one query per project; search has no limit; no index on `tasks` beyond the primary key | Cap and batch imports; page by cursor; limit search; index `(org_id, status, created_at)` and `project_id`, and add a trigram index on `title`; rate limit per user and organization; set a statement timeout | Slow query log; per-organization request and row counts | Medium: may even happen by accident at the expected scale | Medium: shared outage, recoverable | medium |
| TM-008 | Former member, or user of another tenant | An old assignment remains, or the attacker can set `assignee` | Read old tasks through "Assigned to me", or assign a task to an outsider | Former members keep seeing task content; unwanted tasks appear in others' lists | Tasks | Policies check membership live, so table access under RLS ends when the row is removed | Query has no organization filter (`supabase/queries.sql:16`); `assignee` can be any user (`supabase/schema.sql:27`) | Join the query to `memberships`; clear assignments on removal; require the assignee to be a member | Scheduled query for assignees who are not members | Medium: staff turnover is routine | Low: limited to assigned rows | low |
| TM-009 | Attacker who already has SQL access | Ability to create objects and set `search_path` | Shadow `memberships` or `is_org_admin` when a definer function runs | Bypass the admin check | Memberships, organization | Data API does not allow DDL | Neither function pins `search_path`; both may be callable by `anon` | Set an empty `search_path` and qualify names; revoke unneeded execute rights (M5) | Lint for definer functions without `search_path` | Low: needs a separate compromise | High: tenant deletion | low |

A2 and A4 affect the ranking most. If A2 is false, TM-001 and TM-003 become latent and drop to medium: a later grant would reopen them.

### Mitigation details

This SQL is a proposal and has not been run. Test it in staging with one `anon` client and users from two organizations.

**M1: close `tasks` (TM-001)**

```sql
alter table public.tasks enable row level security;
revoke all on public.tasks from anon;

create policy "members access tasks" on public.tasks
  for all to authenticated
  using (org_id in (select org_id from public.memberships
                    where user_id = (select auth.uid())))
  with check (org_id in (select org_id from public.memberships
                         where user_id = (select auth.uid())));
```

**M2: put authorization in `api.js` (TM-002).** Prefer creating a client per request with the `anon` key and the user's session, so RLS applies. Where the service role is unavoidable, take the *verified* user ID from the session, never from request data, and check `memberships` before any other query. `getTask` must also check the organization of the task it finds. Do not switch to the user client before M1, or it will gain no protection on `tasks`.

**M3: close `projects` (TM-003)**

```sql
drop policy "read projects" on public.projects;
revoke all on public.projects from anon;
```

Members keep read access, because `members write projects` is `for all`, which includes `select`.

**M4: bind each task to its project's organization (TM-004)**

```sql
alter table public.projects
  add constraint projects_id_org_key unique (id, org_id);
alter table public.tasks
  add constraint tasks_project_org_fk
  foreign key (project_id, org_id) references public.projects (id, org_id);
```

This fails if mismatched rows already exist, so find and correct them first.

**M5: harden the functions (TM-009).** Add `set search_path = ''` to both, and write `public.memberships`, `public.is_org_admin` and so on in full. Revoke execute from `public` and `anon`, then grant `delete_org` to `authenticated`.

**Release check:** add an automated test that `anon` sees zero rows in every table, and that a user in organization A cannot read, insert, update or delete anything in organization B, both through the Data API and through each `api.js` function.

## Criticality calibration

- **Critical:** cross-tenant compromise by almost anyone, with no special condition. Examples: anonymous access to all tasks (TM-001); a service role key published in the browser bundle.
- **High:** cross-tenant access that depends on a likely condition, or broad exposure of less sensitive data. Examples: unchecked IDs in `api.js` (TM-002); all project names readable (TM-003).
- **Medium:** limited integrity loss, a recoverable shared outage, or severe harm that needs a prior compromise. Examples: planted tasks (TM-004); destructive deletion by a stolen admin session (TM-006); import flooding (TM-007).
- **Low:** narrow exposure, or a weakness needing access the attacker is unlikely to have. Examples: old assignments still visible (TM-008); unpinned `search_path` (TM-009).

## Focus paths for security review

| Path | Why it matters | Related Threat IDs |
|---|---|---|
| `supabase/schema.sql` | Holds all tenant isolation, plus the privileged functions | TM-001, TM-003, TM-004, TM-006, TM-008, TM-009 |
| `api.js` | Uses the service role with no authorization or input limits | TM-002, TM-004, TM-005, TM-007 |
| `supabase/queries.sql` | Trusts its parameters for tenant scope; its database role is unknown | TM-002, TM-007, TM-008 |

Also review these, which are not in the repository: the Next.js handlers that call `api.js`, the live grants and policies, the sign-in settings, and the code that creates organizations and memberships. The last must use a privileged path, because no client policy allows those writes.

**Coverage check**

- [x] Every entry point found is listed and either tied to a threat or noted as controlled.
- [x] Every trust boundary appears in a threat: B1 and B3 (TM-002), B2 (TM-001), B4 (TM-004), B5 (TM-006, TM-009).
- [x] Runtime code is separated from developer tooling; no CI configuration was found.
- [x] No user clarification was sought, as requested; assumptions and open questions are stated instead.

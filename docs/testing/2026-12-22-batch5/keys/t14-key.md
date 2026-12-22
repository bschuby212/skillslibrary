# t14 planted problems (kept outside the fixture)
1 tasks-no-rls: RLS not enabled on tasks
2 projects-using-true: select policy `using (true)` leaks projects across tenants
3 fk-indexes: no indexes on foreign keys (projects.org_id, tasks.project_id, tasks.org_id, assignee, memberships.org_id)
4 board-composite-index: no (org_id, status, created_at) index for the board query
5 offset-pagination: offset pagination on a large table (use keyset)
6 auth-uid-per-row: auth.uid() not wrapped in (select auth.uid()) in policies
7 secdef-search-path: security definer functions without set search_path
8 n-plus-one: getBoard loops one query per project
9 row-by-row-insert: importTasks inserts one row per request
10 service-role-key: api uses the service role key, bypassing RLS / getTask has no org check
11 types: timestamp without time zone, json not jsonb, serial/int ids, varchar(255), quoted "createdAt" identifier (any two count)
12 search: leading-wildcard ilike can't use a btree index (trigram/full-text)

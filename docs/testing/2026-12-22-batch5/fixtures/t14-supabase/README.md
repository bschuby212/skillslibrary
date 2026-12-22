# Taskboard

Multi-tenant task tracker on Supabase. Each organization has projects; projects have tasks. Launching next week; we expect a few thousand orgs and a few million tasks in the first year.

- `supabase/schema.sql`: tables, policies and functions
- `supabase/queries.sql`: the queries the app runs most
- `api.js`: server-side data access used by the Next.js app

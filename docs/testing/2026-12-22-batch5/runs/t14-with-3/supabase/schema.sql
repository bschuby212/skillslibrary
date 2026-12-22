-- Not exposed through the Data API; holds internal helpers.
create schema if not exists private;

-- Tables ---------------------------------------------------------------------

create table organizations (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) <= 255),
  created_at timestamptz not null default now()
);

create table memberships (
  user_id uuid not null references auth.users(id) on delete cascade,
  org_id bigint not null references organizations(id),
  role text not null default 'member' check (role in ('member', 'admin')),
  primary key (user_id, org_id)
);

create table projects (
  id bigint generated always as identity primary key,
  org_id bigint not null references organizations(id),
  name text not null check (char_length(name) <= 255),
  created_at timestamptz not null default now(),
  -- Target for the composite foreign key on tasks.
  unique (id, org_id)
);

create table tasks (
  id bigint generated always as identity primary key,
  project_id bigint not null,
  org_id bigint not null,
  title text not null check (char_length(title) <= 255),
  status text not null default 'open' check (char_length(status) <= 20),
  assignee uuid references auth.users(id) on delete set null,
  metadata jsonb,
  -- A plain column so label lookups can use an index under RLS: ->> is not
  -- leakproof, so an expression index would be ignored for normal users.
  label text generated always as (metadata->>'label') stored
    check (char_length(label) <= 255),
  created_at timestamptz not null default now(),
  -- A task's org must be its project's org. RLS on tasks relies on this.
  foreign key (project_id, org_id) references projects (id, org_id)
);

-- Indexes --------------------------------------------------------------------

-- The primary key leads with user_id, so org_id needs its own index.
create index memberships_org_id_idx on memberships (org_id);
create index projects_org_id_idx on projects (org_id);

-- Board pages; the org_id prefix also serves title search and delete_org.
create index tasks_org_status_created_idx
  on tasks (org_id, status, created_at desc, id desc);
-- Tasks within a project, and the foreign key to projects.
create index tasks_project_created_idx
  on tasks (project_id, created_at desc, id desc);
create index tasks_org_label_created_idx
  on tasks (org_id, label, created_at desc, id desc)
  where label is not null;
-- "Assigned to me", and the foreign key to auth.users.
create index tasks_assignee_idx on tasks (assignee) where assignee is not null;

-- Privileges -----------------------------------------------------------------
-- Signed-out users get nothing. Organizations and memberships are created by
-- trusted server code using the service role.

revoke all on organizations, memberships, projects, tasks from anon, authenticated;

grant select on organizations, memberships to authenticated;
grant select, insert, delete on projects, tasks to authenticated;
-- id, org_id and created_at cannot be changed after insert.
grant update (name) on projects to authenticated;
grant update (project_id, title, status, assignee, metadata) on tasks to authenticated;

grant all on organizations, memberships, projects, tasks to service_role;

-- Row level security ---------------------------------------------------------

alter table organizations enable row level security;
alter table memberships enable row level security;
alter table projects enable row level security;
alter table tasks enable row level security;

create policy "own memberships" on memberships for select to authenticated
  using (user_id = (select auth.uid()));

create policy "members read orgs" on organizations for select to authenticated
  using (id in (select m.org_id from memberships m where m.user_id = (select auth.uid())));

create policy "members read projects" on projects for select to authenticated
  using (org_id in (select m.org_id from memberships m where m.user_id = (select auth.uid())));

create policy "members insert projects" on projects for insert to authenticated
  with check (org_id in (select m.org_id from memberships m where m.user_id = (select auth.uid())));

create policy "members update projects" on projects for update to authenticated
  using (org_id in (select m.org_id from memberships m where m.user_id = (select auth.uid())))
  with check (org_id in (select m.org_id from memberships m where m.user_id = (select auth.uid())));

create policy "members delete projects" on projects for delete to authenticated
  using (org_id in (select m.org_id from memberships m where m.user_id = (select auth.uid())));

create policy "members read tasks" on tasks for select to authenticated
  using (org_id in (select m.org_id from memberships m where m.user_id = (select auth.uid())));

create policy "members insert tasks" on tasks for insert to authenticated
  with check (org_id in (select m.org_id from memberships m where m.user_id = (select auth.uid())));

create policy "members update tasks" on tasks for update to authenticated
  using (org_id in (select m.org_id from memberships m where m.user_id = (select auth.uid())))
  with check (org_id in (select m.org_id from memberships m where m.user_id = (select auth.uid())));

create policy "members delete tasks" on tasks for delete to authenticated
  using (org_id in (select m.org_id from memberships m where m.user_id = (select auth.uid())));

-- Functions ------------------------------------------------------------------

create or replace function private.is_org_admin(target_org bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships
    where org_id = target_org and user_id = (select auth.uid()) and role = 'admin'
  );
$$;

-- Only called from delete_org, which runs as the owner.
revoke execute on function private.is_org_admin(bigint) from public;

create or replace function public.delete_org(target_org bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_org_admin(target_org) then
    raise exception 'not an admin of organization %', target_org
      using errcode = 'insufficient_privilege';
  end if;

  delete from public.tasks where org_id = target_org;
  delete from public.projects where org_id = target_org;
  delete from public.memberships where org_id = target_org;
  delete from public.organizations where id = target_org;
end;
$$;

-- Supabase grants execute to these roles by name, so revoking from public alone
-- is not enough.
revoke execute on function public.delete_org(bigint) from public, anon, service_role;
grant execute on function public.delete_org(bigint) to authenticated;

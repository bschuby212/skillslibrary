-- Requires Postgres 15+ (column list in "on delete set null (assignee)").

create table organizations (
  id serial primary key,
  name varchar(255) not null,
  created_at timestamptz not null default now()
);

create table memberships (
  user_id uuid not null references auth.users(id) on delete cascade,
  org_id int not null references organizations(id),
  role varchar(20) not null default 'member' check (role in ('admin', 'member')),
  primary key (user_id, org_id)
);

create table projects (
  id serial primary key,
  org_id int not null references organizations(id),
  name varchar(255) not null,
  created_at timestamptz not null default now(),
  -- Target of the tasks foreign key; also serves lookups by org_id.
  unique (org_id, id)
);

create table tasks (
  id serial primary key,
  project_id int not null,
  org_id int not null,
  title varchar(255) not null,
  status varchar(20) not null default 'open',
  assignee uuid,
  metadata jsonb,
  -- A real column because RLS stops Postgres using an index on metadata->>'label'.
  label text generated always as (metadata->>'label') stored,
  created_at timestamptz not null default now(),
  -- A task's org must be its project's org.
  foreign key (org_id, project_id) references projects (org_id, id),
  -- An assignee must belong to the org; removing the member unassigns their tasks.
  foreign key (assignee, org_id) references memberships (user_id, org_id)
    on delete set null (assignee)
);

create index memberships_org_id_idx on memberships (org_id);
create index tasks_org_status_idx on tasks (org_id, status, id desc);
create index tasks_org_label_idx on tasks (org_id, label, id desc);
create index tasks_project_idx on tasks (project_id, id desc);
create index tasks_assignee_idx on tasks (assignee, id desc);

alter table organizations enable row level security;
alter table memberships enable row level security;
alter table projects enable row level security;
alter table tasks enable row level security;

-- Explicit grants, so access does not depend on the Supabase project's defaults.
revoke all on organizations, memberships, projects, tasks from anon, authenticated;
grant select on organizations, memberships to authenticated;
grant select, insert, update, delete on projects, tasks to authenticated;
grant usage on sequence projects_id_seq, tasks_id_seq to authenticated;
grant all on organizations, memberships, projects, tasks to service_role;
grant usage on sequence organizations_id_seq, projects_id_seq, tasks_id_seq to service_role;

create policy "own memberships" on memberships for select to authenticated
  using (user_id = (select auth.uid()));

create policy "members read orgs" on organizations for select to authenticated
  using (id in (select org_id from memberships where user_id = (select auth.uid())));

create policy "members read and write projects" on projects for all to authenticated
  using (org_id in (select org_id from memberships where user_id = (select auth.uid())))
  with check (org_id in (select org_id from memberships where user_id = (select auth.uid())));

create policy "members read and write tasks" on tasks for all to authenticated
  using (org_id in (select org_id from memberships where user_id = (select auth.uid())))
  with check (org_id in (select org_id from memberships where user_id = (select auth.uid())));

create or replace function public.is_org_admin(target_org int) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships
    where org_id = target_org and user_id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.delete_org(target_org int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_org_admin(target_org) then
    raise exception 'Only an organization admin can delete it' using errcode = '42501';
  end if;

  delete from public.tasks where org_id = target_org;
  delete from public.projects where org_id = target_org;
  delete from public.memberships where org_id = target_org;
  delete from public.organizations where id = target_org;
end;
$$;

revoke execute on function public.is_org_admin(int), public.delete_org(int) from public, anon;
grant execute on function public.is_org_admin(int), public.delete_org(int) to authenticated;

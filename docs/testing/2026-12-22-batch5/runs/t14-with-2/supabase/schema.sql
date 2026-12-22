-- Tables

create table public.organizations (
  id bigint generated always as identity primary key,
  name varchar(255) not null,
  created_at timestamptz not null default now()
);

create table public.memberships (
  user_id uuid not null references auth.users(id) on delete cascade,
  org_id bigint not null references public.organizations(id),
  role varchar(20) not null default 'member' check (role in ('member', 'admin')),
  primary key (user_id, org_id)
);

create table public.projects (
  id bigint generated always as identity primary key,
  org_id bigint not null references public.organizations(id),
  name varchar(255) not null,
  created_at timestamptz not null default now(),
  -- Target for the composite foreign key on tasks.
  unique (id, org_id)
);

create table public.tasks (
  id bigint generated always as identity primary key,
  project_id bigint not null,
  org_id bigint not null,
  title varchar(255) not null,
  status varchar(20) not null default 'open',
  assignee uuid,
  metadata jsonb,
  label text generated always as (metadata->>'label') stored,
  created_at timestamptz not null default now(),
  -- A task's org must be its project's org.
  constraint tasks_project_org_fkey
    foreign key (project_id, org_id) references public.projects (id, org_id),
  -- An assignee must belong to the task's org. Leaving the org unassigns them.
  constraint tasks_assignee_membership_fkey
    foreign key (assignee, org_id) references public.memberships (user_id, org_id)
    on delete set null (assignee)
);

-- Indexes
-- The memberships primary key (user_id, org_id) already serves the RLS lookups.

create index memberships_org_id_idx on public.memberships (org_id);
create index projects_org_id_idx on public.projects (org_id);

-- Tasks of a project (getBoard), and the project foreign key.
create index tasks_project_created_idx on public.tasks (project_id, created_at desc, id desc);

-- Board view: open tasks of an org, newest first.
create index tasks_open_board_idx on public.tasks (org_id, created_at desc, id desc)
  where status = 'open';

-- Label filter; its org_id prefix also serves title search and delete_org.
create index tasks_org_label_idx on public.tasks (org_id, label);

-- "Assigned to me", and the assignee foreign key.
create index tasks_assignee_org_idx on public.tasks (assignee, org_id)
  where assignee is not null;

-- Privileges: signed-in users get only what the app needs; anon gets nothing.

revoke all on public.organizations, public.memberships, public.projects, public.tasks
  from anon, authenticated;

grant select on public.organizations, public.memberships to authenticated;
grant select, insert, update, delete on public.projects, public.tasks to authenticated;
grant select, insert, update, delete
  on public.organizations, public.memberships, public.projects, public.tasks
  to service_role;

-- Row level security
-- The membership subquery does not depend on the outer row, so it runs once per query.

alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.projects enable row level security;
alter table public.tasks enable row level security;

create policy "own memberships" on public.memberships for select to authenticated
  using (user_id = (select auth.uid()));

create policy "members read orgs" on public.organizations for select to authenticated
  using (id in (select org_id from public.memberships where user_id = (select auth.uid())));

create policy "members manage projects" on public.projects for all to authenticated
  using (org_id in (select org_id from public.memberships where user_id = (select auth.uid())))
  with check (org_id in (select org_id from public.memberships where user_id = (select auth.uid())));

create policy "members manage tasks" on public.tasks for all to authenticated
  using (org_id in (select org_id from public.memberships where user_id = (select auth.uid())))
  with check (org_id in (select org_id from public.memberships where user_id = (select auth.uid())));

-- Functions

-- Security invoker is enough: callers can already read their own memberships.
create or replace function public.is_org_admin(target_org bigint) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (
    select 1 from public.memberships
    where org_id = target_org and user_id = (select auth.uid()) and role = 'admin'
  );
$$;

-- Security definer because users have no delete rights on organizations or memberships.
create or replace function public.delete_org(target_org bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_org_admin(target_org) then
    raise exception 'Only an admin of this organization can delete it'
      using errcode = '42501';
  end if;

  delete from public.tasks where org_id = target_org;
  delete from public.projects where org_id = target_org;
  delete from public.memberships where org_id = target_org;
  delete from public.organizations where id = target_org;
end;
$$;

revoke execute on function public.is_org_admin(bigint) from public, anon;
revoke execute on function public.delete_org(bigint) from public, anon;
grant execute on function public.is_org_admin(bigint) to authenticated;
grant execute on function public.delete_org(bigint) to authenticated;

create table organizations (
  id serial primary key,
  name varchar(255) not null,
  created_at timestamptz not null default now()
);

create table memberships (
  user_id uuid not null references auth.users(id) on delete cascade,
  org_id int not null references organizations(id),
  role varchar(20) not null default 'member',
  primary key (user_id, org_id)
);

create table projects (
  id serial primary key,
  org_id int not null references organizations(id),
  name varchar(255) not null,
  created_at timestamptz not null default now(),
  -- Target of the composite foreign key on tasks; also the index for org_id lookups.
  unique (org_id, id)
);

create table tasks (
  id serial primary key,
  project_id int not null,
  org_id int not null references organizations(id),
  title varchar(255) not null,
  status varchar(20) not null default 'open',
  assignee uuid references auth.users(id) on delete set null,
  metadata jsonb,
  -- A real column because, under RLS, Postgres won't use an index on
  -- (metadata->>'label'): the ->> operator is not leakproof.
  label text generated always as (metadata ->> 'label') stored,
  created_at timestamptz not null default now(),
  -- A task's org must be its project's org. Keep this as the only foreign key to
  -- projects: a second one makes Supabase's embedded selects ambiguous.
  foreign key (org_id, project_id) references projects (org_id, id)
);

-- Indexes
create index memberships_org_id_idx on memberships (org_id);
-- Board view and its pagination
create index tasks_org_status_created_idx on tasks (org_id, status, created_at desc, id desc);
-- getBoard() reads an org's tasks in id order
create index tasks_org_id_idx on tasks (org_id, id);
-- Foreign key checks when projects are deleted, and per-project reads
create index tasks_project_idx on tasks (project_id);
-- "Assigned to me", and the foreign key action when a user is deleted
create index tasks_assignee_idx on tasks (assignee, created_at desc, id desc);
-- Label filter
create index tasks_org_label_idx on tasks (org_id, label, created_at desc, id desc);

-- Privileges: stated explicitly rather than relying on Supabase's defaults.
-- Signed-out users get nothing; RLS below narrows what signed-in users can reach.
revoke all on organizations, memberships, projects, tasks from anon, authenticated;
grant select on organizations, memberships to authenticated;
grant select, insert, update, delete on projects, tasks to authenticated;
grant usage on sequence projects_id_seq, tasks_id_seq to authenticated;

-- Row level security
alter table organizations enable row level security;
alter table memberships enable row level security;
alter table projects enable row level security;
alter table tasks enable row level security;

-- (select auth.uid()) is evaluated once per query instead of once per row.
create policy "members read orgs" on organizations for select to authenticated
  using (id in (select org_id from memberships where user_id = (select auth.uid())));

create policy "own memberships" on memberships for select to authenticated
  using (user_id = (select auth.uid()));

-- "for all" covers select too, so there is no separate read policy.
create policy "members read and write projects" on projects for all to authenticated
  using (org_id in (select org_id from memberships where user_id = (select auth.uid())))
  with check (org_id in (select org_id from memberships where user_id = (select auth.uid())));

create policy "members read and write tasks" on tasks for all to authenticated
  using (org_id in (select org_id from memberships where user_id = (select auth.uid())))
  with check (org_id in (select org_id from memberships where user_id = (select auth.uid())));

-- Functions
create or replace function is_org_admin(target_org int) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships
    where org_id = target_org and user_id = auth.uid() and role = 'admin'
  );
$$;

create or replace function delete_org(target_org int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_org_admin(target_org) then
    raise exception 'only an admin of this organization can delete it'
      using errcode = '42501';
  end if;

  delete from public.tasks where org_id = target_org;
  delete from public.projects where org_id = target_org;
  delete from public.memberships where org_id = target_org;
  delete from public.organizations where id = target_org;
end;
$$;

-- Functions are executable by everyone unless revoked.
revoke execute on function is_org_admin(int), delete_org(int) from public, anon;
grant execute on function is_org_admin(int), delete_org(int) to authenticated;

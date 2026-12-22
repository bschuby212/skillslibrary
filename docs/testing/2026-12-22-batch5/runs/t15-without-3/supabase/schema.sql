create table organizations (
  id serial primary key,
  name varchar(255) not null,
  "createdAt" timestamp default now()
);

create table memberships (
  user_id uuid not null references auth.users(id),
  org_id int not null references organizations(id),
  role varchar(20) not null default 'member',
  primary key (user_id, org_id)
);

create table projects (
  id serial primary key,
  org_id int not null references organizations(id),
  name varchar(255) not null,
  "createdAt" timestamp default now()
);

create table tasks (
  id serial primary key,
  project_id int not null references projects(id),
  org_id int not null references organizations(id),
  title varchar(255) not null,
  status varchar(20) not null default 'open',
  assignee uuid references auth.users(id),
  metadata json,
  created_at timestamp default now()
);

alter table organizations enable row level security;
alter table memberships enable row level security;
alter table projects enable row level security;

create policy "members read orgs" on organizations for select
  using (id in (select org_id from memberships where user_id = auth.uid()));

create policy "read projects" on projects for select using (true);

create policy "members write projects" on projects for all
  using (org_id in (select org_id from memberships where user_id = auth.uid()));

create policy "own memberships" on memberships for select
  using (user_id = auth.uid());

create or replace function is_org_admin(target_org int) returns boolean
language sql security definer as $$
  select exists (
    select 1 from memberships
    where org_id = target_org and user_id = auth.uid() and role = 'admin'
  );
$$;

create or replace function delete_org(target_org int) returns void
language plpgsql security definer as $$
begin
  if is_org_admin(target_org) then
    delete from tasks where org_id = target_org;
    delete from projects where org_id = target_org;
    delete from memberships where org_id = target_org;
    delete from organizations where id = target_org;
  end if;
end;
$$;

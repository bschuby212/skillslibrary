-- Board view: open tasks for an org, newest first, 50 per page
-- First page
select id, project_id, org_id, title, status, assignee, metadata, created_at
from public.tasks
where org_id = $1 and status = 'open'
order by created_at desc, id desc
limit 50;

-- Next pages: $2 and $3 are created_at and id of the last row on the previous page.
-- Pass created_at back as the string Postgres returned; a JS Date drops microseconds.
select id, project_id, org_id, title, status, assignee, metadata, created_at
from public.tasks
where org_id = $1 and status = 'open'
  and (created_at, id) < ($2::timestamptz, $3::bigint)
order by created_at desc, id desc
limit 50;

-- Search tasks by title: newest 50 matches
select id, title, status from public.tasks
where org_id = $1 and title ilike '%' || $2 || '%'
order by created_at desc, id desc
limit 50;

-- Tasks with a given label (label is generated from metadata)
select id, title from public.tasks
where org_id = $1 and label = $2;

-- Assigned to me
select id, project_id, org_id, title, status, assignee, metadata, created_at
from public.tasks
where assignee = $1 and status <> 'done';

-- Run these as the signed-in user (role authenticated) so RLS applies.
--
-- Paged queries use a cursor: the created_at and id of the last row on the
-- previous page. Pass created_at back as the string the database returned; a JS
-- Date drops microseconds and can repeat or skip rows.

-- Board view: open tasks for an org, newest first, 50 per page (first page)
select id, project_id, org_id, title, status, assignee, metadata, created_at
from tasks
where org_id = $1 and status = 'open'
order by created_at desc, id desc
limit 50;

-- Board view: next page ($2 = last created_at, $3 = last id)
select id, project_id, org_id, title, status, assignee, metadata, created_at
from tasks
where org_id = $1 and status = 'open'
  and (created_at, id) < ($2::timestamptz, $3::bigint)
order by created_at desc, id desc
limit 50;

-- Search tasks by title: 50 newest matches
select id, title, status from tasks
where org_id = $1 and title ilike '%' || $2 || '%'
order by created_at desc, id desc
limit 50;

-- Tasks with a given label, newest first, 50 per page (first page)
-- label is generated from metadata->>'label'
select id, title, created_at from tasks
where org_id = $1 and label = $2
order by created_at desc, id desc
limit 50;

-- Tasks with a given label: next page ($3 = last created_at, $4 = last id)
select id, title, created_at from tasks
where org_id = $1 and label = $2
  and (created_at, id) < ($3::timestamptz, $4::bigint)
order by created_at desc, id desc
limit 50;

-- Assigned to me
select id, project_id, org_id, title, status, assignee, metadata, created_at
from tasks
where assignee = $1 and status <> 'done'
order by created_at desc, id desc;

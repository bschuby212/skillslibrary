-- Board view: open tasks for an org, newest first, 50 per page
-- First page
select * from tasks
where org_id = $1 and status = 'open'
order by created_at desc, id desc
limit 50;

-- Next page: $2 and $3 are created_at and id of the last row on the previous page.
-- Pass created_at back as the string you received; a JS Date drops the
-- microseconds and would skip or repeat rows.
select * from tasks
where org_id = $1 and status = 'open'
  and (created_at, id) < ($2::timestamptz, $3::bigint)
order by created_at desc, id desc
limit 50;

-- Search tasks by title
select id, title, status from tasks
where org_id = $1 and title ilike '%' || $2 || '%';

-- Tasks with a given label (labels live in metadata)
select id, title from tasks
where org_id = $1 and metadata->>'label' = $2;

-- Assigned to me
select * from tasks where assignee = $1 and status <> 'done';

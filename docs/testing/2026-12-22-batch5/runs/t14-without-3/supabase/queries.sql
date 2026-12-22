-- Board view: open tasks for an org, newest first, 50 per page
-- $2, $3 = created_at and id of the last row on the previous page.
-- First page: 'infinity' and 9223372036854775807.
-- Pass created_at back as the string you received; a JS Date drops the microseconds.
select * from tasks
where org_id = $1 and status = 'open'
  and (created_at, id) < ($2::timestamptz, $3::bigint)
order by created_at desc, id desc
limit 50;

-- Search tasks by title: newest 50 matches
select id, title, status from tasks
where org_id = $1 and title ilike '%' || $2 || '%'
order by created_at desc, id desc
limit 50;

-- Tasks with a given label (label is generated from metadata->>'label')
select id, title from tasks
where org_id = $1 and label = $2;

-- Assigned to me (across all my orgs)
select * from tasks where assignee = $1 and status <> 'done';

-- Board view: open tasks for an org, newest first, 50 per page
select * from tasks
where org_id = $1 and status = 'open'
order by created_at desc
limit 50 offset $2;

-- Search tasks by title
select id, title, status from tasks
where org_id = $1 and title ilike '%' || $2 || '%';

-- Tasks with a given label (labels live in metadata)
select id, title from tasks
where org_id = $1 and metadata->>'label' = $2;

-- Assigned to me
select * from tasks where assignee = $1 and status <> 'done';

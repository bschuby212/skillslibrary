-- Paged queries take the last id of the previous page as their final parameter.
-- For the first page, pass 2147483647 (the largest int).

-- Board view: open tasks for an org, newest first, 50 per page
select * from tasks
where org_id = $1 and status = 'open' and id < $2
order by id desc
limit 50;

-- Search tasks by title: the 50 newest matches
select id, title, status from tasks
where org_id = $1 and title ilike '%' || $2 || '%'
order by id desc
limit 50;

-- Tasks with a given label, newest first, 50 per page
-- (label is generated from metadata->>'label')
select id, title from tasks
where org_id = $1 and label = $2 and id < $3
order by id desc
limit 50;

-- Assigned to me, newest first, 50 per page
select * from tasks
where assignee = $1 and status <> 'done' and id < $2
order by id desc
limit 50;

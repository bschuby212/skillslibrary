-- Board view: open tasks for an org, newest first, 50 per page
-- $2, $3 = created_at and id of the last row on the previous page; null for page one.
-- Pass created_at back as the string you received: a JS Date drops the microseconds.
select * from tasks
where org_id = $1 and status = 'open'
  and (created_at, id) < (coalesce($2::timestamptz, 'infinity'), coalesce($3::int, 2147483647))
order by created_at desc, id desc
limit 50;

-- Search tasks by title
-- The replace() calls make %, _ and \ in the search text match literally.
select id, title, status from tasks
where org_id = $1
  and title ilike '%' || replace(replace(replace($2, '\', '\\'), '%', '\%'), '_', '\_') || '%'
order by created_at desc, id desc
limit 50;

-- Tasks with a given label (tasks.label is generated from metadata)
select id, title from tasks
where org_id = $1 and label = $2
order by created_at desc, id desc
limit 50;

-- Assigned to me, only in orgs I still belong to
select * from tasks
where assignee = $1 and status <> 'done'
  and org_id in (select org_id from memberships where user_id = $1)
order by created_at desc, id desc
limit 50;

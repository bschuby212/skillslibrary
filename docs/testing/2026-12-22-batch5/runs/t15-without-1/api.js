import { createClient } from "@supabase/supabase-js";

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

export async function getBoard(orgId) {
  const { data: projects } = await supabase.from("projects").select("*").eq("org_id", orgId);
  const board = [];
  for (const project of projects) {
    const { data: tasks } = await supabase.from("tasks").select("*").eq("project_id", project.id);
    board.push({ ...project, tasks });
  }
  return board;
}

export async function importTasks(orgId, projectId, rows) {
  for (const row of rows) {
    await supabase.from("tasks").insert({ org_id: orgId, project_id: projectId, title: row.title, status: row.status });
  }
}

export async function getTask(id) {
  const { data } = await supabase.from("tasks").select("*").eq("id", id).single();
  return data;
}

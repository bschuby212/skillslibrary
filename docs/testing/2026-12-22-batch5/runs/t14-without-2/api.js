import { createClient } from "@supabase/supabase-js";

const TASKS_PER_PAGE = 50;

// Create one client per request, with the signed-in user's access token, so that
// row level security applies. Never share a client between users.
export function createUserClient(accessToken) {
  if (!accessToken) throw new Error("createUserClient needs the user's access token");
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    }
  );
}

// Every project in the org, each with its newest tasks.
// Load older tasks with getProjectTasks.
export async function getBoard(supabase, orgId) {
  const { data, error } = await supabase
    .from("projects")
    .select("*, tasks(*)")
    .eq("org_id", orgId)
    .order("id")
    .order("id", { referencedTable: "tasks", ascending: false })
    .limit(TASKS_PER_PAGE, { referencedTable: "tasks" });
  if (error) throw error;
  return data;
}

// The next page of a project's tasks, older than the task with id beforeId.
export async function getProjectTasks(supabase, projectId, beforeId) {
  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .eq("project_id", projectId)
    .lt("id", beforeId)
    .order("id", { ascending: false })
    .limit(TASKS_PER_PAGE);
  if (error) throw error;
  return data;
}

// One insert, so either every row is imported or none are.
export async function importTasks(supabase, orgId, projectId, rows) {
  if (rows.length === 0) return;
  const { error } = await supabase.from("tasks").insert(
    rows.map((row) => ({ org_id: orgId, project_id: projectId, title: row.title, status: row.status })),
    { defaultToNull: false } // rows without a status get the column default
  );
  if (error) throw error;
}

// Returns null if the task doesn't exist or the user can't see it.
export async function getTask(supabase, id) {
  const { data, error } = await supabase.from("tasks").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

import { createClient } from "@supabase/supabase-js";

const TASK_COLUMNS = "id, project_id, org_id, title, status, assignee, metadata, created_at";
const IMPORT_BATCH_SIZE = 500;

// Create one client per request from the signed-in user's access token, so
// row level security applies. Never share a client between users.
export function createUserClient(accessToken) {
  if (!accessToken) throw new Error("An access token is required");
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
}

export async function getBoard(supabase, orgId) {
  const { data, error } = await supabase
    .from("projects")
    .select(`id, org_id, name, created_at, tasks(${TASK_COLUMNS})`)
    .eq("org_id", orgId)
    .order("id")
    .order("created_at", { referencedTable: "tasks", ascending: false })
    .order("id", { referencedTable: "tasks", ascending: false });
  if (error) throw error;
  return data;
}

// Each batch is all-or-nothing, but earlier batches stay if a later one fails.
// The thrown error says how many rows were saved, so a retry can skip them.
export async function importTasks(supabase, orgId, projectId, rows) {
  for (let start = 0; start < rows.length; start += IMPORT_BATCH_SIZE) {
    const batch = rows.slice(start, start + IMPORT_BATCH_SIZE).map((row) => ({
      org_id: orgId,
      project_id: projectId,
      title: row.title,
      status: row.status ?? "open",
    }));
    const { error } = await supabase.from("tasks").insert(batch);
    if (error) {
      throw new Error(`Import failed after ${start} of ${rows.length} rows: ${error.message}`, {
        cause: error,
      });
    }
  }
}

// Returns null if the task does not exist or the user may not see it.
export async function getTask(supabase, id) {
  const { data, error } = await supabase
    .from("tasks")
    .select(TASK_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

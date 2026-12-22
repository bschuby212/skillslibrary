import { createClient } from "@supabase/supabase-js";

const TASK_COLUMNS = "id, project_id, org_id, title, status, assignee, metadata, created_at";
const IMPORT_BATCH_SIZE = 1000;

// Every function below takes a client that acts as the signed-in user, so RLS
// decides what they can see. Create one per request and never share it between
// users. A server client from @supabase/ssr works too.
export function createUserClient(accessToken) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
}

export async function getBoard(supabase, orgId) {
  const { data, error } = await supabase
    .from("projects")
    .select(`id, org_id, name, createdAt:created_at, tasks(${TASK_COLUMNS})`)
    .eq("org_id", orgId)
    .order("id")
    .order("created_at", { referencedTable: "tasks", ascending: false })
    .order("id", { referencedTable: "tasks", ascending: false });
  if (error) throw error;
  return data;
}

// Each batch is all-or-nothing. If a later batch fails, earlier ones stay
// imported and the error says how many rows went in.
export async function importTasks(supabase, orgId, projectId, rows) {
  for (let start = 0; start < rows.length; start += IMPORT_BATCH_SIZE) {
    const batch = rows.slice(start, start + IMPORT_BATCH_SIZE).map((row) => ({
      org_id: orgId,
      project_id: projectId,
      title: row.title,
      // A bulk insert sends NULL for missing values rather than the column default.
      status: row.status ?? "open",
    }));
    const { error } = await supabase.from("tasks").insert(batch);
    if (error) {
      throw new Error(
        `Task import failed after ${start} of ${rows.length} rows: ${error.message}`,
        { cause: error },
      );
    }
  }
}

// Returns null if the task doesn't exist or the user can't see it.
export async function getTask(supabase, id) {
  const { data, error } = await supabase
    .from("tasks")
    .select(TASK_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

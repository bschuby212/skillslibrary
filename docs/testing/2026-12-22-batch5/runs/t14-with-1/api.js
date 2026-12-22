import { createClient } from "@supabase/supabase-js";

const IMPORT_BATCH_SIZE = 500;

// Client that acts as the signed-in user, so row level security applies.
// Create one per request; never share it between users.
export function createUserClient(accessToken) {
  if (!accessToken) throw new Error("createUserClient needs the user's access token");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function getBoard(supabase, orgId) {
  const { data, error } = await supabase
    .from("projects")
    .select("id, org_id, name, createdAt:created_at, tasks(*)")
    .eq("org_id", orgId)
    .order("id")
    .order("id", { referencedTable: "tasks" });
  if (error) throw error;
  return data;
}

// Each batch is all-or-nothing. If one fails, earlier batches stay imported
// and the error's `importedCount` says how many rows that was.
export async function importTasks(supabase, orgId, projectId, rows) {
  for (let start = 0; start < rows.length; start += IMPORT_BATCH_SIZE) {
    const batch = rows.slice(start, start + IMPORT_BATCH_SIZE).map((row) => ({
      org_id: orgId,
      project_id: projectId,
      title: row.title,
      // A bulk insert sends null for missing values, not the column default.
      status: row.status ?? "open",
    }));
    const { error } = await supabase.from("tasks").insert(batch);
    if (error) throw Object.assign(new Error(`Task import failed: ${error.message}`, { cause: error }), { importedCount: start });
  }
}

// Returns null if the task doesn't exist or the user can't see it.
export async function getTask(supabase, id) {
  const { data, error } = await supabase.from("tasks").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

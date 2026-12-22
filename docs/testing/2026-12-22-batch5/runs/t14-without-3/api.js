import { createClient } from "@supabase/supabase-js";

// Every function here takes a client that acts as the signed-in user, so row level
// security limits it to that user's orgs. Create one per request; never share it.
export function createUserClient(accessToken) {
  if (!accessToken) throw new Error("createUserClient requires the user's access token");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// The API's "Max rows" setting (1000 by default) caps the tasks returned per project;
// newest first means the oldest are the ones left out.
export async function getBoard(supabase, orgId) {
  const { data, error } = await supabase
    .from("projects")
    .select("*, tasks(*)")
    .eq("org_id", orgId)
    .order("id")
    .order("created_at", { referencedTable: "tasks", ascending: false });
  if (error) throw error;
  return data;
}

// One insert, so an import either fully succeeds or leaves nothing behind.
export async function importTasks(supabase, orgId, projectId, rows) {
  if (rows.length === 0) return;
  const { error } = await supabase.from("tasks").insert(
    rows.map((row) => ({
      org_id: orgId,
      project_id: projectId,
      title: row.title,
      // Bulk inserts send a missing value as null, which bypasses the column default.
      status: row.status ?? "open",
    })),
  );
  if (error) throw error;
}

// Returns null if the task doesn't exist or the user can't see it.
export async function getTask(supabase, id) {
  const { data, error } = await supabase.from("tasks").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

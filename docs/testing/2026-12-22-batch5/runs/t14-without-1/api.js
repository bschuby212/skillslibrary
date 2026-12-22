import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

const PROJECT_COLUMNS = "id, org_id, name, createdAt:created_at";
const TASK_COLUMNS = "id, project_id, org_id, title, status, assignee, metadata, created_at";

// Must not exceed the Supabase "Max rows" API setting (1000 by default), which
// silently cuts off longer results.
const PAGE_SIZE = 1000;

// Acts as the signed-in user, so row level security applies. Create one per
// request; never share a client between users.
async function getClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Components can't set cookies; middleware refreshes the session.
          }
        },
      },
    },
  );
}

async function fetchAllForOrg(supabase, table, columns, orgId) {
  const all = [];
  let lastId = 0;
  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .eq("org_id", orgId)
      .gt("id", lastId)
      .order("id")
      .limit(PAGE_SIZE);
    if (error) throw error;
    all.push(...data);
    if (data.length < PAGE_SIZE) return all;
    lastId = data[data.length - 1].id;
  }
}

export async function getBoard(orgId) {
  const supabase = await getClient();
  const [projects, tasks] = await Promise.all([
    fetchAllForOrg(supabase, "projects", PROJECT_COLUMNS, orgId),
    fetchAllForOrg(supabase, "tasks", TASK_COLUMNS, orgId),
  ]);

  const board = projects.map((project) => ({ ...project, tasks: [] }));
  const byId = new Map(board.map((project) => [project.id, project]));
  for (const task of tasks) {
    // A project created between the two reads may be missing here.
    byId.get(task.project_id)?.tasks.push(task);
  }
  return board;
}

// One insert, so either every row is imported or none are.
export async function importTasks(orgId, projectId, rows) {
  if (rows.length === 0) return;
  const supabase = await getClient();
  const { error } = await supabase.from("tasks").insert(
    rows.map((row) => ({
      org_id: orgId,
      project_id: projectId,
      title: row.title,
      // Set here because a bulk insert sends null, not the column default.
      status: row.status ?? "open",
    })),
  );
  if (error) throw error;
}

// Returns null if the task doesn't exist or the user isn't in its org.
export async function getTask(id) {
  const supabase = await getClient();
  const { data, error } = await supabase.from("tasks").select(TASK_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

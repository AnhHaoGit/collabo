import { loadSpace } from "@/lib/workspace-api";
import { workspaceOverview } from "@/lib/db/workspace";

/** Dashboard overview: counts, what needs the viewer, upcoming events and recent activity. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  return Response.json(await workspaceOverview(loaded.space));
}

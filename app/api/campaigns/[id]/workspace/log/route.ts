import { loadSpace } from "@/lib/workspace-api";
import { listLog } from "@/lib/db/workspace";

/** Activity log: ?area=all|note|todo|…&before=ISO */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const params = new URL(request.url).searchParams;
  const items = await listLog(loaded.space, { area: params.get("area") ?? "all", before: params.get("before") ?? "", limit: 60 });
  return Response.json({ items });
}

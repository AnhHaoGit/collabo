import { jsonError } from "@/lib/api-response";
import { currentViewer, readJson, type RouteContext } from "@/lib/campaign-api";
import { deleteEvent, updateEvent } from "@/lib/db/planner";

export async function PATCH(request: Request, context: RouteContext) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const body = await readJson(request);
  if (!body) return jsonError("The request was not readable.");
  const { id } = await context.params;
  const result = await updateEvent(viewer.id, id, body);
  if (!result.ok) return jsonError(result.error, result.status);
  return Response.json({ item: result.value });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  const { id } = await context.params;
  if (!(await deleteEvent(viewer.id, id))) return jsonError("We couldn't find this event.", 404);
  return Response.json({ ok: true });
}

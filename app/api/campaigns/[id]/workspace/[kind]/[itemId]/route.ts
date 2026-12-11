import { jsonError } from "@/lib/api-response";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";
import { removeShared, updateShared, type PlannerKind } from "@/lib/db/workspace";

type Context = { params: Promise<{ id: string; kind: string; itemId: string }> };

const KINDS: PlannerKind[] = ["notes", "todos", "events"];

export async function PATCH(request: Request, context: Context) {
  const { kind, itemId } = await context.params;
  if (!(KINDS as string[]).includes(kind)) return jsonError("Not found.", 404);
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const body = await bodyOf(request);
  if (!body) return jsonError("Invalid request body.", 400);
  return reply(await updateShared(loaded.space, kind as PlannerKind, itemId, body));
}

/** Takes the item off the dashboard. */
export async function DELETE(_request: Request, context: Context) {
  const { kind, itemId } = await context.params;
  if (!(KINDS as string[]).includes(kind)) return jsonError("Not found.", 404);
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  return reply(await removeShared(loaded.space, kind as PlannerKind, itemId));
}

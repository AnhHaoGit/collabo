import { jsonError } from "@/lib/api-response";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";
import { actOnDeliverable, deleteDeliverable } from "@/lib/db/workspace";

type Context = { params: Promise<{ id: string; itemId: string }> };

/** { action: "edit" | "metrics" | "publish" | "review" | "comment" | "uncomment" | "react", … } */
export async function PATCH(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const body = await bodyOf(request);
  if (!body) return jsonError("Invalid request body.", 400);
  return reply(await actOnDeliverable(loaded.space, (await context.params).itemId, body));
}

export async function DELETE(_request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  return reply(await deleteDeliverable(loaded.space, (await context.params).itemId));
}

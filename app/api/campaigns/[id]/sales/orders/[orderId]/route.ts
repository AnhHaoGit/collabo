import { jsonError } from "@/lib/api-response";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";
import { changeOrder, removeOrder } from "@/lib/db/campaign-sales";

type Context = { params: Promise<{ id: string; orderId: string }> };

/** { status?, creatorId? } */
export async function PATCH(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const body = await bodyOf(request);
  if (!body) return jsonError("Invalid request body.", 400);
  return reply(await changeOrder(loaded.space, (await context.params).orderId, body));
}

export async function DELETE(_request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  return reply(await removeOrder(loaded.space, (await context.params).orderId));
}

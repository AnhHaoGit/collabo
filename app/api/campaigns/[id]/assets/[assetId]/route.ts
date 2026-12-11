import { jsonError } from "@/lib/api-response";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";
import { decidePayment, deleteAsset } from "@/lib/db/workspace";

type Context = { params: Promise<{ id: string; assetId: string }> };

/** The payee confirms or disputes a payment: { decision: "confirm" | "dispute", note }. */
export async function PATCH(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const body = await bodyOf(request);
  if (!body) return jsonError("Invalid request body.", 400);
  return reply(await decidePayment(loaded.space, (await context.params).assetId, body));
}

export async function DELETE(_request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  return reply(await deleteAsset(loaded.space, (await context.params).assetId));
}

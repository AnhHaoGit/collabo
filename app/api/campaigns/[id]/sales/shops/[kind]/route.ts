import { after } from "next/server";
import { jsonError } from "@/lib/api-response";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";
import { changeShop, readDueShops, removeShop } from "@/lib/db/campaign-shops";

type Context = { params: Promise<{ id: string; kind: string }> };

/** { matches?, keepOthers? } or { read: true } */
export async function PATCH(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const body = await bodyOf(request);
  if (!body) return jsonError("Invalid request body.", 400);
  const result = await changeShop(loaded.space, (await context.params).kind, body);
  if (result.ok) after(() => readDueShops({ campaignId: loaded.space.id, limit: 2 }).catch((error) => console.error("[shops]", error)));
  return reply(result);
}

export async function DELETE(_request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  return reply(await removeShop(loaded.space, (await context.params).kind));
}

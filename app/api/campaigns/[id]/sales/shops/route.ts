import { jsonError } from "@/lib/api-response";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";
import { shopsOf, startShop } from "@/lib/db/campaign-shops";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const loaded = await loadSpace(context);
  return loaded.ok ? reply(await shopsOf(loaded.space)) : loaded.response;
}

/** { kind, from?, keepOthers? } */
export async function POST(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const body = await bodyOf(request);
  if (!body) return jsonError("Invalid request body.", 400);
  return reply(await startShop(loaded.space, body), "item", 201);
}

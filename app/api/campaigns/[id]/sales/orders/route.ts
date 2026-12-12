import { jsonError } from "@/lib/api-response";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";
import { addOrder, importOrders, listOrders } from "@/lib/db/campaign-sales";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const query = new URL(request.url).searchParams;
  return Response.json(await listOrders(loaded.space, { page: Number(query.get("page")), creatorId: query.get("creator") ?? "", status: query.get("status") ?? "", search: query.get("search")?.trim() ?? "" }));
}

/** One order typed in by hand, or { importId, fileName, channel, lines } from a file. */
export async function POST(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const body = await bodyOf(request);
  if (!body) return jsonError("Invalid request body.", 400);
  return "lines" in body ? reply(await importOrders(loaded.space, body), "item", 201) : reply(await addOrder(loaded.space, body), "item", 201);
}

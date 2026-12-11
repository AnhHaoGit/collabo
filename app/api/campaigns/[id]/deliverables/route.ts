import { jsonError } from "@/lib/api-response";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";
import { createDeliverable, listDeliverables } from "@/lib/db/workspace";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  return Response.json(await listDeliverables(loaded.space));
}

export async function POST(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const body = await bodyOf(request);
  if (!body) return jsonError("Invalid request body.", 400);
  return reply(await createDeliverable(loaded.space, body), "item", 201);
}

import { jsonError } from "@/lib/api-response";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";
import { salesView, saveCosts, savePartners } from "@/lib/db/campaign-sales";

type Context = { params: Promise<{ id: string }> };

/** Sales of the campaign. Costs are only included for people who may see them. */
export async function GET(_request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  return Response.json(await salesView(loaded.space));
}

/** { costs } or { partners } */
export async function PUT(request: Request, context: Context) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const body = await bodyOf(request);
  if (body?.costs && typeof body.costs === "object") return reply(await saveCosts(loaded.space, body.costs as Record<string, unknown>));
  if (Array.isArray(body?.partners)) return reply(await savePartners(loaded.space, body));
  return jsonError("Invalid request body.", 400);
}

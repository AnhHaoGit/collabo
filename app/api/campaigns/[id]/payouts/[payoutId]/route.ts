import { jsonError } from "@/lib/api-response";
import { closePayout, listPayouts } from "@/lib/db/billing";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";

/** { action: "release" | "return" } */
export async function PATCH(request: Request, context: { params: Promise<{ id: string; payoutId: string }> }) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  const body = await bodyOf(request);
  if (!body) return jsonError("Invalid request body.");
  const result = await closePayout(loaded.space, (await context.params).payoutId, body);
  return result.ok ? Response.json({ items: await listPayouts(loaded.space) }) : reply(result);
}

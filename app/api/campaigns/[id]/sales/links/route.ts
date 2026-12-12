import { jsonError } from "@/lib/api-response";
import { bodyOf, loadSpace, reply } from "@/lib/workspace-api";
import { createLink } from "@/lib/db/campaign-links";
import { salesAccess } from "@/lib/db/campaign-sales";

/** { target, creatorId, label? } */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  if (!(await salesAccess(loaded.space)).money) return jsonError("Only the brand, or an agency the brand shares costs with, can make links.", 403);
  const body = await bodyOf(request);
  if (!body) return jsonError("Invalid request body.", 400);
  return reply(await createLink(loaded.space, body), "item", 201);
}

import { jsonError } from "@/lib/api-response";
import { loadSpace, reply } from "@/lib/workspace-api";
import { removeLink } from "@/lib/db/campaign-links";
import { salesAccess } from "@/lib/db/campaign-sales";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; linkId: string }> }) {
  const loaded = await loadSpace(context);
  if (!loaded.ok) return loaded.response;
  if (!(await salesAccess(loaded.space)).money) return jsonError("Only the brand, or an agency the brand shares costs with, can remove links.", 403);
  return reply(await removeLink(loaded.space, (await context.params).linkId));
}

import { jsonError } from "@/lib/api-response";
import { socialStatsOf } from "@/lib/db/social-stats";
import { getCurrentUser } from "@/lib/session";

/** Numbers read from a creator's social accounts, with their history. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const current = await getCurrentUser();
  if (!current) return jsonError("You need to sign in first.", 401);
  const { id } = await context.params;
  return Response.json(await socialStatsOf(id, current.id));
}

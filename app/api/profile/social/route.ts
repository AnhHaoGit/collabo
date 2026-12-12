import { jsonError } from "@/lib/api-response";
import { refreshSocialAccounts, socialStatsOf, syncSocialAccounts } from "@/lib/db/social-stats";
import { findUserProfileById } from "@/lib/db/users";
import { getCurrentUser } from "@/lib/session";

/** Reads the signed-in creator's own accounts again. */
export async function POST() {
  const current = await getCurrentUser();
  if (!current) return jsonError("You need to sign in first.", 401);
  const profile = await findUserProfileById(current.id);
  if (profile?.role !== "kol") return jsonError("Only KOL / KOC profiles have social statistics.", 403);

  await syncSocialAccounts(current.id, profile.kol?.platforms ?? []);
  const read = await refreshSocialAccounts(current.id);
  if (!read) return jsonError("These numbers are fresh. You can update again 30 minutes after the last check.", 429);
  return Response.json(await socialStatsOf(current.id, current.id));
}

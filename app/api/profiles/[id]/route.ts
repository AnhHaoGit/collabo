import { jsonError } from "@/lib/api-response";
import { findUserProfileById } from "@/lib/db/users";
import { listAgencies, listCompaniesForUser } from "@/lib/db/companies";
import { getCurrentUser } from "@/lib/session";

/** Public profile of any member. Contact email and last login stay private. */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const current = await getCurrentUser();

  if (!current) {
    return jsonError("You need to sign in first.", 401);
  }

  const { id } = await context.params;
  const profile = await findUserProfileById(id);

  if (!profile) {
    return jsonError("We couldn't find this profile.", 404);
  }

  const [companies, agencies] = await Promise.all([
    listCompaniesForUser(profile.id),
    profile.role === "kol" ? listAgencies() : Promise.resolve([]),
  ]);

  return Response.json({
    profile: { ...profile, email: "", lastLoginAt: "" },
    companies,
    agencies,
  });
}

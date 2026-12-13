import { jsonError } from "@/lib/api-response";
import { contactOpen } from "@/lib/db/plans";
import { findUserProfileById } from "@/lib/db/users";
import { listAgencies, listCompaniesForUser, withoutContact } from "@/lib/db/companies";
import { getCurrentUser } from "@/lib/session";

/** Public profile of any member. Account email and last login stay private. Contact details open once people work together. */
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

  const [open, companies, agencies] = await Promise.all([
    contactOpen(current, profile),
    listCompaniesForUser(profile.id),
    profile.role === "kol" ? listAgencies() : Promise.resolve([]),
  ]);

  return Response.json({
    profile: { ...profile, email: "", lastLoginAt: "", ...(open ? {} : { contactEmail: "", phone: "" }) },
    contactHidden: !open && Boolean(profile.contactEmail || profile.phone),
    companies: open ? companies : companies.map(withoutContact),
    agencies,
  });
}

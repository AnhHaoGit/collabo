import { after } from "next/server";
import { jsonError } from "@/lib/api-response";
import { listAgencies, listCompaniesForUser } from "@/lib/db/companies";
import { readDueAccounts, syncSocialAccounts } from "@/lib/db/social-stats";
import { findUserProfileById, updateUserProfile } from "@/lib/db/users";
import { parseProfileFields } from "@/lib/profile";
import { getCurrentUser } from "@/lib/session";

export async function GET() {
  const current = await getCurrentUser();

  if (!current) {
    return jsonError("You need to sign in first.", 401);
  }

  const profile = await findUserProfileById(current.id);

  if (!profile) {
    return jsonError("We couldn't find your profile.", 404);
  }

  const [companies, agencies] = await Promise.all([
    listCompaniesForUser(current.id),
    profile.role === "kol" ? listAgencies() : Promise.resolve([]),
  ]);

  return Response.json({ profile, companies, agencies });
}

export async function PATCH(request: Request) {
  const current = await getCurrentUser();

  if (!current) {
    return jsonError("You need to sign in first.", 401);
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return jsonError("Invalid request body.");
  }

  const result = parseProfileFields(payload);

  if (!result.fields) {
    return jsonError(result.error ?? "The profile data is not valid.", 422);
  }

  const fields = result.fields;

  // Each role keeps only the block that belongs to it.
  if (current.role !== "kol") {
    delete fields.kol;
  }

  if (current.role !== "brand" && current.role !== "agency") {
    delete fields.staff;
  }

  const profile = await updateUserProfile(current.id, fields);

  if (!profile) {
    return jsonError("We couldn't save your profile. Please try again.", 500);
  }

  /* New social links are read right after the save, without keeping the creator waiting. */
  if (profile.role === "kol") {
    await syncSocialAccounts(current.id, profile.kol?.platforms ?? []);
    after(() => readDueAccounts({ userId: current.id, limit: 6 }).catch((error) => console.error("[social]", error)));
  }

  return Response.json({ profile });
}

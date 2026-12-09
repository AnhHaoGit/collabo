import { jsonError } from "@/lib/api-response";
import { listCompaniesForUser } from "@/lib/db/companies";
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

  const companies = await listCompaniesForUser(current.id);

  return Response.json({ profile, companies });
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

  // Creator details only belong on KOL accounts.
  if (current.role !== "kol") {
    delete fields.kol;
  }

  const profile = await updateUserProfile(current.id, fields);

  if (!profile) {
    return jsonError("We couldn't save your profile. Please try again.", 500);
  }

  return Response.json({ profile });
}

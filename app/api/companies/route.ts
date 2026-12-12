import { jsonError } from "@/lib/api-response";
import {
  agencyOfUser,
  createCompany,
  isInAnyBrand,
  listCompaniesForUser,
} from "@/lib/db/companies";
import { parseCompanyFields } from "@/lib/profile";
import { getCurrentUser } from "@/lib/session";

export async function GET() {
  const current = await getCurrentUser();

  if (!current) {
    return jsonError("You need to sign in first.", 401);
  }

  const companies = await listCompaniesForUser(current.id);

  return Response.json({ companies });
}

export async function POST(request: Request) {
  const current = await getCurrentUser();

  if (!current) {
    return jsonError("You need to sign in first.", 401);
  }

  if (current.role !== "brand" && current.role !== "agency") {
    return jsonError(
      "Only brand and agency accounts can create a company profile.",
      403,
    );
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return jsonError("Invalid request body.");
  }

  /* The account role decides the profile type: brands only make brands. */
  const kind = current.role === "brand" ? "brand" : "agency";

  if (kind === "agency" && (await agencyOfUser(current.id))) {
    return jsonError("You already work for an agency. Leave it before you create another one.", 409);
  }

  if (kind === "brand" && (await isInAnyBrand(current.id))) {
    return jsonError("You already belong to a brand. Leave it before you create another one.", 409);
  }

  const result = parseCompanyFields(payload, kind);

  if (!result.fields) {
    return jsonError(result.error ?? "The company data is not valid.", 422);
  }

  const company = await createCompany({ ...result.fields, kind }, current.id);

  return Response.json({ company }, { status: 201 });
}

import { jsonError } from "@/lib/api-response";
import { currentViewer } from "@/lib/campaign-api";
import { companiesOf } from "@/lib/db/campaigns";
import { findCompanyById } from "@/lib/db/companies";
import { findUserProfileById, findUsersByIds } from "@/lib/db/users";

/** Brands the member can create for, and each brand's team for the contact picker. */
export async function GET() {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  if (viewer.role !== "brand") return jsonError("Only brand accounts can create campaigns.", 403);

  const [{ brands }, me] = await Promise.all([companiesOf(viewer.id), findUserProfileById(viewer.id)]);

  const teams = await Promise.all(
    brands.map(async (brand) => {
      const document = await findCompanyById(brand.id);
      const users = await findUsersByIds(document?.members.map((member) => member.userId) ?? []);
      return {
        id: brand.id,
        name: brand.name,
        logoUrl: brand.logoUrl,
        industries: brand.industries,
        team: users
          .map((user) => ({ id: user.id, username: user.username, avatarUrl: user.avatarUrl, email: user.email, role: user.role ?? "" }))
          .sort((a, b) => a.username.localeCompare(b.username)),
      };
    }),
  );

  return Response.json({ brands: teams, me: viewer.id, timezone: me?.timezone ?? "" });
}

import { jsonError } from "@/lib/api-response";
import { findCampaign, listPublicCampaigns } from "@/lib/db/campaigns";
import { listCompanies } from "@/lib/db/companies";
import { getFavouriteIds, listFavourites, toggleFavourite } from "@/lib/db/favourites";
import { findUserProfileById, listProfiles } from "@/lib/db/users";
import { campaignCard, companyCard, profileCard, publicCard } from "@/lib/search";
import {
  SEARCH_KINDS,
  isSearchKind,
  type SearchCard,
  type SearchKind,
} from "@/lib/search-types";
import { getCurrentUser } from "@/lib/session";

type Group = { kind: SearchKind; items: SearchCard[] };

/** Saved profiles, grouped by type. Cards carry `favourite: true`. */
export async function GET() {
  const current = await getCurrentUser();

  if (!current) {
    return jsonError("You need to sign in first.", 401);
  }

  const entries = await listFavourites(current.id);

  if (!entries.length) {
    return Response.json({ groups: [] as Group[], total: 0 });
  }

  const [kols, staffs, brands, agencies, campaigns] = await Promise.all([
    listProfiles(["kol"]),
    listProfiles(["brand", "agency"]),
    listCompanies("brand"),
    listCompanies("agency"),
    listPublicCampaigns(),
  ]);

  const pools: Record<SearchKind, Map<string, SearchCard>> = {
    kol: new Map(kols.map((profile) => [profile.id, profileCard(profile)])),
    staff: new Map(staffs.map((profile) => [profile.id, profileCard(profile)])),
    brand: new Map(brands.map((company) => [company.id, companyCard(company)])),
    agency: new Map(agencies.map((company) => [company.id, companyCard(company)])),
    campaign: new Map(campaigns.map((document) => [document._id!.toString(), campaignCard(document)])),
  };

  const groups: Group[] = [];

  for (const kind of SEARCH_KINDS) {
    const ids = entries.filter((entry) => entry.kind === kind).map((entry) => entry.targetId);
    const items = ids
      .map((id) => pools[kind].get(id))
      .filter((card): card is SearchCard => Boolean(card))
      .map((card) => ({ ...publicCard(card), favourite: true }));

    if (items.length) {
      groups.push({ kind, items });
    }
  }

  return Response.json({
    groups,
    total: groups.reduce((sum, group) => sum + group.items.length, 0),
  });
}

/** Save or remove one profile. The answer gives the new state. */
export async function POST(request: Request) {
  const current = await getCurrentUser();

  if (!current) {
    return jsonError("You need to sign in first.", 401);
  }

  let payload: { kind?: unknown; targetId?: unknown };

  try {
    payload = (await request.json()) as { kind?: unknown; targetId?: unknown };
  } catch {
    return jsonError("Invalid request body.");
  }

  if (!isSearchKind(payload.kind) || typeof payload.targetId !== "string") {
    return jsonError("Unknown profile.");
  }

  const kind = payload.kind;
  const targetId = payload.targetId.trim();

  if (!targetId) {
    return jsonError("Unknown profile.");
  }

  /* Accept only a profile that exists. */
  const exists =
    kind === "campaign"
      ? Boolean(await findCampaign(targetId))
      : kind === "brand" || kind === "agency"
        ? (await listCompanies(kind)).some((company) => company.id === targetId)
        : Boolean(await findUserProfileById(targetId));

  if (!exists) {
    return jsonError("We couldn't find this profile.", 404);
  }

  const favourite = await toggleFavourite(current.id, kind, targetId);

  return Response.json({ favourite, kind, targetId });
}

/** Ids only: used to paint hearts without loading cards. */
export async function PUT(request: Request) {
  const current = await getCurrentUser();

  if (!current) {
    return jsonError("You need to sign in first.", 401);
  }

  let payload: { kind?: unknown };

  try {
    payload = (await request.json()) as { kind?: unknown };
  } catch {
    return jsonError("Invalid request body.");
  }

  if (!isSearchKind(payload.kind)) {
    return jsonError("Unknown profile type.");
  }

  const ids = await getFavouriteIds(current.id, payload.kind);

  return Response.json({ ids });
}

import { jsonError } from "@/lib/api-response";
import { currentViewer, readJson } from "@/lib/campaign-api";
import { parseCampaignFields } from "@/lib/campaign-parse";
import {
  CAMPAIGN_STATUSES,
  countIssues,
  sectionIssues,
  type CampaignStatus,
} from "@/lib/campaign-types";
import {
  companiesOf,
  createCampaign,
  listCampaignsForScope,
  pendingCounts,
  summaryOf,
  type CampaignDocument,
  type CampaignScope,
} from "@/lib/db/campaigns";
import { findCompanyById } from "@/lib/db/companies";
import { campaignLimit } from "@/lib/db/plans";
import { currencyOf, roughSize } from "@/lib/money";

const PAGE_SIZE = 12;

const SORTS = ["updated", "newest", "start", "deadline", "budget", "members", "name"] as const;
type Sort = (typeof SORTS)[number];

function normalize(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").toLowerCase();
}

function haystack(document: CampaignDocument): string {
  const f = document.fields;
  return normalize(
    [
      f.overview.name,
      f.overview.headline,
      f.overview.description,
      f.overview.tags.join(" "),
      f.overview.industries.join(" "),
      f.content.platforms.join(" "),
      f.products.items.map((item) => item.name).join(" "),
      document.brandSnapshot.name,
    ].join(" "),
  );
}

function list(params: URLSearchParams, key: string): string[] {
  return params.getAll(key).flatMap((value) => value.split(",")).map((v) => v.trim()).filter(Boolean);
}

function sortDocuments(documents: CampaignDocument[], sort: Sort): CampaignDocument[] {
  const far = "9999-12-31";
  const copy = [...documents];
  const by = {
    updated: (a: CampaignDocument, b: CampaignDocument) => b.updatedAt.getTime() - a.updatedAt.getTime(),
    newest: (a: CampaignDocument, b: CampaignDocument) => b.createdAt.getTime() - a.createdAt.getTime(),
    start: (a: CampaignDocument, b: CampaignDocument) =>
      (a.fields.timeline.startDate || far).localeCompare(b.fields.timeline.startDate || far),
    deadline: (a: CampaignDocument, b: CampaignDocument) =>
      (a.fields.timeline.applicationDeadline || far).localeCompare(b.fields.timeline.applicationDeadline || far),
    budget: (a: CampaignDocument, b: CampaignDocument) => roughSize(b.fields.budget.total, currencyOf(b.fields)) - roughSize(a.fields.budget.total, currencyOf(a.fields)),
    members: (a: CampaignDocument, b: CampaignDocument) => b.members.length - a.members.length,
    name: (a: CampaignDocument, b: CampaignDocument) =>
      a.fields.overview.name.localeCompare(b.fields.overview.name, "vi"),
  } satisfies Record<Sort, (a: CampaignDocument, b: CampaignDocument) => number>;
  return copy.sort(by[sort]);
}

/** All campaigns page: the brand's campaigns, the member's own, or drafts. */
export async function GET(request: Request) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  if (viewer.role !== "brand") return jsonError("All campaigns is for brand accounts.", 403);

  const params = new URL(request.url).searchParams;
  const scopeParam = params.get("scope");
  const scope: CampaignScope = scopeParam === "mine" || scopeParam === "drafts" ? scopeParam : "brand";
  const { brands } = await companiesOf(viewer.id);
  const brandIds = brands.map((brand) => brand.id);
  const onlyBrand = params.get("brand");

  let documents = await listCampaignsForScope(viewer, onlyBrand && brandIds.includes(onlyBrand) ? [onlyBrand] : brandIds, scope);
  if (onlyBrand) documents = documents.filter((document) => document.brandId === onlyBrand);

  const q = normalize((params.get("q") ?? "").trim()).slice(0, 120);
  const statuses = list(params, "status").filter((s): s is CampaignStatus =>
    (CAMPAIGN_STATUSES as readonly string[]).includes(s),
  );
  const objectives = list(params, "objective");
  const industries = list(params, "industry");
  const platforms = list(params, "platform");
  const role = params.get("role");

  documents = documents.filter((document) => {
    const f = document.fields;
    if (q && !q.split(/\s+/).every((word) => haystack(document).includes(word))) return false;
    if (statuses.length && !statuses.includes(document.status)) return false;
    if (objectives.length && !objectives.includes(f.overview.objective)) return false;
    if (industries.length && !industries.some((item) => f.overview.industries.includes(item))) return false;
    if (platforms.length && !platforms.some((item) => f.content.platforms.includes(item))) return false;
    if (role === "lead" || role === "collaborator") {
      if (document.members.find((member) => member.userId === viewer.id)?.role !== role) return false;
    }
    return true;
  });

  const sortParam = params.get("sort") ?? "updated";
  const sort: Sort = (SORTS as readonly string[]).includes(sortParam) ? (sortParam as Sort) : "updated";
  documents = sortDocuments(documents, sort);

  const total = documents.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(params.get("page")) || 1), pageCount);
  const slice = documents.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const leadIds = slice
    .filter((document) => document.members.some((m) => m.userId === viewer.id && m.role === "lead"))
    .map((document) => document._id!.toString());
  const pending = await pendingCounts(leadIds);

  return Response.json({
    items: slice.map((document) => summaryOf(document, viewer.id, pending.get(document._id!.toString()) ?? 0)),
    total,
    page,
    pageCount,
    sort,
    scope,
    brands: brands.map((brand) => ({ id: brand.id, name: brand.name, logoUrl: brand.logoUrl })),
  });
}

/** Create a campaign as a draft or straight away as published. */
export async function POST(request: Request) {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  if (viewer.role !== "brand") return jsonError("Only brand accounts can create campaigns.", 403);

  const payload = await readJson<{ brandId?: unknown; fields?: unknown; publish?: unknown }>(request);
  if (!payload) return jsonError("Invalid request body.");

  const { brands } = await companiesOf(viewer.id);
  if (!brands.length) return jsonError("Create or join a brand profile before you start a campaign.", 403);

  const brand = brands.find((item) => item.id === payload.brandId);
  if (!brand) return jsonError("Pick one of your brands for this campaign.", 422);

  const fields = parseCampaignFields(payload.fields);
  const publish = payload.publish === true;

  if (!fields.overview.name.trim()) return jsonError("Give the campaign a name first.", 422);

  if (publish) {
    const issues = sectionIssues(fields);
    if (countIssues(issues)) {
      return Response.json({ error: "Some required fields are still empty.", issues }, { status: 422 });
    }
    const limit = await campaignLimit(brand.id);
    if (limit) return jsonError(limit, 402);
  }

  /* The contact must be on the brand team; fall back to the creator. */
  const brandDocument = await findCompanyById(brand.id);
  const brandMemberIds = brandDocument?.members.map((member) => member.userId) ?? [];
  if (!brandMemberIds.includes(fields.resources.contactUserId)) {
    fields.resources.contactUserId = viewer.id;
  }

  const id = await createCampaign(viewer, brand, fields, publish);
  return Response.json({ id, status: publish ? "recruiting" : "draft" }, { status: 201 });
}

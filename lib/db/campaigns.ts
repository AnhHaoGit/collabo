import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { releaseRemoved } from "@/lib/cloud-media";
import { agencyOfUser, findCompanyById, listCompanies, listCompaniesForUser } from "@/lib/db/companies";
import { findUserProfileById, findUsersByIds, type PublicUser } from "@/lib/db/users";
import { stripPrivateFields } from "@/lib/campaign-parse";
import { appUrl, notifyDirect } from "@/lib/db/notify";
import { creatorLimit } from "@/lib/db/plans";
import {
  APPLICATION_STATUS_LABEL,
  APPLY_LIMITS,
  CAMPAIGN_ROLE_META,
  applicationIssues,
  type ApplicationInput,
  INVITE_LIMITS,
  type BookableCampaign,
  type CampaignInviteView,
  type InviteStatus,
  STATUS_META,
  completionOf,
  daysUntil,
  labelOf,
  OBJECTIVES,
  type ActivityEntry,
  type ApplicationStatus,
  type CampaignApplicationView,
  type CampaignFields,
  type CampaignMemberView,
  type CampaignRole,
  type CampaignStatus,
  type CampaignSummaryCard,
  type CampaignView,
  type CampaignViewer,
  type CompanyRef,
  type MemberOrigin,
  type PersonRef,
} from "@/lib/campaign-types";
import type { CompanyView } from "@/lib/company-types";
import { budgetLabel, currencyOf, roundMoney } from "@/lib/money";
import { zoneOf } from "@/lib/zone";

/* ------------------------------------------------------------------ */
/* Documents                                                           */
/* ------------------------------------------------------------------ */

export type CampaignMemberDocument = {
  userId: string;
  role: CampaignRole;
  origin: MemberOrigin;
  companyId: string | null;
  joinedAt: Date;
  addedBy: string;
};

export type CampaignDocument = {
  _id?: ObjectId;
  brandId: string;
  brandSnapshot: { name: string; logoUrl: string };
  status: CampaignStatus;
  visibility: "public" | "brand_only";
  fields: CampaignFields;
  members: CampaignMemberDocument[];
  lockedAgencyId: string | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
  views: number;
  activity: { at: Date; actorId: string; actorName: string; text: string }[];
};

export type ApplicationDocument = {
  _id?: ObjectId;
  campaignId: string;
  applicantId: string;
  origin: MemberOrigin;
  companyId: string | null;
  message: string;
  proposedFee?: number | null;
  feeNegotiable?: boolean;
  availableFrom?: string;
  contentIdea?: string;
  links?: string[];
  answers: { question: string; answer: string }[];
  status: ApplicationStatus;
  reason: string;
  decidedBy: string | null;
  decidedAt: Date | null;
  createdAt: Date;
};

const CAMPAIGNS = "campaigns";
const APPLICATIONS = "campaign_applications";
const ACTIVITY_LIMIT = 60;

let campaignIndexes: Promise<void> | undefined;
let applicationIndexes: Promise<void> | undefined;

async function campaigns(): Promise<Collection<CampaignDocument>> {
  const database = await getDatabase();
  const collection = database.collection<CampaignDocument>(CAMPAIGNS);

  if (!campaignIndexes) {
    campaignIndexes = (async () => {
      await collection.createIndex({ brandId: 1, updatedAt: -1 });
      await collection.createIndex({ "members.userId": 1 });
      await collection.createIndex({ status: 1, visibility: 1, publishedAt: -1 });
    })().catch((error) => {
      campaignIndexes = undefined;
      throw error;
    });
  }

  await campaignIndexes;
  return collection;
}

async function applications(): Promise<Collection<ApplicationDocument>> {
  const database = await getDatabase();
  const collection = database.collection<ApplicationDocument>(APPLICATIONS);

  if (!applicationIndexes) {
    applicationIndexes = (async () => {
      await collection.createIndex({ campaignId: 1, status: 1, createdAt: -1 });
      await collection.createIndex({ applicantId: 1, createdAt: -1 });
      /* One open application per person and campaign. */
      await collection.createIndex(
        { campaignId: 1, applicantId: 1 },
        { unique: true, partialFilterExpression: { status: "pending" } },
      );
    })().catch((error) => {
      applicationIndexes = undefined;
      throw error;
    });
  }

  await applicationIndexes;
  return collection;
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

export type Viewer = { id: string; username: string; role?: string };

type ViewerCompanies = { brands: CompanyView[]; agencies: CompanyView[] };

export async function companiesOf(userId: string): Promise<ViewerCompanies> {
  const all = await listCompaniesForUser(userId);
  return {
    brands: all.filter((company) => company.kind === "brand"),
    agencies: all.filter((company) => company.kind === "agency"),
  };
}

function idOf(document: { _id?: ObjectId }): string {
  return document._id ? document._id.toString() : "";
}

function iso(value: Date | null | undefined): string {
  return value ? value.toISOString() : "";
}

function personOf(user: PublicUser | undefined, id: string): PersonRef {
  return {
    id,
    username: user?.username ?? "Former member",
    avatarUrl: user?.avatarUrl ?? "",
    role: user?.role ?? "",
  };
}

function companyRef(company: { id?: string; _id?: ObjectId; name: string; logoUrl: string } | null): CompanyRef | null {
  if (!company) return null;
  return {
    id: company.id ?? (company._id ? company._id.toString() : ""),
    name: company.name,
    logoUrl: company.logoUrl ?? "",
  };
}

function activity(actor: Viewer, text: string) {
  return { at: new Date(), actorId: actor.id, actorName: actor.username, text };
}

async function pushActivity(id: string, actor: Viewer, text: string) {
  const collection = await campaigns();
  await collection.updateOne(
    { _id: new ObjectId(id) },
    {
      $push: { activity: { $each: [activity(actor, text)], $slice: -ACTIVITY_LIMIT } },
      $set: { updatedAt: new Date() },
    },
  );
}

export async function findCampaign(id: string): Promise<CampaignDocument | null> {
  if (!ObjectId.isValid(id)) return null;
  const collection = await campaigns();
  return collection.findOne({ _id: new ObjectId(id) });
}

export function memberOf(document: CampaignDocument, userId: string) {
  return document.members.find((member) => member.userId === userId) ?? null;
}

export function isLead(document: CampaignDocument, userId: string): boolean {
  return memberOf(document, userId)?.role === "lead";
}

/** Can this person see the campaign at all? */
export function canSee(document: CampaignDocument, userId: string, brandIds: string[]): boolean {
  if (memberOf(document, userId) || brandIds.includes(document.brandId)) return true;
  return document.status !== "draft" && document.visibility === "public";
}

export function isOpenStatus(status: CampaignStatus): boolean {
  return status === "recruiting" || status === "active";
}

/* ------------------------------------------------------------------ */
/* Create, edit, status                                                */
/* ------------------------------------------------------------------ */

export async function createCampaign(
  actor: Viewer,
  brand: CompanyView,
  fields: CampaignFields,
  publish: boolean,
): Promise<string> {
  const collection = await campaigns();
  const now = new Date();

  const document: CampaignDocument = {
    brandId: brand.id,
    brandSnapshot: { name: brand.name, logoUrl: brand.logoUrl },
    status: publish ? "recruiting" : "draft",
    visibility: fields.resources.visibility,
    fields,
    members: [
      {
        userId: actor.id,
        role: "lead",
        origin: "brand",
        companyId: brand.id,
        joinedAt: now,
        addedBy: actor.id,
      },
    ],
    lockedAgencyId: null,
    createdBy: actor.id,
    createdAt: now,
    updatedAt: now,
    publishedAt: publish ? now : null,
    views: 0,
    activity: [activity(actor, publish ? "created and published the campaign" : "started a draft")],
  };

  const result = await collection.insertOne(document);
  return result.insertedId.toString();
}

export async function updateCampaignFields(
  document: CampaignDocument,
  actor: Viewer,
  fields: CampaignFields,
  publish: boolean,
): Promise<void> {
  const collection = await campaigns();
  const now = new Date();
  const firstPublish = publish && document.status === "draft";
  const brand = await findCompanyById(document.brandId);

  await collection.updateOne(
    { _id: document._id },
    {
      $set: {
        fields,
        visibility: fields.resources.visibility,
        updatedAt: now,
        ...(brand ? { brandSnapshot: { name: brand.name, logoUrl: brand.logoUrl } } : {}),
        ...(firstPublish ? { status: "recruiting" as const, publishedAt: now } : {}),
      },
      $push: {
        activity: {
          $each: [activity(actor, firstPublish ? "published the campaign" : "edited the campaign")],
          $slice: -ACTIVITY_LIMIT,
        },
      },
    },
  );

  /* Covers, product photos and files removed in this edit leave the cloud too. */
  releaseRemoved(document.fields, fields);
}

export async function setCampaignStatus(
  document: CampaignDocument,
  actor: Viewer,
  status: CampaignStatus,
  reason = "",
): Promise<void> {
  const collection = await campaigns();
  await collection.updateOne(
    { _id: document._id },
    {
      $set: { status, updatedAt: new Date() },
      $push: {
        activity: {
          $each: [activity(actor, `moved the campaign to ${STATUS_META[status].label}`)],
          $slice: -ACTIVITY_LIMIT,
        },
      },
    },
  );

  /* Open applications and invitations cannot be answered on a closed campaign. */
  if (!isOpenStatus(status)) {
    const waiting = await waitingPeople(document);
    await (await invites()).updateMany(
      { campaignId: idOf(document), status: "pending" },
      { $set: { status: "expired", respondedAt: new Date() } },
    );
    const apps = await applications();
    await apps.updateMany(
      { campaignId: idOf(document), status: "pending" },
      {
        $set: {
          status: "expired",
          reason: `The campaign is ${STATUS_META[status].label.toLowerCase()}.`,
          decidedAt: new Date(),
        },
      },
    );
    const partners = document.members.filter((member) => member.origin !== "brand").map((member) => member.userId);
    const name = document.fields.overview.name;
    const words = reason || `“${name}” is ${STATUS_META[status].label.toLowerCase()} now.`;
    for (const userId of new Set([...partners, ...waiting])) {
      await notifyDirect(actor.id, userId, `${words}${waiting.includes(userId) ? " Your open application or invitation was closed." : ""}`);
    }
  }
}

/** People with an application or an invitation nobody answered yet. */
async function waitingPeople(document: CampaignDocument): Promise<string[]> {
  const filter = { campaignId: idOf(document), status: "pending" as const };
  const [waiting, invited] = await Promise.all([
    (await applications()).find(filter, { projection: { applicantId: 1 } }).toArray(),
    (await invites()).find(filter, { projection: { inviteeId: 1 } }).toArray(),
  ]);
  return [...waiting.map((row) => row.applicantId), ...invited.map((row) => row.inviteeId)];
}

/**
 * A brand was deleted: nobody can lead its open campaigns any more, so they
 * are cancelled and partners, applicants and invited people are told. Drafts
 * stay drafts (a cancelled public campaign is readable by everyone), and
 * completed campaigns keep their status.
 */
export async function cancelBrandCampaigns(brandId: string, actor: Viewer): Promise<void> {
  const open = await (await campaigns()).find({ brandId, status: { $in: ["recruiting", "active"] } }).toArray();

  for (const document of open) {
    await setCampaignStatus(document, actor, "cancelled", `“${document.fields.overview.name}” was cancelled because ${document.brandSnapshot.name} deleted its brand profile.`);
  }
}

export async function deleteDraft(document: CampaignDocument): Promise<void> {
  const collection = await campaigns();
  await collection.deleteOne({ _id: document._id });
  const apps = await applications();
  await apps.deleteMany({ campaignId: idOf(document) });
  await (await invites()).deleteMany({ campaignId: idOf(document) });
  releaseRemoved(document.fields, null);
}

/** Copy a campaign into a new draft for the same brand. */
export async function duplicateCampaign(document: CampaignDocument, actor: Viewer): Promise<string> {
  const brand = await findCompanyById(document.brandId);
  const fields: CampaignFields = {
    ...document.fields,
    overview: { ...document.fields.overview, name: `${document.fields.overview.name} (copy)`.slice(0, 120) },
    timeline: { ...document.fields.timeline, applicationDeadline: "", startDate: "", endDate: "" },
    resources: { ...document.fields.resources, contactUserId: actor.id },
  };

  return createCampaign(
    actor,
    {
      id: document.brandId,
      name: brand?.name ?? document.brandSnapshot.name,
      logoUrl: brand?.logoUrl ?? document.brandSnapshot.logoUrl,
    } as CompanyView,
    fields,
    false,
  );
}

export async function countView(document: CampaignDocument): Promise<void> {
  const collection = await campaigns();
  await collection.updateOne({ _id: document._id }, { $inc: { views: 1 } });
}

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

/** Orders, costs, fees, payments or contracts with an amount in this campaign. A new currency would give them a wrong meaning. */
export async function hasAmounts(id: string): Promise<boolean> {
  const db = await getDatabase();
  const one = { projection: { _id: 1 } };
  const above = { $gt: 0 };
  const found = await Promise.all([
    db.collection("campaign_sales").findOne({ campaignId: id }, one),
    db.collection("campaign_sales_settings").findOne({ campaignId: id, $or: [{ "costs.products.cost": above }, { "costs.channels.fixed": above }, { "costs.spend.amount": above }, { "costs.perOrder": above }, { "costs.perReturn": above }] }, one),
    db.collection("campaign_shops").findOne({ campaignId: id }, one),
    db.collection("campaign_payouts").findOne({ campaignId: id }, one),
    db.collection("campaign_assets").findOne({ campaignId: id, category: "payment" }, one),
    db.collection("documents").findOne({ campaignId: id, "contract.terms.fee": above }, one),
    (await applications()).findOne({ campaignId: id, proposedFee: above }, one),
    (await invites()).findOne({ campaignId: id, offeredFee: above }, one),
  ]);
  return found.some(Boolean);
}

async function viewerState(
  document: CampaignDocument,
  viewer: Viewer,
  companies: ViewerCompanies,
): Promise<CampaignViewer> {
  const member = memberOf(document, viewer.id);
  const brandIds = companies.brands.map((company) => company.id);
  const sameBrand = brandIds.includes(document.brandId);
  const apps = await applications();
  const latest = await apps.findOne(
    { campaignId: idOf(document), applicantId: viewer.id },
    { sort: { createdAt: -1 } },
  );

  const application = latest
    ? { id: idOf(latest), status: latest.status, reason: latest.reason }
    : null;

  const base: CampaignViewer = {
    role: member?.role ?? null,
    isCreator: document.createdBy === viewer.id,
    sameBrand,
    canEdit: member?.role === "lead",
    currencyLocked: member?.role === "lead" && (await hasAmounts(idOf(document))),
    application,
    canApply: false,
    applyBlockedReason: "",
    applyAgencies: [],
    invite: member ? null : await pendingInviteFor(document, viewer.id),
  };

  const block = (reason: string): CampaignViewer => ({ ...base, applyBlockedReason: reason });

  if (member) return block("You are already in this campaign.");
  if (application?.status === "pending") return block("Your application is waiting for review.");
  if (document.status === "draft") return block("This campaign is still a draft.");
  if (!isOpenStatus(document.status)) return block(`This campaign is ${STATUS_META[document.status].label.toLowerCase()}.`);
  if (!document.fields.resources.acceptingApplications) return block("The brand is not taking applications right now.");

  const deadline = daysUntil(document.fields.timeline.applicationDeadline, zoneOf(document.fields));
  if (deadline !== null && deadline < 0) return block("The application deadline has passed.");

  const partnerTypes = document.fields.requirements.partnerTypes;

  if (viewer.role === "brand") {
    if (!sameBrand) {
      return block(`Only people from ${document.brandSnapshot.name} can join. You can still read the brief.`);
    }
    return { ...base, canApply: true };
  }

  if (viewer.role === "kol") {
    if (partnerTypes.length && !partnerTypes.includes("kol")) {
      return block("This campaign is not looking for KOL / KOC.");
    }
    return { ...base, canApply: true };
  }

  if (viewer.role === "agency") {
    if (partnerTypes.length && !partnerTypes.includes("agency")) {
      return block("This campaign is not looking for agencies.");
    }

    if (!companies.agencies.length) {
      return block("Join or create an agency profile before you apply.");
    }

    if (document.lockedAgencyId) {
      const locked = companies.agencies.find((agency) => agency.id === document.lockedAgencyId);

      if (!locked) {
        const agency = await findCompanyById(document.lockedAgencyId);
        return block(
          `This campaign already works with ${agency?.name ?? "another agency"}. Only its members can apply.`,
        );
      }

      return { ...base, canApply: true, applyAgencies: [companyRef(locked) as CompanyRef] };
    }

    return {
      ...base,
      canApply: true,
      applyAgencies: companies.agencies.map((agency) => companyRef(agency) as CompanyRef),
    };
  }

  return block("Pick a role for your account first.");
}

export async function buildCampaignView(
  document: CampaignDocument,
  viewer: Viewer,
  companies?: ViewerCompanies,
): Promise<CampaignView> {
  const mine = companies ?? (await companiesOf(viewer.id));
  const member = memberOf(document, viewer.id);
  const full = Boolean(member);
  const id = idOf(document);

  const leadIds = document.members.filter((m) => m.role === "lead").map((m) => m.userId);
  const contactId = document.fields.resources.contactUserId;
  const users = await findUsersByIds([...new Set([...leadIds, document.createdBy, contactId].filter(Boolean))]);
  const byId = new Map(users.map((user) => [user.id, user]));

  const [brand, locked, viewerInfo, pendingCount] = await Promise.all([
    findCompanyById(document.brandId),
    document.lockedAgencyId ? findCompanyById(document.lockedAgencyId) : Promise.resolve(null),
    viewerState(document, viewer, mine),
    member?.role === "lead"
      ? applications().then((apps) => apps.countDocuments({ campaignId: id, status: "pending" }))
      : Promise.resolve(0),
  ]);

  const contactUser = contactId ? byId.get(contactId) : undefined;
  /* Contact details are for people in the campaign and the brand's team. */
  const contactShown = full || viewerInfo.sameBrand;
  const own = full ? document.fields : stripPrivateFields(document.fields);
  if (!contactShown) own.resources = { ...own.resources, contactEmail: "", contactPhone: "", contactZalo: "" };
  const fields = { ...own, overview: { ...own.overview, currency: currencyOf(own), timezone: zoneOf(own) } };
  const res = document.fields.resources;

  return {
    id,
    brand: companyRef(brand) ?? { id: document.brandId, ...document.brandSnapshot },
    status: document.status,
    createdBy: personOf(byId.get(document.createdBy), document.createdBy),
    createdAt: iso(document.createdAt),
    updatedAt: iso(document.updatedAt),
    publishedAt: iso(document.publishedAt),
    fields,
    budgetText: budgetText(document),
    full,
    memberCount: document.members.length,
    leads: leadIds.map((leadId) => personOf(byId.get(leadId), leadId)),
    pendingCount,
    lockedAgency: companyRef(locked),
    contact: contactUser
      ? {
          ...personOf(contactUser, contactId),
          email: contactShown ? res.contactEmail || contactUser.email : "",
        }
      : null,
    views: document.views ?? 0,
    viewer: viewerInfo,
  };
}

export function budgetText(document: CampaignDocument): string {
  return budgetLabel(document.fields.budget.total, document.fields.budget.visibility, currencyOf(document.fields));
}

export function summaryOf(document: CampaignDocument, viewerId: string, pendingCount = 0): CampaignSummaryCard {
  const f = document.fields;
  return {
    id: idOf(document),
    name: f.overview.name || "Untitled campaign",
    headline: f.overview.headline,
    coverUrl: f.overview.coverUrl,
    brand: { id: document.brandId, ...document.brandSnapshot },
    status: document.status,
    objective: f.overview.objective ? labelOf(OBJECTIVES, f.overview.objective) : "",
    industries: f.overview.industries,
    platforms: f.content.platforms,
    startDate: f.timeline.startDate,
    endDate: f.timeline.endDate,
    estimated: f.timeline.estimated,
    applicationDeadline: f.timeline.applicationDeadline,
    timezone: zoneOf(f),
    currency: currencyOf(f),
    budgetLabel: budgetText(document),
    memberCount: document.members.length,
    pendingCount,
    myRole: memberOf(document, viewerId)?.role ?? null,
    updatedAt: iso(document.updatedAt),
    completion: completionOf(f),
  };
}

export function activityOf(document: CampaignDocument): ActivityEntry[] {
  return [...(document.activity ?? [])]
    .reverse()
    .map((entry) => ({ at: iso(entry.at), actor: entry.actorName, text: entry.text }));
}

/* ------------------------------------------------------------------ */
/* Lists                                                               */
/* ------------------------------------------------------------------ */

export type CampaignScope = "brand" | "mine" | "drafts";

/** Campaigns for the All campaigns page. Brand members only. */
export async function listCampaignsForScope(
  viewer: Viewer,
  brandIds: string[],
  scope: CampaignScope,
): Promise<CampaignDocument[]> {
  const collection = await campaigns();

  if (scope === "mine") {
    return collection.find({ "members.userId": viewer.id }).sort({ updatedAt: -1 }).limit(500).toArray();
  }

  if (!brandIds.length) return [];

  return collection
    .find({
      brandId: { $in: brandIds },
      status: scope === "drafts" ? "draft" : { $ne: "draft" },
    })
    .sort({ updatedAt: -1 })
    .limit(500)
    .toArray();
}

/** Published public campaigns, for search and favourites. */
export async function listPublicCampaigns(): Promise<CampaignDocument[]> {
  const collection = await campaigns();
  return collection
    .find({ status: { $in: ["recruiting", "active", "completed"] }, visibility: "public" })
    .sort({ publishedAt: -1 })
    .limit(1000)
    .toArray();
}

export async function pendingCounts(ids: string[]): Promise<Map<string, number>> {
  if (!ids.length) return new Map();
  const apps = await applications();
  const rows = await apps
    .aggregate<{ _id: string; count: number }>([
      { $match: { campaignId: { $in: ids }, status: "pending" } },
      { $group: { _id: "$campaignId", count: { $sum: 1 } } },
    ])
    .toArray();
  return new Map(rows.map((row) => [row._id, row.count]));
}

/** Campaign ids where the member has a waiting application. */
export async function appliedCampaignIds(userId: string): Promise<Set<string>> {
  const apps = await applications();
  const rows = await apps.find({ applicantId: userId, status: "pending" }, { projection: { campaignId: 1 } }).toArray();
  return new Set(rows.map((row) => row.campaignId));
}

/* ------------------------------------------------------------------ */
/* Members                                                             */
/* ------------------------------------------------------------------ */

export async function listMembers(document: CampaignDocument): Promise<CampaignMemberView[]> {
  const users = await findUsersByIds(document.members.map((member) => member.userId));
  const byId = new Map(users.map((user) => [user.id, user]));
  const companyIds = [...new Set(document.members.map((m) => m.companyId).filter((v): v is string => Boolean(v)))];
  const companies = await Promise.all(companyIds.map((companyId) => findCompanyById(companyId)));
  const companyById = new Map(
    companies.filter(Boolean).map((company) => [idOf(company!), companyRef(company!) as CompanyRef]),
  );

  const order: Record<CampaignRole, number> = { lead: 0, collaborator: 1 };

  return document.members
    .map((member) => {
      const user = byId.get(member.userId);
      return {
        user: personOf(user, member.userId),
        email: user?.email ?? "",
        role: member.role,
        origin: member.origin,
        company: member.companyId ? companyById.get(member.companyId) ?? null : null,
        joinedAt: iso(member.joinedAt),
        isCreator: member.userId === document.createdBy,
      };
    })
    .sort((a, b) => order[a.role] - order[b.role] || a.joinedAt.localeCompare(b.joinedAt));
}

/** Brand teammates who are not in the campaign and have no invitation waiting. */
export async function inviteCandidates(document: CampaignDocument): Promise<(PersonRef & { email: string })[]> {
  const brand = await findCompanyById(document.brandId);
  if (!brand) return [];
  const waiting = await (await invites()).find({ campaignId: idOf(document), status: "pending" }, { projection: { inviteeId: 1 } }).toArray();
  const inCampaign = new Set([...document.members.map((member) => member.userId), ...waiting.map((row) => row.inviteeId)]);
  const ids = brand.members.map((member) => member.userId).filter((userId) => !inCampaign.has(userId));
  const users = await findUsersByIds(ids);
  return users
    .map((user) => ({ ...personOf(user, user.id), email: user.email }))
    .sort((a, b) => a.username.localeCompare(b.username));
}

export type MemberResult = "ok" | "missing" | "forbidden" | "creator" | "last-lead" | "not-brand" | "not-member" | "held";

/** Ask brand teammates to join. They are in the campaign once they accept. */
export async function inviteTeammates(
  document: CampaignDocument,
  actor: Viewer,
  userIds: string[],
): Promise<{ invited: number }> {
  const wanted = new Set(userIds);
  const chosen = (await inviteCandidates(document)).filter((person) => wanted.has(person.id)).slice(0, 50);
  const collection = await invites();
  const invited: string[] = [];

  for (const person of chosen) {
    try {
      await collection.insertOne({
        campaignId: idOf(document),
        inviteeId: person.id,
        origin: "brand",
        companyId: document.brandId,
        invitedBy: actor.id,
        message: "",
        offeredFee: null,
        status: "pending",
        createdAt: new Date(),
        respondedAt: null,
      });
    } catch (error) {
      /* Another lead invited them a moment ago. */
      if ((error as { code?: number }).code === 11000) continue;
      throw error;
    }
    invited.push(person.username);
    await notifyDirect(
      actor.id,
      person.id,
      `📩 You're invited to work on “${document.fields.overview.name || "Untitled campaign"}” by ${document.brandSnapshot.name}. Open it to accept or decline: ${appUrl(`/app/campaigns/${idOf(document)}`)}`,
    );
  }

  if (invited.length) await pushActivity(idOf(document), actor, `invited ${invited.join(", ")} from the brand team`);
  return { invited: invited.length };
}

export async function setMemberRole(
  document: CampaignDocument,
  actor: Viewer,
  userId: string,
  role: CampaignRole,
): Promise<MemberResult> {
  const member = memberOf(document, userId);
  if (!member) return "not-member";
  if (member.role === role) return "ok";

  if (role === "lead") {
    if (member.origin !== "brand") return "not-brand";
    const brand = await findCompanyById(document.brandId);
    if (!brand?.members.some((item) => item.userId === userId)) return "not-brand";
  } else {
    if (userId === document.createdBy && actor.id !== userId) return "creator";
    const leads = document.members.filter((item) => item.role === "lead").length;
    if (leads <= 1) return "last-lead";
  }

  const collection = await campaigns();
  const [user] = await findUsersByIds([userId]);
  await collection.updateOne(
    { _id: document._id, "members.userId": userId },
    {
      $set: { "members.$.role": role, updatedAt: new Date() },
      $push: {
        activity: {
          $each: [activity(actor, `made ${user?.username ?? "a member"} ${CAMPAIGN_ROLE_META[role].label}`)],
          $slice: -ACTIVITY_LIMIT,
        },
      },
    },
  );

  return "ok";
}

/** Drop the agency lock once nobody from that agency is left. */
async function releaseLock(id: string) {
  const collection = await campaigns();
  const fresh = await collection.findOne({ _id: new ObjectId(id) });
  if (!fresh?.lockedAgencyId) return;
  const stillThere = fresh.members.some(
    (member) => member.origin === "agency" && member.companyId === fresh.lockedAgencyId,
  );
  if (!stillThere) {
    await collection.updateOne({ _id: fresh._id }, { $set: { lockedAgencyId: null } });
  }
}

export async function removeMember(
  document: CampaignDocument,
  actor: Viewer,
  userId: string,
): Promise<MemberResult> {
  const member = memberOf(document, userId);
  if (!member) return "not-member";
  const leaving = actor.id === userId;

  if (userId === document.createdBy && !leaving) return "creator";

  if (member.role === "lead") {
    const leads = document.members.filter((item) => item.role === "lead").length;
    if (leads <= 1) return "last-lead";
  }

  /* Only people in the campaign can release or return held money. */
  if (await (await getDatabase()).collection("campaign_payouts").findOne({ campaignId: idOf(document), payeeId: userId, status: "held" })) return "held";

  const [user] = await findUsersByIds([userId]);
  const collection = await campaigns();
  await collection.updateOne(
    { _id: document._id },
    {
      $pull: { members: { userId } },
      $set: { updatedAt: new Date() },
      $push: {
        activity: {
          $each: [
            activity(actor, leaving ? "left the campaign" : `removed ${user?.username ?? "a member"}`),
          ],
          $slice: -ACTIVITY_LIMIT,
        },
      },
    },
  );

  await releaseLock(idOf(document));
  if (!leaving) await notifyDirect(actor.id, userId, `You are no longer in the campaign “${document.fields.overview.name || "Untitled campaign"}”.`);
  return "ok";
}

/** Someone left an agency, or the agency was deleted: they leave the campaigns they joined for it. */
export async function removeUserFromAgencyCampaigns(agencyId: string, userId: string): Promise<void> {
  await (await invites()).updateMany(
    { inviteeId: userId, origin: "agency", companyId: agencyId, status: "pending" },
    { $set: { status: "expired", respondedAt: new Date() } },
  );
  await (await applications()).updateMany(
    { applicantId: userId, origin: "agency", companyId: agencyId, status: "pending" },
    { $set: { status: "expired", reason: "The applicant is no longer in that company.", decidedAt: new Date() } },
  );

  const collection = await campaigns();
  const affected = await collection.find({ members: { $elemMatch: { userId, origin: "agency", companyId: agencyId } } }).toArray();
  if (!affected.length) return;
  const [user] = await findUsersByIds([userId]);
  for (const document of affected) {
    await collection.updateOne(
      { _id: document._id },
      {
        $pull: { members: { userId } },
        $set: { updatedAt: new Date() },
        $push: {
          activity: {
            $each: [activity({ id: "system", username: "Collabo" }, `${user?.username ?? "A member"} left the agency and the campaign`)],
            $slice: -ACTIVITY_LIMIT,
          },
        },
      },
    );
    await releaseLock(idOf(document));
  }
}

/**
 * Someone left a brand: take them out of its campaigns. If they were the
 * last lead, the brand's first admin takes over.
 */
export async function removeUserFromBrandCampaigns(brandId: string, userId: string): Promise<void> {
  /* Invitations sent to them as a teammate close too. */
  await (await invites()).updateMany(
    { inviteeId: userId, origin: "brand", companyId: brandId, status: "pending" },
    { $set: { status: "expired", respondedAt: new Date() } },
  );

  const collection = await campaigns();
  const affected = await collection.find({ brandId, "members.userId": userId }).toArray();
  if (!affected.length) return;

  const brand = await findCompanyById(brandId);
  const admin = brand?.members.find((member) => member.role === "admin" && member.userId !== userId);
  const [user] = await findUsersByIds([userId]);
  const system: Viewer = { id: "system", username: "Collabo" };

  for (const document of affected) {
    const others = document.members.filter((member) => member.userId !== userId);
    const hasLead = others.some((member) => member.role === "lead");
    let members = others;

    if (!hasLead && admin) {
      const existing = others.find((member) => member.userId === admin.userId);
      members = existing
        ? others.map((member) => (member.userId === admin.userId ? { ...member, role: "lead" as const } : member))
        : [
            ...others,
            {
              userId: admin.userId,
              role: "lead" as const,
              origin: "brand" as const,
              companyId: brandId,
              joinedAt: new Date(),
              addedBy: "system",
            },
          ];
    }

    await collection.updateOne(
      { _id: document._id },
      {
        $set: { members, updatedAt: new Date() },
        $push: {
          activity: {
            $each: [activity(system, `${user?.username ?? "A member"} left the brand and the campaign`)],
            $slice: -ACTIVITY_LIMIT,
          },
        },
      },
    );
  }
}

/* ------------------------------------------------------------------ */
/* Applications                                                        */
/* ------------------------------------------------------------------ */

export type ApplyResult = { ok: true } | { ok: false; error: string; status: number };

export async function applyToCampaign(
  document: CampaignDocument,
  viewer: Viewer,
  input: ApplicationInput,
): Promise<ApplyResult> {
  const companies = await companiesOf(viewer.id);
  const state = await viewerState(document, viewer, companies);

  if (!state.canApply) {
    return { ok: false, error: state.applyBlockedReason || "You cannot apply to this campaign.", status: 403 };
  }

  let origin: MemberOrigin = "kol";
  let companyId: string | null = null;

  if (viewer.role === "brand") {
    origin = "brand";
    companyId = document.brandId;
  } else if (viewer.role === "agency") {
    const agency = state.applyAgencies.find((item) => item.id === input.agencyId) ??
      (state.applyAgencies.length === 1 ? state.applyAgencies[0] : null);
    if (!agency) {
      return { ok: false, error: "Choose the agency you apply for.", status: 422 };
    }
    origin = "agency";
    companyId = agency.id;
  }

  const questions = document.fields.resources.applicationQuestions;
  const needsFee = origin !== "brand";
  const links = input.links.map((link) => link.trim()).filter(Boolean);
  const issues = applicationIssues({ ...input, links }, questions, { needsFee, endDate: document.fields.timeline.endDate });
  const firstIssue = Object.values(issues)[0];
  if (firstIssue) return { ok: false, error: firstIssue, status: 422 };

  const answers = questions.map((question, index) => ({
    question,
    answer: (input.answers[index] ?? "").trim().slice(0, APPLY_LIMITS.answer),
  }));

  const apps = await applications();

  try {
    await apps.insertOne({
      campaignId: idOf(document),
      applicantId: viewer.id,
      origin,
      companyId,
      message: input.message.trim().slice(0, APPLY_LIMITS.message),
      proposedFee: needsFee && input.proposedFee !== null ? roundMoney(input.proposedFee, currencyOf(document.fields)) : null,
      feeNegotiable: needsFee ? input.feeNegotiable : false,
      availableFrom: input.availableFrom,
      contentIdea: input.contentIdea.trim().slice(0, APPLY_LIMITS.idea),
      links: links.slice(0, APPLY_LIMITS.links).map((link) => link.slice(0, APPLY_LIMITS.link)),
      answers,
      status: "pending",
      reason: "",
      decidedBy: null,
      decidedAt: null,
      createdAt: new Date(),
    });
  } catch {
    return { ok: false, error: "Your application is already waiting for review.", status: 409 };
  }

  /* Leads hear about it right away in chat. */
  const link = appUrl(`/app/campaigns/${idOf(document)}/members?tab=applications`);
  await Promise.all(
    document.members
      .filter((member) => member.role === "lead")
      .map((lead) => notifyDirect(viewer.id, lead.userId, `📝 I applied to “${document.fields.overview.name}”. Review it here: ${link}`)),
  );

  return { ok: true };
}

export async function withdrawApplication(document: CampaignDocument, viewer: Viewer): Promise<boolean> {
  const apps = await applications();
  const result = await apps.updateOne(
    { campaignId: idOf(document), applicantId: viewer.id, status: "pending" },
    { $set: { status: "withdrawn", decidedAt: new Date(), decidedBy: viewer.id } },
  );
  return result.modifiedCount === 1;
}

export async function listApplications(
  document: CampaignDocument,
  status: ApplicationStatus | "all",
): Promise<CampaignApplicationView[]> {
  const apps = await applications();
  const rows = await apps
    .find({ campaignId: idOf(document), ...(status === "all" ? {} : { status }) })
    .sort({ createdAt: -1 })
    .limit(200)
    .toArray();

  const profiles = await Promise.all([...new Set(rows.map((row) => row.applicantId))].map(findUserProfileById));
  const byId = new Map(profiles.filter(Boolean).map((profile) => [profile!.id, profile!]));
  const companyIds = [...new Set(rows.map((row) => row.companyId).filter((v): v is string => Boolean(v)))];
  const companies = await Promise.all(companyIds.map(findCompanyById));
  const companyById = new Map(companies.filter(Boolean).map((company) => [idOf(company!), companyRef(company!)!]));

  return rows.map((row) => {
    const profile = byId.get(row.applicantId);
    return {
      id: idOf(row),
      applicant: {
        id: row.applicantId,
        username: profile?.username ?? "Former member",
        avatarUrl: profile?.avatarUrl ?? "",
        role: profile?.role ?? "",
        headline: profile?.headline ?? "",
      },
      origin: row.origin,
      company: row.companyId ? companyById.get(row.companyId) ?? null : null,
      message: row.message,
      proposedFee: row.proposedFee ?? null,
      feeNegotiable: row.feeNegotiable ?? false,
      availableFrom: row.availableFrom ?? "",
      contentIdea: row.contentIdea ?? "",
      links: row.links ?? [],
      answers: row.answers,
      status: row.status,
      reason: row.reason,
      createdAt: iso(row.createdAt),
      decidedAt: iso(row.decidedAt),
    };
  });
}

export type DecideResult = "ok" | "missing" | "decided" | "locked" | "left" | "full";

export async function decideApplication(
  document: CampaignDocument,
  actor: Viewer,
  applicationId: string,
  approve: boolean,
  reason: string,
): Promise<DecideResult> {
  if (!ObjectId.isValid(applicationId)) return "missing";
  const apps = await applications();
  const application = await apps.findOne({ _id: new ObjectId(applicationId), campaignId: idOf(document) });
  if (!application) return "missing";
  if (application.status !== "pending") return "decided";

  const [user] = await findUsersByIds([application.applicantId]);
  const name = user?.username ?? "an applicant";
  const now = new Date();

  if (!approve) {
    await apps.updateOne(
      { _id: application._id },
      { $set: { status: "rejected", reason: reason.trim().slice(0, 400), decidedBy: actor.id, decidedAt: now } },
    );
    await pushActivity(idOf(document), actor, `declined ${name}`);
    await notifyDirect(
      actor.id,
      application.applicantId,
      `Your application to “${document.fields.overview.name}” was declined.${reason.trim() ? ` Reason: ${reason.trim().slice(0, 400)}` : ""}`,
    );
    return "ok";
  }

  /* Re-check membership: people can leave a company after applying. */
  if (application.origin !== "kol" && application.companyId) {
    const company = await findCompanyById(application.companyId);
    if (!company?.members.some((member) => member.userId === application.applicantId)) {
      await apps.updateOne(
        { _id: application._id },
        { $set: { status: "expired", reason: "The applicant is no longer in that company.", decidedAt: now } },
      );
      return "left";
    }
  }

  if (application.origin === "agency" && document.lockedAgencyId && document.lockedAgencyId !== application.companyId) {
    return "locked";
  }

  if (memberOf(document, application.applicantId)) {
    await apps.updateOne({ _id: application._id }, { $set: { status: "approved", decidedBy: actor.id, decidedAt: now } });
    return "ok";
  }

  if (application.origin === "kol" && (await creatorLimit(document))) return "full";

  const collection = await campaigns();
  const lockNow = application.origin === "agency" && !document.lockedAgencyId;

  await collection.updateOne(
    { _id: document._id },
    {
      $push: {
        members: {
          userId: application.applicantId,
          role: "collaborator",
          origin: application.origin,
          companyId: application.companyId,
          joinedAt: now,
          addedBy: actor.id,
        },
        activity: { $each: [activity(actor, `approved ${name}`)], $slice: -ACTIVITY_LIMIT },
      },
      $set: { updatedAt: now, ...(lockNow ? { lockedAgencyId: application.companyId } : {}) },
    },
  );

  await apps.updateOne(
    { _id: application._id },
    { $set: { status: "approved", reason: "", decidedBy: actor.id, decidedAt: now } },
  );
  await notifyDirect(
    actor.id,
    application.applicantId,
    `🎉 You're in! Your application to “${document.fields.overview.name}” was approved. ${appUrl(`/app/campaigns/${idOf(document)}`)}`,
  );

  if (lockNow && application.companyId) {
    await expireOtherAgencyInvites(idOf(document), application.companyId);
    const agency = await findCompanyById(application.companyId);
    await apps.updateMany(
      {
        campaignId: idOf(document),
        status: "pending",
        origin: "agency",
        companyId: { $ne: application.companyId },
      },
      {
        $set: {
          status: "expired",
          reason: `The campaign now works with ${agency?.name ?? "another agency"}.`,
          decidedAt: now,
        },
      },
    );
  }

  return "ok";
}

export { APPLICATION_STATUS_LABEL };

/* ------------------------------------------------------------------ */
/* Application review: one application with the full picture           */
/* ------------------------------------------------------------------ */

export type CampaignHistoryItem = {
  id: string;
  name: string;
  brand: CompanyRef;
  status: CampaignStatus;
  role: CampaignRole;
  origin: MemberOrigin;
  joinedAt: string;
  /** Another brand's private campaign: the name is hidden. */
  hidden: boolean;
};

/** Campaigns a member is or was part of, newest first. */
export async function campaignHistory(
  userId: string,
  options: { exceptId?: string; viewerBrandIds: string[] },
): Promise<CampaignHistoryItem[]> {
  const collection = await campaigns();
  const docs = await collection
    .find({ "members.userId": userId, status: { $ne: "draft" } })
    .sort({ updatedAt: -1 })
    .limit(60)
    .toArray();

  return docs
    .filter((doc) => idOf(doc) !== options.exceptId)
    .map((doc) => {
      const member = memberOf(doc, userId)!;
      const hidden = doc.visibility === "brand_only" && !options.viewerBrandIds.includes(doc.brandId);
      return {
        id: idOf(doc),
        name: hidden ? "Private campaign" : doc.fields.overview.name,
        brand: { id: doc.brandId, name: doc.brandSnapshot.name, logoUrl: doc.brandSnapshot.logoUrl },
        status: doc.status,
        role: member.role,
        origin: member.origin,
        joinedAt: iso(member.joinedAt),
        hidden,
      };
    });
}

/** Campaigns an agency is the partner agency of. */
export async function agencyCampaigns(agencyId: string, viewerBrandIds: string[]): Promise<CampaignHistoryItem[]> {
  const collection = await campaigns();
  const docs = await collection.find({ lockedAgencyId: agencyId }).sort({ updatedAt: -1 }).limit(30).toArray();
  return docs.map((doc) => {
    const hidden = doc.visibility === "brand_only" && !viewerBrandIds.includes(doc.brandId);
    return {
      id: idOf(doc),
      name: hidden ? "Private campaign" : doc.fields.overview.name,
      brand: { id: doc.brandId, name: doc.brandSnapshot.name, logoUrl: doc.brandSnapshot.logoUrl },
      status: doc.status,
      role: "collaborator" as const,
      origin: "agency" as const,
      joinedAt: iso(doc.updatedAt),
      hidden,
    };
  });
}

export async function getApplication(document: CampaignDocument, applicationId: string) {
  if (!ObjectId.isValid(applicationId)) return null;
  const apps = await applications();
  const row = await apps.findOne({ _id: new ObjectId(applicationId), campaignId: idOf(document) });
  if (!row) return null;
  const all = await listApplications(document, "all");
  return all.find((item) => item.id === applicationId) ?? null;
}

/** Brands, for the search page brand snapshot refresh. */
export async function brandLookup(): Promise<Map<string, CompanyView>> {
  const brands = await listCompanies("brand");
  return new Map(brands.map((brand) => [brand.id, brand]));
}

/* ------------------------------------------------------------------ */
/* Invitations ("Book now"): a Campaign Lead invites a KOL or an       */
/* agency member. Once one agency is in, only its people can be asked. */
/* ------------------------------------------------------------------ */

type InviteDocument = {
  _id?: ObjectId;
  campaignId: string;
  inviteeId: string;
  origin: MemberOrigin;
  companyId: string | null;
  invitedBy: string;
  message: string;
  offeredFee: number | null;
  status: InviteStatus;
  createdAt: Date;
  respondedAt: Date | null;
};

let inviteIndexes: Promise<void> | undefined;

async function invites(): Promise<Collection<InviteDocument>> {
  const collection = (await getDatabase()).collection<InviteDocument>("campaign_invites");
  if (!inviteIndexes) {
    inviteIndexes = (async () => {
      await collection.createIndex({ campaignId: 1, status: 1, createdAt: -1 });
      await collection.createIndex({ inviteeId: 1, status: 1, createdAt: -1 });
      await collection.createIndex(
        { campaignId: 1, inviteeId: 1 },
        { unique: true, partialFilterExpression: { status: "pending" } },
      );
    })().catch((error) => {
      inviteIndexes = undefined;
      throw error;
    });
  }
  await inviteIndexes;
  return collection;
}

async function expireOtherAgencyInvites(campaignId: string, agencyId: string) {
  const agency = await findCompanyById(agencyId);
  await (await invites()).updateMany(
    { campaignId, status: "pending", origin: "agency", companyId: { $ne: agencyId } },
    { $set: { status: "expired", respondedAt: new Date() } },
  );
  return agency;
}

type Eligibility = { ok: true; origin: MemberOrigin; companyId: string | null } | { ok: false; reason: string };

/** Can this person be invited to this campaign right now? */
async function inviteEligibility(document: CampaignDocument, inviteeId: string): Promise<Eligibility> {
  const [invitee] = await findUsersByIds([inviteeId]);
  if (!invitee) return { ok: false, reason: "We couldn't find this person." };
  if (memberOf(document, inviteeId)) return { ok: false, reason: "Already in this campaign." };
  if (document.status === "draft") return { ok: false, reason: "Publish the campaign first." };
  if (!isOpenStatus(document.status)) return { ok: false, reason: `The campaign is ${STATUS_META[document.status].label.toLowerCase()}.` };

  const partnerTypes = document.fields.requirements.partnerTypes;
  const pending = await (await invites()).findOne({ campaignId: idOf(document), inviteeId, status: "pending" });
  if (pending) return { ok: false, reason: "Already invited — waiting for their answer." };

  if (invitee.role === "kol") {
    if (partnerTypes.length && !partnerTypes.includes("kol")) return { ok: false, reason: "This campaign is not looking for KOL / KOC." };
    return { ok: true, origin: "kol", companyId: null };
  }

  if (invitee.role === "agency") {
    if (partnerTypes.length && !partnerTypes.includes("agency")) return { ok: false, reason: "This campaign is not looking for agencies." };
    const agency = await agencyOfUser(inviteeId);
    if (!agency) return { ok: false, reason: "They are not in an agency yet." };
    if (document.lockedAgencyId && document.lockedAgencyId !== idOf(agency)) {
      const locked = await findCompanyById(document.lockedAgencyId);
      return { ok: false, reason: `Works with ${locked?.name ?? "another agency"} already. Only its members can be invited.` };
    }
    return { ok: true, origin: "agency", companyId: idOf(agency) };
  }

  return { ok: false, reason: "Brand people join through the brand team, not invitations." };
}

async function inviteViews(rows: InviteDocument[]): Promise<CampaignInviteView[]> {
  if (!rows.length) return [];
  const userIds = [...new Set(rows.flatMap((row) => [row.inviteeId, row.invitedBy]))];
  const users = await findUsersByIds(userIds);
  const byId = new Map(users.map((user) => [user.id, user]));
  const campaignIds = [...new Set(rows.map((row) => row.campaignId))];
  const docs = await (await campaigns()).find({ _id: { $in: campaignIds.filter(ObjectId.isValid).map((id) => new ObjectId(id)) } }).toArray();
  const campaignById = new Map(docs.map((doc) => [idOf(doc), doc]));
  const companyIds = [...new Set(rows.map((row) => row.companyId).filter((v): v is string => Boolean(v)))];
  const companyDocs = await Promise.all(companyIds.map(findCompanyById));
  const companyById = new Map(companyDocs.filter(Boolean).map((company) => [idOf(company!), companyRef(company!)!]));

  return rows.map((row) => {
    const doc = campaignById.get(row.campaignId);
    return {
      id: idOf(row),
      campaign: {
        id: row.campaignId,
        name: doc?.fields.overview.name ?? "Removed campaign",
        brand: doc ? { id: doc.brandId, name: doc.brandSnapshot.name, logoUrl: doc.brandSnapshot.logoUrl } : { id: "", name: "", logoUrl: "" },
        coverUrl: doc?.fields.overview.coverUrl ?? "",
        headline: doc?.fields.overview.headline ?? "",
        objective: doc?.fields.overview.objective ?? "",
        platforms: doc?.fields.content.platforms ?? [],
        products: doc?.fields.products.items.map((item) => item.name).filter(Boolean).slice(0, 3) ?? [],
        startDate: doc?.fields.timeline.startDate ?? "",
        endDate: doc?.fields.timeline.endDate ?? "",
        budgetText: doc ? budgetText(doc) : "",
        currency: doc ? currencyOf(doc.fields) : "",
      },
      invitee: personOf(byId.get(row.inviteeId), row.inviteeId),
      invitedBy: personOf(byId.get(row.invitedBy), row.invitedBy),
      origin: row.origin,
      company: row.companyId ? companyById.get(row.companyId) ?? null : null,
      message: row.message,
      offeredFee: row.offeredFee,
      status: row.status,
      createdAt: iso(row.createdAt),
      respondedAt: iso(row.respondedAt),
    };
  });
}

/** An invited person may read the campaign before answering, even a brand-only one. */
export async function isInvited(document: CampaignDocument, userId: string): Promise<boolean> {
  return Boolean(await (await invites()).findOne({ campaignId: idOf(document), inviteeId: userId, status: "pending" }));
}

async function pendingInviteFor(document: CampaignDocument, userId: string): Promise<CampaignInviteView | null> {
  const row = await (await invites()).findOne({ campaignId: idOf(document), inviteeId: userId, status: "pending" });
  if (!row) return null;
  const [view] = await inviteViews([row]);
  return view ?? null;
}

export type InviteResult = { ok: true } | { ok: false; error: string; status: number };

export async function sendInvite(
  document: CampaignDocument,
  actor: Viewer,
  input: { userId: string; message: string; offeredFee: number | null },
): Promise<InviteResult> {
  if (!isLead(document, actor.id)) return { ok: false, error: "Only Campaign Leads can invite people.", status: 403 };
  const eligible = await inviteEligibility(document, input.userId);
  if (!eligible.ok) return { ok: false, error: eligible.reason, status: 409 };
  const full = eligible.origin === "kol" ? await creatorLimit(document) : "";
  if (full) return { ok: false, error: full, status: 402 };
  const message = input.message.trim();
  if (message.length > INVITE_LIMITS.message) return { ok: false, error: `Keep the note under ${INVITE_LIMITS.message} characters.`, status: 422 };
  if (input.offeredFee !== null && (!Number.isFinite(input.offeredFee) || input.offeredFee < 0 || input.offeredFee > 100_000_000_000)) {
    return { ok: false, error: "Enter a fee of 0 or more.", status: 422 };
  }

  try {
    await (await invites()).insertOne({
      campaignId: idOf(document),
      inviteeId: input.userId,
      origin: eligible.origin,
      companyId: eligible.companyId,
      invitedBy: actor.id,
      message,
      offeredFee: input.offeredFee === null ? null : roundMoney(input.offeredFee, currencyOf(document.fields)),
      status: "pending",
      createdAt: new Date(),
      respondedAt: null,
    });
  } catch {
    return { ok: false, error: "Already invited — waiting for their answer.", status: 409 };
  }

  const [invitee] = await findUsersByIds([input.userId]);
  await pushActivity(idOf(document), actor, `invited ${invitee?.username ?? "a partner"}`);
  await notifyDirect(
    actor.id,
    input.userId,
    `📩 You're invited to join “${document.fields.overview.name}” by ${document.brandSnapshot.name}.${message ? ` “${message}”` : ""} Open it to accept or decline: ${appUrl(`/app/campaigns/${idOf(document)}`)}`,
  );
  return { ok: true };
}

export async function listInvites(document: CampaignDocument): Promise<CampaignInviteView[]> {
  const rows = await (await invites()).find({ campaignId: idOf(document) }).sort({ createdAt: -1 }).limit(200).toArray();
  return inviteViews(rows);
}

export async function cancelInvite(document: CampaignDocument, inviteId: string): Promise<boolean> {
  if (!ObjectId.isValid(inviteId)) return false;
  const result = await (await invites()).updateOne(
    { _id: new ObjectId(inviteId), campaignId: idOf(document), status: "pending" },
    { $set: { status: "cancelled", respondedAt: new Date() } },
  );
  return result.modifiedCount === 1;
}

export async function respondToInvite(document: CampaignDocument, viewer: Viewer, accept: boolean): Promise<InviteResult> {
  const collection = await invites();
  const invite = await collection.findOne({ campaignId: idOf(document), inviteeId: viewer.id, status: "pending" });
  if (!invite) return { ok: false, error: "This invitation is no longer open.", status: 404 };
  const now = new Date();

  if (!accept) {
    await collection.updateOne({ _id: invite._id }, { $set: { status: "declined", respondedAt: now } });
    await pushActivity(idOf(document), viewer, "declined an invitation");
    await notifyDirect(viewer.id, invite.invitedBy, `I can't join “${document.fields.overview.name}” this time — thanks for the invitation.`);
    return { ok: true };
  }

  /* Re-check: the agency lock or their agency may have changed since. */
  const teammate = invite.origin === "brand";
  /* Teammates also prepare drafts and wrap up finished campaigns. */
  if (teammate ? document.status === "cancelled" : !isOpenStatus(document.status)) {
    return { ok: false, error: "The campaign is not open any more.", status: 409 };
  }
  let companyId = invite.companyId;
  if (teammate) {
    const brand = await findCompanyById(document.brandId);
    if (!brand?.members.some((member) => member.userId === viewer.id)) {
      await collection.updateOne({ _id: invite._id }, { $set: { status: "expired", respondedAt: now } });
      return { ok: false, error: "You are no longer in this brand, so the invitation closed.", status: 409 };
    }
  }
  if (invite.origin === "agency") {
    const agency = await agencyOfUser(viewer.id);
    if (!agency) {
      await collection.updateOne({ _id: invite._id }, { $set: { status: "expired", respondedAt: now } });
      return { ok: false, error: "You are no longer in an agency, so the invitation closed.", status: 409 };
    }
    companyId = idOf(agency);
    if (document.lockedAgencyId && document.lockedAgencyId !== companyId) {
      await collection.updateOne({ _id: invite._id }, { $set: { status: "expired", respondedAt: now } });
      return { ok: false, error: "The campaign now works with another agency, so the invitation closed.", status: 409 };
    }
  }

  if (invite.origin === "kol" && !memberOf(document, viewer.id)) {
    const full = await creatorLimit(document);
    if (full) return { ok: false, error: full, status: 402 };
  }

  const lockNow = invite.origin === "agency" && !document.lockedAgencyId && Boolean(companyId);
  if (!memberOf(document, viewer.id)) {
    await (await campaigns()).updateOne(
      { _id: document._id },
      {
        $push: {
          members: {
            userId: viewer.id,
            role: "collaborator",
            origin: invite.origin,
            companyId,
            joinedAt: now,
            addedBy: invite.invitedBy,
          },
          activity: { $each: [activity(viewer, "accepted an invitation and joined")], $slice: -ACTIVITY_LIMIT },
        },
        $set: { updatedAt: now, ...(lockNow ? { lockedAgencyId: companyId } : {}) },
      },
    );
  }
  await collection.updateOne({ _id: invite._id }, { $set: { status: "accepted", respondedAt: now, companyId } });

  /* Their own waiting application is answered by this too. */
  await (await applications()).updateMany(
    { campaignId: idOf(document), applicantId: viewer.id, status: "pending" },
    { $set: { status: "approved", decidedBy: invite.invitedBy, decidedAt: now, reason: "" } },
  );

  if (lockNow && companyId) {
    const agency = await expireOtherAgencyInvites(idOf(document), companyId);
    await (await applications()).updateMany(
      { campaignId: idOf(document), status: "pending", origin: "agency", companyId: { $ne: companyId } },
      { $set: { status: "expired", reason: `The campaign now works with ${agency?.name ?? "another agency"}.`, decidedAt: now } },
    );
  }

  await notifyDirect(viewer.id, invite.invitedBy, `✅ I accepted your invitation and joined “${document.fields.overview.name}”.`);
  return { ok: true };
}

/** Invitations waiting for this member, newest first. */
export async function myPendingInvites(userId: string): Promise<CampaignInviteView[]> {
  const rows = await (await invites()).find({ inviteeId: userId, status: "pending" }).sort({ createdAt: -1 }).limit(50).toArray();
  return inviteViews(rows);
}

/** Open campaigns the lead runs, with whether this person can be invited to each. */
export async function bookableCampaigns(actorId: string, inviteeId: string): Promise<BookableCampaign[]> {
  const docs = await (await campaigns())
    .find({ members: { $elemMatch: { userId: actorId, role: "lead" } }, status: { $ne: "draft" } })
    .sort({ updatedAt: -1 })
    .limit(50)
    .toArray();
  const open = docs.filter((doc) => isOpenStatus(doc.status));
  return Promise.all(
    open.map(async (doc) => {
      const eligible = await inviteEligibility(doc, inviteeId);
      return {
        id: idOf(doc),
        name: doc.fields.overview.name,
        brand: { id: doc.brandId, name: doc.brandSnapshot.name, logoUrl: doc.brandSnapshot.logoUrl },
        status: doc.status,
        currency: currencyOf(doc.fields),
        canInvite: eligible.ok,
        reason: eligible.ok ? "" : eligible.reason,
      };
    }),
  );
}

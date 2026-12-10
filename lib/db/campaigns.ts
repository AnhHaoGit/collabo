import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { findCompanyById, listCompanies, listCompaniesForUser } from "@/lib/db/companies";
import { findUserProfileById, findUsersByIds, type PublicUser } from "@/lib/db/users";
import { stripPrivateFields } from "@/lib/campaign-parse";
import {
  APPLICATION_STATUS_LABEL,
  CAMPAIGN_ROLE_META,
  STATUS_META,
  budgetLabel,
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

function isOpenStatus(status: CampaignStatus): boolean {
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
}

export async function setCampaignStatus(
  document: CampaignDocument,
  actor: Viewer,
  status: CampaignStatus,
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

  /* Open applications cannot be answered on a closed campaign. */
  if (!isOpenStatus(status)) {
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
  }
}

export async function deleteDraft(document: CampaignDocument): Promise<void> {
  const collection = await campaigns();
  await collection.deleteOne({ _id: document._id });
  const apps = await applications();
  await apps.deleteMany({ campaignId: idOf(document) });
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
    application,
    canApply: false,
    applyBlockedReason: "",
    applyAgencies: [],
  };

  const block = (reason: string): CampaignViewer => ({ ...base, applyBlockedReason: reason });

  if (member) return block("You are already in this campaign.");
  if (application?.status === "pending") return block("Your application is waiting for review.");
  if (document.status === "draft") return block("This campaign is still a draft.");
  if (!isOpenStatus(document.status)) return block(`This campaign is ${STATUS_META[document.status].label.toLowerCase()}.`);
  if (!document.fields.resources.acceptingApplications) return block("The brand is not taking applications right now.");

  const deadline = daysUntil(document.fields.timeline.applicationDeadline);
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
  const fields = full ? document.fields : stripPrivateFields(document.fields);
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
          email: res.contactEmail || contactUser.email,
        }
      : null,
    views: document.views ?? 0,
    viewer: viewerInfo,
  };
}

export function budgetText(document: CampaignDocument): string {
  return budgetLabel(document.fields.budget.total, document.fields.budget.visibility);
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

/** Brand teammates who are not in the campaign yet. */
export async function inviteCandidates(document: CampaignDocument): Promise<(PersonRef & { email: string })[]> {
  const brand = await findCompanyById(document.brandId);
  if (!brand) return [];
  const inCampaign = new Set(document.members.map((member) => member.userId));
  const ids = brand.members.map((member) => member.userId).filter((userId) => !inCampaign.has(userId));
  const users = await findUsersByIds(ids);
  return users
    .map((user) => ({ ...personOf(user, user.id), email: user.email }))
    .sort((a, b) => a.username.localeCompare(b.username));
}

export type MemberResult = "ok" | "missing" | "forbidden" | "creator" | "last-lead" | "not-brand" | "not-member";

export async function inviteTeammates(
  document: CampaignDocument,
  actor: Viewer,
  userIds: string[],
): Promise<{ added: number }> {
  const brand = await findCompanyById(document.brandId);
  if (!brand) return { added: 0 };
  const brandMemberIds = new Set(brand.members.map((member) => member.userId));
  const inCampaign = new Set(document.members.map((member) => member.userId));
  const chosen = [...new Set(userIds)].filter((userId) => brandMemberIds.has(userId) && !inCampaign.has(userId)).slice(0, 50);

  if (!chosen.length) return { added: 0 };

  const now = new Date();
  const users = await findUsersByIds(chosen);
  const names = users.map((user) => user.username).join(", ");
  const collection = await campaigns();
  await collection.updateOne(
    { _id: document._id },
    {
      $push: {
        members: {
          $each: chosen.map((userId) => ({
            userId,
            role: "collaborator" as const,
            origin: "brand" as const,
            companyId: document.brandId,
            joinedAt: now,
            addedBy: actor.id,
          })),
        },
        activity: { $each: [activity(actor, `added ${names} from the brand team`)], $slice: -ACTIVITY_LIMIT },
      },
      $set: { updatedAt: now },
    },
  );

  /* An invitation answers any application the person had sent. */
  const apps = await applications();
  await apps.updateMany(
    { campaignId: idOf(document), applicantId: { $in: chosen }, status: "pending" },
    { $set: { status: "approved", decidedBy: actor.id, decidedAt: now, reason: "" } },
  );

  return { added: chosen.length };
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
  return "ok";
}

/**
 * Someone left a brand: take them out of its campaigns. If they were the
 * last lead, the brand's first admin takes over.
 */
export async function removeUserFromBrandCampaigns(brandId: string, userId: string): Promise<void> {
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
  input: { agencyId: string; message: string; answers: string[] },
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
  const answers = questions.map((question, index) => ({
    question,
    answer: (input.answers[index] ?? "").trim().slice(0, 600),
  }));

  if (answers.some((item) => !item.answer)) {
    return { ok: false, error: "Answer every question from the brand.", status: 422 };
  }

  const apps = await applications();

  try {
    await apps.insertOne({
      campaignId: idOf(document),
      applicantId: viewer.id,
      origin,
      companyId,
      message: input.message.trim().slice(0, 1000),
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
      answers: row.answers,
      status: row.status,
      reason: row.reason,
      createdAt: iso(row.createdAt),
      decidedAt: iso(row.decidedAt),
    };
  });
}

export type DecideResult = "ok" | "missing" | "decided" | "locked" | "left";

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

  if (lockNow && application.companyId) {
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

/** Brands, for the search page brand snapshot refresh. */
export async function brandLookup(): Promise<Map<string, CompanyView>> {
  const brands = await listCompanies("brand");
  return new Map(brands.map((brand) => [brand.id, brand]));
}

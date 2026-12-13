import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { releaseRemoved } from "@/lib/cloud-media";
import {
  addCompanyToStaff,
  findUsersByIds,
  removeCompanyFromStaff,
  removeCompanyFromStaffForUsers,
} from "@/lib/db/users";
import type { CompanyFields, CompanyKind, SocialLink } from "@/lib/profile";
import type {
  CompanyDetail,
  CompanyMemberRole,
  CompanyMemberView,
  CompanyView,
} from "@/lib/company-types";

export type CompanyMember = {
  userId: string;
  role: CompanyMemberRole;
  joinedAt: Date;
};

export type CompanyDocument = {
  _id?: ObjectId;
  name: string;
  kind: CompanyKind;
  tagline: string;
  description: string;
  logoUrl: string;
  coverUrl: string;
  website: string;
  email: string;
  phone: string;
  phoneCountry: string;
  address: string;
  socials: SocialLink[];
  foundedYear: number | null;
  teamSize: number | null;
  industries: string[];
  storeLinks: { platform: string; url: string }[];
  targetAudience: string;
  productMedia: { kind: "image" | "video"; url: string; caption: string }[];
  services: string[];
  pricingModels: string[];
  members: CompanyMember[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};

const COLLECTIONS: Record<CompanyKind, string> = {
  brand: "brands",
  agency: "agencies",
};

const indexesReady: Partial<Record<CompanyKind, Promise<void>>> = {};

async function getCompaniesCollection(
  kind: CompanyKind,
): Promise<Collection<CompanyDocument>> {
  const database = await getDatabase();
  const collection = database.collection<CompanyDocument>(COLLECTIONS[kind]);

  if (!indexesReady[kind]) {
    indexesReady[kind] = (async () => {
      await collection.createIndex({ "members.userId": 1 });
      await collection.createIndex({ createdBy: 1 });
    })().catch((error) => {
      indexesReady[kind] = undefined;
      throw error;
    });
  }

  await indexesReady[kind];
  return collection;
}

export function toCompanyView(
  document: CompanyDocument,
  viewerId?: string,
): CompanyView {
  const membership = viewerId
    ? document.members.find((member) => member.userId === viewerId)
    : undefined;

  return {
    id: document._id ? document._id.toString() : "",
    name: document.name,
    kind: document.kind,
    tagline: document.tagline ?? "",
    description: document.description ?? "",
    logoUrl: document.logoUrl ?? "",
    coverUrl: document.coverUrl ?? "",
    website: document.website ?? "",
    email: document.email ?? "",
    phone: document.phone ?? "",
    phoneCountry: document.phoneCountry ?? "VN",
    address: document.address ?? "",
    socials: document.socials ?? [],
    foundedYear: document.foundedYear ?? null,
    teamSize: document.teamSize ?? null,
    industries: document.industries ?? [],
    storeLinks: document.storeLinks ?? [],
    targetAudience: document.targetAudience ?? "",
    productMedia: document.productMedia ?? [],
    services: document.services ?? [],
    pricingModels: document.pricingModels ?? [],
    createdAt: document.createdAt.toISOString(),
    updatedAt: document.updatedAt.toISOString(),
    memberCount: document.members.length,
    myRole: membership?.role ?? null,
  };
}

export function isCompanyAdmin(
  document: CompanyDocument,
  userId: string,
): boolean {
  return document.members.some(
    (member) => member.userId === userId && member.role === "admin",
  );
}

export async function createCompany(
  fields: CompanyFields,
  creatorId: string,
): Promise<CompanyView> {
  const collection = await getCompaniesCollection(fields.kind);
  const now = new Date();

  const document: CompanyDocument = {
    ...fields,
    kind: fields.kind,
    members: [{ userId: creatorId, role: "admin", joinedAt: now }],
    createdBy: creatorId,
    createdAt: now,
    updatedAt: now,
  };

  const result = await collection.insertOne(document);
  const companyId = result.insertedId.toString();

  /* The system records every company where a member is an admin or a member. */
  await addCompanyToStaff(creatorId, companyId);

  return toCompanyView({ ...document, _id: result.insertedId }, creatorId);
}

/** For people who do not work with this company yet. */
export const withoutContact = (company: CompanyView): CompanyView => ({ ...company, email: "", phone: "" });

export async function listCompaniesForUser(
  userId: string,
): Promise<CompanyView[]> {
  const [brands, agencies] = await Promise.all([
    getCompaniesCollection("brand"),
    getCompaniesCollection("agency"),
  ]);

  const [brandDocs, agencyDocs] = await Promise.all([
    brands.find({ "members.userId": userId }).sort({ createdAt: -1 }).toArray(),
    agencies.find({ "members.userId": userId }).sort({ createdAt: -1 }).toArray(),
  ]);

  return [...brandDocs, ...agencyDocs]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((document) => toCompanyView(document, userId));
}

/** Every brand or agency profile, newest first. Used by search and favourites. */
export async function listCompanies(kind: CompanyKind): Promise<CompanyView[]> {
  const collection = await getCompaniesCollection(kind);
  const documents = await collection.find({}).sort({ createdAt: -1 }).limit(1000).toArray();

  return documents.map((document) => toCompanyView(document));
}

/** Search both collections; the document carries its own kind. */
export async function findCompanyById(
  id: string,
): Promise<CompanyDocument | null> {
  if (!ObjectId.isValid(id)) {
    return null;
  }

  const [brands, agencies] = await Promise.all([
    getCompaniesCollection("brand"),
    getCompaniesCollection("agency"),
  ]);

  const brand = await brands.findOne({ _id: new ObjectId(id) });

  if (brand) {
    return brand;
  }

  return agencies.findOne({ _id: new ObjectId(id) });
}

export async function getCompanyDetail(
  id: string,
  viewerId: string,
): Promise<CompanyDetail | null> {
  const document = await findCompanyById(id);

  if (!document) {
    return null;
  }

  const users = await findUsersByIds(document.members.map((m) => m.userId));
  const usersById = new Map(users.map((user) => [user.id, user]));

  const members: CompanyMemberView[] = document.members.map((member) => {
    const user = usersById.get(member.userId);

    return {
      userId: member.userId,
      username: user?.username ?? "Former member",
      email: user?.email ?? "",
      avatarUrl: user?.avatarUrl ?? "",
      role: member.role,
      joinedAt: member.joinedAt.toISOString(),
    };
  });

  return {
    company: toCompanyView(document, viewerId),
    members,
  };
}

export async function updateCompany(
  id: string,
  fields: CompanyFields,
  viewerId: string,
): Promise<CompanyView | null> {
  if (!ObjectId.isValid(id)) {
    return null;
  }

  const existing = await findCompanyById(id);

  if (!existing) {
    return null;
  }

  const collection = await getCompaniesCollection(existing.kind);
  const rest: Partial<CompanyFields> = { ...fields };
  delete rest.kind;

  const document = await collection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { ...rest, updatedAt: new Date() } },
    { returnDocument: "after" },
  );

  if (document) {
    const media = (company: { logoUrl?: unknown; coverUrl?: unknown; productMedia?: unknown }) => [company.logoUrl, company.coverUrl, company.productMedia];
    releaseRemoved(media(existing), media(document));
  }

  return document ? toCompanyView(document, viewerId) : null;
}

export async function deleteCompany(id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) {
    return false;
  }

  const existing = await findCompanyById(id);

  if (!existing) {
    return false;
  }

  const collection = await getCompaniesCollection(existing.kind);
  const memberIds = existing.members.map((member) => member.userId);
  const result = await collection.deleteOne({ _id: new ObjectId(id) });

  if (result.deletedCount === 1) {
    await removeCompanyFromStaffForUsers(memberIds, id);
    releaseRemoved([existing.logoUrl, existing.coverUrl, existing.productMedia], null);
  }

  return result.deletedCount === 1;
}

/** The one agency an agency member belongs to, if any (members work for one agency only). */
export async function agencyOfUser(userId: string): Promise<CompanyDocument | null> {
  const collection = await getCompaniesCollection("agency");
  return collection.findOne({ "members.userId": userId });
}

/** True when the member already belongs to at least one brand. */
export async function isInAnyBrand(userId: string): Promise<boolean> {
  const collection = await getCompaniesCollection("brand");
  return (await collection.countDocuments({ "members.userId": userId }, { limit: 1 })) > 0;
}

export async function addCompanyMember(
  id: string,
  userId: string,
): Promise<"added" | "exists" | "missing" | "other-agency" | "other-brand"> {
  if (!ObjectId.isValid(id)) {
    return "missing";
  }

  const existing = await findCompanyById(id);

  if (!existing) {
    return "missing";
  }

  const collection = await getCompaniesCollection(existing.kind);

  if (existing.members.some((member) => member.userId === userId)) {
    return "exists";
  }

  /* An agency member works for exactly one agency. */
  if (existing.kind === "agency") {
    const current = await agencyOfUser(userId);
    if (current && String(current._id) !== id) return "other-agency";
  }

  /* A brand member belongs to exactly one brand. */
  if (existing.kind === "brand" && (await isInAnyBrand(userId))) return "other-brand";

  await collection.updateOne(
    { _id: new ObjectId(id) },
    {
      $push: {
        members: { userId, role: "member", joinedAt: new Date() },
      },
      $set: { updatedAt: new Date() },
    },
  );

  await addCompanyToStaff(userId, id);

  return "added";
}

export async function setCompanyMemberRole(
  id: string,
  userId: string,
  role: CompanyMemberRole,
): Promise<"updated" | "not-member" | "last-admin" | "missing"> {
  if (!ObjectId.isValid(id)) {
    return "missing";
  }

  const existing = await findCompanyById(id);

  if (!existing) {
    return "missing";
  }

  const member = existing.members.find((item) => item.userId === userId);

  if (!member) {
    return "not-member";
  }

  const adminCount = existing.members.filter(
    (item) => item.role === "admin",
  ).length;

  if (member.role === "admin" && role === "member" && adminCount <= 1) {
    return "last-admin";
  }

  const collection = await getCompaniesCollection(existing.kind);
  await collection.updateOne(
    { _id: new ObjectId(id), "members.userId": userId },
    {
      $set: { "members.$.role": role, updatedAt: new Date() },
    },
  );

  return "updated";
}

export async function removeCompanyMember(
  id: string,
  userId: string,
): Promise<"removed" | "not-member" | "last-admin" | "missing"> {
  if (!ObjectId.isValid(id)) {
    return "missing";
  }

  const existing = await findCompanyById(id);

  if (!existing) {
    return "missing";
  }

  const member = existing.members.find((item) => item.userId === userId);

  if (!member) {
    return "not-member";
  }

  const adminCount = existing.members.filter(
    (item) => item.role === "admin",
  ).length;

  if (member.role === "admin" && adminCount <= 1) {
    return "last-admin";
  }

  const collection = await getCompaniesCollection(existing.kind);
  await collection.updateOne(
    { _id: new ObjectId(id) },
    {
      $pull: { members: { userId } },
      $set: { updatedAt: new Date() },
    },
  );

  await removeCompanyFromStaff(userId, id);

  return "removed";
}

/** Agencies the member can link a creator profile to. */
export async function listAgencies(): Promise<{ id: string; name: string }[]> {
  const collection = await getCompaniesCollection("agency");
  const documents = await collection
    .find({}, { projection: { name: 1 } })
    .sort({ name: 1 })
    .limit(200)
    .toArray();

  return documents.map((document) => ({
    id: document._id ? document._id.toString() : "",
    name: document.name,
  }));
}

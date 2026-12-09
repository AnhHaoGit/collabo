import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { findUsersByIds } from "@/lib/db/users";
import type { CompanyKind, CompanyFields } from "@/lib/profile";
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
  industry: string;
  tagline: string;
  description: string;
  website: string;
  email: string;
  phone: string;
  address: string;
  logoUrl: string;
  members: CompanyMember[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};

const COMPANIES_COLLECTION = "companies";

let indexesReady: Promise<void> | undefined;

async function getCompaniesCollection(): Promise<Collection<CompanyDocument>> {
  const database = await getDatabase();
  const collection = database.collection<CompanyDocument>(COMPANIES_COLLECTION);

  if (!indexesReady) {
    indexesReady = (async () => {
      await collection.createIndex({ "members.userId": 1 });
      await collection.createIndex({ createdBy: 1 });
    })().catch((error) => {
      indexesReady = undefined;
      throw error;
    });
  }

  await indexesReady;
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
    industry: document.industry ?? "",
    tagline: document.tagline ?? "",
    description: document.description ?? "",
    website: document.website ?? "",
    email: document.email ?? "",
    phone: document.phone ?? "",
    address: document.address ?? "",
    logoUrl: document.logoUrl ?? "",
    createdAt: document.createdAt.toISOString(),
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
  const collection = await getCompaniesCollection();
  const now = new Date();

  const document: CompanyDocument = {
    ...fields,
    members: [{ userId: creatorId, role: "admin", joinedAt: now }],
    createdBy: creatorId,
    createdAt: now,
    updatedAt: now,
  };

  const result = await collection.insertOne(document);

  return toCompanyView({ ...document, _id: result.insertedId }, creatorId);
}

export async function listCompaniesForUser(
  userId: string,
): Promise<CompanyView[]> {
  const collection = await getCompaniesCollection();
  const documents = await collection
    .find({ "members.userId": userId })
    .sort({ createdAt: -1 })
    .toArray();

  return documents.map((document) => toCompanyView(document, userId));
}

export async function findCompanyById(
  id: string,
): Promise<CompanyDocument | null> {
  if (!ObjectId.isValid(id)) {
    return null;
  }

  const collection = await getCompaniesCollection();
  return collection.findOne({ _id: new ObjectId(id) });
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

  const collection = await getCompaniesCollection();
  const document = await collection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { ...fields, updatedAt: new Date() } },
    { returnDocument: "after" },
  );

  return document ? toCompanyView(document, viewerId) : null;
}

export async function deleteCompany(id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) {
    return false;
  }

  const collection = await getCompaniesCollection();
  const result = await collection.deleteOne({ _id: new ObjectId(id) });

  return result.deletedCount === 1;
}

export async function addCompanyMember(
  id: string,
  userId: string,
): Promise<"added" | "exists" | "missing"> {
  if (!ObjectId.isValid(id)) {
    return "missing";
  }

  const collection = await getCompaniesCollection();
  const document = await collection.findOne({ _id: new ObjectId(id) });

  if (!document) {
    return "missing";
  }

  if (document.members.some((member) => member.userId === userId)) {
    return "exists";
  }

  await collection.updateOne(
    { _id: new ObjectId(id) },
    {
      $push: {
        members: { userId, role: "member", joinedAt: new Date() },
      },
      $set: { updatedAt: new Date() },
    },
  );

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

  const collection = await getCompaniesCollection();
  const document = await collection.findOne({ _id: new ObjectId(id) });

  if (!document) {
    return "missing";
  }

  const member = document.members.find((item) => item.userId === userId);

  if (!member) {
    return "not-member";
  }

  const adminCount = document.members.filter(
    (item) => item.role === "admin",
  ).length;

  if (member.role === "admin" && role === "member" && adminCount <= 1) {
    return "last-admin";
  }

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

  const collection = await getCompaniesCollection();
  const document = await collection.findOne({ _id: new ObjectId(id) });

  if (!document) {
    return "missing";
  }

  const member = document.members.find((item) => item.userId === userId);

  if (!member) {
    return "not-member";
  }

  const adminCount = document.members.filter(
    (item) => item.role === "admin",
  ).length;

  if (member.role === "admin" && adminCount <= 1) {
    return "last-admin";
  }

  await collection.updateOne(
    { _id: new ObjectId(id) },
    {
      $pull: { members: { userId } },
      $set: { updatedAt: new Date() },
    },
  );

  return "removed";
}

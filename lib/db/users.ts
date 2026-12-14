import { parseSocialLink } from "@/lib/social-links";
import { ObjectId, type Collection, type UpdateFilter } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { releaseRemoved } from "@/lib/cloud-media";
import {
  createEmptyKol,
  createEmptyStaff,
  type KolFields,
  type ProfileFields,
  type ProfileUser,
  type StaffFields,
} from "@/lib/profile";
import type { UserRole } from "@/lib/validation";

export type UserProvider = "credentials" | "google";

export type UserDocument = {
  _id?: ObjectId;
  username: string;
  usernameLower: string;
  email: string;
  /** Missing until the member picks a side on /choose-role. */
  role?: UserRole;
  avatarUrl: string;
  provider: UserProvider;
  passwordHash?: string;
  /** When the member proved that the address is theirs, with a code or with Google. */
  emailVerifiedAt?: Date;
  /** Goes up to end every open session of the account. */
  sessionVersion?: number;
  /* Personal profile */
  bio?: string;
  headline?: string;
  location?: string;
  phone?: string;
  phoneCountry?: string;
  contactEmail?: string;
  website?: string;
  linkedinUrl?: string;
  status?: string;
  timezone?: string;
  lastLoginAt?: Date;
  /** The terms and privacy policy the member accepted, and when. */
  termsVersion?: string;
  termsAcceptedAt?: Date;
  /** Creator-only details. */
  kol?: KolFields;
  /** Brand or agency staff details. */
  staff?: StaffFields;
  createdAt: Date;
  updatedAt: Date;
};

export type PublicUser = {
  id: string;
  username: string;
  email: string;
  role?: UserRole;
  avatarUrl: string;
  provider: UserProvider;
  createdAt: string;
};

export type CreateUserInput = {
  username: string;
  email: string;
  role?: UserRole;
  avatarUrl?: string;
  passwordHash?: string;
  provider: UserProvider;
  termsVersion: string;
};

export class DuplicateUserError extends Error {
  field: "email" | "username";

  constructor(field: "email" | "username") {
    super(`A user with this ${field} already exists.`);
    this.name = "DuplicateUserError";
    this.field = field;
  }
}

const USERS_COLLECTION = "users";

let indexesReady: Promise<void> | undefined;

async function getUsersCollection(): Promise<Collection<UserDocument>> {
  const database = await getDatabase();
  const collection = database.collection<UserDocument>(USERS_COLLECTION);

  if (!indexesReady) {
    indexesReady = (async () => {
      await collection.createIndex({ email: 1 }, { unique: true });
      await collection.createIndex({ usernameLower: 1 }, { unique: true });
      await collection.createIndex({ role: 1 });
    })().catch((error) => {
      indexesReady = undefined;
      throw error;
    });
  }

  await indexesReady;
  return collection;
}

function toIso(value: Date | string | undefined): string {
  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === "string") {
    return value;
  }

  return "";
}

export function toPublicProfile(document: UserDocument): ProfileUser {
  return {
    ...toPublicUser(document),
    bio: document.bio ?? "",
    headline: document.headline ?? "",
    location: document.location ?? "",
    phone: document.phone ?? "",
    phoneCountry: document.phoneCountry ?? "VN",
    contactEmail: document.contactEmail ?? "",
    website: document.website ?? "",
    linkedinUrl: document.linkedinUrl ?? "",
    status: document.status ?? "active",
    timezone: document.timezone ?? "Asia/Ho_Chi_Minh",
    avatarUrl: document.avatarUrl ?? "",
    updatedAt: toIso(document.updatedAt),
    lastLoginAt: toIso(document.lastLoginAt),
    kol: document.kol ? { ...createEmptyKol(), ...document.kol } : undefined,
    staff: document.staff ? { ...createEmptyStaff(), ...document.staff } : undefined,
  };
}

export function toPublicUser(document: UserDocument): PublicUser {
  return {
    id: document._id ? document._id.toString() : "",
    username: document.username,
    email: document.email,
    role: document.role,
    avatarUrl: document.avatarUrl ?? "",
    provider: document.provider,
    createdAt: document.createdAt.toISOString(),
  };
}

export async function findUserByEmail(
  email: string,
): Promise<PublicUser | null> {
  const collection = await getUsersCollection();
  const document = await collection.findOne({ email: email.trim().toLowerCase() });
  return document ? toPublicUser(document) : null;
}

export async function findUserByUsername(
  username: string,
): Promise<PublicUser | null> {
  const collection = await getUsersCollection();
  const document = await collection.findOne({
    usernameLower: username.trim().toLowerCase(),
  });
  return document ? toPublicUser(document) : null;
}

export async function findUserById(id: string): Promise<PublicUser | null> {
  if (!ObjectId.isValid(id)) {
    return null;
  }

  const collection = await getUsersCollection();
  const document = await collection.findOne({ _id: new ObjectId(id) });
  return document ? toPublicUser(document) : null;
}

/** Only used by the credentials provider inside the auth route handler. */
export async function findUserCredentialsByEmail(email: string) {
  const collection = await getUsersCollection();
  return collection.findOne({ email: email.trim().toLowerCase() });
}

function isDuplicateKeyError(error: unknown): error is {
  code: number;
  keyPattern?: Record<string, unknown>;
} {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: number }).code === 11000
  );
}

export async function sessionVersionOf(id: string): Promise<number> {
  if (!ObjectId.isValid(id)) return 0;
  const document = await (await getUsersCollection()).findOne({ _id: new ObjectId(id) }, { projection: { sessionVersion: 1 } });
  return document?.sessionVersion ?? 0;
}

/**
 * The owner of the address signed in with Google. If nobody confirmed the address
 * before, the password is removed and every open session ends. True when that happened.
 */
export async function claimWithGoogle(id: string): Promise<boolean> {
  const result = await (await getUsersCollection()).updateOne(
    { _id: new ObjectId(id), provider: "credentials", emailVerifiedAt: { $exists: false } },
    { $set: { emailVerifiedAt: new Date() }, $unset: { passwordHash: "" }, $inc: { sessionVersion: 1 } },
  );
  return result.modifiedCount === 1;
}

/** Only for addresses the person has proved to own. */
export async function createUser(input: CreateUserInput): Promise<PublicUser> {
  const collection = await getUsersCollection();
  const now = new Date();

  const document: UserDocument = {
    username: input.username.trim(),
    usernameLower: input.username.trim().toLowerCase(),
    email: input.email.trim().toLowerCase(),
    avatarUrl: input.avatarUrl?.trim() ?? "",
    provider: input.provider,
    status: "active",
    timezone: "Asia/Ho_Chi_Minh",
    lastLoginAt: now,
    emailVerifiedAt: now,
    termsVersion: input.termsVersion,
    termsAcceptedAt: now,
    createdAt: now,
    updatedAt: now,
  };

  if (input.role) {
    document.role = input.role;
  }

  if (input.passwordHash) {
    document.passwordHash = input.passwordHash;
  }

  try {
    const result = await collection.insertOne(document);
    return toPublicUser({ ...document, _id: result.insertedId });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      const duplicatedField = error.keyPattern?.usernameLower
        ? "username"
        : "email";
      throw new DuplicateUserError(duplicatedField);
    }

    throw error;
  }
}

/** Every profile of the given roles. Used by search and favourites. */
export async function listProfiles(roles: UserRole[]): Promise<ProfileUser[]> {
  const collection = await getUsersCollection();
  const documents = await collection
    .find({ role: { $in: roles } })
    .sort({ updatedAt: -1 })
    .limit(1000)
    .toArray();

  return documents.map(toPublicProfile);
}

export async function findUserProfileById(
  id: string,
): Promise<ProfileUser | null> {
  if (!ObjectId.isValid(id)) {
    return null;
  }

  const collection = await getUsersCollection();
  const document = await collection.findOne({ _id: new ObjectId(id) });
  return document ? toPublicProfile(document) : null;
}

export async function updateUserProfile(
  id: string,
  fields: ProfileFields,
): Promise<ProfileUser | null> {
  if (!ObjectId.isValid(id)) {
    return null;
  }

  const collection = await getUsersCollection();
  const $set: Record<string, unknown> = {
    bio: fields.bio,
    headline: fields.headline,
    location: fields.location,
    phone: fields.phone,
    phoneCountry: fields.phoneCountry,
    contactEmail: fields.contactEmail,
    website: fields.website,
    linkedinUrl: fields.linkedinUrl,
    status: fields.status,
    timezone: fields.timezone,
    updatedAt: new Date(),
  };

  if (fields.avatarUrl) {
    $set.avatarUrl = fields.avatarUrl;
  }


  if (fields.staff) {
    /* companyIds is owned by the system, so a profile save never rewrites it. */
    $set["staff.coverUrl"] = fields.staff.coverUrl;
    $set["staff.jobs"] = fields.staff.jobs;
    $set["staff.workHistory"] = fields.staff.workHistory;
  }

  const previous = await collection.findOne({ _id: new ObjectId(id) }, { projection: { avatarUrl: 1, kol: 1, "staff.coverUrl": 1 } });

  if (fields.kol) {
    /* A save only changes links. Numbers already read from the same account stay. */
    const read = new Map((previous?.kol?.platforms ?? []).map((item) => [parseSocialLink(item.platform, item.url)?.key, item]));
    $set.kol = {
      ...fields.kol,
      platforms: fields.kol.platforms.map((item) => {
        const before = read.get(parseSocialLink(item.platform, item.url)?.key);
        return before ? { ...before, platform: item.platform, url: item.url } : item;
      }),
    };
  }

  const update = { $set } as UpdateFilter<UserDocument>;
  const document = await collection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    update,
    { returnDocument: "after" },
  );

  /* Photos and videos taken off the profile are deleted from the cloud too. */
  if (document && previous) releaseRemoved(previous, { avatarUrl: document.avatarUrl, kol: document.kol, cover: document.staff?.coverUrl });

  return document ? toPublicProfile(document) : null;
}

/** Add a brand or agency profile id to the member's system-owned list. */
export async function addCompanyToStaff(
  userId: string,
  companyId: string,
): Promise<void> {
  if (!ObjectId.isValid(userId) || !companyId) {
    return;
  }

  const collection = await getUsersCollection();
  await collection.updateOne(
    { _id: new ObjectId(userId), role: { $in: ["brand", "agency"] } },
    {
      $addToSet: { "staff.companyIds": companyId },
      $set: { updatedAt: new Date() },
    } as UpdateFilter<UserDocument>,
  );
}

/** Remove a brand or agency profile id from the member's list. */
export async function removeCompanyFromStaff(
  userId: string,
  companyId: string,
): Promise<void> {
  if (!ObjectId.isValid(userId) || !companyId) {
    return;
  }

  const collection = await getUsersCollection();
  await collection.updateOne(
    { _id: new ObjectId(userId) },
    {
      $pull: { "staff.companyIds": companyId },
      $set: { updatedAt: new Date() },
    } as UpdateFilter<UserDocument>,
  );
}

/** Remove a deleted company id from the list of every former member. */
export async function removeCompanyFromStaffForUsers(
  userIds: string[],
  companyId: string,
): Promise<void> {
  const objectIds = userIds
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  if (!objectIds.length || !companyId) {
    return;
  }

  const collection = await getUsersCollection();
  await collection.updateMany(
    { _id: { $in: objectIds } },
    {
      $pull: { "staff.companyIds": companyId },
      $set: { updatedAt: new Date() },
    } as UpdateFilter<UserDocument>,
  );
}

export async function touchLastLogin(id: string): Promise<void> {
  if (!ObjectId.isValid(id)) {
    return;
  }

  const collection = await getUsersCollection();
  const now = new Date();
  await collection.updateOne(
    { _id: new ObjectId(id) },
    { $set: { lastLoginAt: now, updatedAt: now } },
  );
}

export async function findUsersByIds(ids: string[]): Promise<PublicUser[]> {
  const objectIds = ids
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  if (!objectIds.length) {
    return [];
  }

  const collection = await getUsersCollection();
  const documents = await collection
    .find({ _id: { $in: objectIds } })
    .toArray();

  return documents.map(toPublicUser);
}

export async function updateUserRole(
  email: string,
  role: UserRole,
): Promise<PublicUser | null> {
  const collection = await getUsersCollection();
  const document = await collection.findOneAndUpdate(
    { email: email.trim().toLowerCase() },
    { $set: { role, updatedAt: new Date() } },
    { returnDocument: "after" },
  );

  return document ? toPublicUser(document) : null;
}

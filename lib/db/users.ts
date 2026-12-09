import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import type { KolFields, ProfileFields, ProfileUser } from "@/lib/profile";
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
  /** Profile fields, all optional until the member fills them in. */
  displayName?: string;
  headline?: string;
  bio?: string;
  location?: string;
  phone?: string;
  contactEmail?: string;
  website?: string;
  companyName?: string;
  companyRole?: string;
  /** Creator-only details, saved for KOL accounts. */
  kol?: KolFields;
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

export function toPublicProfile(document: UserDocument): ProfileUser {
  return {
    ...toPublicUser(document),
    displayName: document.displayName ?? "",
    headline: document.headline ?? "",
    bio: document.bio ?? "",
    location: document.location ?? "",
    phone: document.phone ?? "",
    contactEmail: document.contactEmail ?? "",
    website: document.website ?? "",
    companyName: document.companyName ?? "",
    companyRole: document.companyRole ?? "",
    avatarUrl: document.avatarUrl ?? "",
    kol: document.kol,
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

export async function createUser(input: CreateUserInput): Promise<PublicUser> {
  const collection = await getUsersCollection();
  const now = new Date();

  const document: UserDocument = {
    username: input.username.trim(),
    usernameLower: input.username.trim().toLowerCase(),
    email: input.email.trim().toLowerCase(),
    avatarUrl: input.avatarUrl?.trim() ?? "",
    provider: input.provider,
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
  const $set: Partial<UserDocument> = {
    displayName: fields.displayName,
    headline: fields.headline,
    bio: fields.bio,
    location: fields.location,
    phone: fields.phone,
    contactEmail: fields.contactEmail,
    website: fields.website,
    companyName: fields.companyName,
    companyRole: fields.companyRole,
    updatedAt: new Date(),
  };

  if (fields.avatarUrl) {
    $set.avatarUrl = fields.avatarUrl;
  }

  if (fields.kol) {
    $set.kol = fields.kol;
  }

  const document = await collection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set },
    { returnDocument: "after" },
  );

  return document ? toPublicProfile(document) : null;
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

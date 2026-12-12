import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { addCompanyMember, agencyOfUser, findCompanyById, isCompanyAdmin, isInAnyBrand, type CompanyDocument } from "@/lib/db/companies";
import { findUsersByIds } from "@/lib/db/users";
import { appUrl, notifyDirect } from "@/lib/db/notify";
import { COMPANY_INVITE_MESSAGE_MAX, type CompanyInviteStatus, type CompanyInviteView } from "@/lib/company-types";
import type { CompanyKind } from "@/lib/profile";

/** An admin asks someone to join a brand or agency. Nobody is in the team until they accept. */
type CompanyInviteDocument = {
  _id?: ObjectId;
  companyId: string;
  kind: CompanyKind;
  inviteeId: string;
  invitedBy: string;
  message: string;
  status: CompanyInviteStatus;
  createdAt: Date;
  respondedAt: Date | null;
};

type Actor = { id: string; username: string };
export type CompanyInviteResult = { ok: true } | { ok: false; error: string; status: number };
const fail = (error: string, status: number): CompanyInviteResult => ({ ok: false, error, status });

let ready: Promise<void> | undefined;

async function invites(): Promise<Collection<CompanyInviteDocument>> {
  const collection = (await getDatabase()).collection<CompanyInviteDocument>("company_invites");
  ready ??= (async () => {
    await collection.createIndex({ companyId: 1, status: 1, createdAt: -1 });
    await collection.createIndex({ inviteeId: 1, status: 1, createdAt: -1 });
    /* One waiting invitation per person and company. */
    await collection.createIndex({ companyId: 1, inviteeId: 1 }, { unique: true, partialFilterExpression: { status: "pending" } });
  })().catch((error) => {
    ready = undefined;
    throw error;
  });
  await ready;
  return collection;
}

/** Why this person cannot be in this team right now, or "" when they can. */
async function blocked(company: CompanyDocument, userId: string): Promise<"" | "member" | "other-agency" | "other-brand"> {
  if (company.members.some((member) => member.userId === userId)) return "member";
  if (company.kind === "agency") return (await agencyOfUser(userId)) ? "other-agency" : "";
  return (await isInAnyBrand(userId)) ? "other-brand" : "";
}

async function toViews(rows: CompanyInviteDocument[]): Promise<CompanyInviteView[]> {
  const users = await findUsersByIds([...new Set(rows.flatMap((row) => [row.inviteeId, row.invitedBy]))]);
  const userById = new Map(users.map((user) => [user.id, user]));
  const companies = await Promise.all([...new Set(rows.map((row) => row.companyId))].map(findCompanyById));
  const companyById = new Map(companies.flatMap((company) => (company ? [[String(company._id), company] as const] : [])));
  const person = (id: string) => ({ id, username: userById.get(id)?.username ?? "Former member", avatarUrl: userById.get(id)?.avatarUrl ?? "" });

  return rows.flatMap((row) => {
    const company = companyById.get(row.companyId);
    if (!company) return [];
    return [{
      id: String(row._id),
      company: {
        id: row.companyId,
        name: company.name,
        kind: company.kind,
        logoUrl: company.logoUrl ?? "",
        tagline: company.tagline ?? "",
        description: (company.description ?? "").slice(0, 300),
        industries: company.industries ?? [],
        services: company.services ?? [],
        website: company.website ?? "",
        address: company.address ?? "",
        foundedYear: company.foundedYear ?? null,
        memberCount: company.members.length,
      },
      invitee: person(row.inviteeId),
      invitedBy: person(row.invitedBy),
      message: row.message,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      respondedAt: row.respondedAt?.toISOString() ?? "",
    }];
  });
}

export async function sendCompanyInvite(company: CompanyDocument, actor: Actor, inviteeId: string, message: string): Promise<CompanyInviteResult> {
  if (!isCompanyAdmin(company, actor.id)) return fail("Only company admins can invite team members.", 403);
  if (message.length > COMPANY_INVITE_MESSAGE_MAX) return fail(`Keep the note under ${COMPANY_INVITE_MESSAGE_MAX} characters.`, 422);

  const companyId = String(company._id);
  const block = await blocked(company, inviteeId);
  if (block === "member") return fail("That member is already in this company.", 409);
  if (block === "other-agency") return fail("That member already works for another agency. People can belong to one agency only.", 409);
  if (block === "other-brand") return fail("That member already belongs to another brand. People can belong to one brand only.", 409);

  const asked = await (await getDatabase()).collection("company_join_requests").findOne({ companyId, userId: inviteeId, status: "pending" });
  if (asked) return fail("This person already asked to join. Answer their request below.", 409);

  try {
    await (await invites()).insertOne({ companyId, kind: company.kind, inviteeId, invitedBy: actor.id, message, status: "pending", createdAt: new Date(), respondedAt: null });
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    return fail("Already invited. Waiting for their answer.", 409);
  }

  await notifyDirect(
    actor.id,
    inviteeId,
    `📩 You're invited to join the team of ${company.name}.${message ? ` “${message}”` : ""} See the profile, then accept or decline: ${appUrl(`/app/companies/${companyId}`)}`,
  );
  return { ok: true };
}

export async function listCompanyInvites(companyId: string): Promise<CompanyInviteView[]> {
  return toViews(await (await invites()).find({ companyId }).sort({ createdAt: -1 }).limit(100).toArray());
}

/** Invitations waiting for this member, newest first. */
export async function myCompanyInvites(userId: string): Promise<CompanyInviteView[]> {
  return toViews(await (await invites()).find({ inviteeId: userId, status: "pending" }).sort({ createdAt: -1 }).limit(50).toArray());
}

export async function hasCompanyInvite(companyId: string, userId: string): Promise<boolean> {
  return Boolean(await (await invites()).findOne({ companyId, inviteeId: userId, status: "pending" }));
}

export async function cancelCompanyInvite(companyId: string, inviteId: string): Promise<boolean> {
  if (!ObjectId.isValid(inviteId)) return false;
  const result = await (await invites()).updateOne(
    { _id: new ObjectId(inviteId), companyId, status: "pending" },
    { $set: { status: "cancelled", respondedAt: new Date() } },
  );
  return result.modifiedCount === 1;
}

/** The company profile was deleted: its invitations close. */
export async function closeCompanyInvites(companyId: string): Promise<void> {
  await (await invites()).updateMany({ companyId, status: "pending" }, { $set: { status: "expired", respondedAt: new Date() } });
}

/** People belong to one brand and one agency, so joining one closes the other invitations of that kind. */
export async function closeOtherInvites(userId: string, kind: CompanyKind): Promise<void> {
  await (await invites()).updateMany({ inviteeId: userId, kind, status: "pending" }, { $set: { status: "expired", respondedAt: new Date() } });
}

export async function respondToCompanyInvite(company: CompanyDocument, viewer: Actor, accept: boolean): Promise<CompanyInviteResult> {
  const collection = await invites();
  const companyId = String(company._id);
  const now = new Date();

  if (accept) {
    const block = await blocked(company, viewer.id);
    if (block === "other-agency") return fail("You already work for an agency. Leave it first, then accept this invitation.", 409);
    if (block === "other-brand") return fail("You already belong to a brand. Leave it first, then accept this invitation.", 409);
  }

  /* Taking the invitation first means a double click or a cancel can't be answered twice. */
  const invite = await collection.findOneAndUpdate(
    { companyId, inviteeId: viewer.id, status: "pending" },
    { $set: { status: accept ? "accepted" : "declined", respondedAt: now } },
  );
  if (!invite) return fail("This invitation is no longer open.", 404);

  if (!accept) {
    await notifyDirect(viewer.id, invite.invitedBy, `I can't join the team of ${company.name} this time. Thanks for the invitation.`);
    return { ok: true };
  }

  const added = await addCompanyMember(companyId, viewer.id);
  if (added !== "added" && added !== "exists") {
    await collection.updateOne({ _id: invite._id }, { $set: { status: "expired" } });
    return fail("You can't join this team any more, so the invitation closed.", 409);
  }

  await closeOtherInvites(viewer.id, company.kind);
  if (company.kind === "brand") {
    await (await getDatabase()).collection("company_join_requests").updateMany(
      { userId: viewer.id, status: "pending" },
      { $set: { status: "expired", reason: `Joined ${company.name}.`, decidedAt: now } },
    );
  }
  await notifyDirect(viewer.id, invite.invitedBy, `✅ I accepted your invitation and joined the team of ${company.name}.`);
  return { ok: true };
}

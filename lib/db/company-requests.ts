import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { addCompanyMember, findCompanyById, isCompanyAdmin, isInAnyBrand, type CompanyDocument } from "@/lib/db/companies";
import { closeOtherInvites, hasCompanyInvite } from "@/lib/db/company-invites";
import { findUserProfileById, findUsersByIds } from "@/lib/db/users";
import { appUrl, notifyDirect } from "@/lib/db/notify";
import {
  JOIN_LIMITS,
  joinRequestIssues,
  type JoinRequestInput,
  type JoinRequestView,
  type JoinState,
  type JoinStatus,
} from "@/lib/join-types";

type JoinRequestDocument = {
  _id?: ObjectId;
  companyId: string;
  userId: string;
  position: string;
  department: string;
  message: string;
  workEmail: string;
  linkedinUrl: string;
  status: JoinStatus;
  reason: string;
  decidedBy: string | null;
  decidedAt: Date | null;
  createdAt: Date;
};

let ready: Promise<void> | undefined;

async function requests(): Promise<Collection<JoinRequestDocument>> {
  const collection = (await getDatabase()).collection<JoinRequestDocument>("company_join_requests");
  if (!ready) {
    ready = (async () => {
      await collection.createIndex({ companyId: 1, status: 1, createdAt: -1 });
      await collection.createIndex({ userId: 1, createdAt: -1 });
      /* One waiting request per person and company. */
      await collection.createIndex(
        { companyId: 1, userId: 1 },
        { unique: true, partialFilterExpression: { status: "pending" } },
      );
    })().catch((error) => {
      ready = undefined;
      throw error;
    });
  }
  await ready;
  return collection;
}

const iso = (value: Date | null | undefined) => (value ? value.toISOString() : "");

/** Only brands take join requests, and only from brand accounts not in any brand yet. */
export async function joinState(company: CompanyDocument, viewer: { id: string; role?: string }): Promise<JoinState> {
  const collection = await requests();
  const latest = await collection.findOne(
    { companyId: String(company._id), userId: viewer.id },
    { sort: { createdAt: -1 } },
  );
  const request = latest
    ? { id: String(latest._id), status: latest.status, reason: latest.reason, createdAt: iso(latest.createdAt) }
    : null;
  const block = (blockedReason: string): JoinState => ({ canRequest: false, blockedReason, request });

  if (company.kind !== "brand") return block("Agencies invite their team themselves.");
  if (company.members.some((member) => member.userId === viewer.id)) return block("You are already in this brand.");
  if (viewer.role !== "brand") return block("Only brand accounts can join a brand.");
  if (request?.status === "pending") return block("Your request is waiting for an admin.");
  if (await isInAnyBrand(viewer.id)) return block("You already belong to a brand.");
  if (await hasCompanyInvite(String(company._id), viewer.id)) return block("This brand already invited you. Accept or decline the invitation.");
  return { canRequest: true, blockedReason: "", request };
}

export async function sendJoinRequest(
  company: CompanyDocument,
  viewer: { id: string; username: string; role?: string },
  input: JoinRequestInput,
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const state = await joinState(company, viewer);
  if (!state.canRequest) return { ok: false, error: state.blockedReason, status: 403 };

  const issues = joinRequestIssues(input);
  const first = Object.values(issues)[0];
  if (first) return { ok: false, error: first, status: 422 };

  const collection = await requests();
  try {
    await collection.insertOne({
      companyId: String(company._id),
      userId: viewer.id,
      position: input.position.trim().slice(0, JOIN_LIMITS.position),
      department: input.department.slice(0, 60),
      message: input.message.trim().slice(0, JOIN_LIMITS.message),
      workEmail: input.workEmail.trim().slice(0, 200),
      linkedinUrl: input.linkedinUrl.trim().slice(0, JOIN_LIMITS.link),
      status: "pending",
      reason: "",
      decidedBy: null,
      decidedAt: null,
      createdAt: new Date(),
    });
  } catch {
    return { ok: false, error: "Your request is already waiting for an admin.", status: 409 };
  }

  /* Tell every admin in chat so the request doesn't sit unseen. */
  const link = appUrl(`/app/companies/${String(company._id)}/team#requests`);
  await Promise.all(
    company.members
      .filter((member) => member.role === "admin")
      .map((admin) =>
        notifyDirect(
          viewer.id,
          admin.userId,
          `👋 I asked to join ${company.name} as ${input.position.trim()}. Review my request: ${link}`,
        ),
      ),
  );
  return { ok: true };
}

export async function withdrawJoinRequest(company: CompanyDocument, userId: string): Promise<boolean> {
  const result = await (await requests()).updateOne(
    { companyId: String(company._id), userId, status: "pending" },
    { $set: { status: "withdrawn", decidedAt: new Date(), decidedBy: userId } },
  );
  return result.modifiedCount === 1;
}

async function toViews(rows: JoinRequestDocument[]): Promise<JoinRequestView[]> {
  const users = await findUsersByIds([...new Set(rows.map((row) => row.userId))]);
  const byId = new Map(users.map((user) => [user.id, user]));
  return rows.map((row) => {
    const user = byId.get(row.userId);
    return {
      id: String(row._id),
      companyId: row.companyId,
      applicant: {
        id: row.userId,
        username: user?.username ?? "Former member",
        avatarUrl: user?.avatarUrl ?? "",
        role: user?.role ?? "",
        headline: "",
      },
      position: row.position,
      department: row.department,
      message: row.message,
      workEmail: row.workEmail,
      linkedinUrl: row.linkedinUrl,
      status: row.status,
      reason: row.reason,
      createdAt: iso(row.createdAt),
      decidedAt: iso(row.decidedAt),
      decidedBy: row.decidedBy ?? "",
    };
  });
}

export async function listJoinRequests(company: CompanyDocument, status: JoinStatus | "all"): Promise<JoinRequestView[]> {
  const rows = await (await requests())
    .find({ companyId: String(company._id), ...(status === "all" ? {} : { status }) })
    .sort({ createdAt: -1 })
    .limit(200)
    .toArray();
  return toViews(rows);
}

export async function countPendingJoinRequests(companyId: string): Promise<number> {
  return (await requests()).countDocuments({ companyId, status: "pending" });
}

export async function getJoinRequest(company: CompanyDocument, requestId: string) {
  if (!ObjectId.isValid(requestId)) return null;
  const row = await (await requests()).findOne({ _id: new ObjectId(requestId), companyId: String(company._id) });
  if (!row) return null;
  const [view] = await toViews([row]);
  const profile = await findUserProfileById(row.userId);
  return { request: view, profile: profile ? { ...profile, email: "", lastLoginAt: "", contactEmail: "", phone: "" } : null };
}

export type JoinDecision = "ok" | "missing" | "decided" | "forbidden" | "taken";

export async function decideJoinRequest(
  company: CompanyDocument,
  actor: { id: string; username: string },
  requestId: string,
  approve: boolean,
  reason: string,
): Promise<JoinDecision> {
  if (!isCompanyAdmin(company, actor.id)) return "forbidden";
  if (!ObjectId.isValid(requestId)) return "missing";
  const collection = await requests();
  const row = await collection.findOne({ _id: new ObjectId(requestId), companyId: String(company._id) });
  if (!row) return "missing";
  if (row.status !== "pending") return "decided";
  const now = new Date();

  if (!approve) {
    await collection.updateOne(
      { _id: row._id },
      { $set: { status: "rejected", reason: reason.trim().slice(0, JOIN_LIMITS.reason), decidedBy: actor.id, decidedAt: now } },
    );
    await notifyDirect(
      actor.id,
      row.userId,
      `Your request to join ${company.name} was declined.${reason.trim() ? ` Reason: ${reason.trim().slice(0, JOIN_LIMITS.reason)}` : ""}`,
    );
    return "ok";
  }

  /* They may have joined another brand meanwhile. */
  if (await isInAnyBrand(row.userId)) {
    await collection.updateOne(
      { _id: row._id },
      { $set: { status: "expired", reason: "They joined another brand first.", decidedAt: now, decidedBy: actor.id } },
    );
    return "taken";
  }

  const added = await addCompanyMember(String(company._id), row.userId);
  if (added === "missing") return "missing";
  if (added === "other-brand") return "taken";

  await collection.updateOne({ _id: row._id }, { $set: { status: "approved", reason: "", decidedBy: actor.id, decidedAt: now } });
  /* Their other waiting brand requests and invitations no longer apply. */
  await closeOtherInvites(row.userId, "brand");
  await collection.updateMany(
    { userId: row.userId, status: "pending", _id: { $ne: row._id } },
    { $set: { status: "expired", reason: `Joined ${company.name}.`, decidedAt: now } },
  );
  await notifyDirect(
    actor.id,
    row.userId,
    `🎉 Welcome to ${company.name}! Your request was approved. ${appUrl(`/app/companies/${String(company._id)}`)}`,
  );
  return "ok";
}

export { findCompanyById };

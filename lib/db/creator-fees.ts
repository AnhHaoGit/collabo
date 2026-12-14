import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { findCompanyById } from "@/lib/db/companies";
import { peopleMap } from "@/lib/db/documents";
import { billNumber, billing, companyKey, type AccountKey } from "@/lib/db/plans";
import { logAction, type Result, type Space } from "@/lib/db/workspace";
import type { CreatorFeeStatus, CreatorFees } from "@/lib/billing-types";
import { moneyText } from "@/lib/money";
import { CREATOR_FEE, FREE_CREATORS, MAX_UNPAID_CREATORS, PLAN_CURRENCY } from "@/lib/plans";

/* What a brand pays Collabo for each KOL/KOC who joins a campaign. Invitations and
   applications cost nothing. Someone who leaves and comes back is never charged again. */

type FeeDocument = {
  /** "<campaign>:<creator>" */
  _id: string;
  campaignId: string;
  creatorId: string;
  accountKey: AccountKey;
  /** 1 for the first creator who ever joined. Leaving does not free a place. */
  place: number;
  amount: number;
  status: CreatorFeeStatus;
  joinedAt: Date;
  billId: string;
  paidAt: Date | null;
};

type Member = { userId: string; origin: string; joinedAt: Date };

let indexes: Promise<unknown> | undefined;

async function fees(): Promise<Collection<FeeDocument>> {
  const collection = (await getDatabase()).collection<FeeDocument>("campaign_creator_fees");
  indexes ??= Promise.all([collection.createIndex({ campaignId: 1, place: 1 }, { unique: true }), collection.createIndex({ accountKey: 1, status: 1 })]).catch((error) => {
    indexes = undefined;
    throw error;
  });
  await indexes;
  return collection;
}

/** Writes down every creator of the campaign who is not on the list yet, then returns the list. */
export async function syncCreatorFees(campaignId: string): Promise<FeeDocument[]> {
  const collection = await fees();
  const campaign = await (await getDatabase()).collection<{ brandId: string; members: Member[] }>("campaigns").findOne({ _id: new ObjectId(campaignId) }, { projection: { brandId: 1, members: 1 } });
  const read = () => collection.find({ campaignId }).sort({ place: 1 }).toArray();
  let rows = await read();
  const creators = (campaign?.members ?? []).filter((member) => member.origin === "kol").sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime());
  for (const member of creators) {
    /* Two creators can join at the same moment. Each place is given once, so one of them tries again. */
    while (!rows.some((row) => row.creatorId === member.userId)) {
      const place = (rows.at(-1)?.place ?? 0) + 1;
      const free = place <= FREE_CREATORS;
      try {
        await collection.insertOne({
          _id: `${campaignId}:${member.userId}`, campaignId, creatorId: member.userId, accountKey: companyKey(campaign!.brandId), place,
          amount: free ? 0 : CREATOR_FEE, status: free ? "free" : "owed", joinedAt: member.joinedAt, billId: "", paidAt: null,
        });
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;
      }
      rows = await read();
    }
  }
  return rows;
}

/** Why the campaign can't invite or approve anyone now, or nothing when it can. */
export async function creatorFeeBlock(campaignId: string): Promise<string> {
  const owed = (await syncCreatorFees(campaignId)).filter((row) => row.status === "owed").length;
  return owed < MAX_UNPAID_CREATORS ? "" : `This campaign owes Collabo for ${owed} creators. A Campaign Lead has to pay in the Collabo fees tab before anyone else can be invited or approved.`;
}

export async function owedCreators(campaignId: string): Promise<number> {
  return (await syncCreatorFees(campaignId)).filter((row) => row.status === "owed").length;
}

export async function brandOwes(companyId: string): Promise<boolean> {
  return Boolean(await (await fees()).findOne({ accountKey: companyKey(companyId), status: "owed" }));
}

const DENIED = { ok: false as const, error: "Only the brand team of this campaign can see its Collabo fees.", status: 403 };

export async function listCreatorFees(space: Space): Promise<Result<CreatorFees>> {
  if (space.me.origin !== "brand") return DENIED;
  const rows = await syncCreatorFees(space.id);
  const [people, bills] = await Promise.all([
    peopleMap(rows.map((row) => row.creatorId)),
    (await billing()).bills.find({ campaignId: space.id, kind: "creators" }).sort({ createdAt: -1 }).limit(200).toArray(),
  ]);
  const inside = new Set(space.campaign.members.map((member) => member.userId));
  return {
    ok: true,
    value: {
      fee: CREATOR_FEE, currency: PLAN_CURRENCY, free: FREE_CREATORS, limit: MAX_UNPAID_CREATORS, canPay: space.lead,
      items: rows.map((row) => ({ creatorId: row.creatorId, creator: people.get(row.creatorId) ?? null, place: row.place, amount: row.amount, status: row.status, joinedAt: row.joinedAt.toISOString(), left: !inside.has(row.creatorId), billId: row.billId })),
      invoices: bills.map((bill) => ({ id: String(bill._id), number: bill.number, creators: bill.lines.length, amount: bill.amount, currency: bill.currency, paidAt: bill.paidAt?.toISOString() ?? "" })),
    },
  };
}

/**
 * { creatorIds }: pays for these creators and makes one invoice. Payments are in test
 * mode, so this always works and moves no money.
 */
export async function payCreatorFees(space: Space, input: Record<string, unknown>): Promise<Result<{ billId: string }>> {
  if (!space.lead) return { ok: false, error: "Campaign Leads pay the Collabo fees.", status: 403 };
  const wanted = Array.isArray(input.creatorIds) ? input.creatorIds.filter((id): id is string => typeof id === "string").slice(0, 1000) : [];
  if (!wanted.length) return { ok: false, error: "Pick at least one creator to pay for.", status: 422 };
  await syncCreatorFees(space.id);

  const collection = await fees();
  const _id = new ObjectId();
  const billId = String(_id);
  const now = new Date();
  /* Claimed first, so two people who pay at the same time never pay twice for one creator. */
  await collection.updateMany({ campaignId: space.id, creatorId: { $in: wanted }, status: "owed" }, { $set: { status: "paid", billId, paidAt: now } });
  const rows = await collection.find({ campaignId: space.id, billId }).sort({ place: 1 }).toArray();
  if (!rows.length) return { ok: false, error: "These creators are paid for already.", status: 409 };

  const amount = rows.reduce((sum, row) => sum + row.amount, 0);
  try {
    const [people, brand] = await Promise.all([peopleMap(rows.map((row) => row.creatorId)), findCompanyById(space.campaign.brandId)]);
    await (await billing()).bills.insertOne({
      _id, number: billNumber(), kind: "creators", accountKey: companyKey(space.campaign.brandId), accountName: brand?.name ?? space.campaign.brandSnapshot.name,
      title: `Creator fee for ${rows.length} creator${rows.length === 1 ? "" : "s"}`,
      lines: rows.map((row) => ({ label: people.get(row.creatorId)?.username ?? "Former member", amount: row.amount, note: `Creator no. ${row.place}, joined ${row.joinedAt.toISOString().slice(0, 10)}` })),
      amount, currency: PLAN_CURRENCY, status: "paid", provider: "test", createdBy: space.viewer.id, createdAt: now, paidAt: now,
      campaignId: space.id, campaignName: space.campaign.fields.overview.name || "Untitled campaign",
    });
  } catch (error) {
    /* Without an invoice nothing counts as paid. */
    await collection.updateMany({ campaignId: space.id, billId }, { $set: { status: "owed", billId: "", paidAt: null } });
    throw error;
  }
  await logAction(space, "payment", `paid Collabo ${moneyText(amount, PLAN_CURRENCY)} for ${rows.length} creator${rows.length === 1 ? "" : "s"}`, "fees");
  return { ok: true, value: { billId } };
}

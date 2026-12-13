import { createHash, randomBytes } from "node:crypto";
import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { listCompaniesForUser } from "@/lib/db/companies";
import type { BillLine, BillStatus, PaymentKind, PayoutRelease, PayoutStatus, Provider } from "@/lib/billing-types";
import { FREE, INTERVAL_LABEL, PLAN_CURRENCY, PRICES, PRO, addInterval, type AccountKind, type Interval } from "@/lib/plans";
import { chargeSaved, stripeReady } from "@/lib/stripe";

/* Who has Pro, and what people without it may do. Payments themselves live in billing.ts. */

/** "company:<id>" or "user:<id>". */
export type AccountKey = string;
export const companyKey = (id: string): AccountKey => `company:${id}`;
export const userKey = (id: string): AccountKey => `user:${id}`;

export type AccountDocument = {
  _id: AccountKey;
  kind: AccountKind;
  interval: Interval;
  nextInterval: Interval | null;
  since: Date;
  endsAt: Date;
  renews: boolean;
  /** When the card was declined at a renewal. */
  failedAt: Date | null;
  /** Creators: shown in the Spotlight of the search page. */
  spotlight: boolean;
  provider: Provider;
  stripe: { customer: string; card: string } | null;
};

export type BillDocument = {
  _id: ObjectId;
  number: string;
  kind: PaymentKind;
  accountKey: AccountKey;
  accountName: string;
  title: string;
  lines: BillLine[];
  amount: number;
  currency: string;
  status: BillStatus;
  provider: Provider;
  stripeSession?: string;
  stripeIntent?: string;
  createdBy: string;
  createdAt: Date;
  paidAt: Date | null;
  dueAt: Date | null;
  campaignId?: string;
  campaignName?: string;
  plan?: { kind: AccountKind; interval: Interval };
  payout?: { payeeId: string; payeeKey: AccountKey; amount: number; fee: number; note: string; release: PayoutRelease };
  /** Commission: who got the money outside Collabo. */
  payeeKey?: AccountKey;
  /** The same event never makes two bills. */
  once?: string;
  /** Checkouts nobody finishes are deleted by the database. */
  expiresAt?: Date;
};

export type PayoutDocument = {
  _id: ObjectId;
  billId: string;
  campaignId: string;
  campaignName: string;
  payerId: string;
  payerKey: AccountKey;
  payeeId: string;
  payeeKey: AccountKey;
  amount: number;
  fee: number;
  currency: string;
  note: string;
  release: PayoutRelease;
  status: PayoutStatus;
  heldAt: Date;
  closedAt: Date | null;
  closedBy: string;
  /** The approved content that released it. */
  contentId?: string;
};

type UsageDocument = { _id: string; keys: string[]; last: { text: string; at: Date }; at: Date };

let indexes: Promise<unknown> | undefined;

export async function billing(): Promise<{ accounts: Collection<AccountDocument>; bills: Collection<BillDocument>; payouts: Collection<PayoutDocument>; usage: Collection<UsageDocument> }> {
  const db = await getDatabase();
  const accounts = db.collection<AccountDocument>("billing_accounts");
  const bills = db.collection<BillDocument>("billing_bills");
  const payouts = db.collection<PayoutDocument>("campaign_payouts");
  const usage = db.collection<UsageDocument>("ai_search_usage");
  indexes ??= Promise.all([
    accounts.createIndex({ kind: 1, endsAt: 1 }),
    bills.createIndex({ accountKey: 1, createdAt: -1 }),
    bills.createIndex({ campaignId: 1 }, { sparse: true }),
    bills.createIndex({ once: 1 }, { unique: true, sparse: true }),
    bills.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    payouts.createIndex({ billId: 1 }, { unique: true }),
    payouts.createIndex({ campaignId: 1, heldAt: -1 }),
    payouts.createIndex({ payeeId: 1, heldAt: -1 }),
    payouts.createIndex({ payerKey: 1, heldAt: -1 }),
    usage.createIndex({ at: 1 }, { expireAfterSeconds: 70 * 86_400 }),
  ]).catch((error) => {
    indexes = undefined;
    throw error;
  });
  await indexes;
  return { accounts, bills, payouts, usage };
}

export const billNumber = () => `CB-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
export const planTitle = (interval: Interval) => `Collabo Pro, ${INTERVAL_LABEL[interval].toLowerCase()}`;

/* ------------------------------------------------------------------ */
/* Plans                                                               */
/* ------------------------------------------------------------------ */

const active = (account: AccountDocument | null) => Boolean(account && account.endsAt > new Date());

async function nameOfAccount(key: AccountKey): Promise<string> {
  const last = await (await billing()).bills.findOne({ accountKey: key }, { sort: { createdAt: -1 }, projection: { accountName: 1 } });
  return last?.accountName ?? "";
}

/** Renews a plan whose time is up. After a long gap the new period starts today, so nobody pays for days without Pro. */
async function renew(account: AccountDocument): Promise<AccountDocument> {
  const now = new Date();
  if (account.endsAt > now || !account.renews || account.failedAt) return account;
  const { accounts, bills } = await billing();
  const interval = account.nextInterval ?? account.interval;
  const amount = PRICES[account.kind][interval];
  const once = `renew:${account._id}:${account.endsAt.toISOString()}`;

  let paid = true;
  let intent = "";
  if (account.provider === "stripe") {
    /* Without the key nothing can be charged. The plan waits, unrenewed. */
    if (!stripeReady() || !account.stripe) return account;
    try {
      ({ paid, intent } = await chargeSaved({ ...account.stripe, amount, currency: PLAN_CURRENCY, once }));
    } catch (error) {
      console.error("[billing] could not renew", error instanceof Error ? error.message : error);
      return account;
    }
  }

  const from = now.getTime() - account.endsAt.getTime() > 3 * 86_400_000 ? now : account.endsAt;
  const change = paid ? { interval, nextInterval: null, endsAt: addInterval(from, interval) } : { failedAt: now };
  const saved = await accounts.findOneAndUpdate({ _id: account._id, endsAt: account.endsAt, failedAt: null }, { $set: change }, { returnDocument: "after" });
  /* Someone else renewed it at the same moment. */
  if (!saved) return (await accounts.findOne({ _id: account._id })) ?? account;
  const title = planTitle(interval);
  await bills
    .insertOne({
      _id: new ObjectId(), number: billNumber(), kind: "plan", accountKey: account._id, accountName: await nameOfAccount(account._id), title: `${title} (renewal)`,
      lines: [{ label: title, amount }], amount, currency: PLAN_CURRENCY, status: paid ? "paid" : "failed", provider: account.provider,
      ...(intent ? { stripeIntent: intent } : {}), createdBy: "", createdAt: now, paidAt: paid ? now : null, dueAt: null, plan: { kind: account.kind, interval }, once,
    })
    .catch((error) => {
      if ((error as { code?: number }).code !== 11000) throw error;
    });
  return saved;
}

export async function accountsOf(keys: AccountKey[]): Promise<Map<AccountKey, AccountDocument>> {
  if (!keys.length) return new Map();
  const rows = await (await billing()).accounts.find({ _id: { $in: [...new Set(keys)] } }).toArray();
  return new Map((await Promise.all(rows.map(renew))).map((row) => [row._id, row]));
}

export async function anyPro(keys: AccountKey[]): Promise<boolean> {
  return [...(await accountsOf(keys)).values()].some(active);
}

/** Creators who pay for the Spotlight right now. */
export async function spotlightIds(): Promise<{ pro: Set<string>; spotlight: Set<string> }> {
  const { accounts } = await billing();
  const rows = await Promise.all((await accounts.find({ kind: "creator", $or: [{ endsAt: { $gt: new Date() } }, { renews: true, failedAt: null }] }).limit(2000).toArray()).map(renew));
  const on = rows.filter(active);
  const ids = (list: AccountDocument[]) => new Set(list.map((row) => row._id.slice("user:".length)));
  return { pro: ids(on), spotlight: ids(on.filter((row) => row.spotlight)) };
}

/** The accounts a person acts for: their own for creators, their companies for everyone else. */
export async function keysOf(user: { id: string; role?: string }): Promise<AccountKey[]> {
  if (user.role === "kol") return [userKey(user.id)];
  return (await listCompaniesForUser(user.id)).map((company) => companyKey(company.id));
}

type CampaignLike = { brandId: string; lockedAgencyId: string | null; members: { origin: string; companyId: string | null }[] };

/** A campaign has the Pro tools when its brand or its agency has Pro. */
export async function campaignIsPro(campaign: CampaignLike): Promise<boolean> {
  const agencies = campaign.members.filter((member) => member.origin === "agency" && member.companyId).map((member) => companyKey(member.companyId!));
  return anyPro([companyKey(campaign.brandId), ...(campaign.lockedAgencyId ? [companyKey(campaign.lockedAgencyId)] : []), ...agencies]);
}

export const needsPro = (what: string) => ({ ok: false as const, error: `${what} needs Pro. See Billing.`, status: 402 });

/* ------------------------------------------------------------------ */
/* What Free allows                                                    */
/* ------------------------------------------------------------------ */

const RUNNING = ["recruiting", "active"];

export async function runningCampaigns(brandId: string): Promise<number> {
  return (await getDatabase()).collection("campaigns").countDocuments({ brandId, status: { $in: RUNNING } });
}

/** Why the brand can't run one more campaign, or nothing when it can. */
export async function campaignLimit(brandId: string): Promise<string> {
  if ((await runningCampaigns(brandId)) < FREE.campaigns || (await anyPro([companyKey(brandId)]))) return "";
  return `The Free plan runs up to ${FREE.campaigns} campaigns at a time. Finish one first, or get Pro in Billing.`;
}

/** Why the campaign can't take one more creator, or nothing when it can. */
export async function creatorLimit(campaign: CampaignLike): Promise<string> {
  if (campaign.members.filter((member) => member.origin === "kol").length < FREE.creators || (await campaignIsPro(campaign))) return "";
  return `A campaign on the Free plan has up to ${FREE.creators} creators. The brand or its agency can get Pro in Billing.`;
}

const month = () => new Date().toISOString().slice(0, 7);
export async function aiSearchesUsed(userId: string): Promise<number> {
  return (await (await billing()).usage.findOne({ _id: `${userId}:${month()}` }, { projection: { keys: 1 } }))?.keys.length ?? 0;
}

/**
 * Looks at the monthly AI searches of a person. Turning the page, sorting, or
 * typing the rest of the same sentence is not a new search. Call `count` after
 * the AI answered, so a failed search costs nothing.
 */
export async function aiSearchTurn(user: { id: string; role?: string }, query: string, filters: unknown): Promise<{ allowed: boolean; limit: number; count: () => Promise<void> }> {
  const { usage } = await billing();
  const _id = `${user.id}:${month()}`;
  const text = query.toLowerCase().replace(/\s+/g, " ");
  const key = createHash("sha1").update(`${text}|${JSON.stringify(filters)}`).digest("base64url").slice(0, 12);
  const [row, pro] = await Promise.all([usage.findOne({ _id }), keysOf(user).then(anyPro)]);
  const limit = pro ? PRO.aiSearches : FREE.aiSearches;
  const now = new Date();
  const typing = row && now.getTime() - row.last.at.getTime() < 60_000 && row.last.text !== text && (text.startsWith(row.last.text) || row.last.text.startsWith(text));
  const known = Boolean(row?.keys.includes(key));
  const free = known || Boolean(typing);
  return {
    allowed: free || (row?.keys.length ?? 0) < limit,
    limit,
    count: async () => {
      const last = { text, at: now };
      if (free && row) {
        /* The finished sentence takes the place of its beginning. */
        const keys = known ? row.keys : [...row.keys.slice(0, -1), key];
        await usage.updateOne({ _id }, { $set: { keys, last, at: now } });
      } else await usage.updateOne({ _id }, { $addToSet: { keys: key }, $set: { last, at: now } }, { upsert: true });
    },
  };
}

/* ------------------------------------------------------------------ */
/* Contact details                                                     */
/* ------------------------------------------------------------------ */

/** A campaign where both sides have people. */
async function worksTogether(mine: AccountKey[], theirs: AccountKey[]): Promise<boolean> {
  if (!mine.length || !theirs.length) return false;
  const side = (keys: AccountKey[]) => {
    const ids = (kind: string) => keys.filter((key) => key.startsWith(kind)).map((key) => key.slice(kind.length));
    const companies = { $in: ids("company:") };
    return { $or: [{ brandId: companies }, { "members.companyId": companies }, { "members.userId": { $in: ids("user:") } }] };
  };
  return Boolean(await (await getDatabase()).collection("campaigns").findOne({ $and: [side(mine), side(theirs)] }, { projection: { _id: 1 } }));
}

/** Email and phone are open to colleagues and to people who work on a campaign together. */
export async function contactOpen(viewer: { id: string; role?: string }, target: { id: string; role?: string } | AccountKey): Promise<boolean> {
  if (typeof target !== "string" && target.id === viewer.id) return true;
  const [mine, theirs] = await Promise.all([keysOf(viewer), typeof target === "string" ? [target] : keysOf(target)]);
  return mine.some((key) => theirs.includes(key)) || worksTogether(mine, theirs);
}

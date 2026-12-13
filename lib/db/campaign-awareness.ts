import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { findCompanyById } from "@/lib/db/companies";
import { campaignIsPro, needsPro } from "@/lib/db/plans";
import { salesView } from "@/lib/db/campaign-sales";
import { logAction, type Result, type Space } from "@/lib/db/workspace";
import { SIGNAL_KINDS, type Awareness, type SignalKind } from "@/lib/awareness-types";
import { spendOf } from "@/lib/sales-types";
import { SocialFetchError, readSocialAccount } from "@/lib/social-fetch";
import { parseSocialLink } from "@/lib/social-links";
import type { SocialStatus } from "@/lib/social-types";
import { DEFAULT_ZONE, dayIn, zoneOf } from "@/lib/zone";

type AccountDocument = { brandId: string; key: string; platform: string; handle: string; url: string; followers: number | null; status: SocialStatus; fetchedAt: Date | null; nextAt: Date; failures: number };
type HistoryDocument = { brandId: string; key: string; day: string; followers: number };
type SignalDocument = { _id?: ObjectId; campaignId: string; kind: SignalKind; day: string; value: number; addedBy: string; createdAt: Date };

const DAY = 86_400_000;
let indexes: Promise<void> | undefined;

async function collections(): Promise<{ accounts: Collection<AccountDocument>; history: Collection<HistoryDocument>; signals: Collection<SignalDocument> }> {
  const db = await getDatabase();
  const accounts = db.collection<AccountDocument>("brand_accounts");
  const history = db.collection<HistoryDocument>("brand_followers");
  const signals = db.collection<SignalDocument>("campaign_signals");
  indexes ??= (async () => {
    await accounts.createIndex({ brandId: 1, key: 1 }, { unique: true });
    await accounts.createIndex({ nextAt: 1 });
    await history.createIndex({ brandId: 1, key: 1, day: 1 }, { unique: true });
    await signals.createIndex({ campaignId: 1, kind: 1, day: 1 }, { unique: true });
  })().catch((error) => {
    indexes = undefined;
    throw error;
  });
  await indexes;
  return { accounts, history, signals };
}

const fail = (error: string, status = 422) => ({ ok: false as const, error, status });
/* A brand account is shared by campaigns in different time zones, so its history keeps one fixed day. */
const vnDay = (date: Date) => date.toLocaleDateString("en-CA", { timeZone: DEFAULT_ZONE });

/** Follows the social accounts on the brand's profile. */
async function syncAccounts(brandId: string): Promise<void> {
  const { accounts } = await collections();
  const company = ObjectId.isValid(brandId) ? await findCompanyById(brandId) : null;
  const linked = (company?.socials ?? []).flatMap((item) => {
    const account = parseSocialLink(item.platform, item.url);
    return account ? [{ ...account, url: item.url }] : [];
  });
  await accounts.deleteMany({ brandId, key: { $nin: linked.map((item) => item.key) } });
  for (const { key, platform, handle, url } of linked) {
    await accounts.updateOne({ brandId, key }, { $set: { platform, handle, url }, $setOnInsert: { followers: null, status: "pending" as const, fetchedAt: null, nextAt: new Date(), failures: 0 } }, { upsert: true });
  }
}

/** Reads the followers of brands once a day, one account after the other. */
export async function readDueBrands({ brandId, limit }: { brandId?: string; limit: number }): Promise<void> {
  if (process.env.SOCIAL_STATS === "off") return;
  const { accounts, history } = await collections();
  for (let done = 0; done < limit; done += 1) {
    const now = new Date();
    const account = await accounts.findOneAndUpdate({ ...(brandId ? { brandId } : {}), nextAt: { $lte: now } }, { $set: { nextAt: new Date(now.getTime() + 5 * 60_000) } }, { sort: { nextAt: 1 } });
    if (!account) return;
    const where = { brandId: account.brandId, key: account.key };
    try {
      const { followers } = await readSocialAccount(account);
      await accounts.updateOne(where, { $set: { followers: followers ?? account.followers, status: "ok", fetchedAt: now, failures: 0, nextAt: new Date(now.getTime() + DAY) } });
      if (followers !== null) await history.updateOne({ ...where, day: vnDay(now) }, { $set: { followers } }, { upsert: true });
    } catch (error) {
      if (!(error instanceof SocialFetchError)) console.error("[brands]", error instanceof Error ? error.message : error);
      const failures = account.failures + 1;
      await accounts.updateOne(where, { $set: { status: error instanceof SocialFetchError ? error.status : "unreadable", failures, nextAt: new Date(now.getTime() + Math.min(failures * 3 * 3_600_000, DAY)) } });
    }
    if (done < limit - 1) await new Promise((resolve) => setTimeout(resolve, 1500));
  }
}

export async function awarenessOf(space: Space): Promise<Result<Awareness>> {
  if (space.me.origin === "kol") return fail("Only the brand and its agency can open this.", 403);
  if (!(await campaignIsPro(space.campaign))) return needsPro("Awareness");
  const { brandId, fields } = space.campaign;
  await syncAccounts(brandId);
  const { accounts, history, signals } = await collections();
  const since = vnDay(new Date(Date.now() - 400 * DAY));
  const [rows, sales, notes] = await Promise.all([
    accounts.find({ brandId }).toArray(),
    salesView(space),
    signals.find({ campaignId: space.id }).sort({ day: 1 }).toArray(),
  ]);
  const points = await history.find({ brandId, key: { $in: rows.map((row) => row.key) }, day: { $gte: since } }).sort({ day: 1 }).toArray();
  return {
    ok: true,
    value: {
      startDate: fields.timeline.startDate,
      endDate: fields.timeline.endDate,
      spend: sales.access.money ? spendOf(sales) : null,
      views: sales.posts.reduce((sum, post) => sum + (post.views ?? 0), 0),
      reactions: sales.posts.reduce((sum, post) => sum + post.reactions, 0),
      posts: sales.posts.length,
      accounts: rows.map((row) => ({ key: row.key, platform: row.platform, url: row.url, followers: row.followers, status: row.status, fetchedAt: row.fetchedAt?.toISOString() ?? "" })),
      history: points.map(({ key, day, followers }) => ({ key, day, followers })),
      signals: notes.map((row) => ({ id: String(row._id), kind: row.kind, day: row.day, value: row.value })),
    },
  };
}

/** One number per kind and day. Writing the same day again replaces it. */
export async function saveSignal(space: Space, input: Record<string, unknown>): Promise<Result<null>> {
  if (space.me.origin === "kol") return fail("Only the brand and its agency can change this.", 403);
  if (!(await campaignIsPro(space.campaign))) return needsPro("Awareness");
  const kind = SIGNAL_KINDS.find((item) => item === input.kind);
  const day = typeof input.day === "string" && /^20\d{2}-\d{2}-\d{2}$/.test(input.day) && !Number.isNaN(Date.parse(input.day)) ? input.day : "";
  if (!kind) return fail("Pick what you counted.");
  if (!day || day > dayIn(zoneOf(space.campaign.fields))) return fail("Pick a day that is not in the future.");
  if (typeof input.value !== "number" || !Number.isFinite(input.value) || input.value < 0 || input.value > 1e10) return fail("Enter a number of 0 or more.");
  const { signals } = await collections();
  await signals.updateOne({ campaignId: space.id, kind, day }, { $set: { value: Math.round(input.value), addedBy: space.viewer.id, createdAt: new Date() } }, { upsert: true });
  await logAction(space, "sale", "updated the brand awareness numbers", "awareness");
  return { ok: true, value: null };
}

export async function removeSignal(space: Space, id: string): Promise<Result<null>> {
  if (space.me.origin === "kol") return fail("Only the brand and its agency can change this.", 403);
  const removed = ObjectId.isValid(id) ? await (await collections()).signals.deleteOne({ _id: new ObjectId(id), campaignId: space.id }) : null;
  return removed?.deletedCount ? { ok: true, value: null } : fail("We couldn't find this number.", 404);
}

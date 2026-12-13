import { createHash, randomBytes } from "node:crypto";
import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { appUrl } from "@/lib/db/notify";
import { logAction, type Result, type Space } from "@/lib/db/workspace";
import { campaignIsPro } from "@/lib/db/plans";
import { FREE, PRO } from "@/lib/plans";
import { LINK_LIMITS, channelOf, cleanTarget, type LinkDay, type TrackLink } from "@/lib/link-types";
import type { SalesChannel } from "@/lib/sales-types";
import { DEFAULT_ZONE, dayIn, zoneOf } from "@/lib/zone";

type LinkDocument = { _id?: ObjectId; campaignId: string; code: string; target: string; label: string; channel: SalesChannel; creatorId: string; clicks: number; people: number; createdBy: string; createdAt: Date };
type DayDocument = { linkId: string; campaignId: string; day: string; clicks: number };
/** A scrambled mark of one visitor on one day. It cannot be turned back into an address and is deleted after two days. */
type SeenDocument = { _id: string; at: Date };

let indexes: Promise<void> | undefined;

async function collections(): Promise<{ links: Collection<LinkDocument>; days: Collection<DayDocument>; seen: Collection<SeenDocument> }> {
  const db = await getDatabase();
  const links = db.collection<LinkDocument>("campaign_links");
  const days = db.collection<DayDocument>("campaign_link_days");
  const seen = db.collection<SeenDocument>("campaign_link_seen");
  indexes ??= (async () => {
    await links.createIndex({ code: 1 }, { unique: true });
    await links.createIndex({ campaignId: 1, createdAt: -1 });
    await days.createIndex({ linkId: 1, day: 1 }, { unique: true });
    await days.createIndex({ campaignId: 1, day: 1 });
    await seen.createIndex({ at: 1 }, { expireAfterSeconds: 2 * 86_400 });
  })().catch((error) => {
    indexes = undefined;
    throw error;
  });
  await indexes;
  return { links, days, seen };
}

const fail = (error: string, status = 422) => ({ ok: false as const, error, status });
const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export async function linksOf(campaignId: string, creatorId?: string): Promise<{ links: TrackLink[]; days: LinkDay[] }> {
  const { links, days } = await collections();
  const rows = await links.find({ campaignId, ...(creatorId ? { creatorId } : {}) }).sort({ createdAt: -1 }).toArray();
  const owner = new Map(rows.map((row) => [String(row._id), row.creatorId]));
  const points = await days.find({ campaignId, linkId: { $in: [...owner.keys()] } }).sort({ day: 1 }).toArray();
  return {
    links: rows.map(({ _id, code, target, label, channel, creatorId: by, clicks, people, createdAt }) => ({ id: String(_id), code, url: appUrl(`/l/${code}`), target, label, channel, creatorId: by, clicks, people, createdAt: createdAt.toISOString() })),
    days: points.map((point) => ({ day: point.day, creatorId: owner.get(point.linkId) ?? "", clicks: point.clicks })),
  };
}

/** Callers check that the viewer manages sales. */
export async function createLink(space: Space, input: Record<string, unknown>): Promise<Result<{ url: string }>> {
  const target = cleanTarget(text(input.target, LINK_LIMITS.target + 100));
  if (!target) return fail("Paste a full https:// link to the product or shop.");
  if (new URL(target).pathname.startsWith("/l/") && target.startsWith(appUrl("/"))) return fail("This is already a tracking link.");
  const creatorId = text(input.creatorId, 40);
  if (!space.campaign.members.some((member) => member.userId === creatorId && member.origin !== "brand")) return fail("Pick the creator who will share this link.");
  const { links } = await collections();
  const made = await links.countDocuments({ campaignId: space.id });
  if (made >= PRO.links) return fail(`A campaign can have up to ${PRO.links} links.`, 409);
  if (made >= FREE.links && !(await campaignIsPro(space.campaign))) return fail(`The Free plan has ${FREE.links} tracking links in each campaign. Pro has ${PRO.links}. See Billing.`, 402);
  const doc = { campaignId: space.id, target, label: text(input.label, LINK_LIMITS.label), channel: channelOf(target), creatorId, clicks: 0, people: 0, createdBy: space.viewer.id, createdAt: new Date() };
  for (let attempt = 0; ; attempt += 1) {
    const code = randomBytes(5).toString("base64url").replace(/[-_]/g, "x");
    try {
      await links.insertOne({ ...doc, code });
      await logAction(space, "sale", "made a tracking link", "sales");
      return { ok: true, value: { url: appUrl(`/l/${code}`) } };
    } catch (error) {
      if ((error as { code?: number }).code !== 11000 || attempt > 4) throw error;
    }
  }
}

export async function removeLink(space: Space, linkId: string): Promise<Result<null>> {
  const { links, days } = await collections();
  const removed = ObjectId.isValid(linkId) ? await links.deleteOne({ _id: new ObjectId(linkId), campaignId: space.id }) : null;
  if (!removed?.deletedCount) return fail("We couldn't find this link.", 404);
  await days.deleteMany({ linkId });
  await logAction(space, "sale", "removed a tracking link", "sales");
  return { ok: true, value: null };
}

/* Link previews in chats and social apps open a link before any person does. */
const ROBOT = /bot|crawl|spider|preview|facebookexternalhit|facebookcatalog|whatsapp|telegram|slack|discord|curl|wget|python|headless|lighthouse|monitor|okhttp|node|axios|^$/i;

/** Where a short link goes. The visit is counted by the caller after the answer is sent. */
export async function findLink(code: string): Promise<{ id: string; campaignId: string; target: string } | null> {
  if (!/^\w{5,12}$/.test(code)) return null;
  const { links } = await collections();
  const link = await links.findOne({ code });
  if (!link) return null;
  const target = new URL(link.target);
  /* Only the brand's own website can read these. Shops may refuse links with extra parts. */
  if (link.channel === "Website") {
    for (const [name, value] of [["utm_source", "collabo"], ["utm_medium", "creator"], ["utm_content", code]]) if (!target.searchParams.has(name)) target.searchParams.set(name, value);
  }
  return { id: String(link._id), campaignId: link.campaignId, target: target.toString() };
}

export function isPerson(headers: Headers): boolean {
  if (/prefetch|preview/i.test(`${headers.get("sec-purpose") ?? ""}${headers.get("purpose") ?? ""}`)) return false;
  return !ROBOT.test(headers.get("user-agent") ?? "");
}

export async function countVisit(link: { id: string; campaignId: string }, headers: Headers): Promise<void> {
  const { links, days, seen } = await collections();
  const campaign = await (await getDatabase()).collection<Space["campaign"]>("campaigns").findOne({ _id: new ObjectId(link.campaignId) }, { projection: { "fields.overview.timezone": 1 } });
  const day = dayIn(campaign ? zoneOf(campaign.fields) : DEFAULT_ZONE);
  const address = headers.get("x-forwarded-for")?.split(",")[0].trim() || headers.get("x-real-ip") || "";
  const mark = createHash("sha256").update([process.env.AUTH_SECRET, day, link.id, address, headers.get("user-agent")].join("|")).digest("base64url");
  const first = await seen.insertOne({ _id: mark, at: new Date() }).then(() => true, () => false);
  const saved = await links.updateOne({ _id: new ObjectId(link.id) }, { $inc: { clicks: 1, people: first ? 1 : 0 } });
  if (saved.matchedCount) await days.updateOne({ linkId: link.id, day }, { $inc: { clicks: 1 }, $setOnInsert: { campaignId: link.campaignId } }, { upsert: true });
}

import { randomUUID } from "node:crypto";
import { ObjectId, type Collection, type Filter } from "mongodb";
import { campaignIsPro } from "@/lib/db/plans";
import { getDatabase } from "@/lib/mongodb";
import { peopleMap } from "@/lib/db/documents";
import { linksOf } from "@/lib/db/campaign-links";
import { logAction, type Result, type Space } from "@/lib/db/workspace";
import type { PostNumbers } from "@/lib/post-types";
import { currencyOf, roundMoney } from "@/lib/money";
import { bestStatus } from "@/lib/sales-import";
import { dayIn, zoneOf } from "@/lib/zone";
import {
  NO_COSTS,
  ORDER_STATUSES,
  SALES_CHANNELS,
  SALES_LIMITS,
  normalCode,
  type ChannelFee,
  type OrderStatus,
  type SalesBucket,
  type SalesChannel,
  type SalesCosts,
  type SalesOrder,
  type SalesPartner,
  type SalesView,
  type SpendLine,
} from "@/lib/sales-types";

type Input = Record<string, unknown>;

type OrderDocument = {
  _id?: ObjectId;
  campaignId: string;
  orderNo: string;
  day: string;
  channel: SalesChannel;
  productId: string;
  productLabel: string;
  creatorId: string;
  code: string;
  status: OrderStatus;
  /** An order with several products has one line each. Only one of them counts the order. */
  orders: number;
  units: number;
  revenue: number;
  manual: boolean;
  importId: string;
  fileName: string;
  addedBy: string;
  createdAt: Date;
};

type SettingsDocument = { _id?: ObjectId; campaignId: string; partners: SalesPartner[]; costs: SalesCosts; updatedAt: Date };

let indexes: Promise<void> | undefined;

async function collections(): Promise<{ orders: Collection<OrderDocument>; settings: Collection<SettingsDocument> }> {
  const db = await getDatabase();
  const orders = db.collection<OrderDocument>("campaign_sales");
  const settings = db.collection<SettingsDocument>("campaign_sales_settings");
  indexes ??= (async () => {
    await orders.createIndex({ campaignId: 1, day: -1 });
    await orders.createIndex({ campaignId: 1, orderNo: 1 });
    await orders.createIndex({ campaignId: 1, importId: 1 });
    await settings.createIndex({ campaignId: 1 }, { unique: true });
  })().catch((error) => {
    indexes = undefined;
    throw error;
  });
  await indexes;
  return { orders, settings };
}

const fail = (error: string, status = 422) => ({ ok: false as const, error, status });
const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const list = (value: unknown, max: number): Input[] => (Array.isArray(value) ? value.slice(0, max).filter((item): item is Input => Boolean(item) && typeof item === "object") : []);

/** A whole number from 0 to max, or null when it is anything else. */
function whole(value: unknown, max: number): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max ? Math.round(value) : null;
}
function rate(value: unknown): number | null {
  return typeof value === "number" && value >= 0 && value <= 100 ? Math.round(value * 100) / 100 : null;
}

/** An amount in the campaign's currency, or null when it is not one. */
function amountIn(space: Pick<Space, "campaign">, value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= SALES_LIMITS.money ? roundMoney(value, currencyOf(space.campaign.fields)) : null;
}

function dayFrom(value: unknown): string {
  const day = text(value, 10);
  const date = /^20\d{2}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T00:00:00Z`) : null;
  return date && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day ? day : "";
}

/* ------------------------------------------------------------------ */
/* Access                                                              */
/* ------------------------------------------------------------------ */

async function settingsOf(space: Space): Promise<{ partners: SalesPartner[]; costs: SalesCosts }> {
  const saved = await (await collections()).settings.findOne({ campaignId: space.id });
  return { partners: saved?.partners ?? [], costs: { ...NO_COSTS, ...saved?.costs } };
}

function accessOf(space: Space, costs: SalesCosts): SalesView["access"] {
  const brand = space.me.origin === "brand";
  return { money: brand || (space.me.origin === "agency" && costs.shareWithAgency), share: brand, own: space.me.origin === "kol" };
}

export async function salesAccess(space: Space): Promise<SalesView["access"]> {
  return accessOf(space, (await settingsOf(space)).costs);
}

const DENIED = fail("Only the brand, or an agency the brand shares costs with, can change sales.", 403);

/** Creators and agencies of the campaign can bring in sales. */
const sellers = (space: Pick<Space, "campaign">) => space.campaign.members.filter((member) => member.origin !== "brand").map((member) => member.userId);
export const productsOf = (space: Pick<Space, "campaign">) => space.campaign.fields.products.items.map(({ id, name, price }) => ({ id, name: name || "Untitled product", price }));

/* ------------------------------------------------------------------ */
/* Reading                                                             */
/* ------------------------------------------------------------------ */

export async function salesView(space: Space): Promise<SalesView> {
  const { orders } = await collections();
  const { partners, costs } = await settingsOf(space);
  const access = accessOf(space, costs);
  const mine = access.own ? { creatorId: space.viewer.id } : {};
  const db = await getDatabase();
  const [pro, buckets, imports, posts, tracked] = await Promise.all([
    campaignIsPro(space.campaign),
    orders
      .aggregate<SalesBucket>([
        { $match: { campaignId: space.id, ...mine } },
        {
          $group: {
            _id: { day: "$day", channel: "$channel", productId: "$productId", creatorId: "$creatorId", status: "$status" },
            orders: { $sum: "$orders" }, units: { $sum: "$units" }, revenue: { $sum: "$revenue" },
          },
        },
        { $sort: { "_id.day": 1 } },
        { $replaceWith: { $mergeObjects: ["$_id", { orders: "$orders", units: "$units", revenue: "$revenue" }] } },
      ])
      .toArray(),
    access.money
      ? orders
          .aggregate<{ _id: string; name: string; at: Date; by: string; orders: number }>([
            { $match: { campaignId: space.id, manual: false } },
            { $group: { _id: "$importId", name: { $first: "$fileName" }, at: { $min: "$createdAt" }, by: { $first: "$addedBy" }, orders: { $sum: "$orders" } } },
            { $sort: { at: -1 } },
            { $limit: 50 },
          ])
          .toArray()
      : [],
    db.collection<{ creatorId: string; platform: string; title: string; publishedAt: string; numbers: PostNumbers }>("campaign_posts").find({ campaignId: space.id, ...mine }, { projection: { creatorId: 1, platform: 1, title: 1, publishedAt: 1, numbers: 1 } }).limit(200).toArray(),
    linksOf(space.id, access.own ? space.viewer.id : undefined),
  ]);

  const visible = access.own ? partners.filter((partner) => partner.creatorId === space.viewer.id) : partners;
  const creatorIds = access.own ? [space.viewer.id] : [...new Set([...sellers(space), ...partners.map((partner) => partner.creatorId), ...buckets.map((row) => row.creatorId)])];
  const people = await peopleMap([...creatorIds, ...imports.map((row) => row.by)]);
  const { budget, goals } = space.campaign.fields;
  const timezone = zoneOf(space.campaign.fields);
  return {
    pro,
    access,
    currency: currencyOf(space.campaign.fields),
    timezone,
    buckets,
    products: productsOf(space),
    partners: visible,
    creators: creatorIds.flatMap((id) => people.get(id) ?? []),
    commission: budget.compensationModel === "commission" || budget.compensationModel === "hybrid" ? budget.commissionRate ?? 0 : 0,
    costs: access.money ? costs : null,
    budget: access.money ? { total: budget.total, lines: budget.allocation.flatMap((line) => (line.amount ? [{ label: line.label, amount: line.amount }] : [])) } : null,
    kpis: access.own ? [] : goals.kpis.filter((kpi) => kpi.target && (kpi.metric === "Orders" || kpi.metric === "Revenue")),
    posts: posts.map(({ publishedAt, platform, title, creatorId, numbers }) => ({
      day: publishedAt ? dayIn(timezone, new Date(publishedAt)) : "",
      platform, title, creatorId, views: numbers.views,
      reactions: (numbers.likes ?? 0) + (numbers.comments ?? 0) + (numbers.shares ?? 0) + (numbers.saves ?? 0),
    })),
    links: tracked.links,
    linkDays: tracked.days,
    shops: space.campaign.fields.products.items.flatMap((product) => product.links.filter((link) => link.url).map((link) => ({ name: `${product.name} · ${link.platform}`, url: link.url }))),
    imports: imports.map((row) => ({ id: row._id, name: row.name, at: row.at.toISOString(), by: people.get(row.by)?.username ?? "", orders: row.orders })),
  };
}

export async function listOrders(space: Space, query: { page: number; creatorId: string; status: string; search: string }): Promise<{ items: SalesOrder[]; total: number }> {
  const { orders } = await collections();
  const { costs } = await settingsOf(space);
  const filter: Filter<OrderDocument> = { campaignId: space.id };
  if (accessOf(space, costs).own) filter.creatorId = space.viewer.id;
  else if (query.creatorId) filter.creatorId = query.creatorId === "none" ? "" : query.creatorId;
  if ((ORDER_STATUSES as readonly string[]).includes(query.status)) filter.status = query.status as OrderStatus;
  if (query.search) {
    const pattern = { $regex: query.search.slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    filter.$or = [{ orderNo: pattern }, { productLabel: pattern }, { code: pattern }];
  }
  const page = Math.max(0, Math.min(Math.floor(query.page) || 0, 5000));
  const [rows, total] = await Promise.all([
    orders.find(filter).sort({ day: -1, _id: -1 }).skip(page * SALES_LIMITS.pageSize).limit(SALES_LIMITS.pageSize).toArray(),
    orders.countDocuments(filter),
  ]);
  const people = await peopleMap(rows.map((row) => row.creatorId));
  return {
    total,
    items: rows.map(({ _id, orderNo, day, channel, productId, productLabel, creatorId, code, status, orders: count, units, revenue, manual }) => ({
      id: String(_id), orderNo, day, channel, productId, productLabel, creator: people.get(creatorId) ?? null, code, status, orders: count, units, revenue, manual,
    })),
  };
}

/* ------------------------------------------------------------------ */
/* Costs and codes                                                     */
/* ------------------------------------------------------------------ */

export async function saveCosts(space: Space, input: Input): Promise<Result<null>> {
  const { costs: before } = await settingsOf(space);
  const access = accessOf(space, before);
  if (!access.money) return DENIED;

  const known = new Set(productsOf(space).map((product) => product.id));
  const products = list(input.products, 100).flatMap((item) => {
    const cost = amountIn(space, item.cost);
    return cost !== null && known.has(String(item.id)) ? [{ id: String(item.id), cost }] : [];
  });
  const channels: ChannelFee[] = [];
  for (const item of list(input.channels, SALES_CHANNELS.length)) {
    const channel = SALES_CHANNELS.find((name) => name === item.channel);
    const percent = rate(item.percent);
    const fixed = amountIn(space, item.fixed);
    if (!channel || percent === null || fixed === null) return fail("Check the shop fees. A percentage goes from 0 to 100.");
    if (!channels.some((row) => row.channel === channel)) channels.push({ channel, percent, fixed });
  }
  const members = new Set(sellers(space));
  const spend: SpendLine[] = [];
  for (const item of list(input.spend, SALES_LIMITS.spend)) {
    const amount = amountIn(space, item.amount);
    const label = text(item.label, SALES_LIMITS.label);
    if (!label || amount === null) return fail("Each campaign cost needs a name and an amount.");
    const creatorId = text(item.creatorId, 40);
    /* A creator who left keeps the costs already written down for them. */
    const allowed = members.has(creatorId) || before.spend.some((line) => line.creatorId === creatorId);
    spend.push({ id: text(item.id, 40) || randomUUID(), label, amount, creatorId: allowed ? creatorId : "" });
  }
  const perOrder = amountIn(space, input.perOrder);
  const perReturn = amountIn(space, input.perReturn);
  if (perOrder === null || perReturn === null) return fail("Check the cost of each order and each return.");

  const costs: SalesCosts = { products, channels, perOrder, perReturn, spend, shareWithAgency: access.share ? input.shareWithAgency === true : before.shareWithAgency };
  await (await collections()).settings.updateOne({ campaignId: space.id }, { $set: { costs, updatedAt: new Date() }, $setOnInsert: { partners: [] } }, { upsert: true });
  await logAction(space, "sale", "updated the sales costs", "sales");
  return { ok: true, value: null };
}

export async function savePartners(space: Space, input: Input): Promise<Result<null>> {
  const { partners: before, costs } = await settingsOf(space);
  if (!accessOf(space, costs).money) return DENIED;
  const allowed = new Set([...sellers(space), ...before.map((partner) => partner.creatorId)]);
  const owners = new Map<string, string>();
  const partners: SalesPartner[] = [];
  for (const item of list(input.partners, 300)) {
    const creatorId = text(item.creatorId, 40);
    if (!allowed.has(creatorId) || partners.some((partner) => partner.creatorId === creatorId)) continue;
    const codes: string[] = [];
    for (const value of Array.isArray(item.codes) ? item.codes.slice(0, SALES_LIMITS.codes) : []) {
      const code = text(value, SALES_LIMITS.code);
      const key = normalCode(code);
      if (!key) continue;
      if (owners.get(key) === creatorId) continue;
      if (owners.has(key)) return fail(`“${code}” belongs to two creators. Each code can only have one.`);
      owners.set(key, creatorId);
      codes.push(code);
    }
    const commission = item.commission === null || item.commission === undefined ? null : rate(item.commission);
    if (item.commission !== null && item.commission !== undefined && commission === null) return fail("A commission goes from 0 to 100 percent.");
    if (codes.length || commission !== null) partners.push({ creatorId, codes, commission });
  }
  await (await collections()).settings.updateOne({ campaignId: space.id }, { $set: { partners, updatedAt: new Date() }, $setOnInsert: { costs: NO_COSTS } }, { upsert: true });
  await logAction(space, "sale", "updated the creator codes", "sales");
  return { ok: true, value: null };
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

type Line = Omit<OrderDocument, "_id" | "orders" | "manual" | "importId" | "fileName" | "addedBy" | "createdAt" | "campaignId">;

function readLine(space: Pick<Space, "campaign">, input: Input, channel: SalesChannel): Line | string {
  const product = productsOf(space).find((item) => item.id === input.productId);
  if (!product) return "Pick a product of this campaign.";
  const creatorId = text(input.creatorId, 40);
  if (creatorId && !sellers(space).includes(creatorId)) return "Pick a creator of this campaign.";
  const day = dayFrom(input.day);
  if (!day) return "Pick the day of the order.";
  if (day > dayIn(zoneOf(space.campaign.fields))) return "The order date can't be in the future.";
  const status = ORDER_STATUSES.find((item) => item === input.status);
  if (!status) return "Pick the order status.";
  const units = whole(input.units, SALES_LIMITS.units);
  if (!units) return "Enter how many units were sold.";
  const revenue = amountIn(space, input.revenue);
  if (revenue === null) return "Enter what the customer paid.";
  return { orderNo: text(input.orderNo, 60), day, channel, productId: product.id, productLabel: text(input.productLabel, 300) || product.name, creatorId, code: text(input.code, 60), status, units, revenue };
}

async function roomFor(space: Space, count: number) {
  const { orders } = await collections();
  return (await orders.countDocuments({ campaignId: space.id })) + count <= SALES_LIMITS.linesPerCampaign;
}

export async function addOrder(space: Space, input: Input): Promise<Result<null>> {
  if (!accessOf(space, (await settingsOf(space)).costs).money) return DENIED;
  const channel = SALES_CHANNELS.find((item) => item === input.channel);
  if (!channel) return fail("Pick where the order came from.");
  const line = readLine(space, input, channel);
  if (typeof line === "string") return fail(line);
  const count = whole(input.orders, SALES_LIMITS.units);
  if (!count) return fail("Enter how many orders there were.");
  if (count > line.units) return fail("There can't be more orders than units sold.");
  if (line.orderNo && count > 1) return fail("An order number stands for one order. Leave it empty to add several orders together.");
  const { orders } = await collections();
  if (line.orderNo && (await orders.findOne({ campaignId: space.id, orderNo: line.orderNo }, { projection: { _id: 1 } }))) return fail("This order number is already in the list.", 409);
  if (!(await roomFor(space, 1))) return fail("This campaign has reached its order limit.", 409);
  await orders.insertOne({ ...line, campaignId: space.id, orders: count, manual: true, importId: "", fileName: "", addedBy: space.viewer.id, createdAt: new Date() });
  await logAction(space, "sale", "added orders by hand", "sales");
  return { ok: true, value: null };
}

/**
 * One part of an order file. An order that is already here is replaced, so the same
 * file, or a newer one with more returns, never counts an order twice.
 */
export async function importOrders(space: Space, input: Input): Promise<Result<{ added: number; updated: number }>> {
  if (!accessOf(space, (await settingsOf(space)).costs).money) return DENIED;
  const channel = SALES_CHANNELS.find((item) => item === input.channel);
  if (!channel) return fail("Pick the shop this file comes from.");
  const importId = text(input.importId, 40);
  if (!/^[\w-]{8,40}$/.test(importId)) return fail("Invalid import.", 400);
  const rows = Array.isArray(input.lines) ? input.lines : [];
  if (!rows.length) return fail("There are no orders to add.");
  if (rows.length > SALES_LIMITS.linesPerRequest) return fail("Too many orders at once.", 413);

  const groups = new Map<string, Line[]>();
  for (const row of rows) {
    const line = row && typeof row === "object" ? readLine(space, row as Input, channel) : "Invalid order.";
    if (typeof line === "string") return fail(`${line.replace(/\.$/, "")} (order ${text((row as Input)?.orderNo, 60) || "without a number"}).`);
    if (!line.orderNo) return fail("Every order in a file needs its order number.");
    groups.set(line.orderNo, [...(groups.get(line.orderNo) ?? []), line]);
  }
  if (!(await roomFor(space, rows.length))) return fail(`A campaign can hold up to ${SALES_LIMITS.linesPerCampaign.toLocaleString("en")} order lines.`, 409);
  const value = await storeOrders(space.id, groups, { importId, fileName: text(input.fileName, 120) || "Order file", addedBy: space.viewer.id });
  if (input.first === true) await logAction(space, "sale", "imported an order file", "sales");
  return { ok: true, value };
}

/** Puts whole orders in the list. An order that is already there is replaced. */
async function storeOrders(campaignId: string, groups: Map<string, Line[]>, source: Pick<OrderDocument, "importId" | "fileName" | "addedBy">): Promise<{ added: number; updated: number }> {
  if (!groups.size) return { added: 0, updated: 0 };
  const { orders } = await collections();
  const base = { campaignId, manual: false, ...source, createdAt: new Date() };
  const docs: OrderDocument[] = [...groups.values()].flatMap((lines) => {
    const counted = lines.findIndex((line) => line.status === bestStatus(lines.map((item) => item.status)));
    return lines.map((line, index) => ({ ...line, ...base, orders: index === counted ? 1 : 0 }));
  });
  const same = { campaignId, orderNo: { $in: [...groups.keys()] } };
  const known = await orders.distinct("orderNo", same);
  /* The new lines go in before the old ones leave, so a failure never loses an order. */
  const saved = await orders.insertMany(docs);
  await orders.deleteMany({ ...same, _id: { $nin: Object.values(saved.insertedIds) } });
  return { added: groups.size - known.length, updated: known.length };
}

export type IncomingOrder = { orderNo: string; day: string; creatorId: string; code: string; lines: { productId: string; name: string; units: number; amount: number; status: OrderStatus }[] };
type Place = Pick<Space, "id" | "campaign">;

/**
 * Orders sent by a connected shop. A creator picked by hand stays, and an order
 * without a creator is left out unless the brand wants every order.
 */
export async function receiveOrders(space: Place, channel: SalesChannel, incoming: IncomingOrder[], options: { keepOthers: boolean; importId: string; addedBy: string }): Promise<{ saved: string[]; noCreator: string[]; invalid: string[]; full: boolean }> {
  const { orders } = await collections();
  const known = new Map((await orders.find({ campaignId: space.id, orderNo: { $in: incoming.map((order) => order.orderNo) } }, { projection: { orderNo: 1, creatorId: 1, code: 1 } }).toArray()).map((row) => [row.orderNo, row]));
  const members = new Set(sellers(space));
  const groups = new Map<string, Line[]>();
  const noCreator: string[] = [];
  const invalid: string[] = [];
  for (const order of incoming) {
    const before = known.get(order.orderNo);
    const creatorId = before?.creatorId || (members.has(order.creatorId) ? order.creatorId : "");
    if (!creatorId && !before && !options.keepOthers) {
      noCreator.push(order.orderNo);
      continue;
    }
    const merged = new Map<string, IncomingOrder["lines"][number]>();
    for (const line of order.lines) {
      const key = `${line.name}\n${line.status}`;
      const same = merged.get(key);
      merged.set(key, same ? { ...same, units: same.units + line.units, amount: same.amount + line.amount } : line);
    }
    const lines = [...merged.values()].map((line) => readLine(space, { orderNo: order.orderNo, day: order.day, productId: line.productId, productLabel: line.name, creatorId: members.has(creatorId) ? creatorId : "", code: order.code || before?.code, status: line.status, units: line.units, revenue: line.amount }, channel));
    const good = lines.filter((line): line is Line => typeof line !== "string");
    /* A creator who left the campaign keeps the orders they brought in. */
    if (!order.orderNo || !good.length || good.length < lines.length) invalid.push(order.orderNo);
    else groups.set(order.orderNo, good.map((line) => ({ ...line, creatorId })));
  }
  const full = (await orders.countDocuments({ campaignId: space.id })) + groups.size > SALES_LIMITS.linesPerCampaign;
  if (!full) await storeOrders(space.id, groups, { importId: options.importId, fileName: channel, addedBy: options.addedBy });
  return { saved: full ? [] : [...groups.keys()], noCreator, invalid, full };
}

export async function markReturned(campaignId: string, orderNos: string[]): Promise<void> {
  if (orderNos.length) await (await collections()).orders.updateMany({ campaignId, orderNo: { $in: orderNos }, status: { $in: ["completed", "pending"] } }, { $set: { status: "returned" } });
}

/** Every code, shop name and tracking link that points to a creator. */
export async function codeOwners(space: Place): Promise<Map<string, string>> {
  const saved = await (await collections()).settings.findOne({ campaignId: space.id });
  const { links } = await linksOf(space.id);
  return new Map([...links.map((link) => [normalCode(link.code), link.creatorId] as const), ...(saved?.partners ?? []).flatMap((partner) => partner.codes.map((code) => [normalCode(code), partner.creatorId] as const))]);
}

export async function changeOrder(space: Space, orderId: string, input: Input): Promise<Result<null>> {
  if (!accessOf(space, (await settingsOf(space)).costs).money) return DENIED;
  const { orders } = await collections();
  const order = ObjectId.isValid(orderId) ? await orders.findOne({ _id: new ObjectId(orderId), campaignId: space.id }) : null;
  if (!order) return fail("We couldn't find this order.", 404);
  const status = input.status === undefined ? order.status : ORDER_STATUSES.find((item) => item === input.status);
  if (!status) return fail("Pick the order status.");
  const creatorId = input.creatorId === undefined ? order.creatorId : text(input.creatorId, 40);
  if (creatorId && creatorId !== order.creatorId && !sellers(space).includes(creatorId)) return fail("Pick a creator of this campaign.");
  await orders.updateOne({ _id: order._id }, { $set: { status } });
  /* A creator brings in the whole order, with all of its products. */
  await orders.updateMany(order.orderNo ? { campaignId: space.id, orderNo: order.orderNo } : { _id: order._id }, { $set: { creatorId } });
  await logAction(space, "sale", "changed an order", "sales");
  return { ok: true, value: null };
}

export async function removeOrder(space: Space, orderId: string): Promise<Result<null>> {
  if (!accessOf(space, (await settingsOf(space)).costs).money) return DENIED;
  const { orders } = await collections();
  const order = ObjectId.isValid(orderId) ? await orders.findOne({ _id: new ObjectId(orderId), campaignId: space.id }) : null;
  if (!order) return fail("We couldn't find this order.", 404);
  await orders.deleteMany(order.orderNo ? { campaignId: space.id, orderNo: order.orderNo } : { _id: order._id });
  await logAction(space, "sale", "removed an order", "sales");
  return { ok: true, value: null };
}

export async function removeImport(space: Space, importId: string): Promise<Result<null>> {
  if (!accessOf(space, (await settingsOf(space)).costs).money) return DENIED;
  const removed = importId ? await (await collections()).orders.deleteMany({ campaignId: space.id, importId, manual: false }) : null;
  if (!removed?.deletedCount) return fail("We couldn't find this file.", 404);
  await logAction(space, "sale", "removed an imported order file", "sales");
  return { ok: true, value: null };
}

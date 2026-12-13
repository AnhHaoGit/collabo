import { createHash, randomBytes } from "node:crypto";
import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { appUrl } from "@/lib/db/notify";
import { codeOwners, markReturned, productsOf, receiveOrders, type IncomingOrder } from "@/lib/db/campaign-sales";
import { logAction, type Result, type Space } from "@/lib/db/workspace";
import { guessProduct, toDay, toNumber, toStatus } from "@/lib/sales-import";
import { normalCode } from "@/lib/sales-types";
import { currencyOf } from "@/lib/money";
import { seal, unseal } from "@/lib/secret-box";
import { ShopError, isReady, openShop, permissionUrl, readCredits, readOrders, renewTokens, type Credit, type MarketKind } from "@/lib/shop-api";
import { SHOP_KINDS, SHOP_LABEL, SHOP_LIMITS, type ProductMatch, type ShopKind, type ShopsView } from "@/lib/shop-types";
import { dayIn, startOfDay, writesMonthFirst, zoneOf } from "@/lib/zone";

type ConnectionDocument = {
  _id?: ObjectId;
  campaignId: string;
  brandId: string;
  kind: ShopKind;
  shopId: string;
  name: string;
  from: string;
  keepOthers: boolean;
  matches: ProductMatch[];
  unmatched: string[];
  /** Website only: a fingerprint of the key. The key itself is shown once and never stored. */
  keyHash?: string;
  /** Orders changed before this moment have been read. */
  readTo: Date;
  lastAt: Date | null;
  error: string;
  /** A reader pushes this forward first, so two servers never read the same shop. */
  nextAt: Date;
  readingUntil: Date;
  addedBy: string;
  createdAt: Date;
};
/** One per shop and brand, because a shop replaces its tokens every time they are renewed. */
type AccountDocument = { brandId: string; kind: MarketKind; shopId: string; cipher: string; tokens: string; lockedUntil: Date };
type StateDocument = { _id: string; campaignId: string; userId: string; kind: MarketKind; from: string; keepOthers: boolean; at: Date };

const MINUTE = 60_000;
const DAY = 86_400_000;
const EVERY = 3 * 60 * MINUTE;
const CLAIM = 30 * MINUTE;
const WINDOW = 3 * DAY;

let indexes: Promise<void> | undefined;

async function collections(): Promise<{ shops: Collection<ConnectionDocument>; accounts: Collection<AccountDocument>; states: Collection<StateDocument> }> {
  const db = await getDatabase();
  const shops = db.collection<ConnectionDocument>("campaign_shops");
  const accounts = db.collection<AccountDocument>("shop_accounts");
  const states = db.collection<StateDocument>("shop_states");
  indexes ??= (async () => {
    await shops.createIndex({ campaignId: 1, kind: 1 }, { unique: true });
    await shops.createIndex({ keyHash: 1 }, { unique: true, sparse: true });
    await shops.createIndex({ nextAt: 1 });
    await accounts.createIndex({ brandId: 1, kind: 1, shopId: 1 }, { unique: true });
    await states.createIndex({ at: 1 }, { expireAfterSeconds: 1800 });
  })().catch((error) => {
    indexes = undefined;
    throw error;
  });
  await indexes;
  return { shops, accounts, states };
}

const fail = (error: string, status = 422) => ({ ok: false as const, error, status });
const dayOf = (space: Pick<Space, "campaign">, date = new Date()) => dayIn(zoneOf(space.campaign.fields), date);
const startOf = (space: Pick<Space, "campaign">, day: string) => startOfDay(day, zoneOf(space.campaign.fields));
const hash = (key: string) => createHash("sha256").update(key).digest("hex");
const DENIED = fail("Only the brand can connect shops.", 403);
export const callbackUrl = (kind: MarketKind) => appUrl(`/api/shops/${kind}/callback`);

/* ------------------------------------------------------------------ */
/* Connecting                                                          */
/* ------------------------------------------------------------------ */

export async function shopsOf(space: Space): Promise<Result<ShopsView>> {
  if (space.me.origin !== "brand") return DENIED;
  const rows = await (await collections()).shops.find({ campaignId: space.id }).toArray();
  return {
    ok: true,
    value: {
      ready: SHOP_KINDS.filter(isReady),
      hookUrl: appUrl("/api/hooks/orders"),
      shops: rows.map((row) => ({ kind: row.kind, name: row.name, from: row.from, keepOthers: row.keepOthers, matches: row.matches, unmatched: row.unmatched, lastAt: row.lastAt?.toISOString() ?? "", error: row.error, reading: row.readingUntil > new Date() })),
    },
  };
}

function firstDay(space: Space, value: unknown): string | null {
  const day = typeof value === "string" && /^20\d{2}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) ? value : "";
  return day && day <= dayOf(space) && day >= dayOf(space, new Date(Date.now() - SHOP_LIMITS.historyDays * DAY)) ? day : null;
}

type Start = Pick<ConnectionDocument, "kind" | "shopId" | "name" | "from" | "keepOthers" | "keyHash">;
async function saveConnection(space: Pick<Space, "id" | "campaign">, userId: string, start: Start): Promise<void> {
  const now = new Date();
  const { shops } = await collections();
  await shops.updateOne(
    { campaignId: space.id, kind: start.kind },
    { $set: { ...start, brandId: space.campaign.brandId, readTo: startOf(space, start.from), error: "", nextAt: now, readingUntil: new Date(0), addedBy: userId }, $setOnInsert: { matches: [], unmatched: [], lastAt: null, createdAt: now } },
    { upsert: true },
  );
}

/** A website gets a key at once. TikTok Shop and Shopee ask the shop owner on their own page first. */
export async function startShop(space: Space, input: Record<string, unknown>): Promise<Result<{ url?: string; key?: string }>> {
  if (space.me.origin !== "brand") return DENIED;
  const kind = SHOP_KINDS.find((item) => item === input.kind);
  if (!kind) return fail("Pick a shop.");
  if (!isReady(kind)) return fail(`${SHOP_LABEL[kind]} is not set up on this server yet.`, 409);
  const keepOthers = input.keepOthers === true;
  if (kind === "website") {
    const key = `cs_${randomBytes(32).toString("base64url")}`;
    await saveConnection(space, space.viewer.id, { kind, shopId: "", name: "Website", from: dayOf(space), keepOthers, keyHash: hash(key) });
    await logAction(space, "sale", "made a key for website orders", "sales");
    return { ok: true, value: { key } };
  }
  const from = firstDay(space, input.from);
  if (!from) return fail(`Pick a first day in the last ${SHOP_LIMITS.historyDays} days.`);
  const state = randomBytes(24).toString("base64url");
  await (await collections()).states.insertOne({ _id: state, campaignId: space.id, userId: space.viewer.id, kind, from, keepOthers, at: new Date() });
  return { ok: true, value: { url: permissionUrl(kind, state, callbackUrl(kind)) } };
}

/** Which campaign a returning shop owner came from. Works once, and only for the person who started it. */
export async function takeState(state: string, kind: string, userId: string): Promise<StateDocument | null> {
  if (!/^[\w-]{32}$/.test(state)) return null;
  const found = await (await collections()).states.findOneAndDelete({ _id: state, userId });
  return found && found.kind === kind && Date.now() - found.at.getTime() < 30 * MINUTE ? found : null;
}

export async function finishShop(space: Space, state: StateDocument, code: string, shopId: string): Promise<Result<null>> {
  if (space.me.origin !== "brand") return DENIED;
  try {
    const { tokens, shop, name } = await openShop(state.kind, code, shopId);
    const { accounts } = await collections();
    await accounts.updateOne({ brandId: space.campaign.brandId, kind: state.kind, shopId: shop.shopId }, { $set: { cipher: shop.cipher, tokens: seal(JSON.stringify(tokens)), lockedUntil: new Date(0) } }, { upsert: true });
    await saveConnection(space, space.viewer.id, { kind: state.kind, shopId: shop.shopId, name, from: state.from, keepOthers: state.keepOthers });
    await logAction(space, "sale", `connected ${SHOP_LABEL[state.kind]}`, "sales");
    return { ok: true, value: null };
  } catch (error) {
    if (error instanceof ShopError) return fail(error.message, 502);
    throw error;
  }
}

/** { matches?, keepOthers?, read? } */
export async function changeShop(space: Space, kind: string, input: Record<string, unknown>): Promise<Result<null>> {
  if (space.me.origin !== "brand") return DENIED;
  const { shops } = await collections();
  const shop = await shops.findOne({ campaignId: space.id, kind: kind as ShopKind });
  if (!shop) return fail("This shop is not connected.", 404);
  if (shop.readingUntil > new Date()) return fail("Orders are being read right now. Try again in a moment.", 409);
  const set: Partial<ConnectionDocument> = {};
  if (Array.isArray(input.matches)) {
    const products = new Set(productsOf(space).map((product) => product.id));
    const matches = new Map(shop.matches.map((item) => [item.name, item.productId]));
    for (const item of input.matches.slice(0, SHOP_LIMITS.names) as Partial<ProductMatch>[]) {
      if (typeof item?.name === "string" && typeof item.productId === "string" && (!item.productId || products.has(item.productId))) matches.set(item.name.slice(0, 300), item.productId);
    }
    set.matches = [...matches].slice(-SHOP_LIMITS.names * 2).map(([name, productId]) => ({ name, productId }));
    set.unmatched = shop.unmatched.filter((name) => !matches.has(name));
  }
  if (typeof input.keepOthers === "boolean") set.keepOthers = input.keepOthers;
  if (Object.keys(set).length) {
    /* Orders that were left out before may count now. */
    set.readTo = startOf(space, shop.from);
    set.nextAt = new Date();
  } else if (input.read === true) {
    if (shop.lastAt && !shop.error && Date.now() - shop.lastAt.getTime() < 5 * MINUTE) return fail("The orders were read less than 5 minutes ago.", 429);
    set.nextAt = new Date();
  } else return fail("Nothing to change.", 400);
  await shops.updateOne({ _id: shop._id }, { $set: set });
  return { ok: true, value: null };
}

/** The orders that were read stay in the list. */
export async function removeShop(space: Space, kind: string): Promise<Result<null>> {
  if (space.me.origin !== "brand") return DENIED;
  const { shops, accounts } = await collections();
  const shop = await shops.findOneAndDelete({ campaignId: space.id, kind: kind as ShopKind });
  if (!shop) return fail("This shop is not connected.", 404);
  const same = { brandId: shop.brandId, shopId: shop.shopId };
  if (shop.kind !== "website" && !(await shops.findOne({ ...same, kind: shop.kind }))) await accounts.deleteOne({ ...same, kind: shop.kind });
  await logAction(space, "sale", `disconnected ${SHOP_LABEL[shop.kind]}`, "sales");
  return { ok: true, value: null };
}

/* ------------------------------------------------------------------ */
/* Reading TikTok Shop and Shopee                                      */
/* ------------------------------------------------------------------ */

async function freshAccount(shop: ConnectionDocument): Promise<{ token: string; cipher: string }> {
  const { accounts } = await collections();
  const where = { brandId: shop.brandId, kind: shop.kind as MarketKind, shopId: shop.shopId };
  const account = await accounts.findOne(where);
  if (!account) throw new ShopError("Connect the shop again.", true);
  const read = (sealed: string) => JSON.parse(unseal(sealed)) as { access: string; refresh: string; expiresAt: number };
  let tokens;
  try {
    tokens = read(account.tokens);
  } catch {
    throw new ShopError("Connect the shop again.", true);
  }
  if (tokens.expiresAt > Date.now() + 40 * MINUTE) return { token: tokens.access, cipher: account.cipher };
  /* A refresh token works once, so only one reader may use it. */
  const mine = await accounts.findOneAndUpdate({ ...where, tokens: account.tokens, lockedUntil: { $lt: new Date() } }, { $set: { lockedUntil: new Date(Date.now() + 2 * MINUTE) } });
  if (!mine) throw new ShopError("The shop is busy. We will try again.");
  const next = await renewTokens(where.kind, tokens.refresh, shop.shopId);
  await accounts.updateOne(where, { $set: { tokens: seal(JSON.stringify(next)), lockedUntil: new Date(0) } });
  return { token: next.access, cipher: account.cipher };
}

type Match = { productFor: (name: string) => string | null; unmatched: Set<string> };
function matcher(shop: ConnectionDocument, space: Pick<Space, "campaign">): Match {
  const products = productsOf(space);
  const chosen = new Map(shop.matches.map((item) => [item.name, item.productId]));
  const unmatched = new Set(shop.unmatched);
  return {
    unmatched,
    /** "" is a product of another campaign. null is not known yet. */
    productFor(name) {
      const label = name.slice(0, 300);
      const picked = chosen.get(label);
      if (picked !== undefined) return picked && products.some((product) => product.id === picked) ? picked : "";
      const guess = guessProduct(label, products);
      if (guess) return guess;
      if (label && unmatched.size < SHOP_LIMITS.names) unmatched.add(label);
      return null;
    },
  };
}

async function readShop(shop: ConnectionDocument, space: Pick<Space, "id" | "campaign">): Promise<void> {
  const { shops } = await collections();
  const kind = shop.kind as MarketKind;
  const started = Date.now();
  const { token, cipher } = await freshAccount(shop);
  const ref = { shopId: shop.shopId, cipher };
  const owners = await codeOwners(space);
  const match = matcher(shop, space);
  const firstMoment = startOf(space, shop.from).getTime();

  const credits = new Map<string, Credit>();
  /* The shop's affiliate program says who brought an order in. Returns can come weeks later, so old orders are asked again. */
  let warning = "";
  try {
    for await (const page of readCredits(kind, ref, token, Math.floor(Math.max(firstMoment, started - 85 * DAY) / 1000), Math.floor(started / 1000))) {
      for (const credit of page) {
        const before = credits.get(credit.orderNo);
        credits.set(credit.orderNo, before ? { ...before, creator: before.creator || credit.creator, returned: before.returned && credit.returned } : credit);
      }
    }
  } catch (error) {
    if (!(error instanceof ShopError) || error.expired) throw error;
    /* A shop that is not in the affiliate program still has orders to read. */
    warning = `We could not read who brought the orders in. ${error.message}`;
  }

  let from = Math.max(firstMoment, shop.readTo.getTime() - 10 * MINUTE);
  while (from < started && Date.now() - started < 20 * MINUTE) {
    const to = Math.min(from + WINDOW, started);
    for await (const page of readOrders(kind, ref, token, currencyOf(space.campaign.fields), Math.floor(from / 1000), Math.ceil(to / 1000))) {
      const incoming = page.flatMap((order): IncomingOrder[] => {
        if (!order.orderNo || !(order.createdAt * 1000 >= firstMoment)) return [];
        if (order.foreign) warning ||= `Orders in ${order.foreign} were left out, because this campaign counts in ${currencyOf(space.campaign.fields)}.`;
        const credit = credits.get(order.orderNo);
        const lines = order.lines.flatMap((line) => {
          const productId = match.productFor(line.name);
          const status = credit?.returned && line.status === "completed" ? ("returned" as const) : line.status;
          return productId ? [{ ...line, status, name: line.name.slice(0, 300), productId }] : [];
        });
        return lines.length ? [{ orderNo: order.orderNo, day: dayOf(space, new Date(order.createdAt * 1000)), creatorId: owners.get(normalCode(credit?.creator ?? "")) ?? "", code: credit?.creator ?? "", lines }] : [];
      });
      const { full } = await receiveOrders(space, SHOP_LABEL[kind], incoming, { keepOthers: shop.keepOthers, importId: `shop-${kind}`, addedBy: shop.addedBy });
      if (full) throw new ShopError("This campaign has reached its order limit.");
    }
    from = to;
    /* Saved after each part, so a stop in the middle loses nothing. The shop may have been removed meanwhile. */
    const still = await shops.updateOne({ _id: shop._id, createdAt: shop.createdAt }, { $set: { readTo: new Date(to), unmatched: [...match.unmatched], readingUntil: new Date(Date.now() + CLAIM), nextAt: new Date(Date.now() + CLAIM) } });
    if (!still.matchedCount) return;
  }
  await markReturned(space.id, [...credits.values()].filter((credit) => credit.returned).map((credit) => credit.orderNo));
  const done = from >= started;
  await shops.updateOne({ _id: shop._id }, { $set: { error: warning, lastAt: new Date(), nextAt: new Date(done ? Date.now() + EVERY : Date.now()), readingUntil: new Date(0) } });
}

/** Reads the shops that are due, one after the other. */
export async function readDueShops({ campaignId, limit }: { campaignId?: string; limit: number }): Promise<void> {
  const { shops } = await collections();
  const campaigns = (await getDatabase()).collection<Space["campaign"]>("campaigns");
  for (let done = 0; done < limit; done += 1) {
    const now = new Date();
    const claim = new Date(now.getTime() + CLAIM);
    const shop = await shops.findOneAndUpdate({ ...(campaignId ? { campaignId } : {}), kind: { $ne: "website" }, nextAt: { $lte: now } }, { $set: { nextAt: claim, readingUntil: claim } }, { sort: { nextAt: 1 } });
    if (!shop) return;
    const campaign = await campaigns.findOne({ _id: new ObjectId(shop.campaignId) });
    if (!campaign) {
      await shops.deleteOne({ _id: shop._id });
      continue;
    }
    try {
      await readShop(shop, { id: shop.campaignId, campaign });
    } catch (error) {
      if (!(error instanceof ShopError)) console.error("[shops]", error instanceof Error ? error.message : error);
      const expired = error instanceof ShopError && error.expired;
      await shops.updateOne({ _id: shop._id }, { $set: { error: error instanceof ShopError ? error.message : "Something went wrong. We will try again.", readingUntil: new Date(0), nextAt: new Date(Date.now() + (expired ? DAY : 30 * MINUTE)) } });
    }
  }
}

const global_ = globalThis as typeof globalThis & { _collaboShopTimer?: NodeJS.Timeout; _collaboShopRunning?: boolean };

/** Keeps connected shops up to date while the server runs. */
export function startShopLoop() {
  if (global_._collaboShopTimer) return;
  global_._collaboShopTimer = setInterval(async () => {
    if (global_._collaboShopRunning) return;
    global_._collaboShopRunning = true;
    try {
      await readDueShops({ limit: 10 });
    } catch (error) {
      console.error("[shops]", error instanceof Error ? error.message : error);
    } finally {
      global_._collaboShopRunning = false;
    }
  }, 5 * MINUTE);
}

/* ------------------------------------------------------------------ */
/* Orders sent by a website                                            */
/* ------------------------------------------------------------------ */

type Skipped = { id: string; reason: string };

/** { orders: [{ id, date, status, code, items: [{ name, quantity, amount }] }] } */
export async function takeWebsiteOrders(key: string, input: unknown): Promise<Result<{ saved: number; skipped: Skipped[] }>> {
  const { shops } = await collections();
  const shop = /^cs_[\w-]{43}$/.test(key) ? await shops.findOne({ keyHash: hash(key) }) : null;
  if (!shop) return fail("This key does not work.", 401);
  const campaign = await (await getDatabase()).collection<Space["campaign"]>("campaigns").findOne({ _id: new ObjectId(shop.campaignId) });
  if (!campaign) return fail("This campaign is gone.", 410);
  const list = input && typeof input === "object" ? (input as { orders?: unknown }).orders : null;
  if (!Array.isArray(list) || !list.length) return fail("Send { \"orders\": [ … ] } with at least one order.", 400);
  if (list.length > SHOP_LIMITS.ordersPerCall) return fail(`Send up to ${SHOP_LIMITS.ordersPerCall} orders at a time.`, 413);

  const space = { id: shop.campaignId, campaign };
  const match = matcher(shop, space);
  const owners = await codeOwners(space);
  const skipped: Skipped[] = [];
  const incoming = new Map<string, IncomingOrder>();
  for (const raw of list) {
    const order = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const id = typeof order.id === "string" || typeof order.id === "number" ? String(order.id).trim().slice(0, 60) : "";
    const day = typeof order.date === "string" ? (/T.*(Z|[+-]\d{2}:?\d{2})$/.test(order.date) && !Number.isNaN(Date.parse(order.date)) ? dayOf(space, new Date(order.date)) : toDay(order.date, writesMonthFirst(zoneOf(campaign.fields)))) : dayOf(space);
    const status = order.status === undefined ? "pending" : typeof order.status === "string" ? toStatus(order.status) : null;
    const items = Array.isArray(order.items) ? order.items.slice(0, SHOP_LIMITS.itemsPerOrder) : [];
    if (!id || !day || !status || !items.length) {
      skipped.push({ id, reason: !id ? "It has no id." : !day ? "The date is not readable." : !status ? "The status is not readable." : "It has no items." });
      continue;
    }
    const lines: IncomingOrder["lines"] = [];
    let problem = "";
    for (const item of items as Record<string, unknown>[]) {
      const name = typeof item?.name === "string" ? item.name.trim().slice(0, 300) : "";
      const units = Number(item?.quantity);
      const amount = typeof item?.amount === "number" || typeof item?.amount === "string" ? toNumber(item.amount) : null;
      if (!name || !Number.isInteger(units) || units < 1 || amount === null || amount < 0) {
        problem = "Each item needs a name, a quantity and an amount.";
        break;
      }
      const productId = match.productFor(name);
      if (productId) lines.push({ productId, name, units, amount, status });
    }
    if (problem || !lines.length) {
      skipped.push({ id, reason: problem || "None of its products are in this campaign. Match the product names in Sales, then send it again." });
      continue;
    }
    const code = typeof order.code === "string" ? order.code.trim().slice(0, 60) : "";
    incoming.set(id, { orderNo: id, day, creatorId: owners.get(normalCode(code)) ?? "", code, lines });
  }
  const { saved, noCreator, invalid, full } = await receiveOrders(space, "Website", [...incoming.values()], { keepOthers: shop.keepOthers, importId: "shop-website", addedBy: shop.addedBy });
  await shops.updateOne({ _id: shop._id }, { $set: { lastAt: new Date(), unmatched: [...match.unmatched], error: full ? "This campaign has reached its order limit." : "" } });
  if (full) return fail("This campaign has reached its order limit.", 409);
  return { ok: true, value: { saved: saved.length, skipped: [...skipped, ...noCreator.map((id) => ({ id, reason: "Its code does not belong to a creator of this campaign." })), ...invalid.map((id) => ({ id, reason: "The date is in the future or a number is too large." }))] } };
}

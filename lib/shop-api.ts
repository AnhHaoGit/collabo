import { createHmac } from "node:crypto";
import type { OrderStatus } from "@/lib/sales-types";
import { SHOP_RETURN, type ShopKind } from "@/lib/shop-types";

/**
 * TikTok Shop and Shopee open APIs, read only.
 * TikTok Shop: partner.tiktokshop.com/docv2 (sign-your-api-request, get-order-list-202309, search-seller-affiliate-orders-202410)
 * Shopee: open.shopee.com/documents (v2.order.get_order_list, v2.order.get_order_detail, v2.ams.get_conversion_report)
 * Names, phones and addresses of buyers are never read out of the answers.
 */

export type MarketKind = Exclude<ShopKind, "website">;
export type Tokens = { access: string; refresh: string; expiresAt: number };
export type ShopRef = { shopId: string; cipher: string };
export type ShopLine = { name: string; units: number; amount: number; status: OrderStatus };
/** foreign is the currency of an order that is not in the campaign's currency. Those amounts are left out. */
export type ShopOrder = { orderNo: string; createdAt: number; lines: ShopLine[]; foreign?: string };
/** Who brought an order in, as the shop's own affiliate program says. */
export type Credit = { orderNo: string; creator: string; returned: boolean };

export class ShopError extends Error {
  constructor(
    message: string,
    /** The shop has to be connected again. */
    readonly expired = false,
  ) {
    super(message);
  }
}

type Json = Record<string, unknown>;
const object = (value: unknown): Json => (value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {});
const rows = (value: unknown): Json[] => (Array.isArray(value) ? value.map(object) : []);
const text = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");
const hmac = (key: string, value: string) => createHmac("sha256", key).update(value).digest("hex");
const now = () => Math.floor(Date.now() / 1000);

const env = (name: string) => process.env[name]?.trim() ?? "";
const tiktokApp = () => ({ key: env("TIKTOK_SHOP_APP_KEY"), secret: env("TIKTOK_SHOP_APP_SECRET"), service: env("TIKTOK_SHOP_SERVICE_ID") });
const shopeeApp = () => ({ id: env("SHOPEE_PARTNER_ID"), key: env("SHOPEE_PARTNER_KEY") });

export function isReady(kind: ShopKind): boolean {
  return kind === "website" || Object.values(kind === "tiktok" ? tiktokApp() : shopeeApp()).every(Boolean);
}

async function ask(url: URL, init?: RequestInit): Promise<Json> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000), cache: "no-store", redirect: "error" });
  } catch {
    throw new ShopError("The shop did not answer. We will try again.");
  }
  const body = object(await response.json().catch(() => null));
  if (!Object.keys(body).length) throw new ShopError(`The shop answered with an error (${response.status}). We will try again.`);
  return body;
}

/* ------------------------------------------------------------------ */
/* TikTok Shop                                                         */
/* ------------------------------------------------------------------ */

const TIKTOK = "https://open-api.tiktokglobalshop.com";

/** secret + path + every query value in key order + body + secret. */
export function tiktokSign(path: string, query: [string, string][], body: string, secret: string): string {
  const sorted = [...query].filter(([name]) => name !== "sign" && name !== "access_token").sort(([a], [b]) => (a < b ? -1 : 1));
  return hmac(secret, `${secret}${path}${sorted.map(([name, value]) => name + value).join("")}${body}${secret}`);
}

async function tiktokCall(path: string, token: string, query: Record<string, string> = {}, body?: Json): Promise<Json> {
  const app = tiktokApp();
  const url = new URL(path, TIKTOK);
  const sent = body ? JSON.stringify(body) : "";
  for (const [name, value] of Object.entries({ ...query, app_key: app.key, timestamp: String(now()) })) url.searchParams.set(name, value);
  url.searchParams.set("sign", tiktokSign(path, [...url.searchParams], sent, app.secret));
  const answer = await ask(url, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", "x-tts-access-token": token }, ...(body ? { body: sent } : {}) });
  if (answer.code !== 0) {
    const message = text(answer.message).slice(0, 200);
    throw new ShopError(`TikTok Shop said: ${message || `error ${text(answer.code)}`}`, /access.?token|credential|authoriz/i.test(message));
  }
  return object(answer.data);
}

async function tiktokTokens(step: "get" | "refresh", values: Record<string, string>): Promise<Tokens> {
  const app = tiktokApp();
  const url = new URL(`https://auth.tiktok-shops.com/api/v2/token/${step}`);
  for (const [name, value] of Object.entries({ app_key: app.key, app_secret: app.secret, ...values })) url.searchParams.set(name, value);
  const answer = await ask(url);
  const data = object(answer.data);
  if (answer.code !== 0 || !text(data.access_token)) throw new ShopError("TikTok Shop did not accept the sign-in. Connect the shop again.", true);
  /* TikTok sends the moment it ends, not a number of seconds. */
  return { access: text(data.access_token), refresh: text(data.refresh_token), expiresAt: Number(data.access_token_expire_in) * 1000 };
}

const TIKTOK_STATUS: Record<string, OrderStatus> = { DELIVERED: "completed", COMPLETED: "completed", CANCELLED: "cancelled" };

async function* tiktokOrders(shop: ShopRef, token: string, currency: string, from: number, to: number): AsyncGenerator<ShopOrder[]> {
  let next = "";
  do {
    const data = await tiktokCall("/order/202309/orders/search", token, { shop_cipher: shop.cipher, page_size: "50", sort_field: "update_time", sort_order: "ASC", ...(next ? { page_token: next } : {}) }, { update_time_ge: from, update_time_lt: to });
    yield rows(data.orders)
      .filter((order) => order.status !== "UNPAID" && order.is_sample_order !== true)
      .map((order) => ({
        orderNo: text(order.id),
        createdAt: Number(order.create_time),
        foreign: rows(order.line_items).map((line) => text(line.currency)).find((code) => code && code !== currency),
        /* One line is one unit. */
        lines: rows(order.line_items)
          .filter((line) => text(line.currency) === currency && line.is_gift !== true)
          .map((line) => ({ name: text(line.product_name), units: 1, amount: Number(line.sale_price), status: TIKTOK_STATUS[text(line.display_status) || text(order.status)] ?? "pending" })),
      }));
    next = text(data.next_page_token);
  } while (next);
}

async function* tiktokCredits(shop: ShopRef, token: string, from: number, to: number): AsyncGenerator<Credit[]> {
  let next = "";
  do {
    const data = await tiktokCall("/affiliate_seller/202410/orders/search", token, { shop_cipher: shop.cipher, page_size: "100", ...(next ? { page_token: next } : {}) }, { create_time_ge: from, create_time_lt: to });
    yield rows(data.orders).map((order) => {
      const skus = rows(order.skus);
      return { orderNo: text(order.id), creator: text(skus.find((sku) => text(sku.creator_username))?.creator_username), returned: skus.length > 0 && skus.every((sku) => sku.fully_return === "Yes") };
    });
    next = text(data.next_page_token);
  } while (next);
}

/* ------------------------------------------------------------------ */
/* Shopee                                                              */
/* ------------------------------------------------------------------ */

const SHOPEE = "https://partner.shopeemobile.com";

/** Partner, path and time, then the token and shop for calls about a shop. */
export function shopeeSign(parts: { id: string; path: string; time: number; token?: string; shopId?: string }, key: string): string {
  return hmac(key, `${parts.id}${parts.path}${parts.time}${parts.token ?? ""}${parts.shopId ?? ""}`);
}

function shopeeUrl(path: string, token = "", shopId = ""): URL {
  const app = shopeeApp();
  const time = now();
  const url = new URL(path, SHOPEE);
  for (const [name, value] of Object.entries({ partner_id: app.id, timestamp: String(time), ...(token ? { access_token: token, shop_id: shopId } : {}), sign: shopeeSign({ id: app.id, path, time, token, shopId }, app.key) })) url.searchParams.set(name, value);
  return url;
}

async function shopeeCall(path: string, token: string, shopId: string, query: Record<string, string>): Promise<Json> {
  const url = shopeeUrl(path, token, shopId);
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value);
  const answer = await ask(url);
  if (text(answer.error)) throw new ShopError(`Shopee said: ${text(answer.message).slice(0, 200) || text(answer.error)}`, /acce?ss_token|error_auth|no_linked/.test(text(answer.error)));
  return object(answer.response);
}

async function shopeeTokens(path: string, body: Json): Promise<Tokens> {
  const answer = await ask(shopeeUrl(path), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, partner_id: Number(shopeeApp().id) }) });
  if (text(answer.error) || !text(answer.access_token)) throw new ShopError("Shopee did not accept the sign-in. Connect the shop again.", true);
  return { access: text(answer.access_token), refresh: text(answer.refresh_token), expiresAt: Date.now() + Number(answer.expire_in) * 1000 };
}

const SHOPEE_STATUS: Record<string, OrderStatus> = { COMPLETED: "completed", CANCELLED: "cancelled", TO_RETURN: "returned" };

async function* shopeeOrders(shop: ShopRef, token: string, currency: string, from: number, to: number): AsyncGenerator<ShopOrder[]> {
  let cursor = "";
  let more = true;
  while (more) {
    const page = await shopeeCall("/api/v2/order/get_order_list", token, shop.shopId, { time_range_field: "update_time", time_from: String(from), time_to: String(to), page_size: "50", ...(cursor ? { cursor } : {}) });
    const ids = rows(page.order_list).map((order) => text(order.order_sn)).filter(Boolean);
    if (ids.length) {
      const detail = await shopeeCall("/api/v2/order/get_order_detail", token, shop.shopId, { order_sn_list: ids.join(","), response_optional_fields: "item_list" });
      yield rows(detail.order_list)
        .filter((order) => order.order_status !== "UNPAID")
        .map((order) => ({
          orderNo: text(order.order_sn),
          createdAt: Number(order.create_time),
          foreign: order.currency && order.currency !== currency ? text(order.currency) : undefined,
          lines: rows(order.currency && order.currency !== currency ? [] : order.item_list).map((item) => {
            const units = Number(item.model_quantity_purchased);
            const back = Number(item.returned_qty) || 0;
            const status = SHOPEE_STATUS[text(order.order_status)] ?? "pending";
            return { name: text(item.item_name), units, amount: Number(item.model_discounted_price) * units, status: status === "completed" && back >= units ? "returned" : status };
          }),
        }));
    }
    cursor = text(page.next_cursor);
    more = page.more === true && Boolean(cursor);
  }
}

async function* shopeeCredits(shop: ShopRef, token: string, from: number, to: number): AsyncGenerator<Credit[]> {
  /* Shopee stops at 10,000 rows for one question. */
  for (let page = 1; page <= 20; page += 1) {
    const data = await shopeeCall("/api/v2/ams/get_conversion_report", token, shop.shopId, { page_no: String(page), page_size: "500", place_order_time_start: String(from), place_order_time_end: String(to) });
    yield rows(data.list).map((row) => ({ orderNo: text(row.order_sn), creator: text(row.affiliate_username), returned: false }));
    if (data.has_more !== true) return;
  }
}

/* ------------------------------------------------------------------ */
/* One way to use both                                                 */
/* ------------------------------------------------------------------ */

/** Where the shop owner gives permission. */
export function permissionUrl(kind: MarketKind, state: string, callback: string): string {
  if (kind === "tiktok") return `https://services.tiktokshop.com/open/authorize?${new URLSearchParams({ service_id: tiktokApp().service, state })}`;
  const url = shopeeUrl("/api/v2/shop/auth_partner");
  url.searchParams.set("redirect", `${callback}?state=${state}`);
  return url.toString();
}

export async function openShop(kind: MarketKind, code: string, shopId: string): Promise<{ tokens: Tokens; shop: ShopRef; name: string }> {
  if (kind === "shopee") {
    if (!/^\d{1,20}$/.test(shopId)) throw new ShopError(SHOP_RETURN["main-account"]);
    const tokens = await shopeeTokens("/api/v2/auth/token/get", { code, shop_id: Number(shopId) });
    return { tokens, shop: { shopId, cipher: "" }, name: `Shop ${shopId}` };
  }
  const tokens = await tiktokTokens("get", { auth_code: code, grant_type: "authorized_code" });
  const shops = rows((await tiktokCall("/authorization/202309/shops", tokens.access)).shops);
  const shop = shops.find((item) => item.region === "VN");
  if (!shop) throw new ShopError(SHOP_RETURN["no-shop"]);
  return { tokens, shop: { shopId: text(shop.id), cipher: text(shop.cipher) }, name: text(shop.name) || "TikTok Shop" };
}

export function renewTokens(kind: MarketKind, refresh: string, shopId: string): Promise<Tokens> {
  return kind === "tiktok" ? tiktokTokens("refresh", { refresh_token: refresh, grant_type: "refresh_token" }) : shopeeTokens("/api/v2/auth/access_token/get", { refresh_token: refresh, shop_id: Number(shopId) });
}

/** Times are in seconds. */
export const readOrders = (kind: MarketKind, ...rest: [ShopRef, string, string, number, number]) => (kind === "tiktok" ? tiktokOrders : shopeeOrders)(...rest);
export const readCredits = (kind: MarketKind, ...rest: [ShopRef, string, number, number]) => (kind === "tiktok" ? tiktokCredits : shopeeCredits)(...rest);

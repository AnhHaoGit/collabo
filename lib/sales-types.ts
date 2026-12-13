/* Campaign sales: orders, costs and the profit they leave. Shared by API and UI.
   All money is in the campaign's own currency, see lib/money.ts. */

import type { CampaignKpi, PersonRef } from "@/lib/campaign-types";
import type { LinkDay, TrackLink } from "@/lib/link-types";
import { roundMoney } from "@/lib/money";

export const SALES_CHANNELS = ["TikTok Shop", "Shopee", "Lazada", "Website", "Social media", "Other"] as const;
export type SalesChannel = (typeof SALES_CHANNELS)[number];

export const ORDER_STATUSES = ["completed", "pending", "returned", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = { completed: "Delivered", pending: "On the way", returned: "Returned", cancelled: "Cancelled" };

/** Orders that bring money in. */
export const isSale = (status: OrderStatus) => status === "completed" || status === "pending";

export type SalesPartner = {
  creatorId: string;
  /** Discount codes, link tags or shop names that show an order came from this creator. */
  codes: string[];
  /** Percent of the order value. null follows the campaign's rate. */
  commission: number | null;
};

export type ChannelFee = { channel: SalesChannel; percent: number; fixed: number };
/** creatorId: the money was spent on this creator only. "" is shared by the whole campaign. */
export type SpendLine = { id: string; label: string; amount: number; creatorId: string };

export type SalesCosts = {
  /** What one unit costs the brand. A product without an entry is unknown, never 0. */
  products: { id: string; cost: number }[];
  channels: ChannelFee[];
  /** Packing and delivery the shop pays for each order. */
  perOrder: number;
  /** What one returned order costs: delivery both ways, fees that are not paid back. */
  perReturn: number;
  spend: SpendLine[];
  /** Agencies see costs and profit only when the brand turns this on. */
  shareWithAgency: boolean;
};

export const NO_COSTS: SalesCosts = { products: [], channels: [], perOrder: 0, perReturn: 0, spend: [], shareWithAgency: false };

export type SalesProduct = { id: string; name: string; price: number | null };

/** Orders with the same day, channel, product, creator and status, added up. */
export type SalesBucket = { day: string; channel: SalesChannel; productId: string; creatorId: string; status: OrderStatus; orders: number; units: number; revenue: number };

export type SalesView = {
  /** Profit, break-even, forecasts and alerts. */
  pro: boolean;
  access: {
    /** Sees costs and profit, adds orders and codes. */
    money: boolean;
    /** Only the brand decides what the agency sees. */
    share: boolean;
    /** Creators only get their own orders. */
    own: boolean;
  };
  currency: string;
  timezone: string;
  buckets: SalesBucket[];
  products: SalesProduct[];
  partners: SalesPartner[];
  creators: PersonRef[];
  /** The rate written in the campaign budget. */
  commission: number;
  costs: SalesCosts | null;
  budget: { total: number | null; lines: { label: string; amount: number }[] } | null;
  kpis: CampaignKpi[];
  /** day is "" when the platform does not show the date. views is null when it does not show views. */
  posts: { day: string; platform: string; title: string; creatorId: string; views: number | null; reactions: number }[];
  links: TrackLink[];
  /** Shop pages from the campaign info, offered when making a link. */
  shops: { name: string; url: string }[];
  linkDays: LinkDay[];
  imports: { id: string; name: string; at: string; by: string; orders: number }[];
};

export type SalesOrder = {
  id: string;
  orderNo: string;
  day: string;
  channel: SalesChannel;
  productId: string;
  productLabel: string;
  creator: PersonRef | null;
  code: string;
  status: OrderStatus;
  orders: number;
  units: number;
  revenue: number;
  manual: boolean;
};

/** One product line of an order, as read from the shop's file. */
export type ImportLine = { orderNo: string; day: string; productId: string; productLabel: string; creatorId: string; code: string; status: OrderStatus; units: number; revenue: number };

export const SALES_LIMITS = { linesPerCampaign: 30_000, linesPerRequest: 1000, fileRows: 20_000, codes: 10, code: 60, spend: 30, label: 80, money: 100_000_000_000, units: 1_000_000, pageSize: 20 };

export const normalCode = (value: string) => value.trim().replace(/^@/, "").toLowerCase();

/* ------------------------------------------------------------------ */
/* Profit                                                              */
/* ------------------------------------------------------------------ */

export type SalesSummary = {
  orders: number;
  units: number;
  revenue: number;
  pending: number;
  returned: number;
  cancelled: number;
  /** null when the cost of a sold product is not known. */
  goods: number | null;
  fees: number;
  commission: number;
  handling: number;
  returns: number;
  /** Revenue minus everything each sale costs. Campaign spend comes after this. */
  margin: number | null;
};

type Rates = Pick<SalesView, "costs" | "partners" | "commission" | "currency">;

export function commissionOf(creatorId: string, { partners, commission }: Pick<Rates, "partners" | "commission">): number {
  if (!creatorId) return 0;
  return partners.find((partner) => partner.creatorId === creatorId)?.commission ?? commission;
}

export function summarize(buckets: SalesBucket[], rates: Rates): SalesSummary {
  const costs = rates.costs ?? NO_COSTS;
  const unitCost = new Map(costs.products.map((item) => [item.id, item.cost]));
  const fees = new Map(costs.channels.map((item) => [item.channel, item]));
  const out = { orders: 0, units: 0, revenue: 0, pending: 0, returned: 0, cancelled: 0, goods: 0 as number | null, fees: 0, commission: 0, handling: 0, returns: 0 };
  for (const row of buckets) {
    if (row.status === "returned") out.returned += row.orders;
    if (row.status === "cancelled") out.cancelled += row.orders;
    if (!isSale(row.status)) continue;
    if (row.status === "pending") out.pending += row.orders;
    out.orders += row.orders;
    out.units += row.units;
    out.revenue += row.revenue;
    const cost = unitCost.get(row.productId);
    out.goods = cost === undefined || out.goods === null ? null : out.goods + cost * row.units;
    const fee = fees.get(row.channel);
    if (fee) out.fees += (row.revenue * fee.percent) / 100 + fee.fixed * row.orders;
    out.commission += (row.revenue * commissionOf(row.creatorId, rates)) / 100;
  }
  const round = (value: number) => roundMoney(value, rates.currency);
  out.revenue = round(out.revenue);
  out.goods = out.goods === null ? null : round(out.goods);
  out.fees = round(out.fees);
  out.commission = round(out.commission);
  out.handling = round(out.orders * costs.perOrder);
  out.returns = round(out.returned * costs.perReturn);
  const margin = out.goods === null || !rates.costs ? null : round(out.revenue - out.goods - out.fees - out.commission - out.handling - out.returns);
  return { ...out, margin };
}

/** Money put into the campaign. The planned budget stands in until real costs are written down. */
export function spendOf(view: Pick<SalesView, "costs" | "budget">, creatorId = ""): { amount: number; planned: boolean } {
  const lines = view.costs?.spend ?? [];
  if (creatorId) return { amount: lines.filter((line) => line.creatorId === creatorId).reduce((sum, line) => sum + line.amount, 0), planned: false };
  if (lines.length) return { amount: lines.reduce((sum, line) => sum + line.amount, 0), planned: false };
  return { amount: view.budget?.total ?? 0, planned: Boolean(view.budget?.total) };
}

/** What one sale of one product leaves before campaign spend. null when its price or cost is unknown. */
export function unitMargin(product: SalesProduct, channel: SalesChannel, rate: number, costs: SalesCosts, currency: string): number | null {
  const cost = costs.products.find((item) => item.id === product.id)?.cost;
  if (cost === undefined || !product.price) return null;
  const fee = costs.channels.find((item) => item.channel === channel);
  return roundMoney(product.price - cost - (product.price * (fee?.percent ?? 0)) / 100 - (fee?.fixed ?? 0) - costs.perOrder - (product.price * rate) / 100, currency);
}

/** Sales still needed before the campaign pays for itself. null when a sale loses money. */
export function breakEven(spend: number, perOrder: number | null): number | null {
  return perOrder !== null && perOrder > 0 ? Math.ceil(spend / perOrder) : null;
}

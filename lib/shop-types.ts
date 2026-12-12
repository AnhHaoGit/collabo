/* Shops that send their orders to a campaign. Shared by API and UI. */

import type { SalesChannel } from "@/lib/sales-types";

export const SHOP_KINDS = ["tiktok", "shopee", "website"] as const;
export type ShopKind = (typeof SHOP_KINDS)[number];
export const SHOP_LABEL: Record<ShopKind, SalesChannel> = { tiktok: "TikTok Shop", shopee: "Shopee", website: "Website" };

/** productId "" means the product is not part of this campaign. */
export type ProductMatch = { name: string; productId: string };

export type ShopConnection = {
  kind: ShopKind;
  name: string;
  from: string;
  keepOthers: boolean;
  matches: ProductMatch[];
  /** Product names in the shop that nobody has matched yet. */
  unmatched: string[];
  lastAt: string;
  error: string;
  reading: boolean;
};

export type ShopsView = { shops: ShopConnection[]; /** Platforms this server has an app for. */ ready: ShopKind[]; hookUrl: string };

/** What the shop owner reads after coming back from the shop's own page. */
export const SHOP_RETURN = {
  declined: "The shop was not connected, because permission was not given.",
  "no-shop": "This account has no TikTok Shop in Vietnam.",
  "main-account": "Sign in with the account of one shop, not a main account.",
  failed: "The shop could not be connected. Try again in a few minutes.",
} as const;
export type ShopReturn = keyof typeof SHOP_RETURN;

export const SHOP_LIMITS = { historyDays: 90, names: 200, ordersPerCall: 100, itemsPerOrder: 50 };

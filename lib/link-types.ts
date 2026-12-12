/* Tracking links: short links of the campaign that count who opens them. Shared by API and UI. */

import type { SalesChannel } from "@/lib/sales-types";

export type TrackLink = { id: string; code: string; url: string; target: string; label: string; channel: SalesChannel; creatorId: string; clicks: number; people: number; createdAt: string };
export type LinkDay = { day: string; creatorId: string; clicks: number };

export const LINK_LIMITS = { perCampaign: 200, label: 80, target: 1500 };

/** The shop behind an address, so people don't have to pick it. */
export function channelOf(target: string): SalesChannel {
  let host = "";
  try {
    host = new URL(target).hostname.toLowerCase();
  } catch {
    return "Other";
  }
  const is = (...names: string[]) => names.some((name) => host === name || host.endsWith(`.${name}`));
  if (is("tiktok.com", "tokopedia.com")) return "TikTok Shop";
  if (is("shopee.vn", "shopee.com", "shp.ee")) return "Shopee";
  if (is("lazada.vn", "lazada.com")) return "Lazada";
  if (is("facebook.com", "instagram.com", "threads.com", "m.me", "zalo.me", "youtube.com")) return "Social media";
  return "Website";
}

/** A web address that is safe to send people to, or null. */
export function cleanTarget(value: string): string | null {
  try {
    const url = new URL(/^https?:\/\//i.test(value.trim()) ? value.trim() : `https://${value.trim()}`);
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname.includes(".")) return null;
    return url.toString().length <= LINK_LIMITS.target ? url.toString() : null;
  } catch {
    return null;
  }
}

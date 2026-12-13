/* Plans, prices and what each plan includes. Shared by API and UI. */

import { roundMoney } from "@/lib/money";

/** Collabo earns this share on top of what a brand pays a creator or an agency. */
export const COMMISSION_PERCENT = 15;
export const commissionOn = (amount: number, currency: string) => roundMoney((amount * COMMISSION_PERCENT) / 100, currency);

/** Days a brand has to pay the commission on money it paid outside Collabo. */
export const COMMISSION_DUE_DAYS = 14;

export const INTERVALS = ["month", "year"] as const;
export type Interval = (typeof INTERVALS)[number];
export const isInterval = (value: unknown): value is Interval => value === "month" || value === "year";
export const INTERVAL_LABEL: Record<Interval, string> = { month: "Monthly", year: "Yearly" };

/** A brand or agency shares one plan with its whole team. A creator has their own. */
export type AccountKind = "company" | "creator";

export const PLAN_CURRENCY = "USD";
export const PRICES: Record<AccountKind, Record<Interval, number>> = {
  company: { month: 39, year: 372 },
  creator: { month: 9, year: 84 },
};
export const monthlyPrice = (kind: AccountKind, interval: Interval) => (interval === "year" ? PRICES[kind].year / 12 : PRICES[kind].month);
export const yearlySaving = (kind: AccountKind) => PRICES[kind].month * 12 - PRICES[kind].year;
export const yearlySavingPercent = (kind: AccountKind) => Math.floor((yearlySaving(kind) / (PRICES[kind].month * 12)) * 100);

export const FREE = { campaigns: 2, creators: 5, aiSearches: 10, links: 5, historyDays: 7 };
export const PRO = { aiSearches: 300, links: 200 };

export type PlanRow = { label: string; free: string | boolean; pro: string | boolean };

export const PLAN_ROWS: Record<AccountKind, PlanRow[]> = {
  company: [
    { label: "Running campaigns", free: `${FREE.campaigns}`, pro: "No limit" },
    { label: "Creators in each campaign", free: `${FREE.creators}`, pro: "No limit" },
    { label: "Profiles, chat, contracts, content review, files", free: true, pro: true },
    { label: "Orders, revenue and costs", free: true, pro: true },
    { label: "TikTok Shop, Shopee and website orders", free: true, pro: true },
    { label: "AI reads order and cost files", free: true, pro: true },
    { label: "Tracking links in each campaign", free: `${FREE.links}`, pro: `${PRO.links}` },
    { label: "AI searches a month, per person", free: `${FREE.aiSearches}`, pro: `${PRO.aiSearches}` },
    { label: "Daily history in Charts", free: `${FREE.historyDays} days`, pro: "All days" },
    { label: "Profit, break-even, forecasts and alerts", free: false, pro: true },
    { label: "AI sorts comments", free: false, pro: true },
    { label: "Awareness tab", free: false, pro: true },
    { label: "PDF campaign report", free: false, pro: true },
    { label: "Spotlight at the top of creator search", free: false, pro: "KOL/KOC" },
  ],
  creator: [
    { label: "Profile, portfolio and daily statistics", free: true, pro: true },
    { label: "Join campaigns, chat and contracts", free: true, pro: true },
    { label: "Payments held by Collabo, no fee for you", free: true, pro: true },
    { label: "Spotlight at the top of creator search", free: false, pro: true },
    { label: "Pro badge on your card", free: false, pro: true },
    { label: "AI searches a month", free: `${FREE.aiSearches}`, pro: `${PRO.aiSearches}` },
  ],
};

/** The same day one month or year later. 31 January becomes the last day of February. */
export function addInterval(from: Date, interval: Interval): Date {
  const next = new Date(from);
  const day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + (interval === "year" ? 12 : 1));
  const last = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, last));
  return next;
}

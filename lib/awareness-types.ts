/* How well known the brand is before, during and after a campaign. Shared by API and UI. */

import type { SocialStatus } from "@/lib/social-types";

export const SIGNAL_KINDS = ["searches", "mentions"] as const;
export type SignalKind = (typeof SIGNAL_KINDS)[number];
export const SIGNAL_LABEL: Record<SignalKind, string> = { searches: "Brand searches", mentions: "Brand mentions" };
export const SIGNAL_HINT: Record<SignalKind, string> = {
  searches: "Search your brand name in Google Trends and write down its score, or the clicks Search Console shows. Always use the same source.",
  mentions: "Count the new posts that name your brand on one platform, or copy the number from your listening tool.",
};

export type BrandAccount = { key: string; platform: string; url: string; followers: number | null; status: SocialStatus; fetchedAt: string };
export type Awareness = {
  startDate: string;
  endDate: string;
  /** Money put into the campaign, for people who may see it. */
  spend: { amount: number; planned: boolean } | null;
  views: number;
  reactions: number;
  posts: number;
  accounts: BrandAccount[];
  history: { key: string; day: string; followers: number }[];
  signals: { id: string; kind: SignalKind; day: string; value: number }[];
};

export type Phase = "before" | "during" | "after";
export const PHASE_LABEL: Record<Phase, string> = { before: "Before", during: "During", after: "After" };

export function phaseOf(day: string, start: string, end: string): Phase | null {
  if (!start) return null;
  return day < start ? "before" : end && day > end ? "after" : "during";
}

/** Average of the values in each part of the campaign. null when nothing was written down. */
export function phaseAverages(points: { day: string; value: number }[], start: string, end: string): Record<Phase, number | null> {
  const of = (phase: Phase) => {
    const values = points.filter((point) => phaseOf(point.day, start, end) === phase).map((point) => point.value);
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  };
  return { before: of("before"), during: of("during"), after: of("after") };
}

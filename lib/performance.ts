/* CTR, CPA and ROAS of a campaign and of each creator. Everything comes from what is
   already in the dashboard: post views, tracking links, orders and costs. */

import { roundMoney } from "@/lib/money";
import { spendOf, summarize, type SalesView } from "@/lib/sales-types";

export type Performance = {
  /** null: no post shows its views. */
  views: number | null;
  /** null: no tracking link yet. */
  clicks: number | null;
  /** Percent. null until there are both views and a link. */
  ctr: number | null;
  orders: number;
  revenue: number;
  /** Booking costs and commission. null when the viewer may not see costs. */
  cost: number | null;
  /** Cost of one order. */
  cpa: number | null;
  /** Revenue for each unit of money spent. */
  roas: number | null;
};

export type CreatorPerformance = Performance & { creatorId: string };
export type CampaignPerformance = {
  total: Performance;
  creators: CreatorPerformance[];
  /** The views and clicks behind the total CTR: only creators who have both. */
  measured: { views: number; clicks: number; creators: number };
  /** The planned budget stands in for real costs. */
  planned: boolean;
  /** Orders that no creator brought in. They are left out. */
  untagged: number;
};

const add = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
/* More clicks than views means the views are older than the clicks, so the rate says nothing. */
const rate = (clicks: number | null, views: number | null) => (clicks !== null && views && clicks <= views ? (clicks / views) * 100 : null);

function money(orders: number, revenue: number, cost: number | null, currency: string) {
  return { orders, revenue, cost, cpa: cost && orders ? roundMoney(cost / orders, currency) : null, roas: cost && orders ? revenue / cost : null };
}

export function performanceOf(view: SalesView): CampaignPerformance {
  const ids = new Set([...view.creators.map((person) => person.id), ...view.posts.map((post) => post.creatorId), ...view.links.map((link) => link.creatorId), ...view.buckets.map((row) => row.creatorId), ...(view.costs?.spend.map((line) => line.creatorId) ?? [])]);
  ids.delete("");

  const creators = [...ids].map((creatorId): CreatorPerformance => {
    const seen = view.posts.filter((post) => post.creatorId === creatorId && post.views !== null);
    const links = view.links.filter((link) => link.creatorId === creatorId);
    const views = seen.length ? add(seen.map((post) => post.views!)) : null;
    const clicks = links.length ? add(links.map((link) => link.clicks)) : null;
    const sum = summarize(view.buckets.filter((row) => row.creatorId === creatorId), view);
    const cost = view.costs ? roundMoney(spendOf(view, creatorId).amount + sum.commission, view.currency) : null;
    return { creatorId, views, clicks, ctr: rate(clicks, views), ...money(sum.orders, sum.revenue, cost, view.currency) };
  });

  const both = creators.filter((row) => row.ctr !== null);
  const measured = { views: add(both.map((row) => row.views!)), clicks: add(both.map((row) => row.clicks!)), creators: both.length };
  const known = (values: (number | null)[]) => { const real = values.filter((value) => value !== null); return real.length ? add(real) : null; };

  const tagged = summarize(view.buckets.filter((row) => row.creatorId), view);
  const spend = spendOf(view);
  /* A planned budget already has room for commission. */
  const cost = view.costs ? roundMoney(spend.planned ? spend.amount : spend.amount + tagged.commission, view.currency) : null;
  return {
    total: { views: known(creators.map((row) => row.views)), clicks: known(creators.map((row) => row.clicks)), ctr: rate(measured.clicks, measured.views), ...money(tagged.orders, tagged.revenue, cost, view.currency) },
    creators: creators.filter((row) => row.views !== null || row.clicks !== null || row.orders || row.cost),
    measured,
    planned: spend.planned,
    untagged: summarize(view.buckets.filter((row) => !row.creatorId), view).orders,
  };
}

export type Deal = { creatorId: string; now: number; perOrder: number };

/** What each creator costs now, next to a price paid only for real orders. */
export function comparePerOrder(creators: CreatorPerformance[], price: number, currency: string): Deal[] {
  return creators.filter((row) => row.cost).map((row) => ({ creatorId: row.creatorId, now: row.cost!, perOrder: roundMoney(row.orders * price, currency) }));
}

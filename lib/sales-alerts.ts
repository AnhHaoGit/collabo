/* What deserves a look in a campaign, and where its goals are heading. */

import { shortMoney } from "@/lib/money";
import { SALES_CHANNELS, isSale, spendOf, summarize, unitMargin, type SalesBucket, type SalesView } from "@/lib/sales-types";

const DAY = 86_400_000;
const addDays = (day: string, days: number) => new Date(Date.parse(day) + days * DAY).toISOString().slice(0, 10);
const short = (value: number) => new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value);

/**
 * Where a running campaign ends if it keeps the pace of its last two weeks.
 * null before it starts, after it ends, or with less than three days of sales.
 */
export function forecast(buckets: SalesBucket[], metric: "orders" | "revenue", start: string, end: string, today: string): number | null {
  if (!start || !end || today < start || today > end) return null;
  const sales = buckets.filter((row) => isSale(row.status));
  const first = sales.reduce((day, row) => (row.day < day ? row.day : day), today);
  const from = [first, start, addDays(today, -13)].sort()[2];
  const days = (Date.parse(today) - Date.parse(from)) / DAY + 1;
  if (days < 3) return null;
  const total = sales.reduce((sum, row) => sum + row[metric], 0);
  const recent = sales.filter((row) => row.day >= from && row.day <= today).reduce((sum, row) => sum + row[metric], 0);
  return Math.round(total + (recent / days) * ((Date.parse(end) - Date.parse(today)) / DAY));
}

export type Alert = { id: string; tone: "bad" | "warn"; title: string; text: string };

/** Share of finished orders that came back or were cancelled. Orders on the way can still change. */
function lostRate(buckets: SalesBucket[]): { rate: number; orders: number } {
  const done = buckets.filter((row) => row.status !== "pending");
  const orders = done.reduce((sum, row) => sum + row.orders, 0);
  const lost = done.filter((row) => !isSale(row.status)).reduce((sum, row) => sum + row.orders, 0);
  return { rate: orders ? (lost / orders) * 100 : 0, orders };
}

export function alertsOf(view: SalesView, { start, end, today }: { start: string; end: string; today: string }): Alert[] {
  if (view.access.own || !view.pro) return [];
  const out: Alert[] = [];
  const cash = (value: number) => shortMoney(value, view.currency);
  const name = (id: string) => view.creators.find((person) => person.id === id)?.username ?? "A former member";

  for (const creatorId of new Set(view.posts.map((post) => post.creatorId))) {
    /* People need a few days to buy, so fresh posts are left alone. */
    const posts = view.posts.filter((post) => post.creatorId === creatorId && (!post.day || post.day <= addDays(today, -3)));
    const views = posts.reduce((sum, post) => sum + (post.views ?? 0), 0);
    const orders = view.buckets.filter((row) => row.creatorId === creatorId && isSale(row.status)).reduce((sum, row) => sum + row.orders, 0);
    if (views >= 10_000 && !orders && view.buckets.length) out.push({ id: `views-${creatorId}`, tone: "warn", title: `${name(creatorId)} has ${short(views)} views but no orders`, text: "Check that the code or link is in the post, and that the audience fits the product." });
  }

  const recent = lostRate(view.buckets.filter((row) => row.day > addDays(today, -14)));
  const earlier = lostRate(view.buckets.filter((row) => row.day <= addDays(today, -14)));
  const all = lostRate(view.buckets);
  if (recent.orders >= 20 && earlier.orders >= 20 && recent.rate >= 10 && recent.rate >= earlier.rate * 1.5) out.push({ id: "returns-up", tone: "bad", title: "More orders are coming back", text: `${recent.rate.toFixed(0)}% were returned or cancelled in the last 14 days, up from ${earlier.rate.toFixed(0)}%.` });
  else if (all.orders >= 20 && all.rate >= 15) out.push({ id: "returns", tone: "warn", title: `${all.rate.toFixed(0)}% of finished orders were returned or cancelled`, text: "Read the reasons in your shop. Wrong size, late delivery and a product that differs from the video are common ones." });

  if (view.costs) {
    const spend = spendOf(view);
    const budget = view.budget?.total ?? 0;
    if (!spend.planned && budget && spend.amount > budget) out.push({ id: "over", tone: "bad", title: "The campaign is over budget", text: `${cash(spend.amount)} spent of ${cash(budget)}.` });
    else if (!spend.planned && budget && spend.amount >= budget * 0.9) out.push({ id: "budget", tone: "warn", title: "The budget is almost used up", text: `${cash(spend.amount)} spent of ${cash(budget)}.` });

    for (const product of view.products) {
      const channels = SALES_CHANNELS.filter((channel) => view.buckets.some((row) => row.productId === product.id && row.channel === channel));
      const losing = channels.filter((channel) => (unitMargin(product, channel, view.commission, view.costs!, view.currency) ?? 0) < 0);
      if (losing.length) out.push({ id: `unit-${product.id}`, tone: "bad", title: `${product.name} loses money on ${losing.join(", ")}`, text: "The price does not cover the product, the shop fees and the commission." });
    }
    for (const creatorId of new Set(view.costs.spend.map((line) => line.creatorId).filter(Boolean))) {
      const { margin, orders } = summarize(view.buckets.filter((row) => row.creatorId === creatorId), view);
      const paid = spendOf(view, creatorId).amount;
      if (margin !== null && orders && margin < paid) out.push({ id: `creator-${creatorId}`, tone: "warn", title: `${name(creatorId)} has not earned back their cost yet`, text: `${cash(margin)} left from ${orders.toLocaleString("en")} orders, against ${cash(paid)} spent.` });
    }
  }

  for (const kpi of view.kpis) {
    const metric = kpi.metric === "Orders" ? "orders" : "revenue";
    const show = metric === "orders" ? short : cash;
    const expected = forecast(view.buckets, metric, start, end, today);
    if (expected !== null && expected < kpi.target! * 0.95) out.push({ id: `kpi-${kpi.id}`, tone: "warn", title: `${kpi.metric} may miss the goal`, text: `At the pace of the last two weeks the campaign ends near ${show(expected)} of ${show(kpi.target!)}.` });
  }
  return out.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === "bad" ? -1 : 1));
}

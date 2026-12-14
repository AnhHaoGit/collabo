"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Banknote, CircleAlert, MousePointerClick, ShoppingCart } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { MoneyInput, useCampaignPlace } from "@/components/campaigns/money";
import { NoData, Panel, compact, full, percent } from "@/components/campaigns/workspace/charts";
import { ListSkeleton, SectionHead, type TabProps } from "@/components/campaigns/workspace/shared";
import { api, errorText } from "@/components/planner/shared";
import { comparePerOrder, performanceOf, type CreatorPerformance } from "@/lib/performance";
import type { SalesView } from "@/lib/sales-types";

type Metric = "ctr" | "cpa" | "roas";
const METRICS: { id: Metric; label: string; hint: string }[] = [
  { id: "ctr", label: "CTR", hint: "Highest first. The share of views that became a click on the creator's link." },
  { id: "cpa", label: "CPA", hint: "Lowest first. A short bar is good: each order costs less." },
  { id: "roas", label: "ROAS", hint: "Highest first. The line marks 1×, where revenue equals the money spent." },
];
const times = (value: number | null) => (value === null ? "—" : `${value.toFixed(value < 10 ? 2 : 1)}×`);

function Card({ icon, name, meaning, value, tone, sum, text, action }: { icon: ReactNode; name: string; meaning: string; value: string; tone?: "good" | "bad"; sum: string; text: string; action?: { label: string; run: () => void } }) {
  return (
    <section className="card flex min-w-0 flex-col p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mist text-sage-dark">{icon}</span>
        <span className="min-w-0"><span className="block text-[14px] font-semibold text-ink">{name}</span><span className="block text-[12px] text-ink-faint">{meaning}</span></span>
      </div>
      <p className={`mt-4 truncate text-[2rem] font-semibold leading-none tracking-[-0.03em] ${tone === "bad" ? "text-danger" : tone === "good" ? "text-success" : "text-ink"}`}>{value}</p>
      <p className="mt-2 text-[12px] tabular-nums text-ink-soft">{sum}</p>
      <p className="mt-3 border-t border-line pt-3 text-[12.5px] leading-relaxed text-ink-soft">{text}</p>
      {action ? <button type="button" className="btn btn-secondary btn-sm mt-3 self-start" onClick={action.run}>{action.label}</button> : null}
    </section>
  );
}

/** CTR, CPA and ROAS: do people click, what does an order cost, and does the money come back. */
export function PerformanceTab({ campaignId, go }: TabProps) {
  const { money, short, currency, example } = useCampaignPlace();
  const [view, setView] = useState<SalesView | null>(null);
  const [failed, setFailed] = useState("");
  const [metric, setMetric] = useState<Metric>("ctr");
  const [price, setPrice] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setView(await api<SalesView>(`/api/campaigns/${campaignId}/sales`));
      setFailed("");
    } catch (err) {
      setFailed(errorText(err));
    }
  }, [campaignId]);

  useEffect(() => {
    async function run() {
      await load();
    }
    void run();
  }, [load]);

  const header = <SectionHead title="CTR, CPA and ROAS" hint={view?.access.own ? "How often people who see your posts open your link." : "Do people click, what does one order cost, and does the money come back."} />;
  if (!view) {
    return (
      <section className="space-y-5">
        {header}
        {failed ? <div role="alert" className="alert alert-error flex flex-wrap items-center justify-between gap-3"><span>{failed}</span><button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>Try again</button></div> : <ListSkeleton />}
      </section>
    );
  }

  const { total, creators, measured, planned, untagged } = performanceOf(view);
  const costs = total.cost !== null;
  const people = new Map(view.creators.map((person) => [person.id, person]));
  const nameOf = (id: string) => people.get(id)?.username ?? "Former member";
  const manage = view.access.money;

  const ctr = total.ctr !== null
    ? { sum: `${full(measured.clicks)} clicks ÷ ${full(measured.views)} views`, text: `Out of every 1,000 views, about ${(total.ctr * 10).toFixed(total.ctr < 1 ? 1 : 0)} open the shop link.` }
    : total.views === null
      ? { sum: "Views are missing", text: "Add the links of the published posts in Charts. Collabo reads their views every day.", action: { label: "Open Charts", run: () => go("charts") } }
      : total.clicks === null
        ? { sum: "Link clicks are missing", text: manage ? "Make a tracking link for each creator in Sales, and have them share that link." : "The brand makes a tracking link for each creator. Clicks on it are counted here.", ...(manage ? { action: { label: "Open Sales", run: () => go("sales") } } : {}) }
        : { sum: "Not enough data yet", text: "CTR needs views and a tracking link from the same creator. It shows up after the next reading of the posts." };
  const addCosts = { label: "Open Sales", run: () => go("sales") };
  const missing = !total.cost
    ? { sum: "Costs are missing", text: "Write down what you pay the creators under Costs in Sales.", action: addCosts }
    : { sum: "No orders from creators yet", text: "Give each creator a code or a tracking link in Sales, then import the orders.", action: addCosts };
  const cpa = total.cpa !== null ? { sum: `${money(total.cost!)} ÷ ${full(total.orders)} orders`, text: `You pay ${money(total.cpa)} in fees and commission for each order the creators bring in.` } : missing;
  const roas = total.roas !== null
    ? { sum: `${money(total.revenue)} ÷ ${money(total.cost!)}`, text: total.roas >= 1 ? `Each ${money(1)} you spend brings back ${total.roas.toFixed(2)} in revenue. The cost of the products is not taken off.` : "The creators bring in less revenue than they cost so far." }
    : missing;

  const shown = costs ? METRICS.find((item) => item.id === metric)! : METRICS[0];
  const show = (value: number | null) => (value === null ? "—" : shown.id === "ctr" ? percent(value) : shown.id === "cpa" ? short(value) : times(value));
  const ranked = creators.filter((row) => row[shown.id] !== null).sort((a, b) => (shown.id === "cpa" ? a.cpa! - b.cpa! : b[shown.id]! - a[shown.id]!));
  const top = Math.max(...ranked.map((row) => row[shown.id]!), shown.id === "roas" ? 1 : 0) || 1;

  const columns: { label: string; value: (row: CreatorPerformance) => string }[] = [
    { label: "Views", value: (row) => compact(row.views) },
    { label: "Clicks", value: (row) => (row.clicks === null ? "—" : full(row.clicks)) },
    { label: "CTR", value: (row) => percent(row.ctr) },
    { label: "Orders", value: (row) => full(row.orders) },
    { label: "Revenue", value: (row) => short(row.revenue) },
    ...(costs ? [
      { label: "Cost", value: (row: CreatorPerformance) => (row.cost ? short(row.cost) : "—") },
      { label: "CPA", value: (row: CreatorPerformance) => (row.cpa === null ? "—" : short(row.cpa)) },
      { label: "ROAS", value: (row: CreatorPerformance) => times(row.roas) },
    ] : []),
  ];

  const deals = price ? comparePerOrder(creators, price, currency) : [];
  const now = deals.reduce((sum, deal) => sum + deal.now, 0);
  const perOrder = deals.reduce((sum, deal) => sum + deal.perOrder, 0);
  const verdict = (current: number, other: number) => (current === other ? "Same cost" : other < current ? `Pay per order saves ${short(current - other)}` : `Your deal saves ${short(other - current)}`);

  const notes = [
    ...(costs && planned ? ["The planned budget stands in for the real campaign costs. Write down what you really spent in Sales."] : []),
    ...(untagged ? [`${full(untagged)} order${untagged === 1 ? " has" : "s have"} no creator and ${untagged === 1 ? "is" : "are"} left out.`] : []),
  ];

  return (
    <section className="charts space-y-5">
      {header}

      {notes.length ? (
        <ul className="grid gap-2">
          {notes.map((note) => <li key={note} className="flex items-start gap-3 rounded-2xl border border-line bg-cream/70 px-4 py-2.5 text-[12.5px] leading-relaxed text-ink-soft"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-sage-dark" /> {note}</li>)}
        </ul>
      ) : null}

      <div className={`grid grid-cols-[minmax(0,1fr)] gap-4 ${costs ? "lg:grid-cols-3" : ""}`}>
        <Card icon={<MousePointerClick className="h-4 w-4" />} name="CTR" meaning="Click-through rate" value={percent(total.ctr)} {...ctr} />
        {costs ? (
          <>
            <Card icon={<ShoppingCart className="h-4 w-4" />} name="CPA" meaning="Cost per order" value={total.cpa === null ? "—" : short(total.cpa)} {...cpa} />
            <Card icon={<Banknote className="h-4 w-4" />} name="ROAS" meaning="Return on ad spend" value={times(total.roas)} tone={total.roas === null ? undefined : total.roas >= 1 ? "good" : "bad"} {...roas} />
          </>
        ) : null}
      </div>

      {view.access.own ? null : (
        <>
          <Panel
            top
            title="Creators compared"
            hint={shown.hint}
            action={costs ? <div className="flex gap-1.5">{METRICS.map((item) => <button key={item.id} type="button" className="chip" data-active={metric === item.id} aria-pressed={metric === item.id} onClick={() => setMetric(item.id)}>{item.label}</button>)}</div> : undefined}
          >
            {ranked.length ? (
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-4">
                {ranked.map((row) => (
                  <li key={row.creatorId} className="flex items-center gap-3">
                    <Avatar src={people.get(row.creatorId)?.avatarUrl} name={nameOf(row.creatorId)} size="sm" className="shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3 text-[12.5px]"><span className="truncate text-ink">{nameOf(row.creatorId)}</span><span className="shrink-0 font-semibold tabular-nums text-ink">{show(row[shown.id])}</span></span>
                      <span className="relative mt-1.5 block h-2.5 rounded-r bg-cream" aria-hidden>
                        <span className="block h-full rounded-r bg-sage" style={{ width: `${Math.max((row[shown.id]! / top) * 100, row[shown.id] ? 1 : 0)}%` }} />
                        {shown.id === "roas" ? <span className="absolute -inset-y-1 border-l-2 border-ink-soft" style={{ left: `${Math.min((1 / top) * 100, 99.5)}%` }} /> : null}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : <NoData title={`No ${shown.label} for any creator yet`} text={shown.id === "ctr" ? "A creator needs a post with views in Charts and a tracking link in Sales." : "A creator needs orders, and costs linked to them or a commission, in Sales."} />}
          </Panel>

          {creators.length ? (
            <Panel top title="All numbers" hint={costs ? "Cost is what you spend on that creator plus their commission. Costs shared by the whole campaign only count in the totals above." : undefined}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-right text-[12.5px] tabular-nums">
                  <thead className="text-[11.5px] text-ink-faint"><tr className="border-b border-line"><th className="py-2 pr-3 text-left font-normal">Creator</th>{columns.map((column) => <th key={column.label} className="px-2 py-2 font-normal">{column.label}</th>)}</tr></thead>
                  <tbody>{creators.map((row) => <tr key={row.creatorId} className="border-b border-line/70 last:border-0"><td className="max-w-[11rem] truncate py-2.5 pr-3 text-left font-medium text-ink">{nameOf(row.creatorId)}</td>{columns.map((column) => <td key={column.label} className="px-2 py-2.5 text-ink">{column.value(row)}</td>)}</tr>)}</tbody>
                </table>
              </div>
            </Panel>
          ) : null}

          {costs ? (
            <Panel top title="Fixed fee or pay per order?" hint="Type a price you would pay for each order. See what every creator would have cost with that deal.">
              <div className="flex flex-wrap items-end gap-3">
                <label className="grid w-full gap-1.5 sm:w-60"><span className="field-label">Price for one order</span><MoneyInput ariaLabel="Price for one order" currency={currency} placeholder={example(2)} value={price} onChange={setPrice} /></label>
                {total.cpa !== null ? <button type="button" className="btn btn-secondary btn-sm mb-1" onClick={() => setPrice(total.cpa)}>Use today&apos;s CPA, {short(total.cpa)}</button> : null}
              </div>
              {price && deals.length ? (
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[520px] text-right text-[12.5px] tabular-nums">
                    <thead className="text-[11.5px] text-ink-faint"><tr className="border-b border-line"><th className="py-2 pr-3 text-left font-normal">Creator</th><th className="px-2 py-2 font-normal">Cost now</th><th className="px-2 py-2 font-normal">Pay per order</th><th className="py-2 pl-2 font-normal">Result</th></tr></thead>
                    <tbody>
                      {deals.map((deal) => <tr key={deal.creatorId} className="border-b border-line/70"><td className="max-w-[11rem] truncate py-2.5 pr-3 text-left font-medium text-ink">{nameOf(deal.creatorId)}</td><td className="px-2 py-2.5 text-ink">{short(deal.now)}</td><td className="px-2 py-2.5 text-ink">{short(deal.perOrder)}</td><td className="py-2.5 pl-2 text-ink-soft">{verdict(deal.now, deal.perOrder)}</td></tr>)}
                    </tbody>
                    <tfoot><tr className="font-semibold text-ink"><td className="py-2.5 pr-3 text-left">All creators</td><td className="px-2 py-2.5">{short(now)}</td><td className="px-2 py-2.5">{short(perOrder)}</td><td className="py-2.5 pl-2">{verdict(now, perOrder)}</td></tr></tfoot>
                  </table>
                </div>
              ) : price ? <p className="mt-4 text-[12.5px] text-ink-soft">Link a cost to a creator in Sales first, so there is something to compare.</p> : null}
            </Panel>
          ) : null}
        </>
      )}

      <p className="text-[11.5px] leading-relaxed text-ink-faint">Views come from the posts in Charts, clicks from tracking links, orders{costs ? " and costs" : ""} from Sales. Returned and cancelled orders don&apos;t count. CTR only uses creators who have both views and a link.</p>
    </section>
  );
}

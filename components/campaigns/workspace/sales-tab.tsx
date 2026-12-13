"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { Check, CircleAlert, Coins, Copy, FileText, PencilLine, Plug, ShoppingBag, Ticket, Upload } from "lucide-react";
import { ProBadge, ProLock, useUnlock } from "@/components/billing/shared";
import { Avatar } from "@/components/avatar";
import { api, errorText } from "@/components/planner/shared";
import { EmptyBox, ListSkeleton, SectionHead, type TabProps } from "@/components/campaigns/workspace/shared";
import { NoData, Panel, RankBars, TimeChart, full, percent, type DayMark, type DayValue } from "@/components/campaigns/workspace/charts";
import { CodesForm, CostsForm, OrderForm } from "@/components/campaigns/workspace/sales-forms";
import { ImportForm } from "@/components/campaigns/workspace/sales-import";
import { Alerts, Funnel, LinkForm, LinksPanel } from "@/components/campaigns/workspace/sales-links";
import { OrderList } from "@/components/campaigns/workspace/sales-orders";
import { ShopsForm, useShopReturn } from "@/components/campaigns/workspace/sales-shops";
import { alertsOf, forecast } from "@/lib/sales-alerts";
import { ORDER_STATUSES, ORDER_STATUS_LABEL, SALES_CHANNELS, breakEven, commissionOf, isSale, spendOf, summarize, unitMargin, type SalesBucket, type SalesChannel, type SalesSummary, type SalesView } from "@/lib/sales-types";
import { useCampaignPlace } from "@/components/campaigns/money";

type FormName = "costs" | "codes" | "order" | "import" | "link" | "shops";
type Metric = "orders" | "units" | "revenue";
const METRICS: { id: Metric; label: string }[] = [{ id: "orders", label: "Orders" }, { id: "units", label: "Units" }, { id: "revenue", label: "Revenue" }];
const PERIODS = [{ days: 7, label: "7 days" }, { days: 30, label: "30 days" }, { days: 365, label: "All" }];

/** Every day from the first order to the last, with empty days as 0. */
function daysOf(buckets: SalesBucket[], metric: Metric, running: boolean): DayValue[] {
  const days = new Map<string, number>();
  for (const row of buckets) if (isSale(row.status)) days.set(row.day, (days.get(row.day) ?? 0) + row[metric]);
  const known = [...days.keys()].sort();
  if (!known.length) return [];
  const out: DayValue[] = [];
  let total = 0;
  for (let at = Date.parse(known[0]); at <= Date.parse(known[known.length - 1]); at += 86_400_000) {
    const day = new Date(at).toISOString().slice(0, 10);
    const value = days.get(day) ?? 0;
    total += value;
    out.push({ day, value: running ? total : value });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

function Tile({ label, value, title, note, tone }: { label: string; value: string; title?: string; note: ReactNode; tone?: "good" | "bad" }) {
  return (
    <div className="stat-tile card min-w-0 p-4">
      <span className="block text-[12px] text-ink-soft">{label}</span>
      <span className={`mt-1 block truncate text-[1.4rem] font-semibold leading-tight tracking-[-0.02em] ${tone === "bad" ? "text-danger" : tone === "good" ? "text-success" : "text-ink"}`} title={title}>{value}</span>
      <span className="mt-1 block text-[11.5px] leading-snug text-ink-faint">{note}</span>
    </div>
  );
}

type Step = { label: string; amount: number; kind: "start" | "cost" | "end" };

/** How revenue turns into profit: each cost starts where the one above it ended. */
function Waterfall({ steps }: { steps: Step[] }) {
  const { money } = useCampaignPlace();
  const bars = steps.reduce<{ from: number; to: number; level: number }[]>((rows, step) => {
    const level = rows.length ? rows[rows.length - 1].level : 0;
    if (step.kind !== "cost") return [...rows, { from: 0, to: step.amount, level: step.amount }];
    return [...rows, { from: level, to: level - step.amount, level: level - step.amount }];
  }, []);
  const low = Math.min(0, ...bars.flatMap((bar) => [bar.from, bar.to]));
  const high = Math.max(1, ...bars.flatMap((bar) => [bar.from, bar.to]));
  const at = (value: number) => ((value - low) / (high - low)) * 100;
  return (
    <ol className="grid gap-3">
      {steps.map((step, index) => {
        const bar = bars[index];
        const loss = step.kind === "end" && step.amount < 0;
        return (
          <li key={step.label} className={step.kind === "end" ? "border-t border-line pt-3" : ""}>
            <p className="flex items-baseline justify-between gap-3 text-[12.5px]">
              <span className={step.kind === "cost" ? "text-ink-soft" : "font-semibold text-ink"}>{step.label}</span>
              <span className={`shrink-0 tabular-nums ${step.kind === "cost" ? "text-ink" : "font-semibold"} ${loss ? "text-danger" : step.kind === "end" ? "text-success" : "text-ink"}`}>{money(step.kind === "cost" ? -step.amount : step.amount)}</span>
            </p>
            <span className="relative mt-1.5 block h-2.5 rounded bg-cream" aria-hidden>
              <span
                className={`absolute inset-y-0 rounded ${step.kind === "cost" ? "bg-moss" : loss ? "bg-danger" : step.kind === "end" ? "bg-success" : "bg-sage"}`}
                style={{ left: `${at(Math.min(bar.from, bar.to))}%`, width: `${bar.from === bar.to ? 0 : Math.max(at(Math.max(bar.from, bar.to)) - at(Math.min(bar.from, bar.to)), 0.6)}%` }}
              />
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Progress({ label, value, target, show }: { label: string; value: number; target: number; show: (value: number) => string }) {
  const share = Math.max(0, (value / target) * 100);
  return (
    <div>
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-[12.5px]">
        <span className="text-ink">{label}</span>
        <span className="tabular-nums text-ink-soft"><strong className="font-semibold text-ink">{show(value)}</strong> of {show(target)} · {Math.floor(share)}%</span>
      </p>
      <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-cream" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.floor(share))}>
        <div className={`h-full rounded-full transition-[width] ${share >= 100 ? "bg-success" : "bg-sage"}`} style={{ width: `${Math.min(share, 100)}%` }} />
      </div>
    </div>
  );
}

type Row = { id: string; lead?: ReactNode; label: string; note: string; facts: { label: string; value: string; title?: string; tone?: "good" | "bad" }[] };

function FactList({ rows, onPick }: { rows: Row[]; onPick?: (id: string) => void }) {
  return (
    <ol className="divide-y divide-line">
      {rows.map((row, index) => (
        <li key={row.id} className="grid gap-3 py-3.5 first:pt-0 last:pb-0 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:items-center lg:gap-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="w-4 shrink-0 text-center text-[12px] tabular-nums text-ink-faint">{index + 1}</span>
            {row.lead}
            <span className="min-w-0">
              {onPick && row.id !== "none" ? <button type="button" className="block max-w-full truncate text-left text-[13px] font-medium text-ink hover:underline" onClick={() => onPick(row.id)}>{row.label}</button> : <span className="block truncate text-[13px] font-medium text-ink" title={row.label}>{row.label}</span>}
              <span className="block truncate text-[11.5px] text-ink-faint">{row.note}</span>
            </span>
          </div>
          <dl className="grid grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))] gap-x-3 gap-y-2">
            {row.facts.map((fact) => (
              <div key={fact.label} className="min-w-0" title={fact.title}>
                <dt className="text-[11px] text-ink-faint">{fact.label}</dt>
                <dd className={`truncate text-[13px] font-semibold tabular-nums ${fact.tone === "bad" ? "text-danger" : fact.tone === "good" ? "text-success" : "text-ink"}`}>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ol>
  );
}

const toneOf = (value: number | null) => (value === null ? undefined : value < 0 ? "bad" as const : "good" as const);

/* ------------------------------------------------------------------ */
/* Profit panels                                                       */
/* ------------------------------------------------------------------ */

function BreakEvenPanel({ view, sum, spend, onCosts }: { view: SalesView; sum: SalesSummary; spend: number; onCosts: () => void }) {
  const { money } = useCampaignPlace();
  const costs = view.costs!;
  /* Before the first sale, the average product and its first shop stand in. */
  const channel = costs.channels[0]?.channel ?? SALES_CHANNELS[0];
  const planned = view.products.map((product) => unitMargin(product, channel, view.commission, costs, view.currency)).filter((value): value is number => value !== null);
  const real = sum.orders ? (sum.margin === null ? null : sum.margin / sum.orders) : planned.length ? planned.reduce((total, value) => total + value, 0) / planned.length : null;
  const needed = breakEven(spend, real);
  const left = needed === null ? 0 : needed - sum.orders;
  return (
    <Panel title="Break-even" hint="How many orders it takes to earn back what the campaign costs.">
      {!spend ? (
        <NoData title="No campaign costs yet" text="Add creator fees, ads and other costs to see when the campaign pays for itself." />
      ) : real === null ? (
        <NoData title="A cost is missing" text="Add the cost of one unit for each product that was sold." />
      ) : needed === null ? (
        <div className="rounded-2xl border border-line bg-cream/60 px-5 py-5 text-[13px] leading-relaxed text-ink-soft">
          <p className="font-semibold text-danger">Each order loses {money(Math.abs(real))}</p>
          <p className="mt-1">More sales will not earn the campaign back. Look at the price, the cost of one unit, the fees or the commission.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          <Progress label={left > 0 ? `${full(left)} more orders to break even` : "The campaign has paid for itself"} value={sum.orders} target={needed} show={full} />
          <dl className="grid grid-cols-2 gap-3 text-[12px]">
            <div><dt className="text-ink-faint">{sum.orders ? "Left from each order" : "Expected from each order"}</dt><dd className="mt-0.5 text-[13.5px] font-semibold tabular-nums text-ink">{money(real)}</dd></div>
            <div><dt className="text-ink-faint">To earn back</dt><dd className="mt-0.5 text-[13.5px] font-semibold tabular-nums text-ink">{money(spend)}</dd></div>
          </dl>
        </div>
      )}
      {view.products.length && !planned.length ? <button type="button" className="btn btn-secondary btn-sm mt-4 self-start" onClick={onCosts}>Add costs</button> : null}
    </Panel>
  );
}

function UnitPanel({ view, rate, sold }: { view: SalesView; rate: number; sold: SalesChannel[] }) {
  const { money } = useCampaignPlace();
  const costs = view.costs!;
  const shops = SALES_CHANNELS.filter((item) => sold.includes(item) || costs.channels.some((fee) => fee.channel === item));
  const [picked, setPicked] = useState("");
  const channel = shops.find((item) => item === picked) ?? shops[0] ?? SALES_CHANNELS[0];
  return (
    <Panel
      top
      title="What one sale leaves"
      hint={`At the full price, with ${rate}% commission, before campaign costs.`}
      action={shops.length > 1 ? <select className="field !w-auto !py-1.5 !text-[12px]" value={channel} aria-label="Shop" onChange={(event) => setPicked(event.target.value)}>{shops.map((item) => <option key={item}>{item}</option>)}</select> : undefined}
    >
      {view.products.length ? (
        <ul className="grid gap-3">
          {view.products.map((product) => {
            const left = unitMargin(product, channel, rate, costs, view.currency);
            return (
              <li key={product.id} className="flex items-baseline justify-between gap-3 text-[12.5px]">
                <span className="min-w-0"><span className="block truncate text-ink">{product.name}</span><span className="text-[11.5px] text-ink-faint">{product.price ? `Price ${money(product.price)}` : "No price in the campaign info"}</span></span>
                <span className="shrink-0 text-right">
                  <span className={`block font-semibold tabular-nums ${left === null ? "text-ink-faint" : left < 0 ? "text-danger" : "text-success"}`}>{left === null ? "—" : money(left)}</span>
                  <span className="text-[11.5px] text-ink-faint">{left === null ? "Price or cost missing" : `${percent((left / product.price!) * 100)} of the price`}</span>
                </span>
              </li>
            );
          })}
        </ul>
      ) : <NoData title="No products" text="Add products in Campaign info." />}
    </Panel>
  );
}

/* ------------------------------------------------------------------ */
/* Tab                                                                 */
/* ------------------------------------------------------------------ */

/** What the campaign sold, what it cost and what is left. */
export function SalesTab({ campaignId, data }: TabProps) {
  const place = useCampaignPlace();
  const { money, short, round } = place;
  const fact = (label: string, value: number | null, tone?: "good" | "bad", missing = "Add the missing costs first") => ({ label, value: value === null ? "—" : short(value), title: value === null ? missing : money(value), tone });
  const url = `/api/campaigns/${campaignId}/sales`;
  const [view, setView] = useState<SalesView | null>(null);
  const [failed, setFailed] = useState("");
  const [form, setForm] = useState<FormName | null>(null);
  const [creator, setCreator] = useState("");
  const [metric, setMetric] = useState<Metric>("orders");
  const [kind, setKind] = useState<"line" | "columns">("columns");
  const [period, setPeriod] = useState(30);

  const load = useCallback(async () => {
    try {
      setView(await api<SalesView>(url));
      setFailed("");
    } catch (err) {
      setFailed(errorText(err));
    }
  }, [url]);

  useEffect(() => {
    async function run() {
      await load();
    }
    void run();
  }, [load]);
  useUnlock(view?.pro === false && !view.access.own, load);

  useShopReturn();

  const manage = view?.access.money ?? false;
  const header = (
    <SectionHead title="Sales" hint={view?.access.own ? "The orders that came in with your code, and your commission." : "What the campaign sold, what it cost and what is left."}>
      {view && !view.access.own && !view.pro ? <Link className="btn btn-secondary btn-sm" href="/app/billing"><FileText className="h-3.5 w-3.5" /> PDF report <ProBadge /></Link> : null}
      {view && !view.access.own && view.pro ? <a className="btn btn-secondary btn-sm" href={`/app/print/campaign/${campaignId}?print=1`} target="_blank" rel="noreferrer"><FileText className="h-3.5 w-3.5" /> PDF report</a> : null}
      {manage ? (
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setForm("costs")}><Coins className="h-3.5 w-3.5" /> Costs</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setForm("codes")}><Ticket className="h-3.5 w-3.5" /> Creator codes</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setForm("order")}><PencilLine className="h-3.5 w-3.5" /> Add by hand</button>
          {view?.access.share ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => setForm("shops")}><Plug className="h-3.5 w-3.5" /> Connect shops</button> : null}
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setForm("import")}><Upload className="h-3.5 w-3.5" /> Import orders</button>
        </>
      ) : null}
    </SectionHead>
  );

  if (!view) {
    return (
      <section className="space-y-5">
        {header}
        {failed ? <div role="alert" className="alert alert-error flex flex-wrap items-center justify-between gap-3"><span>{failed}</span><button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>Try again</button></div> : <ListSkeleton />}
      </section>
    );
  }

  const formProps = { url, view, onClose: () => setForm(null), onSaved: load };
  const modal = form === "costs" ? <CostsForm {...formProps} /> : form === "codes" ? <CodesForm {...formProps} /> : form === "order" ? <OrderForm {...formProps} /> : form === "import" ? <ImportForm {...formProps} /> : form === "link" ? <LinkForm {...formProps} shops={view.shops} /> : form === "shops" ? <ShopsForm {...formProps} /> : null;

  const { costs, access, pro } = view;
  const people = new Map(view.creators.map((person) => [person.id, person]));
  const sellers = [...new Set([...view.buckets.map((row) => row.creatorId), ...(costs?.spend.map((line) => line.creatorId) ?? [])])];
  const picked = sellers.includes(creator) && creator ? creator : "";
  const buckets = picked ? view.buckets.filter((row) => row.creatorId === picked) : view.buckets;
  const sum = summarize(buckets, view);
  const spend = spendOf(view, picked);
  const today = place.today();
  const run = { start: data.campaign.startDate, end: data.campaign.endDate, today };
  const profit = sum.margin === null ? null : round(sum.margin - spend.amount);
  const everyOrder = sum.orders + sum.returned + sum.cancelled;
  const lost = sum.returned + sum.cancelled;

  const soldProducts = new Set(view.buckets.filter((row) => isSale(row.status)).map((row) => row.productId));
  const noCost = costs ? view.products.filter((product) => !costs.products.some((item) => item.id === product.id)) : [];
  const soldNoCost = noCost.filter((product) => soldProducts.has(product.id));
  const goneProduct = [...soldProducts].some((id) => !view.products.some((product) => product.id === id));
  const soldChannels = SALES_CHANNELS.filter((channel) => view.buckets.some((row) => row.channel === channel && isSale(row.status)));
  const noFee = costs ? soldChannels.filter((channel) => (channel === "TikTok Shop" || channel === "Shopee" || channel === "Lazada") && !costs.channels.some((fee) => fee.channel === channel)) : [];
  const untagged = view.buckets.filter((row) => !row.creatorId && isSale(row.status)).reduce((total, row) => total + row.orders, 0);

  const steps = [
    { id: "costs" as const, title: "Write down the costs", text: "Cost of one unit, shop fees, campaign costs.", done: Boolean(costs?.products.length && costs.spend.length) },
    { id: "codes" as const, title: "Give each creator a code", text: "So each order finds its creator.", done: view.partners.some((partner) => partner.codes.length) },
    { id: "import" as const, title: "Add the orders", text: "Import the shop's file or type them in.", done: view.buckets.length > 0 },
  ];
  const setup = manage && steps.some((step) => !step.done) ? (
    <ol className="grid gap-3 sm:grid-cols-3" aria-label="Set up sales">
      {steps.map((step, index) => (
        <li key={step.id}>
          <button type="button" className="card flex h-full w-full items-start gap-3 p-4 text-left transition-colors hover:border-moss" onClick={() => setForm(step.id)}>
            <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-semibold ${step.done ? "bg-success text-white" : "bg-mist text-sage-dark"}`}>{step.done ? <Check className="h-3.5 w-3.5" aria-label="Done" /> : index + 1}</span>
            <span className="min-w-0"><span className="block text-[13px] font-semibold text-ink">{step.title}</span><span className="mt-0.5 block text-[12px] leading-snug text-ink-soft">{step.text}</span></span>
          </button>
        </li>
      ))}
    </ol>
  ) : null;

  const myCodes = access.own ? view.partners.flatMap((partner) => partner.codes) : [];
  const mine = access.own ? (
    <div className="card flex flex-wrap items-center gap-x-5 gap-y-3 p-4 sm:px-6">
      <span className="text-[12.5px] text-ink-soft">{myCodes.length ? "Your code" : "The brand has not given you a code yet."}</span>
      {myCodes.map((code) => (
        <button key={code} type="button" className="chip inline-flex max-w-full items-center gap-1.5" title="Copy" onClick={() => navigator.clipboard.writeText(code).then(() => toast.success("Code copied."), () => toast.error("Could not copy the code."))}><span className="truncate">{code}</span> <Copy className="h-3 w-3 shrink-0" /></button>
      ))}
      <span className="text-[12.5px] text-ink-soft">Commission <strong className="font-semibold text-ink">{view.partners[0]?.commission ?? view.commission}%</strong></span>
    </div>
  ) : null;

  if (!view.buckets.length) {
    return (
      <section className="charts space-y-5">
        {header}
        {setup}
        {mine}
        <Alerts items={alertsOf(view, run)} />
        {view.links.length || view.posts.length ? <Funnel view={view} sum={sum} creatorId="" /> : null}
        {manage || view.links.length ? <LinksPanel url={url} view={view} creatorId="" onAdd={() => setForm("link")} onChanged={load} /> : null}
        {manage && pro && costs && costs.products.length ? (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
            <BreakEvenPanel view={view} sum={sum} spend={spend.amount} onCosts={() => setForm("costs")} />
            <UnitPanel view={view} rate={view.commission} sold={[]} />
          </div>
        ) : null}
        <EmptyBox icon={<ShoppingBag className="h-5 w-5" />} title="No orders yet" text={manage ? "Import the order file of your shop, or add orders by hand." : access.own ? "Orders that use your code show up here once the brand adds them." : "Orders show up here once the brand adds them."} />
        {modal}
      </section>
    );
  }

  const noun = METRICS.find((item) => item.id === metric)!.label;
  const points = daysOf(buckets, metric, kind === "line").slice(-period);
  const marks: DayMark[] = view.posts.filter((post) => !picked || post.creatorId === picked).map((post) => ({ day: post.day, text: `${people.get(post.creatorId)?.username ?? "A creator"} posted on ${post.platform}` }));
  const marked = marks.some((mark) => points.some((point) => point.day === mark.day));

  const byCreator = sellers
    .filter((id) => !picked || id === picked)
    .map((id) => {
      const result = summarize(view.buckets.filter((row) => row.creatorId === id), view);
      const paid = id ? spendOf(view, id).amount : 0;
      return { id, sum: result, paid, profit: result.margin === null ? null : round(result.margin - paid) };
    })
    /* Costs shared by the whole campaign belong to no creator. */
    .filter((row) => row.id || row.sum.orders || row.sum.returned || row.sum.cancelled)
    .sort((a, b) => (costs && pro && a.profit !== null && b.profit !== null ? b.profit - a.profit : b.sum.revenue - a.sum.revenue));
  const creatorRows: Row[] = byCreator.map((row) => {
    const person = people.get(row.id);
    const codes = view.partners.find((partner) => partner.creatorId === row.id)?.codes ?? [];
    return {
      id: row.id || "none",
      label: row.id ? person?.username ?? "Former member" : "No creator",
      note: row.id ? codes.join(", ") || "No code" : "Orders without a code",
      lead: <Avatar src={person?.avatarUrl} name={person?.username ?? "–"} size="sm" className="shrink-0" />,
      facts: [
        { label: "Orders", value: full(row.sum.orders) },
        fact("Revenue", row.sum.revenue),
        fact(`Commission ${commissionOf(row.id, view)}%`, row.sum.commission),
        ...(costs ? [fact("Spent on them", row.paid), ...(pro ? [fact(row.profit !== null && row.profit < 0 ? "Loss" : "Profit", row.profit, toneOf(row.profit))] : [])] : []),
      ],
    };
  });

  const productRows: Row[] = [...new Set(buckets.map((row) => row.productId))]
    .map((id) => ({ id, name: view.products.find((product) => product.id === id)?.name ?? "Product no longer in the campaign", sum: summarize(buckets.filter((row) => row.productId === id), view) }))
    .sort((a, b) => b.sum.revenue - a.sum.revenue)
    .map((row) => ({
      id: row.id,
      label: row.name,
      note: row.sum.units ? `${money(row.sum.revenue / row.sum.units)} a unit on average` : "Nothing sold",
      facts: [{ label: "Units", value: full(row.sum.units) }, fact("Revenue", row.sum.revenue), ...(costs && pro ? [fact("Left after sale costs", row.sum.margin, toneOf(row.sum.margin))] : [])],
    }));

  const count = (rows: SalesBucket[]) => rows.reduce((total, row) => total + row.orders, 0);
  const notes: { id: string; text: string; action?: FormName }[] = [];
  if (costs && pro) {
    if (soldNoCost.length) notes.push({ id: "cost", text: `Profit is hidden until you add the cost of ${soldNoCost.map((product) => product.name).join(", ")}.`, action: "costs" });
    if (goneProduct) notes.push({ id: "gone", text: "Some orders belong to a product that was removed from the campaign, so their cost is unknown. Remove those orders or add the product again." });
    if (noFee.length) notes.push({ id: "fee", text: `No shop fee is set for ${noFee.join(", ")}. It counts as 0, so the profit looks higher than it is.`, action: "costs" });
    if (spend.planned) notes.push({ id: "budget", text: "The campaign budget stands in for the real campaign costs. Add what you really spent.", action: "costs" });
    if (untagged && !picked) notes.push({ id: "untagged", text: `${full(untagged)} order${untagged === 1 ? " has" : "s have"} no creator. ${untagged === 1 ? "It counts" : "They count"} in the profit too.` });
  }

  const sellerOptions = sellers.filter(Boolean);
  return (
    <section className="charts space-y-5">
      {header}
      {setup}
      {mine}

      {sellerOptions.length > 1 ? (
        <select className="field !w-full !py-2 !text-[12.5px] sm:!w-60" value={picked} aria-label="Creator" onChange={(event) => setCreator(event.target.value)}>
          <option value="">All creators</option>
          {sellerOptions.map((id) => <option key={id} value={id}>{people.get(id)?.username ?? "Former member"}</option>)}
        </select>
      ) : null}

      {notes.length ? (
        <ul className="grid gap-2">
          {notes.map((note) => (
            <li key={note.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-line bg-cream/70 px-4 py-2.5 text-[12.5px] leading-relaxed text-ink-soft">
              <CircleAlert className="h-4 w-4 shrink-0 text-danger" />
              <span className="min-w-0 flex-1 basis-48">{note.text}</span>
              {note.action ? <button type="button" className="text-[12.5px] font-semibold text-sage-dark hover:underline" onClick={() => setForm(note.action!)}>Add costs</button> : null}
            </li>
          ))}
        </ul>
      ) : null}

      <Alerts items={alertsOf(view, run)} />

      <div className={`grid grid-cols-2 gap-3 ${access.own ? "sm:grid-cols-3 xl:grid-cols-5" : "sm:grid-cols-4"}`}>
        {costs && pro ? <Tile label={profit !== null && profit < 0 ? "Loss" : "Profit"} value={profit === null ? "—" : short(profit)} title={profit === null ? undefined : money(profit)} tone={toneOf(profit)} note={profit === null ? "A cost is missing" : "After all costs"} /> : null}
        <Tile label="Revenue" value={short(sum.revenue)} title={money(sum.revenue)} note={sum.orders ? `${money(sum.revenue / sum.orders)} per order` : "No sales yet"} />
        <Tile label="Orders" value={full(sum.orders)} note={sum.pending ? `${full(sum.pending)} still on the way` : "All delivered"} />
        <Tile label="Units sold" value={full(sum.units)} note={sum.orders ? `${(sum.units / sum.orders).toFixed(1)} per order` : "No sales yet"} />
        {costs ? (
          <>
            {pro ? <Tile label="Return on spend (ROI)" value={profit === null || !spend.amount ? "—" : `${((profit / spend.amount) * 100).toFixed(0).replace("-", "−")}%`} tone={spend.amount ? toneOf(profit) : undefined} note={spend.amount ? "Profit ÷ campaign costs" : "No campaign costs yet"} /> : null}
            <Tile label="Campaign cost per order" value={sum.orders && spend.amount ? short(round(spend.amount / sum.orders)) : "—"} note={spend.amount ? `${short(spend.amount)} spent` : "No campaign costs yet"} />
          </>
        ) : null}
        {access.own || costs ? <Tile label="Commission" value={short(sum.commission)} title={money(sum.commission)} note={access.own ? (sum.pending ? "Can change if orders are returned" : "From delivered orders") : "Owed to creators"} /> : null}
        <Tile label="Returned or cancelled" value={everyOrder ? percent((lost / everyOrder) * 100) : "—"} note={`${full(sum.returned)} returned, ${full(sum.cancelled)} cancelled`} />
      </div>

      {costs && !pro ? <ProLock title="Profit and break-even" text="See what is left after all costs, how many orders pay the campaign back, where the goals are heading, and alerts when something goes wrong." /> : null}
      {costs && pro ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
          <Panel title="From revenue to profit" hint={picked ? "Only costs linked to this creator are taken off." : "Orders on the way count as sold. Returned and cancelled ones don't."}>
            {profit === null || sum.goods === null ? <NoData title="A cost is missing" text="Add the cost of one unit for each product that was sold." /> : (
              <Waterfall
                steps={[
                  { label: "Revenue", amount: sum.revenue, kind: "start" },
                  ...([["Cost of products", sum.goods], ["Shop fees", sum.fees], ["Commission", sum.commission], ["Packing and delivery", sum.handling], ["Returns", sum.returns], ["Campaign costs", spend.amount]] as const).filter(([, amount]) => amount > 0).map(([label, amount]) => ({ label, amount, kind: "cost" as const })),
                  { label: profit < 0 ? "Loss" : "Profit", amount: profit, kind: "end" },
                ]}
              />
            )}
          </Panel>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-rows-[auto_1fr]">
            <BreakEvenPanel view={view} sum={sum} spend={spend.amount} onCosts={() => setForm("costs")} />
            <UnitPanel view={view} rate={picked ? commissionOf(picked, view) : view.commission} sold={soldChannels} />
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-3">
        <Panel
          className={view.kpis.length ? "lg:col-span-2" : "lg:col-span-3"}
          title={kind === "line" ? `Total ${noun.toLowerCase()}` : `${noun} per day`}
          hint={marked ? "A diamond marks a day a creator posted." : undefined}
          action={
            <div className="flex flex-wrap gap-1.5">
              <select className="field !w-auto !py-1.5 !text-[12px]" value={metric} aria-label="Number" onChange={(event) => setMetric(event.target.value as Metric)}>{METRICS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>
              {(["columns", "line"] as const).map((item) => <button key={item} type="button" className="chip" data-active={kind === item} aria-pressed={kind === item} onClick={() => setKind(item)}>{item === "line" ? "Total" : "Per day"}</button>)}
              <select className="field !w-auto !py-1.5 !text-[12px]" value={period} aria-label="Period" onChange={(event) => setPeriod(Number(event.target.value))}>{PERIODS.map((item) => <option key={item.days} value={item.days}>{item.label}</option>)}</select>
            </div>
          }
        >
          {points.length > (kind === "line" ? 1 : 0) ? <TimeChart points={points} kind={kind} noun={noun} marks={marks} /> : <NoData title={points.length ? "Only one day so far" : "No sales yet"} text="The chart grows with each day that has orders." />}
        </Panel>
        {view.kpis.length ? (
          <Panel top title="Campaign goals" hint="From the goals in Campaign info. All creators together.">
            <div className="grid gap-5">
              {view.kpis.map((kpi) => {
                const whole = summarize(view.buckets, view);
                const show = kpi.metric === "Orders" ? full : short;
                const expected = !pro ? null : forecast(view.buckets, kpi.metric === "Orders" ? "orders" : "revenue", run.start, run.end, today);
                return (
                  <div key={kpi.id}>
                    <Progress label={kpi.metric} value={kpi.metric === "Orders" ? whole.orders : whole.revenue} target={kpi.target!} show={show} />
                    <p className="mt-1.5 text-[11.5px] leading-snug text-ink-faint">{expected !== null ? `Heading for about ${show(expected)} by the end, at the pace of the last two weeks.` : pro && run.start && today < run.start ? "A forecast appears a few days after the campaign starts." : ""}</p>
                  </div>
                );
              })}
            </div>
          </Panel>
        ) : null}
      </div>

      <Funnel view={view} sum={sum} creatorId={picked} />

      {!access.own ? (
        <Panel title="Creators ranked" hint={costs && pro ? "Highest profit first. Costs of the whole campaign are not split between creators." : "Highest revenue first."}>
          <FactList rows={creatorRows} onPick={sellerOptions.length > 1 && !picked ? setCreator : undefined} />
        </Panel>
      ) : null}

      <LinksPanel url={url} view={view} creatorId={picked} onAdd={() => setForm("link")} onChanged={load} />

      <Panel title="Products"><FactList rows={productRows} /></Panel>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
        <Panel top title="Revenue by shop">
          {sum.revenue ? <RankBars rows={soldChannels.map((channel) => { const rows = buckets.filter((row) => row.channel === channel && isSale(row.status)); return { id: channel, label: channel, note: `${full(count(rows))} orders`, value: rows.reduce((total, row) => total + row.revenue, 0) }; }).filter((row) => row.value).sort((a, b) => b.value - a.value)} /> : <NoData title="No sales yet" text="Delivered orders and orders on the way show up here." />}
        </Panel>
        <Panel top title="Order status"><RankBars rows={ORDER_STATUSES.map((status) => ({ id: status, label: ORDER_STATUS_LABEL[status], value: count(buckets.filter((row) => row.status === status)) }))} /></Panel>
      </div>

      <OrderList key={picked} url={url} view={view} creatorId={picked} onChanged={load} />
      <p className="text-[11.5px] leading-relaxed text-ink-faint">These numbers come from the orders the brand adds. Orders without a code can still come from a creator, so the real effect may be larger. {costs && pro ? "Profit is an estimate from the costs you wrote down, before tax." : ""}</p>
      {modal}
    </section>
  );
}

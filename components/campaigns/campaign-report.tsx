"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Printer } from "lucide-react";
import { api, errorText } from "@/components/planner/shared";
import { compact, full, longDay, percent } from "@/components/campaigns/workspace/charts";
import type { DashboardData } from "@/components/campaigns/workspace/shared";
import { SIGNAL_KINDS, SIGNAL_LABEL, phaseAverages, type Awareness } from "@/lib/awareness-types";
import { formatDate } from "@/lib/campaign-types";
import type { CampaignPosts } from "@/lib/post-types";
import { alertsOf } from "@/lib/sales-alerts";
import { breakEven, spendOf, summarize, type SalesView } from "@/lib/sales-types";
import { moneyText, roundMoney } from "@/lib/money";
import { dayIn } from "@/lib/zone";

type Data = { dashboard: DashboardData; sales: SalesView; posts: CampaignPosts; awareness: Awareness };

function Table({ head, rows, total }: { head: string[]; rows: ReactNode[][]; total?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="mt-2 w-full border-collapse text-[12.5px]">
        <thead><tr>{head.map((title, index) => <th key={title} className={`border border-line bg-cream px-3 py-2 ${index ? "text-right" : "text-left"}`}>{title}</th>)}</tr></thead>
        <tbody>{rows.map((row, at) => <tr key={at} className={`break-inside-avoid ${total && at === rows.length - 1 ? "font-semibold" : ""}`}>{row.map((cell, index) => <td key={index} className={`border border-line px-3 py-2 ${index ? "whitespace-nowrap text-right tabular-nums" : "break-words"}`}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => <section className="mt-7"><h2 className="break-after-avoid text-[15px] font-semibold text-ink">{title}</h2>{children}</section>;

/** A summary of the campaign that can be printed or saved as PDF. */
export function CampaignReport({ campaignId }: { campaignId: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function run() {
      try {
        const base = `/api/campaigns/${campaignId}`;
        const dashboard = await api<DashboardData>(`${base}/dashboard`);
        if (!dashboard.campaign.pro) throw new Error("The PDF report needs Pro. See Billing.");
        const [sales, posts, awareness] = await Promise.all([api<SalesView>(`${base}/sales`), api<CampaignPosts>(`${base}/posts`), api<{ item: Awareness }>(`${base}/awareness`)]);
        setData({ dashboard, sales, posts, awareness: awareness.item });
        document.title = `${dashboard.campaign.name} report`;
      } catch (err) {
        setError(errorText(err, "Could not open the report."));
      }
    }
    void run();
  }, [campaignId]);

  useEffect(() => {
    if (!data || new URLSearchParams(window.location.search).get("print") !== "1") return;
    const timer = setTimeout(() => window.print(), 500);
    return () => clearTimeout(timer);
  }, [data]);

  if (error) return <p className="print-light min-h-screen p-10 text-center text-[14px]">{error}</p>;
  if (!data) return <div className="print-light min-h-screen" />;

  const { dashboard: { campaign }, sales, posts, awareness } = data;
  const money = (value: number) => moneyText(value, sales.currency);
  const sum = summarize(sales.buckets, sales);
  const spend = spendOf(sales);
  const profit = sum.margin === null ? null : roundMoney(sum.margin - spend.amount, sales.currency);
  const needed = sum.margin !== null && sum.orders ? breakEven(spend.amount, sum.margin / sum.orders) : null;
  const today = dayIn(sales.timezone);
  const alerts = alertsOf(sales, { start: campaign.startDate, end: campaign.endDate, today });
  const people = new Map(sales.creators.map((person) => [person.id, person.username]));
  const clicks = sales.links.reduce((total, link) => total + link.clicks, 0);
  const finished = sum.orders + sum.returned + sum.cancelled;

  const creators = [...new Set([...sales.buckets.map((row) => row.creatorId), ...sales.posts.map((post) => post.creatorId)])]
    .map((id) => {
      const result = summarize(sales.buckets.filter((row) => row.creatorId === id), sales);
      return {
        id, result, profit: result.margin === null ? null : result.margin - (id ? spendOf(sales, id).amount : 0),
        views: sales.posts.filter((post) => post.creatorId === id).reduce((total, post) => total + (post.views ?? 0), 0),
        clicks: sales.links.filter((link) => link.creatorId === id).reduce((total, link) => total + link.clicks, 0),
      };
    })
    .sort((a, b) => (b.profit ?? b.result.revenue) - (a.profit ?? a.result.revenue));
  const ranked = [...posts.posts].filter((post) => post.fetchedAt).sort((a, b) => (b.numbers.views ?? 0) - (a.numbers.views ?? 0)).slice(0, 15);

  const facts: [string, string][] = [
    ["Revenue", money(sum.revenue)],
    ...(sales.costs ? [[profit !== null && profit < 0 ? "Loss" : "Profit", profit === null ? "A cost is missing" : money(profit)], ["Return on spend", profit !== null && spend.amount ? `${((profit / spend.amount) * 100).toFixed(0)}%` : "—"]] as [string, string][] : []),
    ["Orders", full(sum.orders)],
    ["Units sold", full(sum.units)],
    ["Returned or cancelled", finished ? percent(((sum.returned + sum.cancelled) / finished) * 100) : "—"],
    ["Views", full(awareness.views)],
    ["Reactions", full(awareness.reactions)],
    ["Link clicks", sales.links.length ? full(clicks) : "—"],
  ];

  return (
    <div className="print-light min-h-screen px-4 py-8 sm:px-8">
      <div className="no-print mx-auto mb-6 flex max-w-[820px] items-center justify-between gap-3">
        <p className="text-[13px] text-ink-soft">Use “Save as PDF” in the print dialog to download.</p>
        <button type="button" className="btn btn-primary btn-sm shrink-0" onClick={() => window.print()}><Printer className="h-3.5 w-3.5" /> Print / Save PDF</button>
      </div>
      <article className="print-sheet mx-auto max-w-[820px] rounded-[20px] border border-line bg-white p-6 shadow-soft sm:p-12">
        <header className="border-b border-line pb-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">Collabo · Campaign report</p>
          <h1 className="mt-2 break-words text-[24px] font-semibold leading-tight text-ink">{campaign.name}</h1>
          <p className="mt-1 text-[13px] text-ink-soft">{campaign.brand.name}{campaign.agency ? ` with ${campaign.agency.name}` : ""}{campaign.startDate ? ` · ${formatDate(campaign.startDate)} – ${formatDate(campaign.endDate)}` : ""} · Numbers of {longDay(today)}</p>
        </header>

        <Section title="Results">
          <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {facts.map(([label, value]) => <div key={label} className="rounded-xl border border-line px-3 py-2.5"><dt className="text-[11.5px] text-ink-soft">{label}</dt><dd className="mt-0.5 break-words text-[15px] font-semibold tabular-nums text-ink">{value}</dd></div>)}
          </dl>
          {sum.pending ? <p className="mt-2 text-[12px] text-ink-soft">{full(sum.pending)} orders are still on the way and can change.</p> : null}
        </Section>

        {sales.costs && sum.goods !== null && profit !== null ? (
          <Section title="Profit">
            <Table total head={["", "Amount"]} rows={[["Revenue", money(sum.revenue)], ["Cost of products", money(-sum.goods)], ["Shop fees", money(-sum.fees)], ["Commission", money(-sum.commission)], ["Packing and delivery", money(-sum.handling)], ["Returns", money(-sum.returns)], [spend.planned ? "Campaign costs (planned budget)" : "Campaign costs", money(-spend.amount)], [profit < 0 ? "Loss" : "Profit", money(profit)]]} />
            {needed ? <p className="mt-2 text-[12px] text-ink-soft">Break-even: {full(needed)} orders. {sum.orders >= needed ? "Reached." : `${full(needed - sum.orders)} to go.`}</p> : null}
          </Section>
        ) : null}

        {sales.kpis.length ? <Section title="Goals"><Table head={["Goal", "Target", "Result", "Reached"]} rows={sales.kpis.map((kpi) => { const value = kpi.metric === "Orders" ? sum.orders : sum.revenue; const show = kpi.metric === "Orders" ? full : money; return [kpi.metric, show(kpi.target!), show(value), `${Math.floor((value / kpi.target!) * 100)}%`]; })} /></Section> : null}

        {creators.length ? <Section title="Creators"><Table head={["Creator", "Views", "Clicks", "Orders", "Revenue", ...(sales.costs ? ["Profit"] : [])]} rows={creators.map((row) => [row.id ? people.get(row.id) ?? "Former member" : "No creator", compact(row.views || null), full(row.clicks), full(row.result.orders), money(row.result.revenue), ...(sales.costs ? [row.profit === null ? "—" : money(row.profit)] : [])])} />{sales.costs ? <p className="mt-2 text-[12px] text-ink-soft">A creator&apos;s profit takes off the costs linked to them, not the costs shared by the whole campaign.</p> : null}</Section> : null}

        {ranked.length ? <Section title="Posts"><Table head={["Post", "Platform", "Views", "Likes", "Comments"]} rows={ranked.map((post) => [post.title || post.url, post.platform, compact(post.numbers.views), compact(post.numbers.likes), compact(post.numbers.comments)])} /></Section> : null}

        {awareness.accounts.length || awareness.signals.length ? (
          <Section title="Awareness">
            {awareness.accounts.length ? <Table head={["Brand account", "First reading", "Latest", "Change"]} rows={awareness.accounts.map((account) => { const rows = awareness.history.filter((point) => point.key === account.key); const [first, last] = [rows[0], rows[rows.length - 1]]; return [account.platform, first ? full(first.followers) : "—", last ? full(last.followers) : "—", rows.length > 1 ? full(last.followers - first.followers) : "—"]; })} /> : null}
            {awareness.signals.length ? <Table head={["Weekly average", "Before", "During", "After"]} rows={SIGNAL_KINDS.map((kind) => { const average = phaseAverages(awareness.signals.filter((item) => item.kind === kind), awareness.startDate, awareness.endDate); return [SIGNAL_LABEL[kind], compact(average.before), compact(average.during), compact(average.after)]; })} /> : null}
          </Section>
        ) : null}

        {alerts.length ? <Section title="Needs a look"><ul className="mt-2 grid gap-2 text-[12.5px]">{alerts.map((alert) => <li key={alert.id} className="break-inside-avoid"><strong className="font-semibold text-ink">{alert.title}.</strong> <span className="text-ink-soft">{alert.text}</span></li>)}</ul></Section> : null}

        <p className="mt-8 border-t border-line pt-4 text-[11.5px] leading-relaxed text-ink-faint">Orders come from what the brand added. Views come from what each platform shows publicly. Profit is an estimate before tax.</p>
      </article>
    </div>
  );
}

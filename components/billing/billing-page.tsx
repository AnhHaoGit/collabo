"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Check, FlaskConical, Minus, Receipt, Sparkles } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ProBadge, dayText } from "@/components/billing/shared";
import { Modal } from "@/components/campaigns/controls";
import { api, errorText } from "@/components/planner/shared";
import { EmptyState, PageHeader, PageShell } from "@/components/ui";
import { BILL_STATUS_META, PAYOUT_STATUS_META, type Bill, type BillingAccount, type BillingView, type Payout } from "@/lib/billing-types";
import { moneyText } from "@/lib/money";
import { COMMISSION_PERCENT, INTERVALS, INTERVAL_LABEL, PLAN_CURRENCY, PLAN_ROWS, PRICES, monthlyPrice, yearlySaving, yearlySavingPercent, type Interval } from "@/lib/plans";

const usd = (value: number) => moneyText(value, PLAN_CURRENCY);
const PAID_TEXT: Record<string, string> = { plan: "Paid. Pro is on.", commission: "Commission paid." };

function Cell({ value }: { value: string | boolean }) {
  if (typeof value === "string") return <>{value}</>;
  return value ? <Check className="mx-auto h-4 w-4 text-sage" aria-label="Included" /> : <Minus className="mx-auto h-4 w-4 text-ink-faint" aria-label="Not included" />;
}

function IntervalPick({ kind, value, onChange }: { kind: BillingAccount["kind"]; value: Interval; onChange: (next: Interval) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="How often to pay">
      {INTERVALS.map((item) => <button key={item} type="button" className="chip" data-active={value === item} aria-pressed={value === item} onClick={() => onChange(item)}>{INTERVAL_LABEL[item]}{item === "year" ? ` · save ${yearlySavingPercent(kind)}%` : ""}</button>)}
    </div>
  );
}

function PlanCard({ account, busy, onBuy, onChange }: { account: BillingAccount; busy: boolean; onBuy: (interval: Interval) => void; onChange: (json: Record<string, unknown>, done: string) => void }) {
  const [interval, setInterval] = useState<Interval>(account.interval ?? "year");
  const [cancelling, setCancelling] = useState(false);
  const { kind, pro } = account;
  const renewal = account.nextInterval ?? account.interval ?? "month";
  const other: Interval = renewal === "month" ? "year" : "month";
  const share = kind === "company" ? "Your whole team shares this plan." : "This plan is yours alone.";

  return (
    <section className="card p-5 sm:p-6" aria-label={`Plan of ${account.name}`}>
      <div className="flex flex-wrap items-center gap-3">
        <Avatar src={account.imageUrl} name={account.name} size="sm" />
        <div className="min-w-0 flex-1"><h2 className="truncate text-[15px] font-semibold text-ink">{account.name}</h2><p className="text-[12px] text-ink-faint">{share}</p></div>
        {pro ? <ProBadge /> : <span className="tone-pill" data-tone="muted">Free</span>}
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div>
          {pro ? (
            <>
              <p className="text-[1.9rem] font-light leading-none tracking-[-0.03em] text-ink">{account.daysLeft} day{account.daysLeft === 1 ? "" : "s"} left</p>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
                {account.renews ? `Renews on ${dayText(account.endsAt)} for ${usd(PRICES[kind][renewal])} a ${renewal}.` : `Pro ends on ${dayText(account.endsAt)}. Nothing is deleted. Pro tools lock until you renew.`}
              </p>
              {account.failed ? <p role="alert" className="alert alert-error mt-3">The last renewal was declined. Renew now to keep Pro.</p> : null}
              {account.canManage ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => onBuy(renewal)}>Add one more {renewal}</button>
                  {account.renews ? (
                    <>
                      <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => onChange({ action: "switch", interval: other }, `From the next renewal you pay ${INTERVAL_LABEL[other].toLowerCase()}.`)}>Switch to {INTERVAL_LABEL[other].toLowerCase()}</button>
                      <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setCancelling(true)}>Cancel plan</button>
                    </>
                  ) : !account.failed ? <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => onChange({ action: "resume" }, "Your plan renews again.")}>Keep my plan</button> : null}
                </div>
              ) : null}
            </>
          ) : (
            <>
              <IntervalPick kind={kind} value={interval} onChange={setInterval} />
              <p className="mt-4 flex items-baseline gap-1.5"><span className="text-[1.9rem] font-light leading-none tracking-[-0.03em] text-ink">{usd(monthlyPrice(kind, interval))}</span><span className="text-[12px] text-ink-faint">a month</span></p>
              <p className="mt-2 text-[12.5px] text-ink-soft">{interval === "year" ? `${usd(PRICES[kind].year)} once a year. You save ${usd(yearlySaving(kind))}.` : "Paid every month. Cancel any time."}</p>
              {account.failed ? <p role="alert" className="alert alert-error mt-3">The last renewal was declined, so Pro stopped.</p> : null}
              {account.canManage ? <button type="button" className="btn btn-primary mt-4" disabled={busy} onClick={() => onBuy(interval)}><Sparkles className="h-4 w-4" /> Get Pro</button> : null}
            </>
          )}
          {!account.canManage ? <p className="mt-4 text-[12.5px] text-ink-faint">Only company admins can change the plan or pay.</p> : null}
          {kind === "creator" && pro ? (
            <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-cream/60 px-4 py-3">
              <input type="checkbox" className="mt-0.5 accent-sage" checked={account.spotlight} disabled={busy} onChange={(event) => onChange({ action: "spotlight", on: event.target.checked }, event.target.checked ? "You are in the Spotlight." : "You left the Spotlight.")} />
              <span><span className="block text-[13px] font-medium text-ink">Show me in the Spotlight</span><span className="block text-[12px] leading-relaxed text-ink-soft">Brands see you at the top of creator search when you match what they look for.</span></span>
            </label>
          ) : null}
        </div>

        <div className="space-y-4">
          {account.usage.map((item) => (
            <div key={item.label}>
              <div className="flex justify-between gap-3 text-[12.5px]"><span className="text-ink-soft">{item.label}</span><span className="font-medium tabular-nums text-ink">{item.used}{item.limit === null ? " · no limit" : ` of ${item.limit}`}</span></div>
              {item.limit !== null ? <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-mist"><div className={`h-full rounded-full ${item.used >= item.limit ? "bg-danger" : "bg-sage"}`} style={{ width: `${Math.min(100, (item.used / item.limit) * 100)}%` }} /></div> : null}
            </div>
          ))}
        </div>
      </div>

      <details className="mt-5 border-t border-line pt-4" open={!pro}>
        <summary className="cursor-pointer text-[13px] font-medium text-ink-soft">Compare Free and Pro</summary>
        <table className="mt-3 w-full text-[12.5px]">
          <thead><tr className="text-ink-faint"><th className="py-1.5 text-left font-normal"><span className="sr-only">Feature</span></th><th className="w-[22%] font-normal">Free</th><th className="w-[22%] font-semibold text-sage-dark">Pro</th></tr></thead>
          <tbody>{PLAN_ROWS[kind].map((row) => <tr key={row.label} className="border-t border-line/70"><td className="py-2 pr-3 text-ink">{row.label}</td><td className="text-center text-ink-soft"><Cell value={row.free} /></td><td className="text-center text-ink"><Cell value={row.pro} /></td></tr>)}</tbody>
        </table>
      </details>

      <Modal open={cancelling} onClose={() => setCancelling(false)} title="Cancel Pro?" size="sm" footer={<><button type="button" className="btn btn-secondary" onClick={() => setCancelling(false)}>Keep Pro</button><button type="button" className="btn btn-primary" onClick={() => { setCancelling(false); onChange({ action: "cancel" }, `Cancelled. Pro works until ${dayText(account.endsAt)}.`); }}>Cancel plan</button></>}>
        <p className="text-[13px] leading-relaxed text-ink-soft">Pro keeps working until {dayText(account.endsAt)}. After that you are on Free. Your campaigns and numbers stay, and you can come back any time.</p>
      </Modal>
    </section>
  );
}

function PayoutRow({ item, onReturn }: { item: Payout; onReturn: () => void }) {
  const meta = PAYOUT_STATUS_META[item.status];
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
      <div className="min-w-0 flex-1 basis-[14rem]">
        <p className="truncate text-[13px] font-medium text-ink"><Link href={`/app/campaigns/${item.campaign.id}/dashboard?tab=media&show=payment`} className="hover:underline">{item.campaign.name}</Link></p>
        <p className="text-[12px] text-ink-faint">{item.fee === null ? `From ${item.payer?.username ?? "the brand"}` : `To ${item.payee?.username ?? "a former member"}`} · {dayText(item.heldAt)}{item.note ? ` · ${item.note}` : ""}</p>
      </div>
      <span className="text-[13.5px] font-semibold tabular-nums text-ink">{moneyText(item.amount, item.currency)}</span>
      <span className="tone-pill" data-tone={meta.tone} title={meta.hint}>{meta.label}</span>
      {item.canReturn ? <button type="button" className="btn btn-secondary btn-sm" onClick={onReturn}>Give back</button> : null}
    </li>
  );
}

export function BillingPage() {
  const [data, setData] = useState<BillingView | null>(null);
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api<BillingView>("/api/billing"));
      setFailed("");
    } catch (err) {
      setFailed(errorText(err));
    }
  }, []);

  useEffect(() => {
    async function run() {
      const url = new URL(window.location.href);
      const paid = url.searchParams.get("paid");
      if (paid) {
        url.searchParams.delete("paid");
        window.history.replaceState(null, "", url);
        toast.success(PAID_TEXT[paid] ?? "Paid.");
      }
      await load();
    }
    void run();
  }, [load]);

  async function checkout(json: Record<string, unknown>) {
    setBusy(true);
    try {
      window.location.assign((await api<{ item: { url: string } }>("/api/billing", { method: "POST", json })).item.url);
    } catch (err) {
      toast.error(errorText(err));
      setBusy(false);
    }
  }

  async function change(json: Record<string, unknown>, done: string) {
    setBusy(true);
    try {
      await api("/api/billing", { method: "PATCH", json });
      await load();
      toast.success(done);
    } catch (err) {
      toast.error(errorText(err));
    }
    setBusy(false);
  }

  async function giveBack(item: Payout) {
    if (!window.confirm(`Give ${moneyText(item.amount, item.currency)} back to the brand? You can't undo this.`)) return;
    try {
      await api(`/api/campaigns/${item.campaign.id}/payouts/${item.id}`, { method: "PATCH", json: { action: "return" } });
      await load();
      toast.success("The money went back to the brand.");
    } catch (err) {
      toast.error(errorText(err));
    }
  }

  const creator = data?.accounts.some((item) => item.kind === "creator");
  const canPay = (bill: Bill) => data?.accounts.some((item) => item.key === bill.account.key && item.canManage);

  return (
    <PageShell>
      <PageHeader title="Billing" description={creator ? "Your plan and the money brands paid for your work." : "Your plan, the fees to pay and everything you paid."} />
      {failed ? <div role="alert" className="alert alert-error mb-5 flex flex-wrap items-center justify-between gap-3"><span>{failed}</span><button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>Try again</button></div> : null}
      {!data ? (failed ? null : <div className="h-80 animate-pulse rounded-card bg-white/50" />) : (
        <div className="space-y-6">
          <p className="flex items-start gap-2.5 rounded-2xl bg-mist px-4 py-3 text-[12.5px] leading-relaxed text-ink"><FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-sage-dark" /> Payments are in test mode. No real money moves{data.provider === "stripe" ? ". Use a Stripe test card" : ""}.</p>

          {!data.accounts.length ? <EmptyState icon={<Receipt className="h-5 w-5" />} title="No company yet" description="Pro belongs to a brand or an agency. Create or join one first." /> : data.accounts.map((account) => <PlanCard key={`${account.key}:${account.pro}`} account={account} busy={busy} onBuy={(interval) => checkout({ account: account.key, interval })} onChange={(json, done) => change({ account: account.key, ...json }, done)} />)}

          {!creator && data.accounts.length ? (
            <section className="card p-5 sm:p-6">
              <h2 className="section-title">Fees to pay</h2>
              <p className="mt-1 text-[12.5px] text-ink-soft">Collabo earns {COMMISSION_PERCENT}% on top of what a brand pays creators and agencies. Payments made through Collabo already include it.</p>
              {data.due.length ? (
                <ul className="mt-3 divide-y divide-line">
                  {data.due.map((bill) => {
                    const late = new Date(bill.dueAt) < new Date();
                    return (
                      <li key={bill.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
                        <div className="min-w-0 flex-1 basis-[14rem]"><p className="truncate text-[13px] font-medium text-ink">{bill.title}</p><p className="truncate text-[12px] text-ink-faint">{bill.campaign?.name} · {bill.lines[0]?.label} · {bill.account.name}</p></div>
                        <span className="tone-pill" data-tone={late ? "danger" : "warn"}>{late ? "Late since" : "Due"} {dayText(bill.dueAt)}</span>
                        <span className="text-[13.5px] font-semibold tabular-nums text-ink">{moneyText(bill.amount, bill.currency)}</span>
                        {canPay(bill) ? <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => checkout({ bill: bill.id })}>Pay</button> : null}
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="mt-4 text-[13px] text-ink-faint">Nothing to pay.</p>}
            </section>
          ) : null}

          {data.accounts.length ? (
            <section className="card p-5 sm:p-6">
              <h2 className="section-title">Campaign payments</h2>
              <p className="mt-1 text-[12.5px] text-ink-soft">{creator ? "Brands pay first and Collabo holds the money until your content is approved. You get the full amount." : "Money paid through Collabo and where it is now."}</p>
              {data.payouts.length ? <ul className="mt-3 divide-y divide-line">{data.payouts.map((item) => <PayoutRow key={item.id} item={item} onReturn={() => giveBack(item)} />)}</ul> : <p className="mt-4 text-[13px] text-ink-faint">No payments yet.</p>}
            </section>
          ) : null}

          {data.accounts.length ? (
            <section className="card p-5 sm:p-6">
              <h2 className="section-title">Payment history</h2>
              {data.history.length ? (
                <ul className="mt-3 divide-y divide-line">
                  {data.history.map((bill) => (
                    <li key={bill.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
                      <div className="min-w-0 flex-1 basis-[14rem]"><p className="truncate text-[13px] font-medium text-ink">{bill.title}</p><p className="truncate text-[12px] text-ink-faint">{dayText(bill.paidAt || bill.createdAt)} · {bill.number}{bill.campaign ? ` · ${bill.campaign.name}` : ""}{data.accounts.length > 1 ? ` · ${bill.account.name}` : ""}</p></div>
                      <span className="text-[13.5px] font-semibold tabular-nums text-ink">{moneyText(bill.amount, bill.currency)}</span>
                      <span className="tone-pill" data-tone={BILL_STATUS_META[bill.status].tone}>{BILL_STATUS_META[bill.status].label}</span>
                      {bill.status !== "failed" ? <a href={`/app/print/receipt/${bill.id}`} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm"><Receipt className="h-3.5 w-3.5" /> Receipt</a> : null}
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-4 text-[13px] text-ink-faint">No payments yet.</p>}
            </section>
          ) : null}
        </div>
      )}
    </PageShell>
  );
}

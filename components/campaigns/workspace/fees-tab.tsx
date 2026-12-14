"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { CircleAlert, FileText, FlaskConical, Users } from "lucide-react";
import { BillLines, dayText } from "@/components/billing/shared";
import { Modal } from "@/components/campaigns/controls";
import { EmptyBox, ListSkeleton, PersonLine, SectionHead, type TabProps } from "@/components/campaigns/workspace/shared";
import { api, errorText } from "@/components/planner/shared";
import { CREATOR_FEE_META, type CreatorFees } from "@/lib/billing-types";
import { moneyText } from "@/lib/money";
import { CREATOR_FEE_TEXT } from "@/lib/plans";

const invoiceUrl = (id: string) => `/app/print/receipt/${id}`;
const people = (count: number) => `${count} creator${count === 1 ? "" : "s"}`;

/** What the campaign pays Collabo for each creator who joined, and the invoices. */
export function FeesTab({ campaignId, refresh }: TabProps) {
  const url = `/api/campaigns/${campaignId}/creator-fees`;
  const [data, setData] = useState<CreatorFees | null>(null);
  const [failed, setFailed] = useState("");
  /* Everyone who is not paid for is picked until the person takes someone out. */
  const [skipped, setSkipped] = useState<string[]>([]);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData((await api<{ item: CreatorFees }>(url)).item);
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

  const header = <SectionHead title="Collabo fees" hint={CREATOR_FEE_TEXT} />;
  if (!data) {
    return (
      <section className="space-y-5">
        {header}
        {failed ? <div role="alert" className="alert alert-error flex flex-wrap items-center justify-between gap-3"><span>{failed}</span><button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>Try again</button></div> : <ListSkeleton />}
      </section>
    );
  }

  const money = (value: number) => moneyText(value, data.currency);
  const sum = (rows: { amount: number }[]) => rows.reduce((total, row) => total + row.amount, 0);
  const owed = data.items.filter((item) => item.status === "owed");
  const paid = data.items.filter((item) => item.status === "paid");
  const picked = owed.filter((item) => !skipped.includes(item.creatorId));
  const freeLeft = Math.max(0, data.free - data.items.length);
  const blocked = owed.length >= data.limit;

  async function pay() {
    setBusy(true);
    try {
      const { item } = await api<{ item: { billId: string } }>(url, { method: "POST", json: { creatorIds: picked.map((row) => row.creatorId) } });
      setAsking(false);
      setSkipped([]);
      toast.success(<span>Paid. <a className="font-semibold underline" href={invoiceUrl(item.billId)} target="_blank" rel="noreferrer">Open the invoice</a></span>);
    } catch (err) {
      toast.error(errorText(err));
    }
    await Promise.all([load(), refresh()]);
    setBusy(false);
  }

  const tiles = [
    { label: "To pay now", value: money(sum(owed)), note: owed.length ? `${people(owed.length)} × ${money(data.fee)}` : "Nothing to pay" },
    { label: "Unpaid creators", value: `${owed.length} of ${data.limit}`, note: blocked ? "Invitations and approvals are stopped" : `Invitations stop at ${data.limit}`, bad: blocked },
    { label: "Free places used", value: `${Math.min(data.items.length, data.free)} of ${data.free}`, note: freeLeft ? `${freeLeft} more can join for free` : `Each new creator costs ${money(data.fee)}` },
    { label: "Paid so far", value: money(sum(paid)), note: paid.length ? people(paid.length) : "No payments yet" },
  ];

  return (
    <section className="space-y-5">
      {header}

      {blocked ? (
        <p role="alert" className="alert alert-error flex items-start gap-2.5"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /> <span>{people(owed.length)} are not paid for. Nobody can be invited or approved until {data.canPay ? "you pay" : "a Campaign Lead pays"}.</span></p>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="card min-w-0 p-4">
            <span className="block text-[12px] text-ink-soft">{tile.label}</span>
            <span className={`mt-1 block truncate text-[1.4rem] font-semibold leading-tight tracking-[-0.02em] ${tile.bad ? "text-danger" : "text-ink"}`}>{tile.value}</span>
            <span className="mt-1 block text-[11.5px] leading-snug text-ink-faint">{tile.note}</span>
          </div>
        ))}
      </div>

      {data.items.length ? (
        <section className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="section-title">Creators who joined</h3>
            {owed.length ? (data.canPay ? <button type="button" className="btn btn-primary btn-sm" disabled={busy || !picked.length} onClick={() => setAsking(true)}>Pay {money(sum(picked))}</button> : <span className="text-[12.5px] text-ink-soft">Only Campaign Leads can pay.</span>) : null}
          </div>
          <ul className="mt-3 divide-y divide-line">
            {data.items.map((item) => {
              const meta = CREATOR_FEE_META[item.status];
              const choose = item.status === "owed" && data.canPay;
              const name = item.creator?.username ?? "Former member";
              return (
                <li key={item.creatorId} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                  {choose ? <input type="checkbox" className="h-4 w-4 accent-sage" aria-label={`Pay for ${name}`} checked={!skipped.includes(item.creatorId)} onChange={(event) => setSkipped(event.target.checked ? skipped.filter((id) => id !== item.creatorId) : [...skipped, item.creatorId])} /> : <span className="w-4" />}
                  <div className="min-w-0 flex-1 basis-[12rem]">
                    <PersonLine person={item.creator} />
                    <p className="mt-1 text-[12px] text-ink-faint">No. {item.place} · joined {dayText(item.joinedAt)}{item.left ? " · left the campaign" : ""}</p>
                  </div>
                  <span className="text-[13.5px] font-semibold tabular-nums text-ink">{money(item.amount)}</span>
                  <span className="tone-pill" data-tone={meta.tone}>{meta.label}</span>
                  {item.billId ? <a href={invoiceUrl(item.billId)} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm"><FileText className="h-3.5 w-3.5" /> Invoice</a> : null}
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-[11.5px] leading-relaxed text-ink-faint">A creator who leaves keeps their place here, and is not charged again if they come back.</p>
        </section>
      ) : <EmptyBox icon={<Users className="h-5 w-5" />} title="No creators yet" text="A creator shows up here after accepting an invitation or after you approve their application." />}

      {data.invoices.length ? (
        <section className="card p-5 sm:p-6">
          <h3 className="section-title">Invoices</h3>
          <ul className="mt-3 divide-y divide-line">
            {data.invoices.map((bill) => (
              <li key={bill.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <div className="min-w-0 flex-1 basis-[12rem]"><p className="truncate text-[13px] font-medium text-ink">{bill.number}</p><p className="text-[12px] text-ink-faint">{dayText(bill.paidAt)} · {people(bill.creators)}</p></div>
                <span className="text-[13.5px] font-semibold tabular-nums text-ink">{moneyText(bill.amount, bill.currency)}</span>
                <a href={invoiceUrl(bill.id)} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm"><FileText className="h-3.5 w-3.5" /> Open invoice</a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Modal
        open={asking}
        onClose={() => (busy ? undefined : setAsking(false))}
        title="Pay Collabo"
        description={`One payment for ${people(picked.length)}. You get an invoice right away.`}
        footer={<><button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setAsking(false)}>Cancel</button><button type="button" className="btn btn-primary" disabled={busy || !picked.length} onClick={pay}>{busy ? "Paying…" : `Pay ${money(sum(picked))}`}</button></>}
      >
        <BillLines lines={[{ label: `${people(picked.length)} × ${money(data.fee)}`, amount: sum(picked) }]} amount={sum(picked)} currency={data.currency} />
        <p className="mt-4 flex items-start gap-2.5 rounded-2xl bg-mist px-4 py-3 text-[12.5px] leading-relaxed text-ink"><FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-sage-dark" /> Payments are in test mode. No real money moves and no card is needed.</p>
      </Modal>
    </section>
  );
}

"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { ShieldCheck, Wallet } from "lucide-react";
import { BillLines, dayText } from "@/components/billing/shared";
import { Modal } from "@/components/campaigns/controls";
import { MoneyInput, useCampaignPlace } from "@/components/campaigns/money";
import { MemberSelect, PersonLine, useList, type TabProps } from "@/components/campaigns/workspace/shared";
import { api, errorText } from "@/components/planner/shared";
import { PAYOUT_STATUS_META, type Payout, type PayoutRelease } from "@/lib/billing-types";
import { moneyText } from "@/lib/money";
import { COMMISSION_PERCENT, commissionOn } from "@/lib/plans";

type Draft = { payeeId: string; amount: number | null; release: PayoutRelease; note: string };

/** Money the brand pays through Collabo, held until the work is approved. */
export function PayoutsPanel({ campaignId, data }: Pick<TabProps, "campaignId" | "data">) {
  const place = useCampaignPlace();
  const url = `/api/campaigns/${campaignId}/payouts`;
  const { items, setItems } = useList<Payout>(url);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState("");

  const partners = data.members.filter((member) => member.origin !== "brand");
  const creator = partners.find((member) => member.person.id === draft?.payeeId)?.origin === "kol";
  const brand = data.me.origin === "brand";
  const canPay = data.me.lead && partners.length > 0 && data.campaign.status !== "draft" && data.campaign.status !== "cancelled";

  useEffect(() => {
    async function run() {
      const address = new URL(window.location.href);
      if (address.searchParams.get("paid") !== "payout") return;
      address.searchParams.delete("paid");
      window.history.replaceState(null, "", address);
      toast.success("Paid. Collabo holds the money now.");
    }
    void run();
  }, []);

  async function pay() {
    if (!draft) return;
    setBusy("pay");
    try {
      window.location.assign((await api<{ item: { url: string } }>(url, { method: "POST", json: draft })).item.url);
    } catch (err) {
      toast.error(errorText(err));
      setBusy("");
    }
  }

  async function close(item: Payout, action: "release" | "return") {
    const sum = moneyText(item.amount, item.currency);
    if (!window.confirm(action === "release" ? `Send ${sum} to ${item.payee?.username ?? "the receiver"} now? You can't undo this.` : `Give ${sum} back to the brand? You can't undo this.`)) return;
    setBusy(item.id);
    try {
      setItems((await api<{ items: Payout[] }>(`${url}/${item.id}`, { method: "PATCH", json: { action } })).items);
      toast.success(action === "release" ? "Released to the receiver." : "The money went back to the brand.");
    } catch (err) {
      toast.error(errorText(err));
    }
    setBusy("");
  }

  if (!items || (!items.length && !canPay)) return null;
  const amount = draft?.amount ?? 0;
  const fee = commissionOn(amount, place.currency);

  return (
    <section className="card mt-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-[16rem]">
          <h3 className="flex items-center gap-2 text-[14px] font-semibold text-ink"><ShieldCheck className="h-4 w-4 text-sage" /> Paid through Collabo</h3>
          <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{brand ? `You pay first, Collabo holds the money, and the creator gets it when the work is approved. Collabo adds ${COMMISSION_PERCENT}%.` : "The brand has already paid this money. Collabo holds it until the work is approved. You get the full amount."}</p>
        </div>
        {canPay ? <button type="button" className="btn btn-primary btn-sm" onClick={() => setDraft({ payeeId: "", amount: null, release: "approval", note: "" })}><Wallet className="h-3.5 w-3.5" /> Pay with Collabo</button> : null}
      </div>

      {items.length ? (
        <ul className="mt-3 divide-y divide-line">
          {items.map((item) => {
            const meta = PAYOUT_STATUS_META[item.status];
            return (
              <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <div className="min-w-0 flex-1 basis-[14rem]">
                  <div className="flex items-center gap-2 text-[12.5px] text-ink-soft"><PersonLine person={item.payee} /></div>
                  <p className="mt-1 text-[12px] text-ink-faint">{dayText(item.heldAt)}{item.status === "held" ? (item.release === "approval" ? " · sent when the brand approves their next content" : " · sent when the brand releases it") : ""}{item.note ? ` · ${item.note}` : ""}</p>
                </div>
                <span className="text-right"><span className="block text-[14px] font-semibold tabular-nums text-ink">{moneyText(item.amount, item.currency)}</span>{item.fee ? <span className="block text-[11.5px] text-ink-faint">+ {moneyText(item.fee, item.currency)} commission</span> : null}</span>
                <span className="tone-pill" data-tone={meta.tone} title={meta.hint}>{meta.label}</span>
                {item.canRelease ? <button type="button" className="btn btn-secondary btn-sm" disabled={busy === item.id} onClick={() => close(item, "release")}>Release now</button> : null}
                {item.canReturn ? <button type="button" className="btn btn-secondary btn-sm" disabled={busy === item.id} onClick={() => close(item, "return")}>Give back</button> : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      <Modal
        open={Boolean(draft)}
        onClose={() => (busy ? undefined : setDraft(null))}
        title="Pay with Collabo"
        description="Collabo holds the money until the work is approved."
        footer={<><button type="button" className="btn btn-secondary" disabled={busy === "pay"} onClick={() => setDraft(null)}>Cancel</button><button type="button" className="btn btn-primary" disabled={busy === "pay" || !draft?.payeeId || !amount} onClick={pay}>{busy === "pay" ? "Opening…" : "Go to checkout"}</button></>}
      >
        {draft ? (
          <div className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5"><span className="field-label">Pay to</span><MemberSelect members={partners} value={draft.payeeId} onChange={(payeeId) => setDraft({ ...draft, payeeId })} placeholder="Pick a creator or agency" /></label>
              <label className="grid gap-1.5"><span className="field-label">They get</span><MoneyInput ariaLabel="Amount the receiver gets" currency={place.currency} placeholder={place.example(250)} value={draft.amount} onChange={(next) => setDraft({ ...draft, amount: next })} /></label>
            </div>
            <fieldset className="grid gap-2">
              <legend className="field-label mb-1.5">Send the money</legend>
              {([["approval", "When we approve their next content", "One approval sends one payment, the oldest first."], ["manual", "When we release it ourselves", "Good for deposits, agencies and events."]] as const).map(([id, label, hint]) => {
                const off = id === "approval" && Boolean(draft.payeeId) && !creator;
                return (
                  <label key={id} className={`flex items-start gap-3 rounded-2xl border border-line px-4 py-3 ${off ? "opacity-50" : "cursor-pointer"}`}>
                    <input type="radio" name="release" className="mt-0.5 accent-sage" disabled={off} checked={(off || (!creator && Boolean(draft.payeeId)) ? "manual" : draft.release) === id} onChange={() => setDraft({ ...draft, release: id })} />
                    <span><span className="block text-[13px] font-medium text-ink">{label}</span><span className="block text-[12px] text-ink-faint">{off ? "Only for creators. Agencies have no content to approve." : hint}</span></span>
                  </label>
                );
              })}
            </fieldset>
            <label className="grid gap-1.5"><span className="field-label">Note <span className="font-normal text-ink-faint">(optional)</span></span><input className="field" maxLength={300} value={draft.note} placeholder="e.g. First video" onChange={(event) => setDraft({ ...draft, note: event.target.value })} /></label>
            {amount ? <div className="rounded-2xl bg-cream/70 px-4 py-3"><BillLines lines={[{ label: "They get", amount }, { label: `Collabo commission ${COMMISSION_PERCENT}%`, amount: fee }]} amount={place.round(amount + fee)} currency={place.currency} /></div> : null}
          </div>
        ) : null}
      </Modal>
    </section>
  );
}

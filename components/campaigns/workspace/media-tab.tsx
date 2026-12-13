"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { BadgeCheck, CircleAlert, Download, ExternalLink, Images, Plus, Receipt, ShieldCheck, Trash2 } from "lucide-react";
import { Modal } from "@/components/campaigns/controls";
import { api, errorText } from "@/components/planner/shared";
import { timeAgo } from "@/components/files/shared";
import { ASSET_CATEGORY_META, PAYMENT_STATUS_META, type CampaignAsset } from "@/lib/workspace-types";
import type { Attachment } from "@/lib/chat-types";
import { COMMISSION_PERCENT } from "@/lib/plans";
import { CURRENCY_CODES, exampleAmount, formatAmount, moneyText } from "@/lib/money";
import { MoneyInput, useCampaignPlace } from "@/components/campaigns/money";
import { PayoutsPanel } from "@/components/campaigns/workspace/payouts-panel";
import { DropZone, EmptyBox, ListSkeleton, MediaThumb, MemberSelect, PersonLine, SectionHead, fileHref, uploadAll, useList, when, type TabProps } from "@/components/campaigns/workspace/shared";

type Sub = "work" | "payment" | "proof";
const SUBS: Sub[] = ["work", "payment", "proof"];

type Draft = {
  category: Sub;
  files: File[];
  caption: string;
  amount: number | null;
  currency: string;
  payeeId: string;
  paidOn: string;
  reference: string;
};

function emptyDraft(category: Sub, currency: string, today: string): Draft {
  return { category, files: [], caption: "", amount: null, currency, payeeId: "", paidOn: today, reference: "" };
}

export function MediaTab({ campaignId, data }: TabProps) {
  const place = useCampaignPlace();
  const [sub, setSub] = useState<Sub>("work");
  const { items, setItems } = useList<CampaignAsset>(`/api/campaigns/${campaignId}/assets?category=${sub}`);
  /* Billing and the checkout link straight to the payments. */
  useEffect(() => {
    async function run() {
      const wanted = new URLSearchParams(window.location.search).get("show");
      if (wanted === "payment") setSub(wanted);
    }
    void run();
  }, []);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState("");
  const [viewing, setViewing] = useState<CampaignAsset | null>(null);
  const [decision, setDecision] = useState<{ item: CampaignAsset; mode: "confirm" | "dispute"; note: string } | null>(null);

  function replace(item: CampaignAsset) {
    setItems((list) => (list ?? []).map((row) => (row.id === item.id ? item : row)));
    setViewing((current) => (current?.id === item.id ? item : current));
  }

  async function submit() {
    if (!draft) return;
    if (!draft.files.length) {
      toast.error(draft.category === "payment" ? "Attach the receipt, invoice or transfer slip." : "Add at least one photo or video.");
      return;
    }
    try {
      setBusy("Uploading…");
      const uploaded: Attachment[] = await uploadAll(draft.files, (count) => setBusy(`Uploading ${count} of ${draft.files.length}…`));
      setBusy("Saving…");
      const body: Record<string, unknown> = { category: draft.category, files: uploaded, caption: draft.caption };
      if (draft.category === "payment") Object.assign(body, { amount: draft.amount, currency: draft.currency, payeeId: draft.payeeId, paidOn: draft.paidOn, reference: draft.reference });
      const result = await api<{ items: CampaignAsset[] }>(`/api/campaigns/${campaignId}/assets`, { method: "POST", json: body });
      if (draft.category === sub) setItems((list) => [...result.items, ...(list ?? [])]);
      else setSub(draft.category);
      toast.success(draft.category === "payment" ? "Payment proof uploaded. The receiver gets a message to confirm it." : "Uploaded for the team.");
      setDraft(null);
    } catch (err) {
      toast.error(errorText(err));
    }
    setBusy("");
  }

  async function decide() {
    if (!decision) return;
    try {
      const result = await api<{ item: CampaignAsset }>(`/api/campaigns/${campaignId}/assets/${decision.item.id}`, { method: "PATCH", json: { decision: decision.mode, note: decision.note } });
      replace(result.item);
      toast.success(decision.mode === "confirm" ? "Thanks — the payment is confirmed for everyone." : "Dispute sent to the payer.");
      setDecision(null);
    } catch (err) {
      toast.error(errorText(err));
    }
  }

  async function remove(item: CampaignAsset) {
    if (!window.confirm("Delete this upload for everyone? This shows in the activity log.")) return;
    try {
      await api(`/api/campaigns/${campaignId}/assets/${item.id}`, { method: "DELETE" });
      setItems((list) => (list ?? []).filter((row) => row.id !== item.id));
      setViewing(null);
      toast.success("Deleted.");
    } catch (err) {
      toast.error(errorText(err));
    }
  }

  const payments = sub === "payment" ? items ?? [] : [];
  const totals = {
    confirmed: payments.filter((item) => item.payment?.status === "confirmed" && item.payment.currency === place.currency).reduce((sum, item) => sum + (item.payment?.amount ?? 0), 0),
    pending: payments.filter((item) => item.payment?.status === "pending").length,
    disputed: payments.filter((item) => item.payment?.status === "disputed").length,
  };

  return (
    <section>
      <SectionHead title="Media & payments" hint="Photos and videos from the work, payment proofs that the receiver confirms, and other evidence. Confirmed payments can't be deleted.">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setDraft(emptyDraft(sub, place.currency, place.today()))}><Plus className="h-3.5 w-3.5" /> Upload</button>
      </SectionHead>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {SUBS.map((item) => (
          <button key={item} type="button" className="chip" data-active={sub === item} aria-pressed={sub === item} onClick={() => setSub(item)}>
            {item === "payment" ? <Receipt className="mr-1 h-3.5 w-3.5" /> : item === "proof" ? <ShieldCheck className="mr-1 h-3.5 w-3.5" /> : <Images className="mr-1 h-3.5 w-3.5" />}
            {ASSET_CATEGORY_META[item].label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[12px] text-ink-faint">{ASSET_CATEGORY_META[sub].hint}</p>

      {sub === "payment" ? <PayoutsPanel campaignId={campaignId} data={data} /> : null}
      {sub === "payment" ? <h3 className="mt-6 text-[14px] font-semibold text-ink">Paid outside Collabo</h3> : null}

      {sub === "payment" && items?.length ? (
        <div className="mt-4 grid grid-cols-3 gap-3">
          <div className="card p-4"><p className="text-[1.2rem] font-semibold text-ink">{place.money(totals.confirmed)}</p><p className="text-[12px] text-ink-soft">Confirmed received</p></div>
          <div className="card p-4"><p className="text-[1.2rem] font-semibold text-ink">{totals.pending}</p><p className="text-[12px] text-ink-soft">Waiting for confirmation</p></div>
          <div className="card p-4"><p className="text-[1.2rem] font-semibold text-ink">{totals.disputed}</p><p className="text-[12px] text-ink-soft">Disputed</p></div>
        </div>
      ) : null}

      <div className="mt-4">
        {items === null ? (
          <ListSkeleton />
        ) : !items.length ? (
          <EmptyBox icon={sub === "payment" ? <Receipt className="h-5 w-5" /> : <Images className="h-5 w-5" />} title={sub === "payment" ? "No payments recorded" : "Nothing uploaded yet"} text={sub === "payment" ? "Upload the transfer slip or invoice and pick who received the money. They confirm it here, so both sides have the same record." : "Share shoots, drafts and evidence so every side sees the same thing."}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setDraft(emptyDraft(sub, place.currency, place.today()))}><Plus className="h-3.5 w-3.5" /> Upload</button>
          </EmptyBox>
        ) : sub === "payment" ? (
          <ul className="grid gap-3">
            {items.map((item) => {
              const payment = item.payment!;
              const meta = PAYMENT_STATUS_META[payment.status];
              return (
                <li key={item.id} className="card flex flex-col gap-4 p-4 sm:flex-row">
                  <button type="button" className="h-28 w-full shrink-0 sm:w-28" onClick={() => setViewing(item)}><MediaThumb item={item} /></button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[1.15rem] font-semibold text-ink">{moneyText(payment.amount, payment.currency)}</p>
                      <span className="tone-pill" data-tone={meta.tone}>{payment.status === "confirmed" ? <BadgeCheck className="h-3 w-3" /> : payment.status === "disputed" ? <CircleAlert className="h-3 w-3" /> : null}{meta.label}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-ink-soft">
                      <PersonLine person={item.uploader} /> <span>→</span> <PersonLine person={payment.payee} />
                    </div>
                    <p className="mt-1.5 text-[12px] text-ink-faint">
                      {payment.paidOn ? `Paid ${new Date(payment.paidOn).toLocaleDateString("en-GB")}` : "Payment date not given"}
                      {payment.reference ? ` · Ref ${payment.reference}` : ""} · uploaded {timeAgo(item.createdAt)}
                    </p>
                    {item.caption ? <p className="mt-1.5 whitespace-pre-wrap text-[13px] text-ink">{item.caption}</p> : null}
                    {payment.decidedBy ? (
                      <p className="mt-2 rounded-xl bg-cream/70 px-3 py-2 text-[12px] text-ink-soft">
                        {payment.status === "confirmed" ? "Confirmed" : "Disputed"} by <span className="font-semibold text-ink">{payment.decidedBy.username}</span> · {when(payment.decidedAt)}
                        {payment.decisionNote ? <span className="mt-0.5 block text-ink">“{payment.decisionNote}”</span> : null}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-row flex-wrap items-start gap-2 sm:flex-col">
                    {item.canDecide && payment.status !== "confirmed" ? (
                      <>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => setDecision({ item, mode: "confirm", note: "" })}><BadgeCheck className="h-3.5 w-3.5" /> I received it</button>
                        {payment.status !== "disputed" ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDecision({ item, mode: "dispute", note: "" })}>Dispute</button> : null}
                      </>
                    ) : null}
                    {item.canDelete ? <button type="button" className="btn btn-secondary btn-sm !text-danger" onClick={() => remove(item)}><Trash2 className="h-3.5 w-3.5" /> Delete</button> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
            {items.map((item) => (
              <button key={item.id} type="button" className="group card overflow-hidden !p-0 text-left" onClick={() => setViewing(item)}>
                <span className="block aspect-square"><MediaThumb item={item} rounded="rounded-none" /></span>
                <span className="block px-3 py-2">
                  <span className="block truncate text-[12px] text-ink">{item.caption || item.name}</span>
                  <span className="block truncate text-[11px] text-ink-faint">{item.uploader?.username ?? "former member"} · {timeAgo(item.createdAt)}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(draft)}
        onClose={() => (busy ? undefined : setDraft(null))}
        title={draft?.category === "payment" ? "Record a payment" : "Upload to the dashboard"}
        description={draft ? ASSET_CATEGORY_META[draft.category].hint : ""}
        size="md"
        footer={
          <>
            <button type="button" className="btn btn-secondary" disabled={Boolean(busy)} onClick={() => setDraft(null)}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={Boolean(busy)} onClick={submit}>{busy || (draft?.category === "payment" ? "Upload proof" : "Upload")}</button>
          </>
        }
      >
        {draft ? (
          <div className="grid gap-4">
            <div className="flex flex-wrap gap-1.5">
              {SUBS.map((item) => (
                <button key={item} type="button" className="chip" data-active={draft.category === item} onClick={() => setDraft({ ...draft, category: item, files: item === "payment" ? draft.files.slice(0, 3) : draft.files })}>
                  {ASSET_CATEGORY_META[item].label}
                </button>
              ))}
            </div>
            {draft.category === "payment" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5">
                  <span className="field-label">Amount</span>
                  <div className="flex gap-2">
                    <div className="min-w-0 flex-1"><MoneyInput plain ariaLabel="Amount" currency={draft.currency} placeholder={formatAmount(exampleAmount(250, draft.currency), draft.currency)} value={draft.amount} onChange={(amount) => setDraft({ ...draft, amount })} /></div>
                    <select className="field !w-24" aria-label="Currency" value={draft.currency} onChange={(event) => setDraft({ ...draft, currency: event.target.value })}>
                      {CURRENCY_CODES.map((code) => <option key={code} value={code}>{code}</option>)}
                    </select>
                  </div>
                </label>
                <label className="grid gap-1.5">
                  <span className="field-label">Paid to</span>
                  <MemberSelect members={data.members} value={draft.payeeId} onChange={(payeeId) => setDraft({ ...draft, payeeId })} placeholder="Pick who received it" exclude={data.me.id} />
                </label>
                <label className="grid gap-1.5">
                  <span className="field-label">Payment date</span>
                  <input type="date" className="field" value={draft.paidOn} onChange={(event) => setDraft({ ...draft, paidOn: event.target.value })} />
                </label>
                <label className="grid gap-1.5">
                  <span className="field-label">Reference <span className="font-normal text-ink-faint">(optional)</span></span>
                  <input className="field" placeholder="Transfer code, invoice no." maxLength={120} value={draft.reference} onChange={(event) => setDraft({ ...draft, reference: event.target.value })} />
                </label>
                {data.me.origin === "brand" ? <p className="text-[12px] leading-relaxed text-ink-faint sm:col-span-2">When the receiver confirms, a {COMMISSION_PERCENT}% commission shows up in Billing. It is the same when you pay with Collabo, but then Collabo also holds the money for you.</p> : null}
              </div>
            ) : null}
            <DropZone
              accept={draft.category === "work" ? "image/*,video/*" : undefined}
              multiple
              label={draft.files.length ? `${draft.files.length} file${draft.files.length === 1 ? "" : "s"} ready — add more` : draft.category === "payment" ? "Add the receipt, invoice or transfer slip" : "Drop photos or videos here"}
              hint={draft.category === "payment" ? "Up to 3 files: images or PDF" : "Images up to 8 MB, videos up to 60 MB"}
              onFiles={(files) => setDraft({ ...draft, files: [...draft.files, ...files].slice(0, draft.category === "payment" ? 3 : 20) })}
            />
            {draft.files.length ? (
              <ul className="flex flex-wrap gap-1.5">
                {draft.files.map((file, index) => (
                  <li key={`${file.name}-${index}`} className="tag flex items-center gap-1.5">
                    <span className="max-w-[12rem] truncate">{file.name}</span>
                    <button type="button" aria-label={`Remove ${file.name}`} onClick={() => setDraft({ ...draft, files: draft.files.filter((_, i) => i !== index) })}>×</button>
                  </li>
                ))}
              </ul>
            ) : null}
            <label className="grid gap-1.5">
              <span className="field-label">{draft.category === "payment" ? "Note" : "Caption"} <span className="font-normal text-ink-faint">(optional)</span></span>
              <textarea className="field min-h-[4.5rem]" maxLength={600} value={draft.caption} placeholder={draft.category === "payment" ? "e.g. 50% deposit as in the contract" : "What is this?"} onChange={(event) => setDraft({ ...draft, caption: event.target.value })} />
            </label>
          </div>
        ) : null}
      </Modal>

      <Modal open={Boolean(viewing)} onClose={() => setViewing(null)} title={viewing?.caption?.split("\n")[0] || viewing?.name || ""} description={viewing ? `${viewing.uploader?.username ?? "A former member"} · ${when(viewing.createdAt)}` : ""} size="lg"
        footer={
          viewing ? (
            <>
              {viewing.canDelete ? <button type="button" className="btn btn-secondary mr-auto !text-danger" onClick={() => remove(viewing)}><Trash2 className="h-3.5 w-3.5" /> Delete</button> : null}
              <a className="btn btn-secondary" href={fileHref(viewing)} target="_blank" rel="noreferrer"><ExternalLink className="h-3.5 w-3.5" /> Open</a>
              <a className="btn btn-primary" href={fileHref(viewing, true)} download={viewing.name}><Download className="h-3.5 w-3.5" /> Download</a>
            </>
          ) : null
        }
      >
        {viewing ? (
          <div className="grid gap-3">
            {[viewing, ...viewing.extras].map((page) =>
              page.kind === "video" ? (
                <video key={page.url} src={page.url} controls playsInline className="max-h-[65vh] w-full rounded-2xl bg-black" />
              ) : page.kind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={page.url} src={page.url} alt={page.name} className="max-h-[65vh] w-full rounded-2xl object-contain" />
              ) : (
                <a key={page.url} href={fileHref(page)} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl border border-line bg-cream/60 px-4 py-3 text-[13px] font-medium text-ink hover:border-moss">
                  <ExternalLink className="h-4 w-4" /> {page.name}
                </a>
              ),
            )}
            {viewing.caption ? <p className="whitespace-pre-wrap text-[13px] text-ink">{viewing.caption}</p> : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(decision)}
        onClose={() => setDecision(null)}
        title={decision?.mode === "confirm" ? `Confirm you received ${decision ? moneyText(decision.item.payment!.amount, decision.item.payment!.currency) : ""}?` : "Dispute this payment"}
        description={decision?.mode === "confirm" ? "Check your account first. Once confirmed, this record can't be deleted by anyone." : "Say what is wrong (amount, not received yet…). The payer gets a message."}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setDecision(null)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={decide}>{decision?.mode === "confirm" ? "Confirm received" : "Send dispute"}</button>
          </>
        }
      >
        {decision ? (
          <textarea className="field min-h-[5rem]" maxLength={600} placeholder={decision.mode === "confirm" ? "Optional note" : "What is wrong?"} value={decision.note} onChange={(event) => setDecision({ ...decision, note: event.target.value })} />
        ) : null}
      </Modal>
    </section>
  );
}


"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "react-toastify";
import { AlertTriangle, CalendarRange, Check, CheckCircle2, Clock3, Eye, EyeOff, FileSignature, Plus, Scale, ShieldCheck, Trash2, Undo2, Wallet, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { BrandLogo, Modal } from "@/components/campaigns/controls";
import { api, errorText } from "@/components/planner/shared";
import { timeAgo } from "@/components/files/shared";
import {
  CONTRACT_FORMATS,
  CONTRACT_PLATFORMS,
  DOC_LIMITS,
  PAIR_META,
  PARTY_LABEL,
  newId,
  type ContractPartyView,
  type ContractTerms,
  type ContractView,
} from "@/lib/doc-types";

const vnd = (value: number | null) => (value ? `${new Intl.NumberFormat("vi-VN").format(value)} ₫` : "—");
const day = (value: string) => (value ? new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/* ------------------------------------------------------------------ */
/* Terms form                                                          */
/* ------------------------------------------------------------------ */

function Section({ icon, title, hint, children }: { icon: React.ReactNode; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-line px-4 py-6 last:border-b-0 @lg:px-7">
      <h3 className="flex items-center gap-2 text-[14px] font-semibold text-ink">
        <span className="text-sage">{icon}</span>
        {title}
      </h3>
      {hint ? <p className="mt-1 text-[12.5px] text-ink-soft">{hint}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function NumberField({ label, value, onChange, suffix, min = 0, max, disabled, hint }: { label: string; value: number; onChange: (value: number) => void; suffix?: string; min?: number; max: number; disabled: boolean; hint?: string }) {
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      <div className="relative">
        <input
          className="field pr-16"
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={Number.isFinite(value) ? value : 0}
          disabled={disabled}
          onChange={(event) => {
            const next = Math.round(Number(event.target.value || 0));
            if (next > max) toast.warning(`${label}: up to ${max}.`, { toastId: `max-${label}` });
            onChange(Math.max(min, Math.min(max, next)));
          }}
        />
        {suffix ? <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[12px] text-ink-faint">{suffix}</span> : null}
      </div>
      {hint ? <span className="mt-1 block text-[11.5px] text-ink-faint">{hint}</span> : null}
    </label>
  );
}

export function ContractTermsForm({ terms, onChange, readOnly }: { terms: ContractTerms; onChange: (next: ContractTerms) => void; readOnly: boolean }) {
  const set = <K extends keyof ContractTerms>(key: K, value: ContractTerms[K]) => onChange({ ...terms, [key]: value });
  const percent = terms.payments.reduce((sum, item) => sum + item.percent, 0);
  const dateIssue = terms.startDate && terms.endDate && terms.endDate < terms.startDate;

  return (
    <div className="@container">
      <Section icon={<CalendarRange className="h-4 w-4" />} title="Dates">
        <div className="grid gap-3 @md:grid-cols-2">
          <label className="block">
            <span className="field-label">Start</span>
            <input className="field" type="date" value={terms.startDate} disabled={readOnly} onChange={(event) => set("startDate", event.target.value)} />
          </label>
          <label className="block">
            <span className="field-label">End</span>
            <input className="field" type="date" value={terms.endDate} min={terms.startDate || undefined} disabled={readOnly} aria-invalid={Boolean(dateIssue)} onChange={(event) => set("endDate", event.target.value)} />
            {dateIssue ? <span className="mt-1 block text-[11.5px] text-danger">The end date must be after the start date.</span> : null}
          </label>
        </div>
      </Section>

      <Section icon={<FileSignature className="h-4 w-4" />} title="Deliverables" hint="What gets made and posted. Each line shows in the contract text.">
        <div className="grid gap-3">
          {terms.deliverables.map((item, index) => (
            <div key={item.id} className="grid gap-2 rounded-2xl border border-line bg-cream/50 p-3 @xl:grid-cols-[1fr_1fr_72px_140px_auto] @xl:items-end">
              <label className="block">
                <span className="field-label text-[11.5px]">Platform</span>
                <select className="field" value={item.platform} disabled={readOnly} onChange={(event) => set("deliverables", terms.deliverables.map((d, i) => (i === index ? { ...d, platform: event.target.value } : d)))}>
                  {[...new Set([item.platform, ...CONTRACT_PLATFORMS])].filter(Boolean).map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="field-label text-[11.5px]">Format</span>
                <select className="field" value={item.format} disabled={readOnly} onChange={(event) => set("deliverables", terms.deliverables.map((d, i) => (i === index ? { ...d, format: event.target.value } : d)))}>
                  {[...new Set([item.format, ...CONTRACT_FORMATS])].filter(Boolean).map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="field-label text-[11.5px]">Qty</span>
                <input className="field" type="number" min={1} max={999} value={item.quantity} disabled={readOnly} aria-invalid={item.quantity < 1} onChange={(event) => set("deliverables", terms.deliverables.map((d, i) => (i === index ? { ...d, quantity: Math.max(0, Math.min(999, Math.round(Number(event.target.value || 0)))) } : d)))} />
              </label>
              <label className="block">
                <span className="field-label text-[11.5px]">Post by</span>
                <input className="field" type="date" value={item.dueDate} min={terms.startDate || undefined} max={terms.endDate || undefined} disabled={readOnly} onChange={(event) => set("deliverables", terms.deliverables.map((d, i) => (i === index ? { ...d, dueDate: event.target.value } : d)))} />
              </label>
              {!readOnly ? (
                <button type="button" className="icon-button h-11 w-11 justify-self-end" aria-label="Remove deliverable" onClick={() => set("deliverables", terms.deliverables.filter((_, i) => i !== index))}>
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : <span />}
              <input className="field @xl:col-span-5" placeholder="Notes: length, hashtags, link in bio…" maxLength={300} value={item.notes} disabled={readOnly} onChange={(event) => set("deliverables", terms.deliverables.map((d, i) => (i === index ? { ...d, notes: event.target.value } : d)))} />
            </div>
          ))}
          {!terms.deliverables.length ? <p className="text-[12.5px] text-danger">Add at least one deliverable.</p> : null}
          {!readOnly ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm justify-self-start"
              onClick={() => {
                if (terms.deliverables.length >= DOC_LIMITS.deliverables) {
                  toast.error(`Up to ${DOC_LIMITS.deliverables} deliverables.`);
                  return;
                }
                set("deliverables", [...terms.deliverables, { id: newId("d"), platform: "TikTok", format: "Short video", quantity: 1, dueDate: "", notes: "" }]);
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Add deliverable
            </button>
          ) : null}
        </div>
      </Section>

      <Section icon={<Wallet className="h-4 w-4" />} title="Fee and payment">
        <div className="grid gap-3 @lg:grid-cols-[1fr_180px]">
          <label className="block">
            <span className="field-label">Total fee (VND)</span>
            <div className="relative">
              <input
                className="field pr-10"
                inputMode="numeric"
                placeholder="15.000.000"
                value={terms.fee === null ? "" : new Intl.NumberFormat("vi-VN").format(terms.fee)}
                disabled={readOnly}
                aria-invalid={terms.fee === null}
                onChange={(event) => {
                  const digits = event.target.value.replace(/\D/g, "");
                  if (digits.length > 12) {
                    toast.warning("That fee is too large.", { toastId: "fee-max" });
                    return;
                  }
                  set("fee", digits ? Number(digits) : null);
                }}
              />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[13px] text-ink-faint">₫</span>
            </div>
          </label>
          <NumberField label="Pay within" suffix="days" max={120} value={terms.paymentDays} disabled={readOnly} onChange={(value) => set("paymentDays", value)} />
        </div>
        <label className="mt-3 flex items-center gap-2 text-[13px] text-ink-soft">
          <input type="checkbox" className="h-4 w-4 accent-[var(--color-sage)]" checked={terms.vatIncluded} disabled={readOnly} onChange={(event) => set("vatIncluded", event.target.checked)} />
          The fee includes VAT
        </label>

        <div className="mt-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[12.5px] font-semibold text-ink">Payment schedule</p>
            <span className="tone-pill" data-tone={percent === 100 ? "ok" : "warn"}>{percent}% of 100%</span>
          </div>
          <div className="mt-2 grid gap-2">
            {terms.payments.map((item, index) => (
              <div key={item.id} className="grid grid-cols-[1fr_84px] gap-2 rounded-2xl border border-line bg-cream/50 p-2.5 @xl:grid-cols-[1fr_84px_140px_120px_auto] @xl:items-center">
                <input className="field col-span-2 @xl:col-span-1" placeholder="Deposit on signing" maxLength={80} value={item.label} disabled={readOnly} onChange={(event) => set("payments", terms.payments.map((p, i) => (i === index ? { ...p, label: event.target.value } : p)))} />
                <div className="relative">
                  <input className="field pr-7" type="number" min={0} max={100} value={item.percent} disabled={readOnly} onChange={(event) => set("payments", terms.payments.map((p, i) => (i === index ? { ...p, percent: Math.max(0, Math.min(100, Math.round(Number(event.target.value || 0)))) } : p)))} aria-label="Share in percent" />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-ink-faint">%</span>
                </div>
                <input className="field" type="date" value={item.dueDate} disabled={readOnly} onChange={(event) => set("payments", terms.payments.map((p, i) => (i === index ? { ...p, dueDate: event.target.value } : p)))} aria-label="Due date" />
                <span className="text-right text-[13px] font-semibold text-ink @xl:text-left">{terms.fee ? vnd(Math.round((terms.fee * item.percent) / 100)) : "—"}</span>
                {!readOnly ? (
                  <button type="button" className="icon-button h-10 w-10 justify-self-end" aria-label="Remove payment" onClick={() => set("payments", terms.payments.filter((_, i) => i !== index))}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            ))}
            {!readOnly ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm justify-self-start"
                onClick={() => {
                  if (terms.payments.length >= DOC_LIMITS.payments) {
                    toast.error(`Up to ${DOC_LIMITS.payments} payments.`);
                    return;
                  }
                  set("payments", [...terms.payments, { id: newId("p"), label: "", percent: Math.max(0, 100 - percent), dueDate: "" }]);
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Add payment
              </button>
            ) : null}
          </div>
        </div>
      </Section>

      <Section icon={<ShieldCheck className="h-4 w-4" />} title="Rights and approvals">
        <div className="grid gap-3 @md:grid-cols-2">
          <NumberField label="Usage rights" suffix="months" max={60} value={terms.usageMonths} disabled={readOnly} onChange={(value) => set("usageMonths", value)} hint="0 = no reuse in ads" />
          <label className="block">
            <span className="field-label">Where it can be reused</span>
            <input className="field" maxLength={200} value={terms.usageChannels} disabled={readOnly || !terms.usageMonths} onChange={(event) => set("usageChannels", event.target.value)} placeholder="Brand pages, paid ads, website" />
          </label>
          <NumberField label="Exclusivity" suffix="days" max={730} value={terms.exclusivityDays} disabled={readOnly} onChange={(value) => set("exclusivityDays", value)} hint="0 = none" />
          <label className="block">
            <span className="field-label">Competing category</span>
            <input className="field" maxLength={200} value={terms.exclusivityScope} disabled={readOnly || !terms.exclusivityDays} onChange={(event) => set("exclusivityScope", event.target.value)} placeholder="Skincare brands" />
          </label>
          <NumberField label="Revision rounds" max={10} value={terms.revisions} disabled={readOnly} onChange={(value) => set("revisions", value)} />
          <NumberField label="Review time" suffix="days" max={30} value={terms.approvalDays} disabled={readOnly} onChange={(value) => set("approvalDays", value)} />
        </div>
      </Section>

      <Section icon={<Scale className="h-4 w-4" />} title="Rules, KPIs and cancellation">
        <div className="grid gap-3">
          {(
            [
              ["rules", "Content rules (do & don't)", "Show the product in the first 3 seconds. No competitor brands. Label as #ad."],
              ["kpis", "KPIs", "50,000 views per video within 7 days."],
              ["cancellation", "Cancellation", ""],
            ] as const
          ).map(([key, label, placeholder]) => (
            <label key={key} className="block">
              <span className="field-label"><span>{label}</span><span className="field-optional">{terms[key].length}/{DOC_LIMITS.text}</span></span>
              <textarea className="field min-h-[96px]" maxLength={DOC_LIMITS.text} value={terms[key]} disabled={readOnly} placeholder={placeholder} onChange={(event) => set(key, event.target.value)} />
            </label>
          ))}
        </div>
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Status banner and actions                                           */
/* ------------------------------------------------------------------ */

export function ContractBanner({ id, contract, busy, onAction, onOpenSign }: { id: string; contract: ContractView; busy: boolean; onAction: (action: string, extra?: Record<string, unknown>) => Promise<boolean>; onOpenSign: () => void }) {
  const [sendOpen, setSendOpen] = useState(false);
  const [changesOpen, setChangesOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [note, setNote] = useState("");
  const [a, b] = contract.parties;
  const signedCount = contract.parties.filter((party) => party.signature).length;

  const tone =
    contract.status === "signed" ? "border-[#bbf7d0] bg-[#f0fdf4] dark-ok" : contract.status === "sent" ? "border-[#fde68a] bg-[#fffbeb] dark-warn" : contract.status === "void" ? "border-line bg-cream" : "border-line bg-white";

  return (
    <div className={`no-print rounded-panel border p-4 sm:p-5 ${tone}`}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/80 text-sage-dark">
          {contract.status === "signed" ? <CheckCircle2 className="h-5 w-5 text-[#15803d]" /> : contract.status === "sent" ? <Clock3 className="h-5 w-5 text-[#b45309]" /> : contract.status === "void" ? <X className="h-5 w-5" /> : <FileSignature className="h-5 w-5" />}
        </span>
        <div className="min-w-[220px] flex-1">
          <p className="text-[14px] font-semibold text-ink">
            {contract.status === "draft" && "Draft — both sides can edit"}
            {contract.status === "sent" && `Waiting for signatures · ${signedCount} of 2 signed`}
            {contract.status === "signed" && `Signed by both sides${contract.signedAt ? ` on ${when(contract.signedAt)}` : ""}`}
            {contract.status === "void" && "Cancelled"}
          </p>
          <p className="mt-0.5 text-[12.5px] text-ink-soft">
            {contract.status === "draft" && (contract.missing.length ? `Before sending: ${contract.missing.join(" · ")}` : "Everything needed is filled in. Send it when both sides agree.")}
            {contract.status === "sent" && "Any edit now clears signatures, so both signers confirm the same version."}
            {contract.status === "signed" && "Locked and saved on the campaign dashboard. Only the two sides can see it."}
            {contract.status === "void" && (contract.note || "This contract is no longer active.")}
          </p>
          {contract.status === "draft" && contract.note ? (
            <p className="warn-note mt-2 flex items-start gap-1.5 rounded-xl px-3 py-2 text-[12.5px]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Changes asked: {contract.note}
            </p>
          ) : null}
        </div>
        <div className="flex w-full flex-wrap gap-2 2xl:w-auto">
          {contract.can.sign ? (
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={onOpenSign}>
              <FileSignature className="h-3.5 w-3.5" /> Sign now
            </button>
          ) : null}
          {contract.status === "draft" && contract.can.edit ? (
            <button type="button" className="btn btn-primary btn-sm" disabled={busy || !contract.can.send} title={contract.can.send ? "" : "Fill in what's missing first"} onClick={() => setSendOpen(true)}>
              Send for signatures
            </button>
          ) : null}
          {contract.can.requestChanges ? (
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => { setNote(""); setChangesOpen(true); }}>
              Ask for changes
            </button>
          ) : null}
          {contract.can.withdraw ? (
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void onAction("withdraw")}>
              <Undo2 className="h-3.5 w-3.5" /> Back to draft
            </button>
          ) : null}
          {contract.can.amend ? (
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void onAction("amend")}>
              Start an amendment
            </button>
          ) : null}
          {contract.can.cancel ? (
            <button type="button" className="btn btn-secondary btn-sm text-danger" disabled={busy} onClick={() => { setNote(""); setCancelOpen(true); }}>
              Cancel
            </button>
          ) : null}
          <Link href={`/app/print/${id}`} target="_blank" className="btn btn-secondary btn-sm">Print / PDF</Link>
        </div>
      </div>

      <Modal
        open={sendOpen}
        onClose={() => (busy ? undefined : setSendOpen(false))}
        title="Send for signatures?"
        description={`${a.representative?.username ?? a.name} signs for ${a.name}, ${b.representative?.username ?? b.name} signs for ${b.name}. They get a chat message and an email, and a reminder every day until they sign (up to 3 times).`}
        icon={<FileSignature className="h-[18px] w-[18px]" />}
        footer={
          <>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setSendOpen(false)}>Not yet</button>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={async () => { if (await onAction("send")) setSendOpen(false); }}>{busy ? "Sending…" : "Send"}</button>
          </>
        }
      >
        <SummaryList contract={contract} />
      </Modal>

      <Modal
        open={changesOpen}
        onClose={() => (busy ? undefined : setChangesOpen(false))}
        title="Ask for changes"
        description="The contract goes back to draft and signatures are cleared. Both sides see your note."
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setChangesOpen(false)}>Cancel</button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={async () => {
                if (note.trim().length < 5) {
                  toast.error("Say what should change (at least 5 characters).");
                  return;
                }
                if (await onAction("request_changes", { note })) setChangesOpen(false);
              }}
            >
              Send note
            </button>
          </>
        }
      >
        <label className="block">
          <span className="field-label"><span>What should change?</span><span className="field-optional">{note.length}/{DOC_LIMITS.note}</span></span>
          <textarea className="field min-h-[110px]" maxLength={DOC_LIMITS.note} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Deposit should be 30%, and the first video moves to the 20th." autoFocus />
        </label>
      </Modal>

      <Modal
        open={cancelOpen}
        onClose={() => (busy ? undefined : setCancelOpen(false))}
        title="Cancel this contract?"
        description="It stays in Files as cancelled. You can't undo this."
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setCancelOpen(false)}>Keep it</button>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={async () => { if (await onAction("cancel", { note })) setCancelOpen(false); }}>Cancel contract</button>
          </>
        }
      >
        <label className="block">
          <span className="field-label"><span>Reason</span><span className="field-optional">optional</span></span>
          <textarea className="field min-h-[90px]" maxLength={DOC_LIMITS.note} value={note} onChange={(event) => setNote(event.target.value)} />
        </label>
      </Modal>
    </div>
  );
}

function SummaryList({ contract }: { contract: ContractView }) {
  const t = contract.terms;
  return (
    <dl className="grid gap-2 rounded-2xl border border-line bg-cream/60 p-4 text-[13px]">
      <Row label="Type">{PAIR_META[contract.pairType].label}</Row>
      <Row label="Dates">{day(t.startDate)} – {day(t.endDate)}</Row>
      <Row label="Deliverables">{t.deliverables.reduce((sum, item) => sum + item.quantity, 0)} item(s) on {[...new Set(t.deliverables.map((item) => item.platform))].join(", ") || "—"}</Row>
      <Row label="Fee">{vnd(t.fee)}{t.fee ? (t.vatIncluded ? " incl. VAT" : " before VAT") : ""}</Row>
      <Row label="Payments">{t.payments.map((item) => `${item.percent}%`).join(" + ") || "—"}</Row>
      <Row label="Usage rights">{t.usageMonths ? `${t.usageMonths} months` : "None"}</Row>
      <Row label="Exclusivity">{t.exclusivityDays ? `${t.exclusivityDays} days` : "None"}</Row>
    </dl>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-faint">{label}</dt>
      <dd className="text-right font-medium text-ink">{children}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Parties and signers                                                 */
/* ------------------------------------------------------------------ */

export function PartiesCard({ contract, busy, onAction, onOpenSign }: { contract: ContractView; busy: boolean; onAction: (action: string, extra?: Record<string, unknown>) => Promise<boolean>; onOpenSign: () => void }) {
  return (
    <section className="card p-5">
      <h2 className="section-title">Sides and signers</h2>
      <p className="mt-1 text-[12px] text-ink-soft">{PAIR_META[contract.pairType].label}. Each side picks one person to sign.</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-1">
        {contract.parties.map((party, index) => (
          <PartyRow key={index} index={index as 0 | 1} party={party} contract={contract} busy={busy} onAction={onAction} onOpenSign={onOpenSign} />
        ))}
      </div>
    </section>
  );
}

function PartyRow({ index, party, contract, busy, onAction, onOpenSign }: { index: 0 | 1; party: ContractPartyView; contract: ContractView; busy: boolean; onAction: (action: string, extra?: Record<string, unknown>) => Promise<boolean>; onOpenSign: () => void }) {
  const [editing, setEditing] = useState(false);
  const [signerId, setSignerId] = useState(party.representative?.id ?? "");
  const [title, setTitle] = useState(party.representativeTitle);
  const iSign = contract.can.sign && party.mine && !party.signature;

  return (
    <div className="rounded-2xl border border-line bg-white/70 p-3.5" data-mine={party.mine}>
      <div className="flex items-center gap-3">
        {party.kind === "kol" ? (
          <Avatar src={party.user?.avatarUrl ?? ""} name={party.name} size="md" />
        ) : (
          <BrandLogo brand={party.company ?? { id: "", name: party.name, logoUrl: "" }} size="md" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">Party {index === 0 ? "A" : "B"} · {PARTY_LABEL[party.kind]}{party.mine ? " · you" : ""}</p>
          <p className="truncate text-[14px] font-semibold text-ink">{party.name}</p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2.5 rounded-xl bg-cream/70 px-3 py-2.5">
        {party.representative ? <Avatar src={party.representative.avatarUrl} name={party.representative.username} size="sm" /> : null}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-medium text-ink">{party.representative?.username ?? "No signer yet"}</p>
          <p className="truncate text-[11.5px] text-ink-faint">{party.representativeTitle || (party.kind === "kol" ? "Signs for themselves" : "Signer")}</p>
        </div>
        {party.signature ? (
          <span className="tone-pill" data-tone="ok"><Check className="h-3 w-3" /> Signed</span>
        ) : contract.status === "sent" ? (
          party.viewedAt ? (
            <span className="tone-pill" data-tone="info" title={`Opened ${timeAgo(party.viewedAt)}`}><Eye className="h-3 w-3" /> Opened</span>
          ) : (
            <span className="tone-pill" data-tone="warn"><EyeOff className="h-3 w-3" /> Not opened</span>
          )
        ) : null}
      </div>

      {party.signature ? (
        <p className="mt-2 text-[11.5px] text-ink-soft">
          Signed as <span className="font-semibold italic text-ink">{party.signature.name}</span>
          {party.signature.title ? `, ${party.signature.title}` : ""} · {when(party.signature.signedAt)}
        </p>
      ) : null}

      {iSign ? (
        <button type="button" className="btn btn-primary btn-sm mt-3 w-full" disabled={busy} onClick={onOpenSign}>
          <FileSignature className="h-3.5 w-3.5" /> Sign for {party.name}
        </button>
      ) : null}

      {party.canChangeRep ? (
        editing ? (
          <div className="mt-3 grid gap-2">
            <select className="field" value={signerId} onChange={(event) => setSignerId(event.target.value)} aria-label="Signer">
              <option value="">Pick a signer</option>
              {party.candidates.map((person) => (
                <option key={person.id} value={person.id}>{person.username}</option>
              ))}
            </select>
            <input className="field" maxLength={80} placeholder="Job title, e.g. Marketing Director" value={title} onChange={(event) => setTitle(event.target.value)} />
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(false)}>Cancel</button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy}
                onClick={async () => {
                  if (!signerId) {
                    toast.error("Pick who signs for this side.");
                    return;
                  }
                  if (await onAction("set_signer", { side: index, signerId, title })) setEditing(false);
                }}
              >
                Save signer
              </button>
            </div>
            {!party.candidates.length ? <p className="text-[11.5px] text-ink-faint">Nobody from {party.name} is in this campaign yet.</p> : null}
          </div>
        ) : (
          <button type="button" className="mt-2 text-[12px] font-medium text-sage-dark underline-offset-2 hover:underline" onClick={() => { setSignerId(party.representative?.id ?? ""); setTitle(party.representativeTitle); setEditing(true); }}>
            Change signer
          </button>
        )
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sign dialog                                                         */
/* ------------------------------------------------------------------ */

export function SignModal({ open, onClose, contract, defaultName, busy, onSign }: { open: boolean; onClose: () => void; contract: ContractView; defaultName: string; busy: boolean; onSign: (input: { name: string; title: string; agree: boolean }) => Promise<boolean> }) {
  const mine = contract.parties.find((party) => party.mine);
  const [name, setName] = useState(defaultName);
  const [title, setTitle] = useState(mine?.representativeTitle ?? "");
  const [agree, setAgree] = useState(false);
  const [touched, setTouched] = useState(false);
  const nameIssue = name.trim().length < 2 ? "Type your full name." : "";

  async function submit() {
    setTouched(true);
    if (nameIssue) {
      toast.error(nameIssue);
      return;
    }
    if (!agree) {
      toast.error("Tick the box to confirm you agree.");
      return;
    }
    if (await onSign({ name: name.trim(), title: title.trim(), agree })) onClose();
  }

  return (
    <Modal
      open={open}
      onClose={() => (busy ? undefined : onClose())}
      title={`Sign for ${mine?.name ?? "your side"}`}
      description="Your typed name is your signature. It is tied to this exact version of the contract."
      icon={<FileSignature className="h-[18px] w-[18px]" />}
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={onClose}>Not now</button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={submit}>{busy ? "Signing…" : "Sign contract"}</button>
        </>
      }
    >
      <SummaryList contract={contract} />
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="field-label">Full name</span>
          <input className="field" maxLength={80} value={name} aria-invalid={touched && Boolean(nameIssue)} onChange={(event) => setName(event.target.value)} autoComplete="name" />
          {touched && nameIssue ? <span className="mt-1 block text-[11.5px] text-danger">{nameIssue}</span> : null}
        </label>
        <label className="block">
          <span className="field-label"><span>Job title</span><span className="field-optional">optional</span></span>
          <input className="field" maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Marketing Director" />
        </label>
      </div>
      {name.trim() ? (
        <p className="mt-4 rounded-2xl border border-dashed border-sand bg-cream/60 px-4 py-3 text-center font-serif text-[22px] italic text-ink">{name.trim()}</p>
      ) : null}
      <label className="mt-4 flex items-start gap-2.5 text-[13px] leading-relaxed text-ink-soft">
        <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-sage)]" checked={agree} onChange={(event) => setAgree(event.target.checked)} />
        I have read the terms and the contract text, and I agree to them on behalf of {mine?.name ?? "my side"}.
      </label>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Activity                                                            */
/* ------------------------------------------------------------------ */

export function ContractActivity({ contract }: { contract: ContractView }) {
  return (
    <ol className="grid gap-3 px-4 py-6 sm:px-7">
      {contract.history.map((item, index) => (
        <li key={index} className="flex gap-3">
          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-moss" />
          <div className="min-w-0">
            <p className="text-[13px] text-ink"><span className="font-semibold">{item.actor}</span> {item.text}</p>
            <p className="text-[11.5px] text-ink-faint">{when(item.at)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export async function runContractAction(id: string, action: string, extra: Record<string, unknown> = {}): Promise<{ id: string } | null> {
  try {
    return await api<{ id: string }>(`/api/documents/${id}/contract`, { method: "POST", json: { action, ...extra } });
  } catch (error) {
    toast.error(errorText(error));
    return null;
  }
}

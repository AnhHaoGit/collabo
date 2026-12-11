"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Briefcase, Check, ExternalLink, Link2, Mail, UserPlus, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Modal } from "@/components/campaigns/controls";
import { ArrowLeftIcon, BuildingIcon, ClockIcon } from "@/components/icons";
import { ProfileView } from "@/components/profile/profile-view";
import { EmptyState, PageShell } from "@/components/ui";
import type { CompanyView } from "@/lib/company-types";
import {
  DEPARTMENTS,
  JOIN_LIMITS,
  JOIN_STATUS_LABEL,
  joinRequestIssues,
  type JoinRequestInput,
  type JoinRequestView,
  type JoinState,
  type JoinStatus,
} from "@/lib/join-types";

async function readError(response: Response, fallback: string) {
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error || fallback;
}

function when(value: string) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

const STATUS_TONE: Record<JoinStatus, string> = {
  pending: "bg-[#fef3c7] text-[#92400e]",
  approved: "bg-[#ecfdf5] text-[#047857]",
  rejected: "bg-[#fef2f2] text-[#b91c1c]",
  withdrawn: "bg-cream text-ink-faint",
  expired: "bg-cream text-ink-faint",
};

export function JoinStatusPill({ status }: { status: JoinStatus }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${STATUS_TONE[status]}`}>{JOIN_STATUS_LABEL[status]}</span>;
}

/* ------------------------------------------------------------------ */
/* Applicant side: card on the brand page + the request form            */
/* ------------------------------------------------------------------ */

export function JoinCard({ companyId, companyName }: { companyId: string; companyName: string }) {
  const [state, setState] = useState<JoinState | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function run() {
      const response = await fetch(`/api/companies/${companyId}/join`, { cache: "no-store" }).catch(() => null);
      if (!response?.ok || !active) return;
      setState((await response.json()) as JoinState);
    }
    void run();
    return () => {
      active = false;
    };
  }, [companyId]);

  async function withdraw() {
    setBusy(true);
    const response = await fetch(`/api/companies/${companyId}/join`, { method: "DELETE" });
    setBusy(false);
    if (!response.ok) return toast.error(await readError(response, "Could not withdraw the request."));
    setState((await response.json()) as JoinState);
    toast.success("Request withdrawn.");
  }

  /* Only brand accounts that are in no brand yet (or are waiting) see the card. */
  if (!state || (!state.canRequest && state.request?.status !== "pending")) return null;

  const pending = state.request?.status === "pending";

  return (
    <section className="card-soft p-6">
      <h2 className="section-title">Join this brand</h2>
      {pending ? (
        <>
          <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">
            Your request was sent {when(state.request!.createdAt)}. An admin of {companyName} will review it — you will get a chat message with the answer.
          </p>
          <div className="mt-3"><JoinStatusPill status="pending" /></div>
          <button type="button" className="btn btn-secondary btn-sm mt-4 w-full" onClick={withdraw} disabled={busy}>
            {busy ? "Withdrawing…" : "Withdraw request"}
          </button>
        </>
      ) : state.canRequest ? (
        <>
          <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">
            Work at {companyName}? Ask to join its team. An admin approves it, then you can run its campaigns.
          </p>
          {state.request && state.request.status === "rejected" ? (
            <p className="mt-3 rounded-xl bg-cream px-3 py-2 text-[12px] text-ink-soft">
              Last request: declined{state.request.reason ? ` — ${state.request.reason}` : ""}.
            </p>
          ) : null}
          <button type="button" className="btn btn-primary btn-sm mt-4 w-full" onClick={() => setOpen(true)}>
            <UserPlus className="h-4 w-4" /> Request to join
          </button>
        </>
      ) : (
        <p className="mt-3 text-[12.5px] text-ink-faint">{state.blockedReason}</p>
      )}

      <JoinRequestModal
        open={open}
        companyId={companyId}
        companyName={companyName}
        onClose={() => setOpen(false)}
        onSent={(next) => {
          setState(next);
          setOpen(false);
        }}
      />
    </section>
  );
}

const EMPTY: JoinRequestInput = { position: "", department: "", message: "", workEmail: "", linkedinUrl: "" };

function JoinRequestModal({
  open,
  companyId,
  companyName,
  onClose,
  onSent,
}: {
  open: boolean;
  companyId: string;
  companyName: string;
  onClose: () => void;
  onSent: (state: JoinState) => void;
}) {
  const [draft, setDraft] = useState<JoinRequestInput>(EMPTY);
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const issues = joinRequestIssues(draft);
  const set = (key: keyof JoinRequestInput) => (value: string) => setDraft((current) => ({ ...current, [key]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setTried(true);
    const first = Object.values(issues)[0];
    if (first) {
      toast.error(first);
      return;
    }
    setSending(true);
    const response = await fetch(`/api/companies/${companyId}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    });
    setSending(false);
    if (!response.ok) {
      toast.error(await readError(response, "Could not send the request."));
      return;
    }
    toast.success(`Request sent. ${companyName}'s admins have been notified.`);
    setDraft(EMPTY);
    setTried(false);
    onSent((await response.json()) as JoinState);
  }

  const error = (key: keyof JoinRequestInput) =>
    tried && issues[key] ? <span className="mt-1 block text-[11.5px] text-danger">{issues[key]}</span> : null;

  return (
    <Modal
      open={open}
      onClose={() => (sending ? undefined : onClose())}
      title={`Join ${companyName}`}
      description="Admins see this together with your profile. Make it easy for them to recognise you."
      icon={<UserPlus className="h-[18px] w-[18px]" />}
      size="lg"
    >
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="field-label">Job title <span className="text-danger">*</span></span>
          <input className="field" maxLength={JOIN_LIMITS.position} value={draft.position} onChange={(event) => set("position")(event.target.value)} placeholder="Brand Executive" aria-invalid={Boolean(tried && issues.position)} />
          {error("position")}
        </label>
        <label className="block">
          <span className="field-label">Team <span className="text-danger">*</span></span>
          <select className="field" value={draft.department} onChange={(event) => set("department")(event.target.value)} aria-invalid={Boolean(tried && issues.department)}>
            <option value="">Pick your team</option>
            {DEPARTMENTS.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          {error("department")}
        </label>
        <label className="block sm:col-span-2">
          <span className="field-label">
            <span>Message to the admins <span className="text-danger">*</span></span>
            <span className="field-optional">{draft.message.trim().length}/{JOIN_LIMITS.message}</span>
          </span>
          <textarea className="field min-h-[120px] resize-y" maxLength={JOIN_LIMITS.message} value={draft.message} onChange={(event) => set("message")(event.target.value)} placeholder="Who you are, which team you work in and who at the company can vouch for you." aria-invalid={Boolean(tried && issues.message)} />
          {error("message")}
        </label>
        <label className="block">
          <span className="field-label"><span>Work email</span><span className="field-optional">optional</span></span>
          <input className="field" type="email" inputMode="email" value={draft.workEmail} onChange={(event) => set("workEmail")(event.target.value)} placeholder="you@company.vn" aria-invalid={Boolean(tried && issues.workEmail)} />
          {error("workEmail")}
        </label>
        <label className="block">
          <span className="field-label"><span>LinkedIn</span><span className="field-optional">optional</span></span>
          <input className="field" type="url" inputMode="url" value={draft.linkedinUrl} onChange={(event) => set("linkedinUrl")(event.target.value)} placeholder="https://linkedin.com/in/…" aria-invalid={Boolean(tried && issues.linkedinUrl)} />
          {error("linkedinUrl")}
        </label>
        <div className="flex flex-wrap justify-end gap-2 pt-1 sm:col-span-2">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={sending}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={sending}>{sending ? "Sending…" : "Send request"}</button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Admin side: list on the team page                                    */
/* ------------------------------------------------------------------ */

const FILTERS: (JoinStatus | "all")[] = ["pending", "approved", "rejected", "all"];

export function JoinRequestsSection({ companyId, onChanged }: { companyId: string; onChanged: () => void }) {
  const [filter, setFilter] = useState<JoinStatus | "all">("pending");
  const [items, setItems] = useState<JoinRequestView[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [declining, setDeclining] = useState<JoinRequestView | null>(null);

  const load = useCallback(async () => {
    const response = await fetch(`/api/companies/${companyId}/requests?status=${filter}`, { cache: "no-store" }).catch(() => null);
    if (!response?.ok) {
      setItems([]);
      return;
    }
    setItems(((await response.json()) as { requests: JoinRequestView[] }).requests);
  }, [companyId, filter]);

  useEffect(() => {
    async function run() {
      await load();
    }
    void run();
  }, [load]);

  async function decide(item: JoinRequestView, approve: boolean, reason = "") {
    setBusy(item.id);
    const response = await fetch(`/api/companies/${companyId}/requests`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId: item.id, approve, reason }),
    });
    setBusy(null);
    if (!response.ok) {
      toast.error(await readError(response, "Could not answer the request."));
      await load();
      return;
    }
    toast.success(approve ? `${item.applicant.username} joined the team.` : "Request declined.");
    setDeclining(null);
    await load();
    onChanged();
  }

  return (
    <section id="requests" className="card mb-5 scroll-mt-6 p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="section-title">Join requests</h2>
          <p className="mt-1 text-[12.5px] text-ink-soft">People asking to join. Open one to see their full profile before you decide.</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((value) => (
            <button key={value} type="button" className="chip" data-active={filter === value} onClick={() => setFilter(value)}>
              {value === "all" ? "All" : JOIN_STATUS_LABEL[value]}
            </button>
          ))}
        </div>
      </div>

      {items === null ? <div className="mt-4 h-24 animate-pulse rounded-2xl bg-cream" /> : null}
      {items && !items.length ? (
        <div className="mt-4">
          <EmptyState icon={<ClockIcon className="h-[18px] w-[18px]" />} title="No requests here" description={filter === "pending" ? "New requests show up here and in your chats." : "Try another filter."} />
        </div>
      ) : null}

      <ul className="mt-4 grid gap-3">
        {(items ?? []).map((item) => (
          <li key={item.id} className="rounded-2xl border border-line bg-white/70 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <Avatar src={item.applicant.avatarUrl} name={item.applicant.username} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-ink">{item.applicant.username}</p>
                <p className="truncate text-[12px] text-ink-faint">{item.position} · {item.department} · {when(item.createdAt)}</p>
              </div>
              <JoinStatusPill status={item.status} />
            </div>
            <p className="mt-3 line-clamp-3 whitespace-pre-line text-[13px] leading-relaxed text-ink-soft">{item.message}</p>
            <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
              <Link href={`/app/companies/${companyId}/requests/${item.id}`} className="btn btn-secondary btn-sm">
                View full request
              </Link>
              {item.status === "pending" ? (
                <>
                  <button type="button" className="btn btn-secondary btn-sm text-danger" disabled={busy === item.id} onClick={() => setDeclining(item)}>
                    <X className="h-3.5 w-3.5" /> Decline
                  </button>
                  <button type="button" className="btn btn-primary btn-sm" disabled={busy === item.id} onClick={() => decide(item, true)}>
                    <Check className="h-3.5 w-3.5" /> Approve
                  </button>
                </>
              ) : null}
            </div>
          </li>
        ))}
      </ul>

      <DeclineModal
        name={declining?.applicant.username ?? ""}
        open={Boolean(declining)}
        busy={Boolean(declining && busy === declining.id)}
        onClose={() => setDeclining(null)}
        onConfirm={(reason) => declining && decide(declining, false, reason)}
      />
    </section>
  );
}

function DeclineModal({ name, open, busy, onClose, onConfirm }: { name: string; open: boolean; busy: boolean; onClose: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  return (
    <Modal
      open={open}
      onClose={() => (busy ? undefined : onClose())}
      title={`Decline ${name}?`}
      description="They get a chat message. A short reason helps them understand."
      icon={<X className="h-[18px] w-[18px]" />}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => onConfirm(reason)}>
            {busy ? "Declining…" : "Decline"}
          </button>
        </>
      }
    >
      <label className="block">
        <span className="field-label"><span>Reason</span><span className="field-optional">optional</span></span>
        <textarea className="field min-h-[90px]" maxLength={JOIN_LIMITS.reason} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="We couldn't confirm you work here…" />
      </label>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Admin side: one request with the full profile                        */
/* ------------------------------------------------------------------ */

type ReviewData = {
  company: { id: string; name: string; logoUrl: string };
  request: JoinRequestView;
  companies: CompanyView[];
};

export function JoinRequestReview({ companyId, requestId }: { companyId: string; requestId: string }) {
  const [data, setData] = useState<ReviewData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch(`/api/companies/${companyId}/requests/${requestId}`, { cache: "no-store" }).catch(() => null);
    if (!response) return setError("Could not load the request.");
    if (!response.ok) return setError(await readError(response, "Could not load the request."));
    setData((await response.json()) as ReviewData);
  }, [companyId, requestId]);

  useEffect(() => {
    async function run() {
      await load();
    }
    void run();
  }, [load]);

  async function decide(approve: boolean, reason = "") {
    setBusy(true);
    const response = await fetch(`/api/companies/${companyId}/requests`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId, approve, reason }),
    });
    setBusy(false);
    if (!response.ok) {
      toast.error(await readError(response, "Could not answer the request."));
      await load();
      return;
    }
    toast.success(approve ? "Approved. They are now on the team." : "Request declined.");
    setDeclineOpen(false);
    await load();
  }

  const back = (
    <Link href={`/app/companies/${companyId}/team#requests`} className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark">
      <ArrowLeftIcon className="h-3.5 w-3.5" /> Back to join requests
    </Link>
  );

  if (error) {
    return (
      <PageShell>
        {back}
        <p role="alert" className="alert alert-error mt-5">{error}</p>
      </PageShell>
    );
  }

  if (!data) {
    return (
      <PageShell>
        <div className="h-64 animate-pulse rounded-panel bg-white/50" />
      </PageShell>
    );
  }

  const { request, company, companies } = data;

  return (
    <PageShell>
      {back}
      <header className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">{company.name} · Join request</p>
          <h1 className="mt-2 text-[1.85rem] font-light leading-tight tracking-[-0.03em] text-ink">{request.applicant.username} wants to join</h1>
          <p className="mt-1 text-[13px] text-ink-soft">Sent {when(request.createdAt)}</p>
        </div>
        <JoinStatusPill status={request.status} />
      </header>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="card p-6 sm:p-7">
          <h2 className="section-title">Their request</h2>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <Detail icon={<Briefcase className="h-4 w-4" />} label="Job title" value={request.position} />
            <Detail icon={<BuildingIcon className="h-4 w-4" />} label="Team" value={request.department} />
            <Detail
              icon={<Mail className="h-4 w-4" />}
              label="Work email"
              value={request.workEmail ? <a className="hover:text-sage-dark" href={`mailto:${request.workEmail}`}>{request.workEmail}</a> : "Not given"}
            />
            <Detail
              icon={<Link2 className="h-4 w-4" />}
              label="LinkedIn"
              value={
                request.linkedinUrl ? (
                  <a className="inline-flex items-center gap-1 hover:text-sage-dark" href={request.linkedinUrl} target="_blank" rel="noreferrer">
                    Open profile <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  "Not given"
                )
              }
            />
          </dl>
          <p className="field-label mt-5">Message</p>
          <p className="whitespace-pre-line rounded-2xl bg-cream px-4 py-3 text-[13.5px] leading-relaxed text-ink-soft">{request.message}</p>
          {request.reason ? <p className="mt-3 text-[12.5px] text-ink-faint">Note: {request.reason}</p> : null}
        </section>

        <aside className="space-y-5">
          <section className="card p-6">
            <h2 className="section-title">Decision</h2>
            {request.status === "pending" ? (
              <>
                <p className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">Approving adds them as a member. You can make them an admin later on the team page.</p>
                <div className="mt-4 grid gap-2">
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={() => decide(true)}>
                    <Check className="h-4 w-4" /> {busy ? "Saving…" : "Approve"}
                  </button>
                  <button type="button" className="btn btn-secondary text-danger" disabled={busy} onClick={() => setDeclineOpen(true)}>
                    <X className="h-4 w-4" /> Decline
                  </button>
                </div>
              </>
            ) : (
              <p className="mt-2 text-[12.5px] text-ink-soft">Answered {when(request.decidedAt)}.</p>
            )}
          </section>
          <section className="card p-6">
            <h2 className="section-title">Other companies</h2>
            {companies.length ? (
              <ul className="mt-3 grid gap-2">
                {companies.map((item) => (
                  <li key={item.id}>
                    <Link href={`/app/search/${item.kind}/${item.id}`} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-cream">
                      <Avatar src={item.logoUrl} name={item.name} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">{item.name}</span>
                      <span className="tag">{item.kind === "brand" ? "Brand" : "Agency"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[12.5px] text-ink-faint">Not in any brand or agency yet.</p>
            )}
          </section>
        </aside>
      </div>

      <h2 className="mb-4 mt-10 text-[1.15rem] font-medium tracking-[-0.01em] text-ink">Full profile</h2>
      <ProfileView userId={request.applicant.id} embedded />

      <DeclineModal name={request.applicant.username} open={declineOpen} busy={busy} onClose={() => setDeclineOpen(false)} onConfirm={(reason) => decide(false, reason)} />
    </PageShell>
  );
}

function Detail({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3">
      <span className="mt-0.5 text-sage">{icon}</span>
      <div className="min-w-0">
        <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">{label}</dt>
        <dd className="mt-0.5 truncate text-[13.5px] text-ink">{value}</dd>
      </div>
    </div>
  );
}

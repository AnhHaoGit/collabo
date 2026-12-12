"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "react-toastify";
import { Avatar } from "@/components/avatar";
import { readError } from "@/components/campaigns/controls";
import { PlusIcon } from "@/components/icons";
import { formatDate } from "@/lib/campaign-types";
import { COMPANY_INVITE_MESSAGE_MAX, type CompanyInviteStatus, type CompanyInviteView } from "@/lib/company-types";

const STATUS: Record<CompanyInviteStatus, { label: string; tone: string }> = {
  pending: { label: "Waiting for an answer", tone: "bg-[#fef3c7] text-[#92400e]" },
  accepted: { label: "Accepted", tone: "bg-[#ecfdf5] text-[#047857]" },
  declined: { label: "Declined", tone: "bg-cream text-ink-faint" },
  cancelled: { label: "Cancelled", tone: "bg-cream text-ink-faint" },
  expired: { label: "No longer open", tone: "bg-cream text-ink-faint" },
};

/** Sends the answer. True when it was saved. */
export async function answerCompanyInvite(invite: CompanyInviteView, accept: boolean): Promise<boolean> {
  const response = await fetch(`/api/companies/${invite.company.id}/invites/respond`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accept }),
  }).catch(() => null);
  if (!response?.ok) {
    toast.error(response ? await readError(response, "Could not save your answer.") : "Could not save your answer.");
    return false;
  }
  toast.success(accept ? `Welcome to ${invite.company.name}!` : "Invitation declined.");
  return true;
}

/** On the company profile: the invited person reads the page, then answers here. */
export function CompanyInviteCard({ companyId, onJoined }: { companyId: string; onJoined: () => void }) {
  const [invite, setInvite] = useState<CompanyInviteView | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function run() {
      const response = await fetch("/api/companies/invitations", { cache: "no-store" }).catch(() => null);
      if (!response?.ok || !active) return;
      const { invites } = (await response.json()) as { invites: CompanyInviteView[] };
      if (active) setInvite(invites.find((item) => item.company.id === companyId) ?? null);
    }
    void run();
    return () => {
      active = false;
    };
  }, [companyId]);

  if (!invite) return null;

  async function answer(accept: boolean) {
    if (!invite) return;
    setBusy(true);
    const saved = await answerCompanyInvite(invite, accept);
    setBusy(false);
    if (!saved) return;
    setInvite(null);
    if (accept) onJoined();
  }

  return (
    <section className="card p-6">
      <h2 className="section-title">You are invited</h2>
      <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">
        <span className="font-semibold text-ink">{invite.invitedBy.username}</span> invited you to join the team of {invite.company.name} on {formatDate(invite.createdAt)}. Look through the profile before you answer.
      </p>
      {invite.message ? <p className="mt-3 whitespace-pre-line rounded-xl bg-cream px-3.5 py-3 text-[13px] leading-relaxed text-ink-soft">“{invite.message}”</p> : null}
      <p className="mt-3 text-[12px] leading-relaxed text-ink-faint">You can belong to one {invite.company.kind} at a time.</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => answer(false)}>Decline</button>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => answer(true)}>{busy ? "Saving…" : "Accept"}</button>
      </div>
    </section>
  );
}

/** Team page, admins only: invite someone and follow the answers. */
export function CompanyInvitesSection({ companyId }: { companyId: string }) {
  const [items, setItems] = useState<CompanyInviteView[]>([]);
  const [identifier, setIdentifier] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const url = `/api/companies/${companyId}/invites`;

  const load = useCallback(async () => {
    const response = await fetch(url, { cache: "no-store" }).catch(() => null);
    if (response?.ok) setItems(((await response.json()) as { invites: CompanyInviteView[] }).invites);
  }, [url]);

  useEffect(() => {
    async function run() {
      await load();
    }
    void run();
  }, [load]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (sending || !identifier.trim()) return;
    setSending(true);
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: identifier.trim(), message: message.trim() }),
    }).catch(() => null);
    setSending(false);
    if (!response?.ok) {
      toast.error(response ? await readError(response, "Could not send the invitation.") : "Could not send the invitation.");
      return;
    }
    setItems(((await response.json()) as { invites: CompanyInviteView[] }).invites);
    setIdentifier("");
    setMessage("");
    toast.success("Invitation sent. They join once they accept.");
  }

  async function cancel(invite: CompanyInviteView) {
    setBusy(invite.id);
    const response = await fetch(`${url}?inviteId=${invite.id}`, { method: "DELETE" }).catch(() => null);
    setBusy(null);
    if (!response?.ok) {
      toast.error(response ? await readError(response, "Could not cancel the invitation.") : "Could not cancel the invitation.");
      await load();
      return;
    }
    setItems(((await response.json()) as { invites: CompanyInviteView[] }).invites);
    toast.success("Invitation cancelled.");
  }

  return (
    <section className="card mb-5 p-6 sm:p-7">
      <h2 className="section-title">Invite a team member</h2>
      <p className="mt-1 text-[12.5px] text-ink-soft">Enter the email or username of a Collabo member. They see this profile and choose to accept or decline.</p>
      <form onSubmit={send} className="mt-4 grid gap-2">
        <input className="field" value={identifier} placeholder="name@company.vn or username" aria-label="Email or username" autoCapitalize="none" onChange={(event) => setIdentifier(event.target.value)} />
        <textarea className="field min-h-20" value={message} maxLength={COMPANY_INVITE_MESSAGE_MAX} placeholder="Add a short note (optional)" aria-label="Note" onChange={(event) => setMessage(event.target.value)} />
        <button type="submit" className="btn btn-primary justify-self-start" disabled={sending || !identifier.trim()}>
          <PlusIcon className="h-4 w-4" /> {sending ? "Sending…" : "Send invitation"}
        </button>
      </form>

      {items.length ? (
        <>
          <h3 className="mt-6 text-[13px] font-semibold text-ink">Sent invitations</h3>
          <ul className="mt-2 divide-y divide-line">
            {items.map((invite) => (
              <li key={invite.id} className="flex flex-wrap items-center gap-3 py-3">
                <Avatar src={invite.invitee.avatarUrl} name={invite.invitee.username} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold text-ink">{invite.invitee.username}</span>
                  <span className="block truncate text-[11.5px] text-ink-faint">by {invite.invitedBy.username} · {formatDate(invite.createdAt)}</span>
                </span>
                <span className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${STATUS[invite.status].tone}`}>{STATUS[invite.status].label}</span>
                {invite.status === "pending" ? (
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy === invite.id} onClick={() => cancel(invite)}>{busy === invite.id ? "Cancelling…" : "Cancel"}</button>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

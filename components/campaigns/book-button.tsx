"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "react-toastify";
import { CalendarCheck2, UserPlus } from "lucide-react";
import { Modal, BrandLogo, readError } from "@/components/campaigns/controls";
import { MoneyInput } from "@/components/campaigns/money";
import type { CompanyDetail, CompanyMemberView } from "@/lib/company-types";
import { APPLY_LIMITS, INVITE_LIMITS, type BookableCampaign } from "@/lib/campaign-types";
import { DEFAULT_CURRENCY, exampleAmount, formatAmount } from "@/lib/money";
import { CREATOR_FEE_TEXT } from "@/lib/plans";

/**
 * "Book now": a Campaign Lead invites a KOL / KOC (or an agency member) to one
 * of their open campaigns. The server applies the one-agency rule. With
 * `agencyId` the lead first picks who to invite from that agency's team.
 */
export function BookButton({
  userId = "",
  agencyId,
  username,
  label = "Book now",
  tone,
}: {
  userId?: string;
  agencyId?: string;
  username: string;
  label?: string;
  /** Large coloured button for search cards. */
  tone?: "book" | "invite";
}) {
  const inviting = label.startsWith("Invite");
  const Icon = inviting ? UserPlus : CalendarCheck2;
  const [team, setTeam] = useState<CompanyMemberView[]>([]);
  const [memberId, setMemberId] = useState("");
  const inviteeId = agencyId ? memberId : userId;
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<BookableCampaign[] | null>(null);
  const [campaignId, setCampaignId] = useState("");
  const [message, setMessage] = useState("");
  const [fee, setFee] = useState<number | null>(null);
  const [sending, setSending] = useState(false);

  async function loadCampaigns(personId: string) {
    setItems(null);
    setCampaignId("");
    const response = await fetch(`/api/campaigns/bookable?userId=${encodeURIComponent(personId)}`, { cache: "no-store" }).catch(() => null);
    if (!response?.ok) {
      toast.error(response ? await readError(response, "Could not load your campaigns.") : "Could not load your campaigns.");
      setItems([]);
      return;
    }
    const data = (await response.json()) as { campaigns: BookableCampaign[] };
    setItems(data.campaigns);
    setCampaignId(data.campaigns.find((item) => item.canInvite)?.id ?? "");
  }

  async function openModal() {
    setOpen(true);
    if (!agencyId) return loadCampaigns(userId);

    setItems(null);
    const response = await fetch(`/api/companies/${agencyId}`, { cache: "no-store" }).catch(() => null);
    if (!response?.ok) {
      toast.error(response ? await readError(response, "Could not load the agency team.") : "Could not load the agency team.");
      setOpen(false);
      return;
    }
    const { members } = (await response.json()) as CompanyDetail;
    const contact = members.find((member) => member.role === "admin") ?? members[0];
    if (!contact) {
      toast.error("This agency has nobody on Collabo to invite yet.");
      setOpen(false);
      return;
    }
    setTeam(members);
    setMemberId(contact.userId);
    await loadCampaigns(contact.userId);
  }

  const currency = items?.find((item) => item.id === campaignId)?.currency ?? DEFAULT_CURRENCY;

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!campaignId) {
      toast.error("Pick a campaign first.");
      return;
    }
    if (message.trim().length > INVITE_LIMITS.message) {
      toast.error(`Keep the note under ${INVITE_LIMITS.message} characters.`);
      return;
    }
    setSending(true);
    const response = await fetch(`/api/campaigns/${campaignId}/invites`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: inviteeId, message: message.trim(), offeredFee: fee }),
    });
    setSending(false);
    if (!response.ok) {
      toast.error(await readError(response, "Could not send the invitation."));
      return;
    }
    toast.success(`Invitation sent. ${team.find((member) => member.userId === memberId)?.username ?? username} got it in chat.`);
    setOpen(false);
    setMessage("");
    setFee(null);
  }

  return (
    <>
      <button type="button" className={tone ? "btn btn-cta" : "btn btn-primary btn-sm"} data-tone={tone} aria-label={tone ? `${label} ${username}` : undefined} onClick={openModal}>
        <Icon className={tone ? "h-[18px] w-[18px]" : "h-4 w-4"} /> {label}
      </button>

      <Modal
        open={open}
        onClose={() => (sending ? undefined : setOpen(false))}
        title={`${inviting ? "Invite" : "Book"} ${username}`}
        description="Invite them to one of the campaigns you lead. They accept or decline from the campaign page."
        icon={<Icon className="h-[18px] w-[18px]" />}
        size="lg"
      >
        {agencyId && team.length ? (
          <label className="mb-4 block">
            <span className="field-label"><span>Who to invite <span className="text-danger">*</span></span></span>
            <select
              className="field"
              value={memberId}
              disabled={sending || items === null}
              onChange={(event) => {
                setMemberId(event.target.value);
                void loadCampaigns(event.target.value);
              }}
            >
              {team.map((member) => (
                <option key={member.userId} value={member.userId}>{member.username}{member.role === "admin" ? " (admin)" : ""}</option>
              ))}
            </select>
          </label>
        ) : null}

        {items === null ? <div className="h-32 animate-pulse rounded-2xl bg-cream" /> : null}

        {items && !items.length ? (
          <div className="rounded-2xl border border-dashed border-line bg-cream/60 px-5 py-6 text-center">
            <p className="text-[13.5px] font-medium text-ink">You don&apos;t lead an open campaign yet</p>
            <p className="mt-1 text-[12.5px] text-ink-soft">Publish a campaign first, then invite people to it.</p>
            <Link href="/app/campaigns/new" className="btn btn-primary btn-sm mt-4">Create a campaign</Link>
          </div>
        ) : null}

        {items && items.length ? (
          <form onSubmit={send} noValidate className="grid gap-4">
            <fieldset>
              <legend className="field-label">Campaign <span className="text-danger">*</span></legend>
              <ul className="chat-scroll grid max-h-[34vh] gap-2 overflow-y-auto">
                {items.map((item) => (
                  <li key={item.id}>
                    <label
                      className={`flex items-center gap-3 rounded-2xl border px-3.5 py-3 transition-colors ${
                        !item.canInvite ? "cursor-not-allowed border-line bg-cream/50 opacity-70" : campaignId === item.id ? "cursor-pointer border-sage bg-mist/60" : "cursor-pointer border-line hover:border-moss"
                      }`}
                    >
                      <input type="radio" name="campaign" className="h-4 w-4 accent-[var(--color-sage)]" disabled={!item.canInvite} checked={campaignId === item.id} onChange={() => {
                        setCampaignId(item.id);
                        /* The same number means something else in another currency. */
                        if (item.currency !== currency) setFee(null);
                      }} />
                      <BrandLogo brand={item.brand} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold text-ink">{item.name}</span>
                        <span className="block truncate text-[11.5px] text-ink-faint">{item.canInvite ? item.brand.name : item.reason}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>

            <label className="block">
              <span className="field-label"><span>Offered fee</span><span className="field-optional">optional</span></span>
              <MoneyInput currency={currency} value={fee} max={APPLY_LIMITS.fee} onChange={setFee} placeholder={`e.g. ${formatAmount(exampleAmount(750, currency), currency)}`} />
            </label>

            <label className="block">
              <span className="field-label">
                <span>Note</span>
                <span className="field-optional">optional · {message.trim().length}/{INVITE_LIMITS.message}</span>
              </span>
              <textarea className="field min-h-[100px] resize-y" maxLength={INVITE_LIMITS.message} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="What you would like them to make, key dates…" />
            </label>

            {agencyId ? null : <p className="text-[12px] leading-relaxed text-ink-faint">{CREATOR_FEE_TEXT}</p>}

            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)} disabled={sending}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={sending || !campaignId}>{sending ? "Sending…" : "Send invitation"}</button>
            </div>
          </form>
        ) : null}
      </Modal>
    </>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "react-toastify";
import { CalendarCheck2 } from "lucide-react";
import { Modal, BrandLogo, readError } from "@/components/campaigns/controls";
import { INVITE_LIMITS, formatVnd, type BookableCampaign } from "@/lib/campaign-types";

/**
 * "Book now": a Campaign Lead invites a KOL / KOC (or an agency member) to one
 * of their open campaigns. The server applies the one-agency rule.
 */
export function BookButton({
  userId,
  username,
  label = "Book now",
  className = "btn btn-primary btn-sm",
  iconOnly = false,
}: {
  userId: string;
  username: string;
  label?: string;
  className?: string;
  /** Round icon for search cards. */
  iconOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<BookableCampaign[] | null>(null);
  const [campaignId, setCampaignId] = useState("");
  const [message, setMessage] = useState("");
  const [fee, setFee] = useState("");
  const [sending, setSending] = useState(false);

  async function openModal() {
    setOpen(true);
    setItems(null);
    const response = await fetch(`/api/campaigns/bookable?userId=${encodeURIComponent(userId)}`, { cache: "no-store" }).catch(() => null);
    if (!response?.ok) {
      toast.error(response ? await readError(response, "Could not load your campaigns.") : "Could not load your campaigns.");
      setItems([]);
      return;
    }
    const data = (await response.json()) as { campaigns: BookableCampaign[] };
    setItems(data.campaigns);
    setCampaignId(data.campaigns.find((item) => item.canInvite)?.id ?? "");
  }

  const feeValue = fee.trim() === "" ? null : Number(fee);
  const feeError = feeValue !== null && (!Number.isFinite(feeValue) || feeValue < 0) ? "Enter a fee of 0 or more." : "";

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!campaignId) {
      toast.error("Pick a campaign first.");
      return;
    }
    if (feeError) {
      toast.error(feeError);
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
      body: JSON.stringify({ userId, message: message.trim(), offeredFee: feeValue }),
    });
    setSending(false);
    if (!response.ok) {
      toast.error(await readError(response, "Could not send the invitation."));
      return;
    }
    toast.success(`Invitation sent. ${username} got it in chat.`);
    setOpen(false);
    setMessage("");
    setFee("");
  }

  return (
    <>
      {iconOnly ? (
        <button
          type="button"
          onClick={openModal}
          aria-label={`${label}: ${username}`}
          title={label}
          className="grid h-9 w-9 place-items-center rounded-full bg-black/15 text-[#ffffff] backdrop-blur transition-all hover:scale-105 hover:bg-[#ffffff] hover:text-sage-dark"
        >
          <CalendarCheck2 className="h-4 w-4" />
        </button>
      ) : (
        <button type="button" className={className} onClick={openModal}>
          <CalendarCheck2 className="h-4 w-4" /> {label}
        </button>
      )}

      <Modal
        open={open}
        onClose={() => (sending ? undefined : setOpen(false))}
        title={`Book ${username}`}
        description="Invite them to one of the campaigns you lead. They accept or decline from the campaign page."
        icon={<CalendarCheck2 className="h-[18px] w-[18px]" />}
        size="lg"
      >
        {items === null ? <div className="h-32 animate-pulse rounded-2xl bg-cream" /> : null}

        {items && !items.length ? (
          <div className="rounded-2xl border border-dashed border-line bg-cream/60 px-5 py-6 text-center">
            <p className="text-[13.5px] font-medium text-ink">You don&apos;t lead an open campaign yet</p>
            <p className="mt-1 text-[12.5px] text-ink-soft">Publish a campaign first, then book creators for it.</p>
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
                      <input type="radio" name="campaign" className="h-4 w-4 accent-[var(--color-sage)]" disabled={!item.canInvite} checked={campaignId === item.id} onChange={() => setCampaignId(item.id)} />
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
              <span className="field-label"><span>Offered fee (VND)</span><span className="field-optional">optional</span></span>
              <input className="field" type="number" inputMode="numeric" min={0} step={100000} value={fee} onChange={(event) => setFee(event.target.value)} placeholder="e.g. 15000000" aria-invalid={Boolean(feeError)} />
              {feeValue ? <span className="field-hint block">{formatVnd(feeValue)}</span> : null}
              {feeError ? <span className="mt-1 block text-[11.5px] text-danger">{feeError}</span> : null}
            </label>

            <label className="block">
              <span className="field-label">
                <span>Note</span>
                <span className="field-optional">optional · {message.trim().length}/{INVITE_LIMITS.message}</span>
              </span>
              <textarea className="field min-h-[100px] resize-y" maxLength={INVITE_LIMITS.message} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="What you would like them to make, key dates…" />
            </label>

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

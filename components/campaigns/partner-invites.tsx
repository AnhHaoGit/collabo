"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Avatar } from "@/components/avatar";
import { readError } from "@/components/campaigns/controls";
import { MailIcon } from "@/components/icons";
import { EmptyState } from "@/components/ui";
import { INVITE_STATUS_LABEL, ORIGIN_LABEL, formatDate, type CampaignInviteView } from "@/lib/campaign-types";
import { formatMoney } from "@/lib/money";

/** Invitations sent for a campaign: brand teammates, KOLs and agency members. */
export function PartnerInvites({ campaignId }: { campaignId: string }) {
  const [items, setItems] = useState<CampaignInviteView[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const response = await fetch(`/api/campaigns/${campaignId}/invites`, { cache: "no-store" }).catch(() => null);
    if (!response?.ok) {
      setItems([]);
      return;
    }
    setItems(((await response.json()) as { invites: CampaignInviteView[] }).invites);
  }, [campaignId]);

  useEffect(() => {
    async function run() {
      await load();
    }
    void run();
  }, [load]);

  async function cancel(invite: CampaignInviteView) {
    setBusy(invite.id);
    const response = await fetch(`/api/campaigns/${campaignId}/invites?inviteId=${invite.id}`, { method: "DELETE" });
    setBusy(null);
    if (!response.ok) {
      toast.error(await readError(response, "Could not cancel the invitation."));
      await load();
      return;
    }
    setItems(((await response.json()) as { invites: CampaignInviteView[] }).invites);
    toast.success("Invitation cancelled.");
  }

  return (
    <section>
      <p className="mb-3 text-[12.5px] leading-relaxed text-ink-soft">
        Book KOL / KOC and agency members from their profile with <span className="font-semibold text-ink">Book now</span>. Once one agency is in the campaign, only its members can be invited.{" "}
        <Link href="/app/search/kol" className="font-medium text-sage-dark hover:underline">Find creators →</Link>
      </p>
      {items === null ? <div className="h-40 animate-pulse rounded-card bg-white/50" /> : null}
      {items && !items.length ? (
        <EmptyState icon={<MailIcon className="h-[18px] w-[18px]" />} title="No invitations yet" description="Invitations you send show up here with their answer." />
      ) : null}
      <ul className="grid gap-3">
        {(items ?? []).map((invite) => (
          <li key={invite.id} className="card flex flex-wrap items-center gap-3 p-4">
            <Link href={`/app/search/${invite.origin === "kol" ? "kol" : "staff"}/${invite.invitee.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar src={invite.invitee.avatarUrl} name={invite.invitee.username} size="md" />
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-semibold text-ink">{invite.invitee.username}</span>
                <span className="block truncate text-[12px] text-ink-faint">
                  {ORIGIN_LABEL[invite.origin]}{invite.company ? ` · ${invite.company.name}` : ""} · by {invite.invitedBy.username} · {formatDate(invite.createdAt)}
                  {invite.offeredFee !== null ? ` · ${formatMoney(invite.offeredFee, invite.campaign.currency)}` : ""}
                </span>
              </span>
            </Link>
            <span className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${invite.status === "accepted" ? "bg-[#ecfdf5] text-[#047857]" : invite.status === "pending" ? "bg-[#fef3c7] text-[#92400e]" : "bg-cream text-ink-faint"}`}>
              {INVITE_STATUS_LABEL[invite.status]}
            </span>
            {invite.status === "pending" ? (
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy === invite.id} onClick={() => cancel(invite)}>
                {busy === invite.id ? "Cancelling…" : "Cancel"}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

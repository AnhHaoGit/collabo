"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarCheck2 } from "lucide-react";
import { BrandLogo } from "@/components/campaigns/controls";
import { formatDate, formatVnd, type CampaignInviteView } from "@/lib/campaign-types";

/** Campaign invitations waiting for the signed-in creator or agency member. */
export function MyInvitations() {
  const [items, setItems] = useState<CampaignInviteView[]>([]);

  useEffect(() => {
    let active = true;
    async function run() {
      const response = await fetch("/api/campaigns/invitations", { cache: "no-store" }).catch(() => null);
      if (!response?.ok || !active) return;
      setItems(((await response.json()) as { invites: CampaignInviteView[] }).invites);
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  if (!items.length) return null;

  return (
    <section className="card mt-8 p-6 sm:p-7">
      <h2 className="section-title flex items-center gap-2">
        <CalendarCheck2 className="h-4 w-4 text-sage" /> Campaign invitations
        <span className="tag">{items.length}</span>
      </h2>
      <p className="mt-1 text-[12.5px] text-ink-soft">Brands booked you. Open one to read the brief and accept or decline.</p>
      <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
        {items.map((invite) => (
          <li key={invite.id}>
            <Link href={`/app/campaigns/${invite.campaign.id}`} className="flex items-center gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3 transition-colors hover:border-moss">
              <BrandLogo brand={invite.campaign.brand} size="md" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold text-ink">{invite.campaign.name}</span>
                <span className="block truncate text-[12px] text-ink-faint">
                  {invite.campaign.brand.name} · from {invite.invitedBy.username} · {formatDate(invite.createdAt)}
                  {invite.offeredFee !== null ? ` · ${formatVnd(invite.offeredFee)}` : ""}
                </span>
              </span>
              <span className="btn btn-primary btn-sm shrink-0">Open</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

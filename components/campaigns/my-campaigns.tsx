"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LayoutDashboard } from "lucide-react";

type Item = { id: string; name: string; brand: string; status: string };

/** Campaigns the member works on, with a shortcut to each dashboard. */
export function MyCampaigns() {
  const [items, setItems] = useState<Item[]>([]);

  useEffect(() => {
    let active = true;
    async function run() {
      const response = await fetch("/api/campaigns/mine", { cache: "no-store" }).catch(() => null);
      if (!response?.ok || !active) return;
      setItems(((await response.json()) as { campaigns: Item[] }).campaigns);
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
        <LayoutDashboard className="h-4 w-4 text-sage" /> Your campaigns
      </h2>
      <p className="mt-1 text-[12.5px] text-ink-soft">Contracts, briefs and schedules live on each campaign&apos;s dashboard.</p>
      <ul className="mt-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <li key={item.id}>
            <Link href={`/app/campaigns/${item.id}/dashboard`} className="flex items-center gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3 transition-colors hover:border-moss">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold text-ink">{item.name}</span>
                <span className="block truncate text-[12px] text-ink-faint">{item.brand}</span>
              </span>
              <span className="btn btn-secondary btn-sm shrink-0">Dashboard</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

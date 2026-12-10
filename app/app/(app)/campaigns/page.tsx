import Link from "next/link";
import type { Metadata } from "next";
import { CampaignsIcon } from "@/components/icons";
import { EmptyState, PageHeader, PageShell } from "@/components/ui";

export const metadata: Metadata = {
  title: "All campaigns",
  description: "Every campaign you run or join on Collabo.",
};

export default function CampaignsPage() {
  return (
    <PageShell>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          eyebrow="Campaigns"
          title="All campaigns"
          description="Briefs, invites, budgets and status for every campaign you run or join."
        >
          <span className="tag">Goal · KPI · Budget</span>
        </PageHeader>

        <Link
          href="/app/campaigns/new"
          className="inline-flex items-center gap-2 rounded-full bg-[#6B7F6E] px-4 py-2.5 text-sm font-medium text-[#F4EFE8] shadow-sm transition-colors hover:bg-[#5c6e5f]"
        >
          <span className="text-base leading-none">+</span>
          <span>New campaign</span>
        </Link>
      </div>

      <EmptyState
        icon={<CampaignsIcon className="h-[18px] w-[18px]" />}
        title="No campaigns yet"
        description="Campaigns you create - or are invited to - will be listed here with their status, budget and partners."
        items={["Goal", "Product", "KPI", "Audience", "Budget"]}
      />
    </PageShell>
  );
}

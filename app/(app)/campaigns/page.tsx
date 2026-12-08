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
      <PageHeader
        eyebrow="Campaigns"
        title="All campaigns"
        description="Briefs, invites, budgets and status for every campaign you run or join."
      >
        <span className="tag">Goal · KPI · Budget</span>
      </PageHeader>

      <EmptyState
        icon={<CampaignsIcon className="h-[18px] w-[18px]" />}
        title="No campaigns yet"
        description="Campaigns you create — or are invited to — will be listed here with their status, budget and partners."
        items={["Goal", "Product", "KPI", "Audience", "Budget"]}
      />
    </PageShell>
  );
}

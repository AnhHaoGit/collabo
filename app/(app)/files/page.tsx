import type { Metadata } from "next";
import { FileIcon } from "@/components/icons";
import { EmptyState, PageHeader, PageShell } from "@/components/ui";

export const metadata: Metadata = {
  title: "Create file",
  description:
    "Contracts, rate cards and booking sheets agreed by both sides on Collabo.",
};

export default function CreateFilePage() {
  return (
    <PageShell>
      <PageHeader
        eyebrow="Documents"
        title="Create file"
        description="Contracts, booking sheets and agreements — edited together and confirmed by both sides before they are saved."
      />

      <EmptyState
        icon={<FileIcon className="h-[18px] w-[18px]" />}
        title="Your document space is empty"
        description="Start from a campaign to draft a contract, a rate card or a booking sheet with your partners."
        items={["Contracts", "Rate cards", "Briefs", "Receipts"]}
      />
    </PageShell>
  );
}

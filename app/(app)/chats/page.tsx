import type { Metadata } from "next";
import { ChatIcon } from "@/components/icons";
import { EmptyState, PageHeader, PageShell } from "@/components/ui";

export const metadata: Metadata = {
  title: "Chats",
  description: "Real-time conversations between brands, agencies and creators.",
};

export default function ChatsPage() {
  return (
    <PageShell>
      <PageHeader
        eyebrow="Conversations"
        title="Chats"
        description="Real-time conversations with brands, agencies and creators — images, files and emoji included."
      />

      <EmptyState
        icon={<ChatIcon className="h-[18px] w-[18px]" />}
        title="No conversations yet"
        description="Chats open once you invite a partner to a campaign. Group threads, files and samples will live here."
        items={["Direct messages", "Group chats", "Files", "Emoji"]}
      />
    </PageShell>
  );
}

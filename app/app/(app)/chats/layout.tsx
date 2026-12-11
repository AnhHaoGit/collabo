import type { Metadata } from "next";
import { ChatApp } from "@/components/chat/chat-app";

export const metadata: Metadata = {
  title: "Chats",
  description: "Real-time conversations between brands, agencies and creators.",
};

/* The chat stays mounted while you switch conversations; pages only set the URL. */
export default function ChatsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ChatApp />
      {children}
    </>
  );
}

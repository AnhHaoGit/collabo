"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "react-toastify";
import { MessageCircle } from "lucide-react";

/** Opens the direct chat with a person. Hidden on your own profile. */
export function MessageButton({
  userId,
  name,
  variant = "button",
}: {
  userId: string;
  name: string;
  variant?: "button" | "icon";
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const [busy, setBusy] = useState(false);

  if (!userId || session?.user?.id === userId) return null;

  async function open(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    setBusy(true);
    try {
      const response = await fetch("/api/chats/direct", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = (await response.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!response.ok || !data.id) throw new Error(data.error || "Could not open the chat.");
      router.push(`/app/chats/${data.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open the chat.");
      setBusy(false);
    }
  }

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={open}
        disabled={busy}
        aria-label={`Message ${name}`}
        title={`Message ${name}`}
        className="grid h-9 w-9 place-items-center rounded-full bg-black/15 text-[#ffffff] backdrop-blur transition-all hover:scale-105 hover:bg-[#ffffff] hover:text-sage-dark disabled:opacity-60"
      >
        <MessageCircle className="h-4 w-4" />
      </button>
    );
  }

  return (
    <button type="button" onClick={open} disabled={busy} className="btn btn-primary btn-sm">
      <MessageCircle className="h-3.5 w-3.5" />
      {busy ? "Opening…" : "Message"}
    </button>
  );
}

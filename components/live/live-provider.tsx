"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "react-toastify";
import type { ChatEvent } from "@/lib/chat-types";
import { previewText } from "@/lib/chat-types";
import { formatWhen, type DueReminder } from "@/lib/planner-types";

type Listener = (event: ChatEvent) => void;

type LiveValue = {
  /** Unread messages across chats that are not muted. */
  unread: number;
  connected: boolean;
  subscribe: (listener: Listener) => () => void;
  refreshUnread: () => void;
  /** The chat on screen, so its messages don't pop a toast. */
  setActiveConversation: (id: string | null) => void;
};

const LiveContext = createContext<LiveValue | null>(null);

export function useLive(): LiveValue {
  const value = useContext(LiveContext);
  if (!value) throw new Error("useLive must be used inside LiveProvider.");
  return value;
}

/** Subscribes for the component's lifetime. The handler may change freely. */
export function useChatEvents(handler: Listener) {
  const { subscribe } = useLive();
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => subscribe((event) => ref.current(event)), [subscribe]);
}

const REMINDER_POLL_MS = 30_000;

export function LiveProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();
  const me = session?.user?.id ?? "";
  const listeners = useRef(new Set<Listener>());
  const active = useRef<string | null>(null);
  const [unread, setUnread] = useState(0);
  const [connected, setConnected] = useState(false);
  const unreadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /* Kept in a ref so the stream and the reminder poll don't restart when the router object changes. */
  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  });

  const refreshUnread = useCallback(() => {
    if (unreadTimer.current) clearTimeout(unreadTimer.current);
    unreadTimer.current = setTimeout(async () => {
      try {
        const response = await fetch("/api/chats?unread=1", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { unread?: number };
        setUnread(data.unread ?? 0);
      } catch {
        /* Keep the last count. */
      }
    }, 250);
  }, []);

  const subscribe = useCallback((listener: Listener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  const setActiveConversation = useCallback((id: string | null) => {
    active.current = id;
  }, []);

  /* Live stream. EventSource reconnects by itself after drops. */
  useEffect(() => {
    if (!me) return;
    refreshUnread();
    const source = new EventSource("/api/chats/stream");

    source.addEventListener("ready", () => setConnected(true));
    source.onerror = () => setConnected(false);
    source.addEventListener("chat", (raw) => {
      let event: ChatEvent;
      try {
        event = JSON.parse((raw as MessageEvent<string>).data) as ChatEvent;
      } catch {
        return;
      }
      listeners.current.forEach((listener) => listener(event));

      if (event.kind === "message.new" && event.message.senderId !== me && event.message.type !== "system") {
        const watching = active.current === event.conversationId && document.visibilityState === "visible";
        if (!watching) {
          refreshUnread();
          if (!event.mutedFor.includes(me)) {
            const where = event.conversationName ? ` in ${event.conversationName}` : "";
            const mention = event.message.mentions.includes(me);
            toast(
              <button
                type="button"
                className="block w-full text-left"
                onClick={() => routerRef.current.push(`/app/chats/${event.conversationId}`)}
              >
                <span className="block text-[12px] font-semibold">
                  {mention ? "🔔 " : ""}
                  {event.senderName}
                  {mention ? " mentioned you" : ""}
                  {where}
                </span>
                <span className="mt-0.5 block truncate text-[12.5px] opacity-80">{previewText(event.message)}</span>
              </button>,
              { toastId: event.message.id, autoClose: 5000 },
            );
          }
        }
      } else if (event.kind === "read" && event.userId === me) {
        refreshUnread();
      } else if (event.kind === "conversation.removed" || event.kind === "conversation.update") {
        refreshUnread();
      }
    });

    return () => {
      source.close();
      setConnected(false);
    };
  }, [me, refreshUnread]);

  /* Reminder pop-ups for events and to-dos. */
  useEffect(() => {
    if (!me) return;

    async function poll() {
      try {
        const response = await fetch("/api/reminders", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { items?: DueReminder[] };
        for (const item of data.items ?? []) {
          const href = item.kind === "event" ? `/app/calendar?event=${item.id}` : `/app/todos?todo=${item.id}`;
          toast.info(
            <button type="button" className="block w-full text-left" onClick={() => routerRef.current.push(href)}>
              <span className="block text-[11px] font-semibold uppercase tracking-[0.1em] opacity-70">
                {item.kind === "event" ? "Event reminder" : "To-do reminder"}
              </span>
              <span className="mt-0.5 block text-[13px] font-semibold">{item.title}</span>
              <span className="block text-[12px] opacity-80">
                {item.kind === "event" ? formatWhen(item.at, item.allDay) : `Due ${formatWhen(item.at)}`}
              </span>
            </button>,
            { toastId: `reminder-${item.kind}-${item.id}`, autoClose: 12_000 },
          );
        }
      } catch {
        /* Try again next round. */
      }
    }

    void poll();
    const timer = setInterval(poll, REMINDER_POLL_MS);
    return () => {
      clearInterval(timer);
    };
  }, [me]);

  /* "(3) Collabo" in the tab title. */
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\+?\)\s*/, "");
    document.title = unread ? `(${unread > 99 ? "99+" : unread}) ${base}` : base;
  }, [unread, pathname]);

  const value = useMemo(
    () => ({ unread, connected, subscribe, refreshUnread, setActiveConversation }),
    [unread, connected, subscribe, refreshUnread, setActiveConversation],
  );

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

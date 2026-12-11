"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "react-toastify";
import { AtSign, BellOff, MessageCircle, MessageSquarePlus, Pin, PinOff, Search, Users } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { useChatEvents, useLive } from "@/components/live/live-provider";
import { NewChatModal } from "@/components/chat/dialogs";
import { GroupGlyph } from "@/components/chat/info-panel";
import { RichText } from "@/components/chat/rich-text";
import { Thread } from "@/components/chat/thread";
import { shortTime } from "@/components/chat/chat-utils";
import { api, errorText } from "@/components/planner/shared";
import { previewText, type ConversationSummary } from "@/lib/chat-types";

type Filter = "all" | "unread" | "groups";

export function ChatApp() {
  const router = useRouter();
  const params = useParams<{ id?: string }>();
  const activeId = typeof params?.id === "string" ? params.id : null;
  const { data: session } = useSession();
  const me = session?.user?.id ?? "";
  const { connected } = useLive();
  const [items, setItems] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [newOpen, setNewOpen] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const data = await api<{ items: ConversationSummary[] }>("/api/chats");
        if (active) setItems(data.items);
      } catch (error) {
        if (active) toast.error(errorText(error, "Could not load your chats."));
      }
      if (active) setLoading(false);
    }
    void run();
    return () => {
      active = false;
    };
  }, [reload]);

  const refresh = useCallback(() => setReload((value) => value + 1), []);

  /* Keep the list fresh: refetch shortly after any change. */
  useChatEvents((event) => {
    if (event.kind === "typing") return;
    if (event.kind === "message.new") {
      setItems((list) => {
        const index = list.findIndex((item) => item.id === event.conversationId);
        if (index < 0) return list;
        const item = list[index];
        const mine = event.message.senderId === me;
        const watching = event.conversationId === activeId;
        const updated: ConversationSummary = {
          ...item,
          lastMessage: {
            text: previewText(event.message),
            senderId: event.message.senderId,
            senderName: mine ? "You" : event.senderName,
            at: event.message.createdAt,
            type: event.message.type,
          },
          unread: mine || watching || event.message.type === "system" ? item.unread : item.unread + 1,
          mentioned: item.mentioned || (!watching && event.message.mentions.includes(me)),
          updatedAt: event.message.createdAt,
        };
        const rest = list.filter((_, i) => i !== index);
        return [updated, ...rest].sort((a, b) => {
          if (Boolean(a.pinnedAt) !== Boolean(b.pinnedAt)) return a.pinnedAt ? -1 : 1;
          return b.updatedAt.localeCompare(a.updatedAt);
        });
      });
      if (!items.some((item) => item.id === event.conversationId)) refresh();
      return;
    }
    if (event.kind === "read" && event.userId === me) {
      setItems((list) => list.map((item) => (item.id === event.conversationId ? { ...item, unread: 0, mentioned: false } : item)));
      return;
    }
    if (event.kind === "conversation.update" || event.kind === "conversation.removed" || event.kind === "message.update") refresh();
  });

  async function togglePin(item: ConversationSummary) {
    try {
      await api(`/api/chats/${item.id}`, { method: "PATCH", json: { pinned: !item.pinnedAt } });
      toast.success(item.pinnedAt ? "Chat unpinned." : "Chat pinned to the top.");
      refresh();
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  const needle = query.trim().toLowerCase();
  const visible = items
    .filter((item) => (filter === "unread" ? item.unread > 0 : filter === "groups" ? item.type === "group" : true))
    .filter((item) => !needle || item.name.toLowerCase().includes(needle) || item.lastMessage?.text.toLowerCase().includes(needle));
  const unreadChats = items.filter((item) => item.unread > 0).length;

  return (
    <div className="chat-frame p-0 sm:p-3 lg:h-dvh lg:p-6" data-thread-open={activeId ? "true" : undefined}>
      <div className="card flex h-full min-h-0 overflow-hidden rounded-none p-0 sm:rounded-[var(--radius-card)]">
        {/* Conversation list */}
        <section className={`flex min-h-0 w-full flex-col border-line lg:w-[290px] xl:w-[340px] lg:shrink-0 lg:border-r ${activeId ? "hidden lg:flex" : "flex"}`}>
          <div className="px-4 pb-3 pt-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h1 className="text-[1.35rem] font-light tracking-[-0.02em] text-ink">Chats</h1>
                <p className="flex items-center gap-1.5 text-[11px] text-ink-faint">
                  <span className={`h-1.5 w-1.5 rounded-full ${connected ? "bg-success" : "bg-sand"}`} />
                  {connected ? "Live" : "Connecting…"}
                </p>
              </div>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setNewOpen(true)}>
                <MessageSquarePlus className="h-4 w-4" /> New
              </button>
            </div>
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
              <input className="field !h-10 !pl-10 !py-2 !text-[13px]" placeholder="Search chats" value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
            <div className="mt-3 flex gap-1.5">
              {(
                [
                  { value: "all", label: "All" },
                  { value: "unread", label: `Unread${unreadChats ? ` ${unreadChats}` : ""}` },
                  { value: "groups", label: "Groups" },
                ] as const
              ).map((item) => (
                <button key={item.value} type="button" className="chip" data-active={filter === item.value} onClick={() => setFilter(item.value)}>
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <ul className="chat-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-3">
            {loading
              ? Array.from({ length: 6 }, (_, index) => (
                  <li key={index} className="flex items-center gap-3 px-2 py-3">
                    <span className="h-11 w-11 animate-pulse rounded-full bg-mist" />
                    <span className="flex-1 space-y-2">
                      <span className="block h-3 w-28 animate-pulse rounded bg-mist" />
                      <span className="block h-3 w-40 animate-pulse rounded bg-mist/70" />
                    </span>
                  </li>
                ))
              : visible.map((item) => {
                  const active = item.id === activeId;
                  const unread = item.unread > 0;
                  return (
                    <li key={item.id} className="group relative">
                      <button
                        type="button"
                        onClick={() => router.push(`/app/chats/${item.id}`)}
                        className={`flex w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition-colors ${active ? "bg-mist" : "hover:bg-mist/50"}`}
                      >
                        <span className="relative shrink-0">
                          {item.type === "group" ? (
                            item.avatarUrl ? <Avatar src={item.avatarUrl} name={item.name} size="md" /> : <span className="grid h-11 w-11 place-items-center rounded-full bg-mist-deep/70"><GroupGlyph people={item.memberPreview} small /></span>
                          ) : (
                            <Avatar src={item.avatarUrl} name={item.name} size="md" />
                          )}
                          {item.peer?.online ? <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-success ring-2 ring-[var(--color-white)]" /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className={`truncate text-[13.5px] ${unread ? "font-semibold text-ink" : "font-medium text-ink"}`}>{item.name}</span>
                            {item.type === "group" ? <Users className="h-3 w-3 shrink-0 text-ink-faint" /> : null}
                            {item.mutedUntil ? <BellOff className="h-3 w-3 shrink-0 text-ink-faint" /> : null}
                            {item.pinnedAt ? <Pin className="h-3 w-3 shrink-0 text-ink-faint" /> : null}
                            <span className="ml-auto shrink-0 text-[10.5px] text-ink-faint">{item.lastMessage ? shortTime(item.lastMessage.at) : ""}</span>
                          </span>
                          <span className="mt-0.5 flex items-center gap-1.5">
                            <span className={`min-w-0 flex-1 truncate text-[12.5px] ${unread ? "font-medium text-ink" : "text-ink-faint"}`}>
                              {item.lastMessage ? (
                                <>
                                  {item.lastMessage.type !== "system" && (item.type === "group" || item.lastMessage.senderId === me) ? `${item.lastMessage.senderName}: ` : ""}
                                  {item.lastMessage.type === "system" ? `${item.lastMessage.senderName} ` : ""}
                                  <RichText text={item.lastMessage.text} />
                                </>
                              ) : (
                                "Say hello 👋"
                              )}
                            </span>
                            {item.mentioned ? <AtSign className="h-3.5 w-3.5 shrink-0 text-danger" aria-label="You were mentioned" /> : null}
                            {unread ? (
                              <span className={`grid h-5 min-w-5 shrink-0 place-items-center rounded-full px-1.5 text-[10px] font-semibold text-[#ffffff] ${item.mutedUntil ? "bg-ink-faint" : "bg-sage"}`}>
                                {item.unread > 98 ? "99+" : item.unread}
                              </span>
                            ) : null}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePin(item)}
                        aria-label={item.pinnedAt ? "Unpin chat" : "Pin chat"}
                        className="absolute right-2 top-1/2 hidden h-7 w-7 -translate-y-1/2 place-items-center rounded-full border border-line bg-white text-ink-faint shadow-soft hover:text-sage-dark lg:group-hover:grid"
                      >
                        {item.pinnedAt ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                      </button>
                    </li>
                  );
                })}
            {!loading && !visible.length ? (
              <li className="px-4 py-12 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-mist text-sage-dark"><MessageCircle className="h-5 w-5" /></span>
                <p className="mt-3 text-[13.5px] font-semibold text-ink">{needle || filter !== "all" ? "No chats match" : "No chats yet"}</p>
                <p className="mt-1 text-[12px] text-ink-faint">Message someone from their profile or a search card, or start one here.</p>
                <button type="button" className="btn btn-secondary btn-sm mt-4" onClick={() => setNewOpen(true)}>Start a chat</button>
              </li>
            ) : null}
          </ul>
        </section>

        {/* Thread */}
        <section className={`min-h-0 min-w-0 flex-1 ${activeId ? "flex" : "hidden lg:flex"} flex-col`}>
          {activeId && me ? (
            <Thread
              key={activeId}
              conversationId={activeId}
              me={me}
              onBack={() => router.push("/app/chats")}
              onLeft={() => {
                refresh();
                router.push("/app/chats");
              }}
            />
          ) : (
            <div className="grid h-full place-items-center p-10 text-center">
              <div className="max-w-sm">
                <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-mist text-sage-dark"><MessageCircle className="h-7 w-7" /></span>
                <h2 className="mt-5 text-[1.2rem] font-light tracking-[-0.02em] text-ink">Pick a chat</h2>
                <p className="mt-2 text-[13px] leading-relaxed text-ink-faint">
                  Talk with creators, brands and agencies in real time. Share files, run polls, pin decisions and turn plans into calendar events, to-dos and notes.
                </p>
                <button type="button" className="btn btn-primary btn-sm mt-5" onClick={() => setNewOpen(true)}>
                  <MessageSquarePlus className="h-4 w-4" /> New message
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      <NewChatModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onOpenChat={(id) => {
          setNewOpen(false);
          refresh();
          router.push(`/app/chats/${id}`);
        }}
      />
    </div>
  );
}

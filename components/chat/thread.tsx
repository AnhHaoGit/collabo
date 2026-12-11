"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { ArrowDown, ArrowLeft, BellOff, ChevronDown, ChevronUp, Info, Loader2, Pin, Search, Upload, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Modal } from "@/components/campaigns/controls";
import { useChatEvents, useLive } from "@/components/live/live-provider";
import { Composer, type ComposerSend } from "@/components/chat/composer";
import { PeopleModal, PollModal, QuickCreateModal, SaveShareModal, SHARE_META } from "@/components/chat/dialogs";
import { GroupGlyph, InfoPanel } from "@/components/chat/info-panel";
import { SendCollaboFileModal } from "@/components/chat/send-file-modal";
import { MessageItem, type MessageActions } from "@/components/chat/message-item";
import { dayLabel, lastSeenText, profileHref, shortTime } from "@/components/chat/chat-utils";
import { api, errorText } from "@/components/planner/shared";
import { previewText, type ChatMessage, type ChatPerson, type ConversationDetail, type ShareKind } from "@/lib/chat-types";
import type { Reminder } from "@/lib/planner-types";

const GROUP_GAP_MS = 5 * 60_000;

export function Thread({
  conversationId,
  me,
  onBack,
  onLeft,
}: {
  conversationId: string;
  me: string;
  onBack: () => void;
  onLeft: () => void;
}) {
  const { setActiveConversation } = useLive();
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [pinned, setPinned] = useState<ChatMessage[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [sendingIds, setSendingIds] = useState<string[]>([]);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [typing, setTyping] = useState<Record<string, { name: string; until: number }>>({});
  const [infoOpen, setInfoOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const [fileOpen, setFileOpen] = useState(false);
  const [quickKind, setQuickKind] = useState<ShareKind | null>(null);
  const [saving, setSaving] = useState<ChatMessage | null>(null);
  const [confirmUnsend, setConfirmUnsend] = useState<ChatMessage | null>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [whoOf, setWhoOf] = useState<{ id: string; mode: "reactions" | "votes" } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dropFiles, setDropFiles] = useState<File[] | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [newBelow, setNewBelow] = useState(0);
  const [, setTick] = useState(0);

  const scroller = useRef<HTMLDivElement>(null);
  const restore = useRef<{ height: number; top: number } | null>(null);
  const stickBottom = useRef(true);
  const flashId = useRef<string | null>(null);
  const atBottomRef = useRef(true);
  const lastIdRef = useRef<string | undefined>(undefined);

  /* The keyboard opening (or the window resizing) shrinks the list: stay on
     the newest message instead of letting it slide under the composer. */
  useEffect(() => {
    const element = scroller.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (atBottomRef.current) element.scrollTop = element.scrollHeight;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [conversationId]);

  const people = useMemo(() => new Map((detail?.members ?? []).map((member) => [member.id, member as ChatPerson])), [detail]);
  const isGroup = detail?.type === "group";
  const canManage = detail?.myRole === "owner" || detail?.myRole === "admin";
  const pinnedIds = useMemo(() => new Set(detail?.pinned.map((pin) => pin.messageId) ?? []), [detail]);

  const loadDetail = useCallback(async () => {
    try {
      const data = await api<{ conversation: ConversationDetail; pinned: ChatMessage[] }>(`/api/chats/${conversationId}`);
      setDetail(data.conversation);
      setPinned(data.pinned);
      return true;
    } catch {
      setNotFound(true);
      return false;
    }
  }, [conversationId]);

  const markRead = useCallback(() => {
    if (document.visibilityState !== "visible") return;
    void fetch(`/api/chats/${conversationId}/signal`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "read" }),
    }).catch(() => undefined);
  }, [conversationId]);

  /* First load. */
  useEffect(() => {
    let active = true;
    setActiveConversation(conversationId);
    async function run() {
      const ok = await loadDetail();
      if (!ok || !active) {
        setLoading(false);
        return;
      }
      try {
        const data = await api<{ items: ChatMessage[]; hasMore: boolean }>(`/api/chats/${conversationId}/messages`);
        if (!active) return;
        stickBottom.current = true;
        setMessages(data.items);
        setHasMore(data.hasMore);
        markRead();
      } catch (error) {
        if (active) toast.error(errorText(error, "Could not load messages."));
      }
      if (active) setLoading(false);
    }
    void run();
    const onVisible = () => {
      if (document.visibilityState === "visible") markRead();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      setActiveConversation(null);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [conversationId, loadDetail, markRead, setActiveConversation]);

  /* Esc closes the info panel. */
  useEffect(() => {
    if (!infoOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("[role='dialog']")) setInfoOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [infoOpen]);

  /* Clear stale "typing…" and refresh relative times. */
  useEffect(() => {
    const timer = setInterval(() => {
      setTyping((current) => {
        const now = Date.now();
        const next = Object.fromEntries(Object.entries(current).filter(([, value]) => value.until > now));
        return Object.keys(next).length === Object.keys(current).length ? current : next;
      });
      setTick((value) => value + 1);
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  const upsert = useCallback((message: ChatMessage) => {
    setMessages((list) => {
      const index = list.findIndex((item) => item.id === message.id);
      if (index >= 0) {
        const next = [...list];
        next[index] = message;
        return next;
      }
      return [...list, message].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    });
  }, []);

  useChatEvents((event) => {
    if (event.conversationId !== conversationId) return;
    switch (event.kind) {
      case "message.new": {
        const mine = event.message.senderId === me;
        stickBottom.current = mine || atBottom;
        if (!mine && !atBottom) setNewBelow((value) => value + 1);
        upsert(event.message);
        setTyping((current) => {
          if (!current[event.message.senderId]) return current;
          const next = { ...current };
          delete next[event.message.senderId];
          return next;
        });
        if (!mine) markRead();
        if (event.message.type === "system") void loadDetail();
        break;
      }
      case "message.update":
        upsert(event.message);
        setPinned((list) => list.map((item) => (item.id === event.message.id ? event.message : item)));
        break;
      case "read":
        setDetail((current) =>
          current
            ? { ...current, members: current.members.map((member) => (member.id === event.userId ? { ...member, lastReadAt: event.at } : member)) }
            : current,
        );
        break;
      case "typing":
        if (event.userId !== me) setTyping((current) => ({ ...current, [event.userId]: { name: event.username, until: Date.now() + 4500 } }));
        break;
      case "conversation.update":
        void loadDetail();
        break;
      case "conversation.removed":
        toast.info("You are no longer in this chat.");
        onLeft();
        break;
    }
  });

  /* Keep the view pinned to the bottom, or where it was after loading older messages. */
  useLayoutEffect(() => {
    const element = scroller.current;
    const lastId = messages[messages.length - 1]?.id;
    if (!element) return;
    if (restore.current) {
      element.scrollTop = element.scrollHeight - restore.current.height + restore.current.top;
      restore.current = null;
    } else if (flashId.current) {
      const target = document.getElementById(`msg-${flashId.current}`);
      if (target) {
        target.scrollIntoView({ block: "center" });
        target.querySelector("[class*='rounded-[2']")?.classList.add("chat-flash");
        target.classList.add("chat-flash");
        const id = flashId.current;
        setTimeout(() => document.getElementById(`msg-${id}`)?.classList.remove("chat-flash"), 1700);
      }
      flashId.current = null;
    } else if (stickBottom.current && lastId !== lastIdRef.current) {
      /* Only a new message at the end pulls the view down. Edits, votes and
         reactions update a message in place and must not move the view. */
      element.scrollTop = element.scrollHeight;
    } else if (atBottomRef.current) {
      element.scrollTop = element.scrollHeight;
    }
    lastIdRef.current = lastId;
  }, [messages]);

  async function loadOlder() {
    if (!hasMore || loadingOlder || !messages.length) return;
    const element = scroller.current;
    setLoadingOlder(true);
    try {
      const data = await api<{ items: ChatMessage[]; hasMore: boolean }>(`/api/chats/${conversationId}/messages?before=${messages[0].id}`);
      if (element) restore.current = { height: element.scrollHeight, top: element.scrollTop };
      stickBottom.current = false;
      setMessages((list) => [...data.items, ...list.filter((item) => !data.items.some((older) => older.id === item.id))]);
      setHasMore(data.hasMore);
    } catch (error) {
      toast.error(errorText(error, "Could not load older messages."));
    }
    setLoadingOlder(false);
  }

  function onScroll() {
    const element = scroller.current;
    if (!element) return;
    const bottom = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
    atBottomRef.current = bottom;
    if (bottom !== atBottom) setAtBottom(bottom);
    if (bottom && newBelow) setNewBelow(0);
    if (element.scrollTop < 120) void loadOlder();
  }

  function scrollToBottom() {
    const element = scroller.current;
    if (element) element.scrollTo({ top: element.scrollHeight, behavior: "smooth" });
    setNewBelow(0);
  }

  async function jumpTo(messageId: string) {
    setInfoOpen((open) => (window.innerWidth >= 1280 ? open : false));
    if (messages.some((item) => item.id === messageId)) {
      flashId.current = messageId;
      stickBottom.current = false;
      setMessages((list) => [...list]);
      return;
    }
    try {
      const data = await api<{ items: ChatMessage[]; hasMore: boolean }>(`/api/chats/${conversationId}/messages?around=${messageId}`);
      flashId.current = messageId;
      stickBottom.current = false;
      setMessages(data.items);
      setHasMore(data.hasMore);
    } catch (error) {
      toast.error(errorText(error, "Could not find that message."));
    }
  }

  async function send(payload: ComposerSend): Promise<boolean> {
    const tempId = `temp-${Date.now()}`;
    const temp: ChatMessage = {
      id: tempId,
      conversationId,
      senderId: me,
      type: "text",
      text: payload.text,
      attachments: payload.attachments,
      mentions: [],
      replyTo: replyTo
        ? { id: replyTo.id, senderId: replyTo.senderId, text: previewText(replyTo), type: replyTo.type, deleted: false }
        : null,
      reactions: [],
      poll: null,
      share: null,
      editedAt: null,
      deletedAt: null,
      createdAt: new Date().toISOString(),
    };
    stickBottom.current = true;
    setMessages((list) => [...list, temp]);
    setSendingIds((list) => [...list, tempId]);
    setReplyTo(null);
    try {
      const data = await api<{ message: ChatMessage }>(`/api/chats/${conversationId}/messages`, { method: "POST", json: payload });
      setMessages((list) => {
        const without = list.filter((item) => item.id !== tempId);
        return without.some((item) => item.id === data.message.id) ? without : [...without, data.message];
      });
      return true;
    } catch (error) {
      setMessages((list) => list.filter((item) => item.id !== tempId));
      toast.error(errorText(error, "Message not sent."));
      return false;
    } finally {
      setSendingIds((list) => list.filter((id) => id !== tempId));
    }
  }

  async function patchMessage(message: ChatMessage, body: Record<string, unknown>, success?: string) {
    try {
      const data = await api<{ message: ChatMessage }>(`/api/chats/${conversationId}/messages/${message.id}`, { method: "PATCH", json: body });
      upsert(data.message);
      if (success) toast.success(success);
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  }

  const actions: MessageActions = {
    onReply: (message) => {
      setEditing(null);
      setReplyTo(message);
    },
    onEdit: (message) => {
      setReplyTo(null);
      setEditing(message);
    },
    onUnsend: (message) => setConfirmUnsend(message),
    onReact: (message, emoji) => void patchMessage(message, { action: "react", emoji }),
    onPin: async (message, pin) => {
      if (await patchMessage(message, { action: pin ? "pin" : "unpin" }, pin ? "Message pinned." : "Message unpinned.")) void loadDetail();
    },
    onVote: (message, optionId) => void patchMessage(message, { action: "vote", optionId }),
    onAddOption: (message, text) => void patchMessage(message, { action: "addOption", text }, "Option added."),
    onClosePoll: (message) => void patchMessage(message, { action: "closePoll" }, message.poll?.closed ? "Poll reopened." : "Poll closed."),
    onSaveShare: (message) => setSaving(message),
    onJump: (messageId) => void jumpTo(messageId),
    onOpenMedia: (url) => setLightbox(url),
    onShowPeople: (message, mode) => setWhoOf({ id: message.id, mode }),
  };

  async function sendPoll(poll: { question: string; options: string[]; multiple: boolean }) {
    try {
      stickBottom.current = true;
      const data = await api<{ message: ChatMessage }>(`/api/chats/${conversationId}/messages`, { method: "POST", json: { poll } });
      upsert(data.message);
      toast.success("Poll sent.");
      setPollOpen(false);
      return true;
    } catch (error) {
      toast.error(errorText(error, "Could not send the poll."));
      return false;
    }
  }

  async function quickCreate(kind: ShareKind, item: Record<string, unknown>) {
    try {
      stickBottom.current = true;
      const data = await api<{ message: ChatMessage }>(`/api/chats/${conversationId}/share`, { method: "POST", json: { kind, item } });
      upsert(data.message);
      const meta = SHARE_META[kind];
      toast.success(
        <span>
          Saved to your {meta.where} and shared.{" "}
          <Link href={meta.href} className="font-semibold underline">Open</Link>
        </span>,
      );
      setQuickKind(null);
      return true;
    } catch (error) {
      toast.error(errorText(error, "Could not create it."));
      return false;
    }
  }

  async function saveShare(reminder: Reminder | null) {
    if (!saving?.share) return;
    const meta = SHARE_META[saving.share.kind];
    try {
      const data = await api<{ message: ChatMessage | null }>(`/api/chats/${conversationId}/messages/${saving.id}/save`, {
        method: "POST",
        json: reminder ? { reminder } : {},
      });
      if (data.message) upsert(data.message);
      toast.success(
        <span>
          Added to your {meta.where}. <Link href={meta.href} className="font-semibold underline">Open</Link>
        </span>,
      );
      setSaving(null);
    } catch (error) {
      toast.error(errorText(error, "Could not save it."));
    }
  }

  async function unsend(message: ChatMessage) {
    try {
      const data = await api<{ message: ChatMessage }>(`/api/chats/${conversationId}/messages/${message.id}`, { method: "DELETE" });
      upsert(data.message);
      setConfirmUnsend(null);
      toast.success("Message unsent.");
      void loadDetail();
    } catch (error) {
      toast.error(errorText(error, "Could not unsend the message."));
    }
  }

  function signalTyping() {
    void fetch(`/api/chats/${conversationId}/signal`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "typing" }),
    }).catch(() => undefined);
  }

  if (notFound) {
    return (
      <div className="grid h-full place-items-center p-8 text-center">
        <div>
          <p className="text-[15px] font-semibold text-ink">This chat is not available</p>
          <p className="mt-1 text-[13px] text-ink-faint">It may have been deleted, or you are no longer a member.</p>
          <button type="button" className="btn btn-secondary btn-sm mt-4" onClick={onBack}>Back to chats</button>
        </div>
      </div>
    );
  }

  /* Who has read my latest message. */
  const lastMine = [...messages].reverse().find((message) => message.senderId === me && !sendingIds.includes(message.id));
  const seenBy = lastMine
    ? (detail?.members ?? []).filter((member) => member.id !== me && member.lastReadAt && member.lastReadAt >= lastMine.createdAt)
    : [];
  const typingNames = Object.values(typing).map((value) => value.name);
  const latestPin = pinned[0];

  return (
    <div className="flex h-full min-h-0">
      <div
        className="relative flex min-w-0 flex-1 flex-col"
        onDragEnter={(event) => {
          if (event.dataTransfer.types.includes("Files")) setDragging(true);
        }}
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes("Files")) event.preventDefault();
        }}
        onDragLeave={(event) => {
          if (event.currentTarget === event.target) setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          const files = Array.from(event.dataTransfer.files);
          if (files.length) setDropFiles(files);
        }}
      >
        {/* Header */}
        <header className="flex items-center gap-3 border-b border-line bg-white/80 px-3 py-3 backdrop-blur sm:px-5">
          <button type="button" className="icon-button lg:hidden" aria-label="Back to chats" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" />
          </button>
          {detail ? (
            <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setInfoOpen((value) => !value)}>
              <span className="relative shrink-0">
                {isGroup ? (
                  detail.avatarUrl ? <Avatar src={detail.avatarUrl} name={detail.name} size="md" /> : <span className="grid h-11 w-11 place-items-center rounded-full bg-mist"><GroupGlyph people={detail.memberPreview} small /></span>
                ) : (
                  <Avatar src={detail.peer?.avatarUrl} name={detail.name} size="md" />
                )}
                {!isGroup && detail.peer?.online ? <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-success ring-2 ring-[var(--color-white)]" /> : null}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 truncate text-[15px] font-semibold text-ink">
                  {detail.name}
                  {detail.mutedUntil ? <BellOff className="h-3.5 w-3.5 shrink-0 text-ink-faint" aria-label="Muted" /> : null}
                </span>
                <span className="block truncate text-[12px] text-ink-faint">
                  {typingNames.length ? (
                    <span className="text-sage">{typingNames.length === 1 ? `${typingNames[0]} is typing…` : `${typingNames.length} people are typing…`}</span>
                  ) : isGroup ? (
                    `${detail.memberCount} members · ${detail.members.filter((member) => member.online && member.id !== me).length} online`
                  ) : (
                    lastSeenText(detail.peer)
                  )}
                </span>
              </span>
            </button>
          ) : (
            <div className="flex flex-1 items-center gap-3">
              <span className="h-11 w-11 animate-pulse rounded-full bg-mist" />
              <span className="h-4 w-32 animate-pulse rounded bg-mist" />
            </div>
          )}
          {detail && !isGroup && detail.peer ? (
            <Link href={profileHref(detail.peer)} className="btn btn-secondary btn-sm hidden md:inline-flex">Profile</Link>
          ) : null}
          <button type="button" className="icon-button" aria-label="Search in chat" aria-pressed={searchOpen} onClick={() => setSearchOpen((value) => !value)}>
            <Search className="h-4 w-4" />
          </button>
          <button type="button" className="icon-button" aria-label="Chat info" aria-pressed={infoOpen} onClick={() => setInfoOpen((value) => !value)}>
            <Info className="h-4 w-4" />
          </button>
        </header>

        {searchOpen ? (
          <ChatSearch
            key={conversationId}
            conversationId={conversationId}
            me={me}
            people={people}
            onJump={(id) => void jumpTo(id)}
            onClose={() => setSearchOpen(false)}
          />
        ) : null}

        {latestPin ? (
          <button
            type="button"
            onClick={() => void jumpTo(latestPin.id)}
            className="flex items-center gap-3 border-b border-line bg-[#f59e0b]/8 px-4 py-2 text-left transition-colors hover:bg-[#f59e0b]/12 sm:px-5"
          >
            <Pin className="h-4 w-4 shrink-0 text-[#d97706]" />
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-[#b45309]">Pinned message{pinned.length > 1 ? ` · ${pinned.length} pinned` : ""}</span>
              <span className="block truncate text-[12.5px] text-ink">{previewText(latestPin)}</span>
            </span>
          </button>
        ) : null}

        {/* Messages */}
        <div ref={scroller} onScroll={onScroll} className="chat-scroll relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden py-3">
          {loading ? (
            <div className="grid h-full place-items-center"><Loader2 className="h-6 w-6 animate-spin text-sage" /></div>
          ) : (
            <>
              {loadingOlder ? <div className="flex justify-center py-2"><Loader2 className="h-4 w-4 animate-spin text-sage" /></div> : null}
              {!hasMore && detail ? (
                <div className="flex flex-col items-center px-6 pb-6 pt-8 text-center">
                  {isGroup ? (
                    <span className="grid h-20 w-20 place-items-center rounded-full bg-mist"><GroupGlyph people={detail.memberPreview} /></span>
                  ) : (
                    detail.peer?.avatarUrl ? (
                      <button type="button" className="rounded-full transition-opacity hover:opacity-90" onClick={() => setLightbox(detail.peer!.avatarUrl)} aria-label={`View ${detail.name}'s photo`}>
                        <Avatar src={detail.peer.avatarUrl} name={detail.name} size="xl" />
                      </button>
                    ) : (
                      <Avatar src={detail.peer?.avatarUrl} name={detail.name} size="xl" />
                    )
                  )}
                  <p className="mt-3 text-[15px] font-semibold text-ink">{detail.name}</p>
                  <p className="mt-1 max-w-sm text-[12.5px] text-ink-faint">
                    {isGroup
                      ? "This is the start of the group. Share briefs, polls and deadlines here."
                      : "This is the start of your conversation. Say hello, share a brief, or plan a call."}
                  </p>
                </div>
              ) : null}
              {messages.map((message, index) => {
                const previous = messages[index - 1];
                const newDay = !previous || new Date(previous.createdAt).toDateString() !== new Date(message.createdAt).toDateString();
                const grouped =
                  previous &&
                  !newDay &&
                  previous.type !== "system" &&
                  previous.senderId === message.senderId &&
                  new Date(message.createdAt).getTime() - new Date(previous.createdAt).getTime() < GROUP_GAP_MS;
                return (
                  <div key={message.id}>
                    {newDay ? (
                      <div className="my-4 flex items-center gap-3 px-6">
                        <span className="h-px flex-1 bg-line" />
                        <span className="text-[11px] font-medium text-ink-faint">{dayLabel(message.createdAt)}</span>
                        <span className="h-px flex-1 bg-line" />
                      </div>
                    ) : null}
                    <MessageItem
                      message={message}
                      me={me}
                      people={people}
                      showAvatar={!grouped}
                      showName={!grouped}
                      isGroup={Boolean(isGroup)}
                      pinned={pinnedIds.has(message.id)}
                      canManage={Boolean(canManage)}
                      seenBy={lastMine?.id === message.id ? seenBy : []}
                      sending={sendingIds.includes(message.id)}
                      actions={actions}
                    />
                  </div>
                );
              })}
              {typingNames.length ? (
                <div className="mt-3 flex items-center gap-2 px-5">
                  <span className="flex items-center gap-1 rounded-full border border-line bg-white px-3 py-2">
                    <span className="typing-dot h-1.5 w-1.5 rounded-full bg-ink-faint" />
                    <span className="typing-dot h-1.5 w-1.5 rounded-full bg-ink-faint" />
                    <span className="typing-dot h-1.5 w-1.5 rounded-full bg-ink-faint" />
                  </span>
                  <span className="text-[11px] text-ink-faint">{typingNames.join(", ")}</span>
                </div>
              ) : null}
            </>
          )}
        </div>

        {!atBottom ? (
          <button
            type="button"
            onClick={scrollToBottom}
            className="absolute bottom-[96px] left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-[12px] font-medium text-sage-dark shadow-lift"
          >
            <ArrowDown className="h-4 w-4" /> {newBelow ? `${newBelow} new message${newBelow === 1 ? "" : "s"}` : "Latest"}
          </button>
        ) : null}

        {dragging ? (
          <div className="pointer-events-none absolute inset-2 z-20 grid place-items-center rounded-[24px] border-2 border-dashed border-sage bg-mist/80 backdrop-blur-sm">
            <div className="text-center text-sage-dark">
              <Upload className="mx-auto h-8 w-8" />
              <p className="mt-2 text-[14px] font-semibold">Drop to attach</p>
              <p className="text-[12px] opacity-80">Photos 8 MB · videos 60 MB · files 20 MB</p>
            </div>
          </div>
        ) : null}

        {detail ? (
          <Composer
            members={detail.members}
            me={me}
            isGroup={Boolean(isGroup)}
            replyTo={replyTo}
            editing={editing}
            onCancelReply={() => setReplyTo(null)}
            onCancelEdit={() => setEditing(null)}
            onSend={send}
            onEdit={(message, text) => patchMessage(message, { action: "edit", text }, "Message edited.")}
            onTyping={signalTyping}
            onPoll={() => setPollOpen(true)}
            onCollaboFile={() => setFileOpen(true)}
            onQuick={setQuickKind}
            dropFiles={dropFiles}
            onDropHandled={() => setDropFiles(null)}
            people={people}
          />
        ) : null}
      </div>

      {infoOpen && detail ? (
        <>
          <div className="fixed inset-0 z-40 bg-black/30 xl:hidden" onClick={() => setInfoOpen(false)} />
          <div className="fixed inset-y-0 right-0 z-50 w-full max-w-[360px] border-l border-line shadow-lift xl:static xl:z-auto xl:w-[340px] xl:shadow-none">
            <InfoPanel
              key={detail.id}
              detail={detail}
              pinned={pinned}
              me={me}
              people={people}
              onClose={() => setInfoOpen(false)}
              onJump={(id) => void jumpTo(id)}
              onChanged={() => void loadDetail()}
              onLeft={onLeft}
              onOpenMedia={setLightbox}
            />
          </div>
        </>
      ) : null}

      <PeopleModal
        message={whoOf ? messages.find((item) => item.id === whoOf.id) ?? null : null}
        mode={whoOf?.mode ?? "reactions"}
        people={people}
        me={me}
        onClose={() => setWhoOf(null)}
        onRemoveReaction={(message, emoji) => {
          void patchMessage(message, { action: "react", emoji });
          if (message.reactions.flatMap((reaction) => reaction.userIds).length <= 1) setWhoOf(null);
        }}
      />
      <PollModal open={pollOpen} onClose={() => setPollOpen(false)} onSend={sendPoll} />
      <SendCollaboFileModal open={fileOpen} onClose={() => setFileOpen(false)} conversationId={conversationId} />
      <QuickCreateModal kind={quickKind} onClose={() => setQuickKind(null)} onCreate={quickCreate} />
      <SaveShareModal key={saving?.id ?? "none"} share={saving?.share ?? null} onClose={() => setSaving(null)} onSave={saveShare} />

      <Modal
        open={Boolean(confirmUnsend)}
        onClose={() => setConfirmUnsend(null)}
        size="sm"
        title="Unsend this message?"
        description="It will be removed for everyone in the chat. People will see that a message was unsent."
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmUnsend(null)}>Cancel</button>
            <button type="button" className="btn btn-primary btn-sm !bg-danger" onClick={() => confirmUnsend && unsend(confirmUnsend)}>Unsend</button>
          </>
        }
      />

      {lightbox ? (
        <div className="fixed inset-0 z-[95] grid place-items-center bg-black/85 p-4" onClick={() => setLightbox(null)}>
          <button type="button" className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-[#ffffff]/15 text-[#ffffff]" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox} alt="" className="max-h-[90vh] max-w-full rounded-2xl object-contain" onClick={(event) => event.stopPropagation()} />
          <a
            href={lightbox}
            target="_blank"
            rel="noreferrer"
            onClick={(event) => event.stopPropagation()}
            className="absolute bottom-6 rounded-full bg-[#ffffff]/15 px-4 py-2 text-[13px] text-[#ffffff] hover:bg-[#ffffff]/25"
          >
            Open original
          </a>
        </div>
      ) : null}
    </div>
  );
}

/** Search bar under the chat header: type to find messages, arrows or Enter
    step through matches, Esc closes. */
function ChatSearch({
  conversationId,
  me,
  people,
  onJump,
  onClose,
}: {
  conversationId: string;
  me: string;
  people: Map<string, ChatPerson>;
  onJump: (messageId: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [index, setIndex] = useState(-1);
  const [listOpen, setListOpen] = useState(true);

  useEffect(() => {
    const needle = query.trim();
    let active = true;
    const timer = setTimeout(async () => {
      if (!needle) {
        if (active) {
          setResults([]);
          setIndex(-1);
        }
        return;
      }
      if (active) setLoading(true);
      try {
        const data = await api<{ items: ChatMessage[] }>(`/api/chats/${conversationId}/messages?q=${encodeURIComponent(needle)}`);
        if (active) {
          setResults(data.items);
          setIndex(-1);
          setListOpen(true);
        }
      } catch {
        /* Keep the last results. */
      }
      if (active) setLoading(false);
    }, 260);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, conversationId]);

  function go(next: number) {
    if (!results.length) return;
    const wrapped = (next + results.length) % results.length;
    setIndex(wrapped);
    setListOpen(false);
    onJump(results[wrapped].id);
  }

  return (
    <div className="relative z-[5] border-b border-line bg-white/95 px-3 py-2 backdrop-blur sm:px-5">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input
            className="field !h-9 !rounded-full !py-1.5 !pl-9 !pr-3 !text-[13px]"
            autoFocus
            placeholder="Search messages in this chat"
            aria-label="Search messages in this chat"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onFocus={() => setListOpen(true)}
            onKeyDown={(event) => {
              if (event.key === "Escape") onClose();
              if (event.key === "Enter") {
                event.preventDefault();
                go(event.shiftKey ? index - 1 : index + 1);
              }
            }}
          />
        </div>
        <span className="hidden min-w-[3.5rem] text-center text-[11.5px] tabular-nums text-ink-faint sm:inline" aria-live="polite">
          {loading ? <Loader2 className="mx-auto h-3.5 w-3.5 animate-spin" /> : query.trim() ? `${index >= 0 ? index + 1 : 0} / ${results.length}` : ""}
        </span>
        <button type="button" className="icon-button !h-8 !w-8" aria-label="Newer match" onClick={() => go(index - 1)} disabled={!results.length}>
          <ChevronUp className="h-4 w-4" />
        </button>
        <button type="button" className="icon-button !h-8 !w-8" aria-label="Older match" onClick={() => go(index + 1)} disabled={!results.length}>
          <ChevronDown className="h-4 w-4" />
        </button>
        <button type="button" className="icon-button !h-8 !w-8" aria-label="Close search" onClick={onClose}>
          <X className="h-4 w-4" />
        </button>
      </div>
      {listOpen && query.trim() && !loading ? (
        <ul className="chat-scroll absolute inset-x-3 top-full mt-1 max-h-72 overflow-y-auto rounded-2xl border border-line bg-white p-1.5 shadow-lift sm:inset-x-5">
          {results.map((message, position) => (
            <li key={message.id}>
              <button
                type="button"
                onClick={() => go(position)}
                className="w-full rounded-xl px-3 py-2 text-left transition-colors hover:bg-mist/60"
              >
                <span className="block text-[11px] text-ink-faint">
                  {message.senderId === me ? "You" : people.get(message.senderId)?.username ?? "Someone"} · {shortTime(message.createdAt)}
                </span>
                <span className="line-clamp-2 block text-[13px] text-ink">{message.text || previewText(message)}</span>
              </button>
            </li>
          ))}
          {!results.length ? <li className="px-3 py-5 text-center text-[12.5px] text-ink-faint">No messages match.</li> : null}
        </ul>
      ) : null}
    </div>
  );
}

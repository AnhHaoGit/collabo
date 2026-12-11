"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import {
  BellOff,
  BellRing,
  Camera,
  Crown,
  FileText,
  Image as ImageIcon,
  LogOut,
  Pencil,
  Pin,
  Search,
  Shield,
  UserMinus,
  UserPlus,
  X,
} from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Modal } from "@/components/campaigns/controls";
import { AddMembersModal } from "@/components/chat/dialogs";
import { lastSeenText, profileHref, shortTime } from "@/components/chat/chat-utils";
import { api, errorText } from "@/components/planner/shared";
import { formatBytes, previewText, type ChatMessage, type ChatPerson, type ConversationDetail } from "@/lib/chat-types";
import { ROLE_META } from "@/lib/validation";

const MUTE_OPTIONS = [
  { label: "1 hour", minutes: 60 },
  { label: "8 hours", minutes: 480 },
  { label: "1 day", minutes: 1440 },
  { label: "1 week", minutes: 10080 },
  { label: "Until I turn it back on", minutes: 60 * 24 * 365 * 10 },
];

export function InfoPanel({
  detail,
  pinned,
  me,
  people,
  onClose,
  onJump,
  onChanged,
  onLeft,
  onOpenMedia,
}: {
  detail: ConversationDetail;
  pinned: ChatMessage[];
  me: string;
  people: Map<string, ChatPerson>;
  onClose: () => void;
  onJump: (messageId: string) => void;
  onChanged: () => void;
  onLeft: () => void;
  onOpenMedia: (url: string) => void;
}) {
  const [tab, setTab] = useState<"about" | "pinned" | "media" | "search">("about");
  const [media, setMedia] = useState<ChatMessage[] | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ChatMessage[]>([]);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(detail.name);
  const [adding, setAdding] = useState(false);
  const [muteOpen, setMuteOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<ChatPerson | null>(null);
  const isGroup = detail.type === "group";
  const canManage = detail.myRole === "owner" || detail.myRole === "admin";

  useEffect(() => {
    if (tab !== "media" || media) return;
    let active = true;
    async function run() {
      try {
        const data = await api<{ items: ChatMessage[] }>(`/api/chats/${detail.id}/messages?media=1`);
        if (active) setMedia(data.items);
      } catch (error) {
        if (active) toast.error(errorText(error, "Could not load shared files."));
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [tab, media, detail.id]);

  useEffect(() => {
    if (tab !== "search") return;
    const needle = query.trim();
    let active = true;
    const timer = setTimeout(async () => {
      if (!needle) {
        if (active) setResults([]);
        return;
      }
      try {
        const data = await api<{ items: ChatMessage[] }>(`/api/chats/${detail.id}/messages?q=${encodeURIComponent(needle)}`);
        if (active) setResults(data.items);
      } catch {
        /* Keep old results. */
      }
    }, 280);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [tab, query, detail.id]);

  async function patch(body: Record<string, unknown>, success: string) {
    try {
      await api(`/api/chats/${detail.id}`, { method: "PATCH", json: body });
      toast.success(success);
      onChanged();
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  }

  async function uploadPhoto(file: File) {
    if (!["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"].includes(file.type)) {
      return toast.error("Use a JPEG, PNG, WebP, GIF or AVIF image.");
    }
    if (file.size > 8 * 1024 * 1024) return toast.error("The group photo can be 8 MB at most.");
    const form = new FormData();
    form.append("file", file);
    try {
      const response = await fetch("/api/upload", { method: "POST", body: form });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error || "Upload failed.");
      await patch({ avatarUrl: data.url }, "Group photo updated.");
    } catch (error) {
      toast.error(errorText(error, "Could not upload the photo."));
    }
  }

  async function addPeople(ids: string[]) {
    try {
      const data = await api<{ added: number }>(`/api/chats/${detail.id}/members`, { method: "POST", json: { userIds: ids } });
      toast.success(`Added ${data.added} ${data.added === 1 ? "person" : "people"}.`);
      setAdding(false);
      onChanged();
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  async function setRole(person: ChatPerson, role: "admin" | "member") {
    try {
      await api(`/api/chats/${detail.id}/members`, { method: "PATCH", json: { userId: person.id, role } });
      toast.success(role === "admin" ? `${person.username} is now an admin.` : `${person.username} is no longer an admin.`);
      onChanged();
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  async function remove(person: ChatPerson) {
    try {
      await api(`/api/chats/${detail.id}/members?userId=${person.id}`, { method: "DELETE" });
      toast.success(`${person.username} was removed.`);
      setRemoveTarget(null);
      onChanged();
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  async function leave() {
    try {
      await api(`/api/chats/${detail.id}`, { method: "DELETE" });
      toast.success("You left the group.");
      setConfirmLeave(false);
      onLeft();
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  const peer = detail.peer;
  const files = (media ?? []).flatMap((message) => message.attachments.map((item) => ({ ...item, message })));
  const pictures = files.filter((item) => item.kind !== "file");
  const documents = files.filter((item) => item.kind === "file");

  return (
    <aside className="flex h-full min-h-0 flex-col bg-white">
      <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
        <p className="text-[14px] font-medium text-ink">{isGroup ? "Group info" : "Chat info"}</p>
        <button type="button" className="icon-button" aria-label="Close info" onClick={onClose}>
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="chat-scroll min-h-0 flex-1 overflow-y-auto">
        <div className="flex flex-col items-center px-5 pb-4 pt-6 text-center">
          <div className="relative">
            {isGroup ? (
              detail.avatarUrl ? (
                <Avatar src={detail.avatarUrl} name={detail.name} size="xl" />
              ) : (
                <span className="grid h-24 w-24 place-items-center rounded-full bg-mist text-sage-dark"><GroupGlyph people={detail.memberPreview} /></span>
              )
            ) : (
              <Avatar src={peer?.avatarUrl} name={peer?.username ?? "?"} size="xl" />
            )}
            {isGroup ? (
              <label className="absolute bottom-0 right-0 grid h-8 w-8 cursor-pointer place-items-center rounded-full border border-line bg-white text-sage-dark shadow-soft hover:bg-mist" title="Change group photo">
                <Camera className="h-4 w-4" />
                <input type="file" accept="image/*" hidden onChange={(event) => event.target.files?.[0] && uploadPhoto(event.target.files[0])} />
              </label>
            ) : null}
          </div>

          {renaming ? (
            <form
              className="mt-3 flex w-full gap-2"
              onSubmit={async (event) => {
                event.preventDefault();
                if (await patch({ name }, name.trim() ? "Group renamed." : "Group name removed.")) setRenaming(false);
              }}
            >
              <input className="field !h-10 !py-2" autoFocus maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="Group name" />
              <button type="submit" className="btn btn-primary btn-sm">Save</button>
            </form>
          ) : (
            <h3 className="mt-3 flex items-center gap-1.5 text-[1.05rem] font-semibold text-ink">
              {detail.name}
              {isGroup ? (
                <button type="button" aria-label="Rename group" className="grid h-7 w-7 place-items-center rounded-full text-ink-faint hover:bg-mist hover:text-sage-dark" onClick={() => { setName(detail.name); setRenaming(true); }}>
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </h3>
          )}
          <p className="mt-0.5 text-[12px] text-ink-faint">
            {isGroup ? `${detail.memberCount} members` : `${peer?.role ? ROLE_META[peer.role].label : "Member"} · ${lastSeenText(peer)}`}
          </p>
          {!isGroup && peer?.headline ? <p className="mt-2 text-[12.5px] text-ink-soft">{peer.headline}</p> : null}

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {!isGroup && peer ? (
              <Link href={profileHref(peer)} className="btn btn-secondary btn-sm">View profile</Link>
            ) : null}
            {isGroup ? (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAdding(true)}>
                <UserPlus className="h-4 w-4" /> Add people
              </button>
            ) : null}
            <div className="relative">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => (detail.mutedUntil ? patch({ muteMinutes: 0 }, "Notifications are back on.") : setMuteOpen((value) => !value))}>
                {detail.mutedUntil ? <BellRing className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
                {detail.mutedUntil ? "Unmute" : "Mute"}
              </button>
              {muteOpen ? (
                <div className="absolute left-1/2 top-full z-20 mt-2 w-56 -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-white py-1 text-left shadow-lift">
                  {MUTE_OPTIONS.map((option) => (
                    <button
                      key={option.minutes}
                      type="button"
                      className="block w-full px-3.5 py-2 text-left text-[13px] text-ink hover:bg-mist/70"
                      onClick={async () => {
                        setMuteOpen(false);
                        await patch({ muteMinutes: option.minutes }, `Muted for ${option.label.toLowerCase()}.`);
                      }}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
          {detail.mutedUntil ? (
            <p className="mt-2 text-[11px] text-ink-faint">Muted until {new Date(detail.mutedUntil).getFullYear() > new Date().getFullYear() + 1 ? "you turn it back on" : new Date(detail.mutedUntil).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
          ) : null}
        </div>

        <div className="sticky top-0 z-[1] grid grid-cols-4 gap-1 border-y border-line bg-white px-3 py-2">
          {(
            [
              { value: "about", label: isGroup ? "Members" : "About" },
              { value: "pinned", label: `Pinned${pinned.length ? ` ${pinned.length}` : ""}` },
              { value: "media", label: "Files" },
              { value: "search", label: "Search" },
            ] as const
          ).map((item) => (
            <button key={item.value} type="button" className="seg" data-active={tab === item.value} onClick={() => setTab(item.value)}>
              {item.label}
            </button>
          ))}
        </div>

        <div className="px-3 py-3">
          {tab === "about" ? (
            isGroup ? (
              <ul className="space-y-0.5">
                {detail.members.map((person) => (
                  <li key={person.id} className="group flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-mist/50">
                    <Link href={profileHref(person)} className="relative">
                      <Avatar src={person.avatarUrl} name={person.username} size="sm" />
                      {person.online ? <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-success ring-2 ring-[var(--color-white)]" /> : null}
                    </Link>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 truncate text-[13px] font-medium text-ink">
                        {person.id === me ? "You" : person.username}
                        {person.groupRole === "owner" ? <Crown className="h-3.5 w-3.5 text-[#d97706]" aria-label="Owner" /> : null}
                        {person.groupRole === "admin" ? <Shield className="h-3.5 w-3.5 text-sage" aria-label="Admin" /> : null}
                      </span>
                      <span className="block truncate text-[11px] text-ink-faint">
                        {person.groupRole === "owner" ? "Owner" : person.groupRole === "admin" ? "Admin" : person.role ? ROLE_META[person.role].label : "Member"} · {lastSeenText(person)}
                      </span>
                    </span>
                    {person.id !== me && person.groupRole !== "owner" ? (
                      <span className="flex gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                        {detail.myRole === "owner" ? (
                          <button
                            type="button"
                            className="grid h-7 w-7 place-items-center rounded-full text-ink-faint hover:bg-white hover:text-sage-dark"
                            title={person.groupRole === "admin" ? "Remove admin" : "Make admin"}
                            onClick={() => setRole(person, person.groupRole === "admin" ? "member" : "admin")}
                          >
                            <Shield className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                        {canManage ? (
                          <button type="button" className="grid h-7 w-7 place-items-center rounded-full text-ink-faint hover:bg-white hover:text-danger" title="Remove from group" onClick={() => setRemoveTarget(person)}>
                            <UserMinus className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="space-y-2 px-2 text-[12.5px] text-ink-soft">
                <p>Messages here are only between you and {peer?.username}.</p>
                <p className="text-ink-faint">Started {new Date(detail.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</p>
              </div>
            )
          ) : null}

          {tab === "pinned" ? (
            pinned.length ? (
              <ul className="space-y-2">
                {pinned.map((message) => (
                  <li key={message.id}>
                    <button type="button" onClick={() => onJump(message.id)} className="w-full rounded-2xl border border-line px-3 py-2.5 text-left hover:border-moss">
                      <span className="flex items-center gap-1.5 text-[11px] text-ink-faint">
                        <Pin className="h-3 w-3 text-[#d97706]" /> {message.senderId === me ? "You" : people.get(message.senderId)?.username ?? "Someone"} · {shortTime(message.createdAt)}
                      </span>
                      <span className="mt-1 line-clamp-2 block text-[13px] text-ink">{previewText(message)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-8 text-center text-[12.5px] text-ink-faint">No pinned messages. Hover a message and pick “Pin”.</p>
            )
          ) : null}

          {tab === "media" ? (
            media === null ? (
              <p className="py-8 text-center text-[12.5px] text-ink-faint">Loading…</p>
            ) : files.length ? (
              <div className="space-y-4">
                {pictures.length ? (
                  <div>
                    <p className="meta-label mb-2 flex items-center gap-1.5"><ImageIcon className="h-3 w-3" /> Photos & videos</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {pictures.map((item) =>
                        item.kind === "image" ? (
                          <button key={item.url} type="button" onClick={() => onOpenMedia(item.url)} className="aspect-square overflow-hidden rounded-xl">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={item.url} alt={item.name} className="h-full w-full object-cover" loading="lazy" />
                          </button>
                        ) : (
                          <button key={item.url} type="button" onClick={() => onJump(item.message.id)} className="relative aspect-square overflow-hidden rounded-xl bg-black">
                            <video src={item.url} className="h-full w-full object-cover opacity-80" muted preload="metadata" />
                          </button>
                        ),
                      )}
                    </div>
                  </div>
                ) : null}
                {documents.length ? (
                  <div>
                    <p className="meta-label mb-2 flex items-center gap-1.5"><FileText className="h-3 w-3" /> Files</p>
                    <ul className="space-y-1.5">
                      {documents.map((item) => (
                        <li key={item.url}>
                          <a href={item.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-mist/50">
                            <span className="grid h-9 w-9 place-items-center rounded-xl bg-mist text-sage-dark"><FileText className="h-4 w-4" /></span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[12.5px] font-medium text-ink">{item.name}</span>
                              <span className="block text-[11px] text-ink-faint">{formatBytes(item.size)} · {shortTime(item.message.createdAt)}</span>
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="py-8 text-center text-[12.5px] text-ink-faint">No photos or files yet.</p>
            )
          ) : null}

          {tab === "search" ? (
            <div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                <input className="field !h-10 !pl-10 !py-2 !text-[13px]" autoFocus placeholder="Search this chat" value={query} onChange={(event) => setQuery(event.target.value)} />
              </div>
              <ul className="mt-3 space-y-1.5">
                {results.map((message) => (
                  <li key={message.id}>
                    <button type="button" onClick={() => onJump(message.id)} className="w-full rounded-2xl px-3 py-2 text-left hover:bg-mist/50">
                      <span className="block text-[11px] text-ink-faint">{message.senderId === me ? "You" : people.get(message.senderId)?.username ?? "Someone"} · {shortTime(message.createdAt)}</span>
                      <span className="line-clamp-2 block text-[13px] text-ink">{message.text}</span>
                    </button>
                  </li>
                ))}
                {query.trim() && !results.length ? <li className="py-6 text-center text-[12.5px] text-ink-faint">No messages match.</li> : null}
              </ul>
            </div>
          ) : null}
        </div>

        {isGroup ? (
          <div className="border-t border-line px-4 py-4">
            <button type="button" className="btn btn-secondary btn-sm w-full !text-danger" onClick={() => setConfirmLeave(true)}>
              <LogOut className="h-4 w-4" /> Leave group
            </button>
          </div>
        ) : null}
      </div>

      <AddMembersModal open={adding} onClose={() => setAdding(false)} existing={detail.members.map((member) => member.id)} onAdd={addPeople} />

      <Modal
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        size="sm"
        title="Leave this group?"
        description={detail.myRole === "owner" ? "You own this group. An admin, or the longest member, will take over." : "You won't get new messages unless someone adds you back."}
        icon={<LogOut className="h-[18px] w-[18px]" />}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmLeave(false)}>Stay</button>
            <button type="button" className="btn btn-primary btn-sm !bg-danger" onClick={leave}>Leave</button>
          </>
        }
      />

      <Modal
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        size="sm"
        title={`Remove ${removeTarget?.username ?? ""}?`}
        description="They will stop getting messages from this group."
        icon={<UserMinus className="h-[18px] w-[18px]" />}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRemoveTarget(null)}>Cancel</button>
            <button type="button" className="btn btn-primary btn-sm !bg-danger" onClick={() => removeTarget && remove(removeTarget)}>Remove</button>
          </>
        }
      />
    </aside>
  );
}

/** Up to three overlapping avatars for a group without a photo. */
export function GroupGlyph({ people, small = false }: { people: ChatPerson[]; small?: boolean }) {
  const shown = people.slice(0, 2);
  if (!shown.length) return <span className="text-[12px]">G</span>;
  return (
    <span className="relative block" style={{ width: small ? 44 : 72, height: small ? 44 : 72 }}>
      {shown.map((person, index) => (
        <Avatar
          key={person.id}
          src={person.avatarUrl}
          name={person.username}
          size="sm"
          className={`absolute ring-2 ring-[var(--color-white)] ${small ? "!h-7 !w-7 !text-[9px]" : "!h-12 !w-12"} ${index === 0 ? "left-0 top-0" : "bottom-0 right-0"}`}
        />
      ))}
    </span>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Check,
  CheckCheck,
  Copy,
  CornerUpLeft,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  MapPin,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Plus,
  SmilePlus,
  Star,
  Trash2,
  Unlock,
} from "lucide-react";
import { Avatar } from "@/components/avatar";
import { AppleEmoji, EmojiPicker, RichText, isEmojiOnly } from "@/components/chat/rich-text";
import { SHARE_META } from "@/components/chat/dialogs";
import { QUICK_REACTIONS, formatBytes, openFileHref, type ChatMessage, type ChatPerson } from "@/lib/chat-types";
import { eventSwatch, formatTime, formatWhen } from "@/lib/planner-types";

export type MessageActions = {
  onReply: (message: ChatMessage) => void;
  onEdit: (message: ChatMessage) => void;
  onUnsend: (message: ChatMessage) => void;
  onReact: (message: ChatMessage, emoji: string) => void;
  onPin: (message: ChatMessage, pin: boolean) => void;
  onVote: (message: ChatMessage, optionId: string) => void;
  onAddOption: (message: ChatMessage, text: string) => void;
  onClosePoll: (message: ChatMessage) => void;
  onSaveShare: (message: ChatMessage) => void;
  onJump: (messageId: string) => void;
  onOpenMedia: (url: string) => void;
  /** Lists who reacted to, or voted on, a message. */
  onShowPeople: (message: ChatMessage, mode: "reactions" | "votes") => void;
};

export function MessageItem({
  message,
  me,
  people,
  showAvatar,
  showName,
  isGroup,
  pinned,
  canManage,
  seenBy,
  sending,
  actions,
}: {
  message: ChatMessage;
  me: string;
  people: Map<string, ChatPerson>;
  showAvatar: boolean;
  showName: boolean;
  isGroup: boolean;
  pinned: boolean;
  canManage: boolean;
  seenBy: ChatPerson[];
  sending?: boolean;
  actions: MessageActions;
}) {
  const [menu, setMenu] = useState(false);
  const [picker, setPicker] = useState(false);
  const mine = message.senderId === me;
  const sender = people.get(message.senderId);
  const names = [...people.values()].map((person) => person.username);

  if (message.type === "system") {
    return (
      <div className="my-2 flex justify-center px-4" id={`msg-${message.id}`}>
        <span className="rounded-full bg-mist/70 px-3 py-1 text-center text-[11.5px] text-ink-soft">
          <strong className="font-medium text-ink">{mine ? "You" : sender?.username ?? "Someone"}</strong> {message.text}
        </span>
      </div>
    );
  }

  const deleted = Boolean(message.deletedAt);
  const big = !deleted && message.type === "text" && !message.attachments.length && isEmojiOnly(message.text);
  const media = message.attachments.filter((item) => item.kind !== "file");
  const files = message.attachments.filter((item) => item.kind === "file");
  const bare = big || (message.type === "text" && !message.text && media.length > 0 && !files.length);

  async function copy() {
    setMenu(false);
    try {
      await navigator.clipboard.writeText(message.text);
    } catch {
      /* Clipboard blocked: nothing to do. */
    }
  }

  return (
    <div
      id={`msg-${message.id}`}
      className={`group/msg relative flex gap-2 px-3 sm:px-5 ${mine ? "flex-row-reverse" : ""} ${showAvatar ? "mt-3" : "mt-0.5"}`}
      onMouseLeave={() => {
        setMenu(false);
        setPicker(false);
      }}
    >
      {!mine ? (
        <div className="w-8 shrink-0 self-end">
          {showAvatar ? (
            sender?.avatarUrl ? (
              <button type="button" className="rounded-full transition-opacity hover:opacity-85" onClick={() => actions.onOpenMedia(sender.avatarUrl)} aria-label={`View ${sender.username}'s photo`}>
                <Avatar src={sender.avatarUrl} name={sender.username} size="sm" className="!h-8 !w-8" />
              </button>
            ) : (
              <Avatar src={sender?.avatarUrl} name={sender?.username ?? "?"} size="sm" className="!h-8 !w-8" />
            )
          ) : null}
        </div>
      ) : null}

      <div className={`flex w-full min-w-0 max-w-[82%] flex-col sm:max-w-[68%] ${mine ? "items-end" : "items-start"}`}>
        {showName && isGroup && !mine ? <span className="mb-1 ml-3 text-[11px] font-medium text-ink-faint">{sender?.username ?? "Former member"}</span> : null}

        {message.replyTo ? (
          <button
            type="button"
            onClick={() => actions.onJump(message.replyTo!.id)}
            className={`mb-[-6px] max-w-full truncate rounded-2xl border border-line bg-cream/80 px-3 pb-3 pt-1.5 text-left text-[11.5px] text-ink-faint ${mine ? "mr-1" : "ml-1"}`}
          >
            <CornerUpLeft className="mr-1 inline h-3 w-3" />
            {message.replyTo.senderId === me ? "You" : people.get(message.replyTo.senderId)?.username ?? "Someone"}:{" "}
            {message.replyTo.deleted ? <em>unsent message</em> : message.replyTo.text}
          </button>
        ) : null}

        <div className="relative flex items-center gap-1.5">
          {/* Hover actions */}
          {!deleted && !sending ? (
            <div
              className={`absolute top-1/2 z-10 hidden -translate-y-1/2 items-center gap-0.5 rounded-full border border-line bg-white px-1 py-0.5 shadow-soft group-hover/msg:flex ${
                mine ? "right-full mr-1.5" : "left-full ml-1.5"
              } ${menu || picker ? "!flex" : ""}`}
            >
              <button type="button" className="grid h-7 w-7 place-items-center rounded-full text-ink-faint hover:bg-mist hover:text-sage-dark" aria-label="React" onClick={() => setPicker((value) => !value)}>
                <SmilePlus className="h-4 w-4" />
              </button>
              <button type="button" className="grid h-7 w-7 place-items-center rounded-full text-ink-faint hover:bg-mist hover:text-sage-dark" aria-label="Reply" onClick={() => actions.onReply(message)}>
                <CornerUpLeft className="h-4 w-4" />
              </button>
              <button type="button" className="grid h-7 w-7 place-items-center rounded-full text-ink-faint hover:bg-mist hover:text-sage-dark" aria-label="More actions" onClick={() => setMenu((value) => !value)}>
                <MoreHorizontal className="h-4 w-4" />
              </button>

              {picker ? (
                <div className={`absolute bottom-full mb-2 ${mine ? "right-0" : "left-0"} rounded-2xl border border-line bg-white p-1.5 shadow-lift`}>
                  <div className="flex gap-0.5">
                    {QUICK_REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        className="grid h-9 w-9 place-items-center rounded-full transition-transform hover:scale-125 hover:bg-mist"
                        onClick={() => {
                          actions.onReact(message, emoji);
                          setPicker(false);
                        }}
                      >
                        <AppleEmoji emoji={emoji} className="h-6 w-6" />
                      </button>
                    ))}
                    <MorePicker
                      onPick={(emoji) => {
                        actions.onReact(message, emoji);
                        setPicker(false);
                      }}
                      alignRight={mine}
                    />
                  </div>
                </div>
              ) : null}

              {menu ? (
                <div className={`absolute top-full mt-2 w-44 ${mine ? "right-0" : "left-0"} overflow-hidden rounded-2xl border border-line bg-white py-1 shadow-lift`}>
                  <MenuItem icon={<CornerUpLeft className="h-4 w-4" />} label="Reply" onClick={() => { setMenu(false); actions.onReply(message); }} />
                  <MenuItem icon={pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />} label={pinned ? "Unpin" : "Pin"} onClick={() => { setMenu(false); actions.onPin(message, !pinned); }} />
                  {message.text ? <MenuItem icon={<Copy className="h-4 w-4" />} label="Copy text" onClick={copy} /> : null}
                  {mine && message.type === "text" ? <MenuItem icon={<Pencil className="h-4 w-4" />} label="Edit" onClick={() => { setMenu(false); actions.onEdit(message); }} /> : null}
                  {message.poll && (mine || canManage) ? (
                    <MenuItem icon={message.poll.closed ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />} label={message.poll.closed ? "Reopen poll" : "Close poll"} onClick={() => { setMenu(false); actions.onClosePoll(message); }} />
                  ) : null}
                  {mine ? <MenuItem danger icon={<Trash2 className="h-4 w-4" />} label="Unsend" onClick={() => { setMenu(false); actions.onUnsend(message); }} /> : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Body */}
          {deleted ? (
            <div className="rounded-[20px] border border-dashed border-line px-3.5 py-2 text-[13px] italic text-ink-faint">Message unsent</div>
          ) : message.type === "poll" && message.poll ? (
            <PollCard message={message} me={me} people={people} actions={actions} />
          ) : message.type === "share" && message.share ? (
            <ShareCard message={message} me={me} actions={actions} />
          ) : (
            <div
              className={`min-w-0 overflow-hidden ${
                bare ? "" : `rounded-[20px] px-3.5 py-2 ${mine ? "chat-bubble-mine rounded-br-md" : "rounded-bl-md border border-line bg-white text-ink"}`
              } ${sending ? "opacity-60" : ""} ${pinned ? "ring-1 ring-[#f59e0b]/60" : ""}`}
            >
              {media.length ? (
                <div className={`grid gap-1 ${bare ? "" : "-mx-2 -mt-0.5 mb-1.5"} ${media.length > 1 ? "grid-cols-2" : ""}`}>
                  {media.map((item) =>
                    item.kind === "image" ? (
                      <button key={item.url} type="button" onClick={() => actions.onOpenMedia(item.url)} className="block overflow-hidden rounded-2xl">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={item.url} alt={item.name} className={`w-full object-cover ${media.length > 1 ? "aspect-square" : "max-h-80"}`} loading="lazy" />
                      </button>
                    ) : (
                      <video key={item.url} src={item.url} controls preload="metadata" className="max-h-80 w-full rounded-2xl bg-black" />
                    ),
                  )}
                </div>
              ) : null}
              {files.map((file) => (
                <div key={file.url} className={`mb-1.5 flex items-center gap-1 rounded-2xl py-1.5 pl-1.5 pr-1.5 ${mine ? "bg-[#ffffff]/15" : "bg-cream"}`}>
                  <a
                    href={openFileHref(file.url, file.name)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1.5 py-1 transition-opacity hover:opacity-85"
                    title={`Open ${file.name}`}
                  >
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${mine ? "bg-[#ffffff]/20" : "bg-mist text-sage-dark"}`}>
                      <FileText className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium">{file.name}</span>
                      <span className="block text-[11px] opacity-70">{formatBytes(file.size)} · Open</span>
                    </span>
                  </a>
                  <a
                    href={openFileHref(file.url, file.name, true)}
                    download={file.name}
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-colors ${mine ? "hover:bg-[#ffffff]/20" : "hover:bg-mist"}`}
                    aria-label={`Download ${file.name}`}
                    title="Download"
                  >
                    <Download className="h-4 w-4 opacity-80" />
                  </a>
                </div>
              ))}
              {message.text ? (
                <p className={`whitespace-pre-wrap break-words ${big ? "text-[2.4rem] leading-tight" : "text-[14px] leading-relaxed"}`}>
                  <RichText text={message.text} mentionNames={names} big={big} />
                </p>
              ) : null}
            </div>
          )}
        </div>

        {/* Reactions */}
        {message.reactions.length ? (
          <div className={`relative z-[1] -mt-1.5 flex flex-wrap gap-1 ${mine ? "mr-2 justify-end" : "ml-2"}`}>
            {message.reactions.map((reaction) => {
              const reacted = reaction.userIds.includes(me);
              const who = reaction.userIds.map((id) => (id === me ? "You" : people.get(id)?.username ?? "Someone")).join(", ");
              return (
                <button
                  key={reaction.emoji}
                  type="button"
                  title={who}
                  aria-label={`${reaction.emoji} by ${who}. Show who reacted`}
                  onClick={() => actions.onShowPeople(message, "reactions")}
                  className={`flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px] shadow-sm transition-colors ${
                    reacted ? "border-sage bg-mist text-sage-dark" : "border-line bg-white text-ink-soft"
                  }`}
                >
                  <AppleEmoji emoji={reaction.emoji} className="h-4 w-4" />
                  {reaction.userIds.length > 1 ? reaction.userIds.length : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Meta line */}
        <span className={`mt-1 flex items-center gap-1 text-[10.5px] text-ink-faint ${mine ? "mr-1" : "ml-1"}`}>
          {pinned ? <Pin className="h-3 w-3 text-[#d97706]" /> : null}
          {formatTime(message.createdAt)}
          {message.editedAt && !deleted ? " · edited" : ""}
          {mine && sending ? " · sending…" : null}
          {mine && !sending && seenBy.length ? (
            isGroup ? (
              <span className="ml-1 flex -space-x-1">
                {seenBy.slice(0, 4).map((person) => (
                  <Avatar key={person.id} src={person.avatarUrl} name={person.username} size="sm" className="!h-4 !w-4 !text-[7px] ring-1 ring-[var(--color-ivory)]" />
                ))}
              </span>
            ) : (
              <span className="flex items-center gap-0.5 text-sage"><CheckCheck className="h-3.5 w-3.5" /> Seen</span>
            )
          ) : mine && !sending ? (
            <Check className="h-3 w-3" />
          ) : null}
        </span>
      </div>
    </div>
  );
}

function MenuItem({ icon, label, onClick, danger = false }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13px] transition-colors hover:bg-mist/70 ${danger ? "text-danger" : "text-ink"}`}>
      {icon} {label}
    </button>
  );
}

function MorePicker({ onPick, alignRight }: { onPick: (emoji: string) => void; alignRight: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" className="grid h-9 w-9 place-items-center rounded-full text-ink-faint hover:bg-mist" aria-label="More emoji" onClick={() => setOpen((value) => !value)}>
        <Plus className="h-4 w-4" />
      </button>
      {open ? (
        <div className={`absolute bottom-full z-20 mb-2 ${alignRight ? "right-0" : "left-0"}`}>
          <EmojiPicker onPick={onPick} height={340} width={300} />
        </div>
      ) : null}
    </div>
  );
}

function PollCard({ message, me, people, actions }: { message: ChatMessage; me: string; people: Map<string, ChatPerson>; actions: MessageActions }) {
  const poll = message.poll!;
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const voters = new Set(poll.options.flatMap((option) => option.voterIds));
  const total = voters.size;
  const max = Math.max(1, ...poll.options.map((option) => option.voterIds.length));

  return (
    <div className="w-[300px] max-w-full rounded-[22px] border border-line bg-white p-4 text-ink shadow-soft">
      <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-ink-faint">
        <BarChart3 className="h-3.5 w-3.5" /> Poll{poll.multiple ? " · multiple answers" : ""}
        {poll.closed ? <span className="ml-auto rounded-full bg-mist px-2 py-0.5 normal-case tracking-normal text-sage-dark">Closed</span> : null}
      </p>
      <p className="mt-2 text-[14.5px] font-semibold leading-snug">{poll.question}</p>
      <div className="mt-3 space-y-2">
        {poll.options.map((option) => {
          const voted = option.voterIds.includes(me);
          const share = total ? Math.round((option.voterIds.length / total) * 100) : 0;
          const leading = option.voterIds.length === max && option.voterIds.length > 0;
          return (
            <button
              key={option.id}
              type="button"
              disabled={poll.closed}
              onClick={() => actions.onVote(message, option.id)}
              className={`relative w-full overflow-hidden rounded-2xl border px-3 py-2.5 text-left transition-colors disabled:cursor-default ${voted ? "border-sage" : "border-line hover:border-moss"}`}
              title={option.voterIds.map((id) => (id === me ? "You" : people.get(id)?.username ?? "Someone")).join(", ")}
            >
              <span className={`absolute inset-y-0 left-0 transition-all ${leading ? "bg-sage/20" : "bg-mist/70"}`} style={{ width: `${share}%` }} />
              <span className="relative flex items-center gap-2 text-[13px]">
                <span className={`grid h-4 w-4 shrink-0 place-items-center ${poll.multiple ? "rounded-[5px]" : "rounded-full"} border ${voted ? "border-sage bg-sage text-[#ffffff]" : "border-moss"}`}>
                  {voted ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
                </span>
                <span className="min-w-0 flex-1 truncate">{option.text}</span>
                {option.voterIds.length ? (
                  <span className="flex -space-x-1.5">
                    {option.voterIds.slice(0, 3).map((id) => {
                      const person = people.get(id);
                      return <Avatar key={id} src={person?.avatarUrl} name={person?.username ?? "?"} size="sm" className="!h-5 !w-5 !text-[8px] ring-2 ring-white" />;
                    })}
                  </span>
                ) : null}
                <span className="text-[11.5px] font-medium text-ink-soft">{option.voterIds.length}</span>
              </span>
            </button>
          );
        })}
      </div>
      {!poll.closed && poll.options.length < 10 ? (
        adding ? (
          <form
            className="mt-2 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (text.trim()) actions.onAddOption(message, text.trim());
              setText("");
              setAdding(false);
            }}
          >
            <input className="field !h-9 !py-1.5 !text-[13px]" autoFocus maxLength={120} placeholder="New option" value={text} onChange={(event) => setText(event.target.value)} />
            <button type="submit" className="btn btn-primary btn-sm !py-1.5">Add</button>
          </form>
        ) : (
          <button type="button" className="mt-2 flex items-center gap-1 text-[12px] font-medium text-sage-dark" onClick={() => setAdding(true)}>
            <Plus className="h-3.5 w-3.5" /> Add an option
          </button>
        )
      ) : null}
      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-ink-faint">
        <span>
          {total} {total === 1 ? "person" : "people"} voted
        </span>
        {total ? (
          <button type="button" className="font-medium text-sage-dark underline-offset-2 hover:underline" onClick={() => actions.onShowPeople(message, "votes")}>
            See votes
          </button>
        ) : null}
      </div>
    </div>
  );
}

function FileShareCard({ message }: { message: ChatMessage }) {
  const share = message.share!;
  const file = share.data.file;
  const sheet = file?.kind === "sheet";
  return (
    <div className="w-[300px] max-w-full overflow-hidden rounded-[22px] border border-line bg-white text-ink shadow-soft">
      <div className="flex items-center gap-3 p-4">
        <span className="kind-icon h-10 w-10" data-kind={sheet ? "sheet" : "doc"} aria-hidden>
          {sheet ? <FileSpreadsheet className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-ink-faint">{sheet ? "Sheet" : "Doc"} · {file?.access === "edit" ? "can edit" : "can view"}</p>
          <p className="mt-0.5 line-clamp-2 text-[14.5px] font-semibold leading-snug">{share.data.title || "Untitled"}</p>
        </div>
      </div>
      <div className="flex justify-end border-t border-line px-4 py-2.5">
        {file ? (
          <Link href={`/app/files/${file.id}`} className="btn btn-primary btn-sm !px-3 !py-1.5 !text-[12px]">
            Open
          </Link>
        ) : (
          <span className="text-[12px] text-ink-faint">No longer available</span>
        )}
      </div>
    </div>
  );
}

function ShareCard({ message, me, actions }: { message: ChatMessage; me: string; actions: MessageActions }) {
  const share = message.share!;
  if (share.kind === "file") return <FileShareCard message={message} />;
  const meta = SHARE_META[share.kind];
  const Icon = meta.icon;
  const saved = share.savedBy.includes(me);
  const data = share.data;

  return (
    <div className="w-[300px] max-w-full overflow-hidden rounded-[22px] border border-line bg-white text-ink shadow-soft">
      {share.kind === "note" ? (
        <div className="note-paper p-4" data-color={data.color ?? "lemon"}>
          <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.1em] opacity-70"><Icon className="h-3.5 w-3.5" /> Note</p>
          {data.title ? <p className="mt-2 text-[14.5px] font-semibold">{data.title}</p> : null}
          {data.body ? <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed opacity-85 line-clamp-6">{data.body}</p> : null}
        </div>
      ) : (
        <div className="p-4" style={share.kind === "event" ? { borderTop: `4px solid ${eventSwatch(data.color ?? "sage")}` } : undefined}>
          <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-ink-faint">
            <Icon className="h-3.5 w-3.5" /> {meta.label}
            {share.kind === "todo" && data.important ? <Star className="ml-auto h-3.5 w-3.5 fill-[#f59e0b] text-[#f59e0b]" /> : null}
          </p>
          <p className="mt-2 text-[14.5px] font-semibold leading-snug">{data.title}</p>
          {share.kind === "event" && data.start ? (
            <p className="mt-1 text-[12.5px] text-ink-soft">
              {formatWhen(data.start, data.allDay)}
              {!data.allDay && data.end ? ` – ${formatTime(data.end)}` : ""}
            </p>
          ) : null}
          {share.kind === "event" && data.location ? (
            <p className="mt-1 flex items-center gap-1 text-[12px] text-ink-faint"><MapPin className="h-3 w-3" /> {data.location}</p>
          ) : null}
          {share.kind === "todo" ? <p className="mt-1 text-[12.5px] text-ink-soft">{data.dueAt ? `Due ${formatWhen(data.dueAt)}` : "No due date"}</p> : null}
          {data.notes ? <p className="mt-2 line-clamp-3 text-[12.5px] text-ink-faint">{data.notes}</p> : null}
        </div>
      )}
      <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5">
        <span className="text-[11px] text-ink-faint">
          {share.savedBy.length} saved
        </span>
        {saved ? (
          <Link href={meta.href} className="flex items-center gap-1 text-[12px] font-medium text-sage-dark">
            <Check className="h-3.5 w-3.5" /> In your {meta.where}
          </Link>
        ) : (
          <button type="button" className="btn btn-primary btn-sm !px-3 !py-1.5 !text-[12px]" onClick={() => actions.onSaveShare(message)}>
            <Plus className="h-3.5 w-3.5" /> Add to my {meta.where}
          </button>
        )}
      </div>
    </div>
  );
}

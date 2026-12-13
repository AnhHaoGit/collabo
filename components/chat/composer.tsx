"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { BarChart3, CalendarDays, CornerUpLeft, FileText, ListTodo, Loader2, Paperclip, Pencil, Plus, SendHorizontal, ShieldCheck, Smile, StickyNote, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { EmojiPicker } from "@/components/chat/rich-text";
import { checkFile, uploadAttachment } from "@/components/chat/chat-utils";
import { CHAT_LIMITS, formatBytes, previewText, type Attachment, type ChatMessage, type ChatPerson, type ShareKind } from "@/lib/chat-types";

/** An email, a phone number or Zalo. Long amounts of money don't start with 0 or +. */
const hasContact = (text: string) => /[\w.+-]+@[\w-]+\.[a-z]{2,}|\bzalo\b|(?<![\d.,])(?:\+\d{1,3}|0)(?:[\s.-]?\d){8,11}(?!\d)/i.test(text);

type Pending = { key: string; file: File; preview: string; status: "uploading" | "done" | "error"; attachment?: Attachment };

export type ComposerSend = { text: string; attachments: Attachment[]; replyToId: string | null };

export function Composer({
  members,
  me,
  isGroup,
  replyTo,
  editing,
  onCancelReply,
  onCancelEdit,
  onSend,
  onEdit,
  onTyping,
  onPoll,
  onQuick,
  onCollaboFile,
  dropFiles,
  onDropHandled,
  people,
}: {
  members: ChatPerson[];
  me: string;
  isGroup: boolean;
  replyTo: ChatMessage | null;
  editing: ChatMessage | null;
  onCancelReply: () => void;
  onCancelEdit: () => void;
  onSend: (payload: ComposerSend) => Promise<boolean>;
  onEdit: (message: ChatMessage, text: string) => Promise<boolean>;
  onTyping: () => void;
  onPoll: () => void;
  onQuick: (kind: ShareKind) => void;
  onCollaboFile: () => void;
  dropFiles: File[] | null;
  onDropHandled: () => void;
  people: Map<string, ChatPerson>;
}) {
  const [text, setText] = useState("");
  const [pending, setPending] = useState<Pending[]>([]);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [plusOpen, setPlusOpen] = useState(false);
  const [mention, setMention] = useState<{ query: string; start: number } | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [sending, setSending] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const lastTyping = useRef(0);

  /* Start editing: load the old text. */
  useEffect(() => {
    if (!editing) return;
    async function run() {
      setText(editing?.text ?? "");
      requestAnimationFrame(() => area.current?.focus());
    }
    void run();
  }, [editing]);

  useEffect(() => {
    if (replyTo) area.current?.focus();
  }, [replyTo]);

  /* Files dropped on the thread. */
  useEffect(() => {
    if (!dropFiles?.length) return;
    const files = dropFiles;
    onDropHandled();
    async function run() {
      addFiles(files);
    }
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dropFiles]);

  /* Grow with the text, up to about 8 lines. */
  useEffect(() => {
    const element = area.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 200)}px`;
  }, [text]);

  useEffect(
    () => () => {
      pending.forEach((item) => item.preview && URL.revokeObjectURL(item.preview));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  function addFiles(files: File[]) {
    const room = CHAT_LIMITS.attachments - pending.length;
    if (room <= 0) {
      toast.info(`You can send ${CHAT_LIMITS.attachments} files at a time.`);
      return;
    }
    const accepted: Pending[] = [];
    for (const file of files.slice(0, room)) {
      const problem = checkFile(file);
      if (problem) {
        toast.error(problem);
        continue;
      }
      accepted.push({
        key: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
        file,
        preview: file.type.startsWith("image/") || file.type.startsWith("video/") ? URL.createObjectURL(file) : "",
        status: "uploading",
      });
    }
    if (files.length > room) toast.info(`Only the first ${room} files were added.`);
    if (!accepted.length) return;
    setPending((list) => [...list, ...accepted]);
    accepted.forEach(async (item) => {
      try {
        const attachment = await uploadAttachment(item.file);
        setPending((list) => list.map((entry) => (entry.key === item.key ? { ...entry, status: "done", attachment } : entry)));
      } catch (error) {
        toast.error(error instanceof Error ? error.message : `Could not upload ${item.file.name}.`);
        setPending((list) => list.map((entry) => (entry.key === item.key ? { ...entry, status: "error" } : entry)));
      }
    });
  }

  function removePending(key: string) {
    setPending((list) => {
      const item = list.find((entry) => entry.key === key);
      if (item?.preview) URL.revokeObjectURL(item.preview);
      return list.filter((entry) => entry.key !== key);
    });
  }

  const candidates = mention
    ? [
        ...(isGroup && "all".startsWith(mention.query.toLowerCase()) ? [{ id: "all", username: "all", avatarUrl: "", headline: "Everyone in the chat", online: false, lastSeenAt: null } as ChatPerson] : []),
        ...members.filter((person) => person.id !== me && person.username.toLowerCase().includes(mention.query.toLowerCase())),
      ].slice(0, 6)
    : [];

  function updateMention(value: string, caret: number) {
    const before = value.slice(0, caret);
    const match = /(^|\s)@([\p{L}\p{N}._-]*)$/u.exec(before);
    if (match) {
      setMention({ query: match[2], start: caret - match[2].length - 1 });
      setMentionIndex(0);
    } else {
      setMention(null);
    }
  }

  function pickMention(person: ChatPerson) {
    if (!mention) return;
    const caret = area.current?.selectionStart ?? text.length;
    const next = `${text.slice(0, mention.start)}@${person.username} ${text.slice(caret)}`;
    setText(next);
    setMention(null);
    const position = mention.start + person.username.length + 2;
    requestAnimationFrame(() => {
      area.current?.focus();
      area.current?.setSelectionRange(position, position);
    });
  }

  function insertEmoji(emoji: string) {
    const element = area.current;
    const start = element?.selectionStart ?? text.length;
    const end = element?.selectionEnd ?? text.length;
    const next = text.slice(0, start) + emoji + text.slice(end);
    setText(next);
    requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }

  async function submit() {
    if (sending) return;
    if (editing) {
      setSending(true);
      const ok = await onEdit(editing, text);
      setSending(false);
      if (ok) {
        setText("");
        onCancelEdit();
      }
      return;
    }
    if (pending.some((item) => item.status === "uploading")) {
      toast.info("Wait for the files to finish uploading.");
      return;
    }
    const attachments = pending.filter((item) => item.status === "done" && item.attachment).map((item) => item.attachment as Attachment);
    if (!text.trim() && !attachments.length) return;
    setSending(true);
    const ok = await onSend({ text, attachments, replyToId: replyTo?.id ?? null });
    setSending(false);
    if (ok) {
      setText("");
      pending.forEach((item) => item.preview && URL.revokeObjectURL(item.preview));
      setPending([]);
      setEmojiOpen(false);
    }
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (mention && candidates.length) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setMentionIndex((index) => (index + 1) % candidates.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setMentionIndex((index) => (index - 1 + candidates.length) % candidates.length);
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        pickMention(candidates[mentionIndex]);
        return;
      }
      if (event.key === "Escape") {
        setMention(null);
        return;
      }
    }
    if (event.key === "Escape") {
      if (editing) {
        setText("");
        onCancelEdit();
      } else if (replyTo) onCancelReply();
    }
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    }
  }

  const uploading = pending.some((item) => item.status === "uploading");
  const canSend = !sending && !uploading && (text.trim().length > 0 || pending.some((item) => item.status === "done") || Boolean(editing));

  return (
    <div className="relative border-t border-line bg-white/80 px-3 pb-3 pt-2 backdrop-blur sm:px-4">
      {replyTo || editing ? (
        <div className="mb-2 flex items-center gap-2 rounded-2xl bg-cream px-3 py-2 text-[12px]">
          {editing ? <Pencil className="h-3.5 w-3.5 shrink-0 text-sage" /> : <CornerUpLeft className="h-3.5 w-3.5 shrink-0 text-sage" />}
          <span className="min-w-0 flex-1 truncate text-ink-soft">
            {editing ? (
              <>Editing message</>
            ) : (
              <>
                Replying to <strong className="font-medium text-ink">{replyTo!.senderId === me ? "yourself" : people.get(replyTo!.senderId)?.username ?? "message"}</strong>: {previewText(replyTo!)}
              </>
            )}
          </span>
          <button
            type="button"
            aria-label="Cancel"
            className="grid h-6 w-6 place-items-center rounded-full text-ink-faint hover:bg-mist"
            onClick={() => {
              if (editing) {
                setText("");
                onCancelEdit();
              } else onCancelReply();
            }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {pending.length ? (
        <div className="chat-scroll mb-2 flex gap-2 overflow-x-auto pb-1">
          {pending.map((item) => (
            <div key={item.key} className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-line bg-cream">
              {item.file.type.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.preview} alt={item.file.name} className="h-full w-full object-cover" />
              ) : item.file.type.startsWith("video/") ? (
                <video src={item.preview} className="h-full w-full object-cover" muted />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-0.5 px-1 text-center">
                  <FileText className="h-5 w-5 text-sage-dark" />
                  <span className="w-full truncate text-[9px] text-ink-soft">{item.file.name}</span>
                  <span className="text-[8.5px] text-ink-faint">{formatBytes(item.file.size)}</span>
                </div>
              )}
              {item.status === "uploading" ? (
                <div className="absolute inset-0 grid place-items-center bg-black/35"><Loader2 className="h-5 w-5 animate-spin text-[#ffffff]" /></div>
              ) : null}
              {item.status === "error" ? <div className="absolute inset-0 grid place-items-center bg-danger/60 text-[10px] font-semibold text-[#ffffff]">Failed</div> : null}
              <button type="button" aria-label={`Remove ${item.file.name}`} onClick={() => removePending(item.key)} className="absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-black/55 text-[#ffffff]">
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {mention && candidates.length ? (
        <div className="absolute bottom-full left-3 right-3 mb-2 overflow-hidden rounded-2xl border border-line bg-white py-1 shadow-lift sm:left-4 sm:right-auto sm:w-72">
          <p className="px-3 pb-1 pt-1.5 text-[10.5px] font-medium uppercase tracking-[0.1em] text-ink-faint">Mention</p>
          {candidates.map((person, index) => (
            <button
              key={person.id}
              type="button"
              onMouseDown={(event) => {
                event.preventDefault();
                pickMention(person);
              }}
              className={`flex w-full items-center gap-2.5 px-3 py-2 text-left ${index === mentionIndex ? "bg-mist" : "hover:bg-mist/60"}`}
            >
              {person.id === "all" ? (
                <span className="grid h-7 w-7 place-items-center rounded-full bg-sage text-[11px] font-semibold text-[#ffffff]">@</span>
              ) : (
                <Avatar src={person.avatarUrl} name={person.username} size="sm" className="!h-7 !w-7" />
              )}
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium text-ink">@{person.username}</span>
                {person.headline ? <span className="block truncate text-[11px] text-ink-faint">{person.headline}</span> : null}
              </span>
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex items-end gap-1.5">
        <div className="relative">
          <button
            type="button"
            className={`grid h-10 w-10 place-items-center rounded-full transition-colors ${plusOpen ? "bg-sage text-[#ffffff]" : "text-sage-dark hover:bg-mist"}`}
            aria-label="Send a Collabo file, poll, event, to-do or note"
            aria-expanded={plusOpen}
            disabled={Boolean(editing)}
            onClick={() => {
              setPlusOpen((value) => !value);
              setEmojiOpen(false);
            }}
          >
            <Plus className={`h-5 w-5 transition-transform ${plusOpen ? "rotate-45" : ""}`} />
          </button>
          {plusOpen ? (
            <div className="absolute bottom-full left-0 z-20 mb-2 w-56 overflow-hidden rounded-2xl border border-line bg-white py-1.5 shadow-lift">
              {[
                { label: "Collabo file", hint: "Send a doc or sheet", icon: FileText, onClick: onCollaboFile },
                { label: "Poll", hint: "Let the chat vote", icon: BarChart3, onClick: onPoll },
                { label: "Event", hint: "Add to calendars", icon: CalendarDays, onClick: () => onQuick("event") },
                { label: "To-do", hint: "A task with a deadline", icon: ListTodo, onClick: () => onQuick("todo") },
                { label: "Note", hint: "A sticky note", icon: StickyNote, onClick: () => onQuick("note") },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setPlusOpen(false);
                    item.onClick();
                  }}
                  className="flex w-full items-center gap-3 px-3.5 py-2 text-left hover:bg-mist/70"
                >
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-mist text-sage-dark"><item.icon className="h-4 w-4" /></span>
                  <span>
                    <span className="block text-[13px] font-medium text-ink">{item.label}</span>
                    <span className="block text-[11px] text-ink-faint">{item.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-full text-sage-dark transition-colors hover:bg-mist disabled:opacity-40"
          aria-label="Attach photos, videos or files"
          disabled={Boolean(editing)}
          onClick={() => fileInput.current?.click()}
        >
          <Paperclip className="h-5 w-5" />
        </button>
        <input
          ref={fileInput}
          type="file"
          multiple
          hidden
          onChange={(event) => {
            addFiles(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />

        <div className="relative flex min-w-0 flex-1 items-end rounded-[22px] border border-line bg-cream px-3.5 transition-colors focus-within:border-moss">
          <textarea
            ref={area}
            rows={1}
            value={text}
            maxLength={CHAT_LIMITS.text}
            placeholder={editing ? "Edit your message" : isGroup ? "Message the group" : "Write a message"}
            aria-label="Message"
            className="chat-scroll max-h-[200px] min-h-[42px] flex-1 resize-none bg-transparent py-[11px] text-[14px] leading-snug text-ink outline-none placeholder:text-ink-faint"
            onChange={(event) => {
              setText(event.target.value);
              updateMention(event.target.value, event.target.selectionStart);
              const now = Date.now();
              if (now - lastTyping.current > 2500 && event.target.value.trim()) {
                lastTyping.current = now;
                onTyping();
              }
            }}
            onKeyDown={onKeyDown}
            onClick={(event) => updateMention(text, event.currentTarget.selectionStart)}
            onPaste={(event) => {
              const files = Array.from(event.clipboardData.files);
              if (files.length && !editing) {
                event.preventDefault();
                addFiles(files);
              }
            }}
          />
          <button
            type="button"
            className={`mb-1.5 grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors ${emojiOpen ? "text-sage" : "text-ink-faint hover:text-sage-dark"}`}
            aria-label="Emoji"
            onClick={() => {
              setEmojiOpen((value) => !value);
              setPlusOpen(false);
            }}
          >
            <Smile className="h-5 w-5" />
          </button>
          {emojiOpen ? (
            <div className="absolute bottom-full right-0 z-20 mb-2">
              <EmojiPicker onPick={insertEmoji} />
            </div>
          ) : null}
        </div>

        <button
          type="button"
          onClick={submit}
          disabled={!canSend}
          aria-label={editing ? "Save edit" : "Send"}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sage text-[#ffffff] shadow-soft transition-all hover:bg-sage-deep disabled:opacity-40"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <SendHorizontal className="h-4 w-4" />}
        </button>
      </div>
      {hasContact(text) ? (
        <p role="status" className="mt-2 flex items-start gap-2 rounded-2xl bg-mist px-3.5 py-2.5 text-[12px] leading-relaxed text-ink">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage-dark" /> Sharing contact details? You can still send this. When you pay with Collabo, the money is held until the work is approved. Outside Collabo nobody holds it for you.
        </p>
      ) : null}
      <p className="mt-1.5 hidden text-[10.5px] text-ink-faint sm:block">
        Enter to send · Shift + Enter for a new line{isGroup ? " · @ to mention" : ""} · Photos 8 MB, videos 60 MB, files 20 MB
      </p>
    </div>
  );
}

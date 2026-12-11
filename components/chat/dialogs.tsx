"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { BarChart3, CalendarDays, Check, FileText, ListTodo, MessageSquarePlus, Plus, Search, StickyNote, Users, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Modal } from "@/components/campaigns/controls";
import { EventFields, draftForDay, draftToPayload, type EventDraft } from "@/components/planner/event-form";
import { NoteFields, emptyNote, type NoteDraft } from "@/components/planner/notes-page";
import { ReminderField, api, errorText } from "@/components/planner/shared";
import { TodoFields, emptyTodo, todoPayload, type TodoDraft } from "@/components/planner/todo-form";
import { CHAT_LIMITS, type ChatMessage, type ChatPerson, type ShareKind, type SharedItem } from "@/lib/chat-types";
import { AppleEmoji } from "@/components/chat/rich-text";
import { NO_REMINDER, type Reminder } from "@/lib/planner-types";
import { ROLE_META } from "@/lib/validation";

/* ------------------------------------------------------------------ */
/* People picker                                                       */
/* ------------------------------------------------------------------ */

function usePeople(query: string, open: boolean) {
  const [people, setPeople] = useState<ChatPerson[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await api<{ items: ChatPerson[] }>(`/api/chats/people?q=${encodeURIComponent(query)}`);
        if (active) setPeople(data.items);
      } catch (error) {
        if (active) toast.error(errorText(error, "Could not load people."));
      }
      if (active) setLoading(false);
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, open]);
  return { people, loading };
}

function PersonRow({ person, selected, onClick, multi }: { person: ChatPerson; selected?: boolean; onClick: () => void; multi?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors ${selected ? "bg-mist" : "hover:bg-mist/60"}`}
    >
      <span className="relative">
        <Avatar src={person.avatarUrl} name={person.username} size="sm" />
        {person.online ? <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-success ring-2 ring-[var(--color-white)]" /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-medium text-ink">{person.username}</span>
        <span className="block truncate text-[11.5px] text-ink-faint">
          {person.role ? ROLE_META[person.role].label : "Member"}
          {person.headline ? ` · ${person.headline}` : ""}
        </span>
      </span>
      {multi ? (
        <span className={`grid h-5 w-5 place-items-center rounded-full border ${selected ? "border-sage bg-sage text-[#ffffff]" : "border-moss"}`}>
          {selected ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
        </span>
      ) : null}
    </button>
  );
}

/** New direct chat or new group. */
export function NewChatModal({
  open,
  onClose,
  onOpenChat,
}: {
  open: boolean;
  onClose: () => void;
  onOpenChat: (id: string) => void;
}) {
  const [mode, setMode] = useState<"direct" | "group">("direct");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<ChatPerson[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const { people, loading } = usePeople(query, open);

  function reset() {
    setMode("direct");
    setQuery("");
    setSelected([]);
    setName("");
  }

  async function openDirect(person: ChatPerson) {
    setBusy(true);
    try {
      const data = await api<{ id: string }>("/api/chats/direct", { method: "POST", json: { userId: person.id } });
      reset();
      onOpenChat(data.id);
    } catch (error) {
      toast.error(errorText(error, "Could not open the chat."));
    }
    setBusy(false);
  }

  async function createGroup() {
    if (selected.length < 2) {
      toast.info("Pick at least two people for a group.");
      return;
    }
    setBusy(true);
    try {
      const data = await api<{ id: string }>("/api/chats", { method: "POST", json: { name, memberIds: selected.map((person) => person.id) } });
      toast.success("Group created.");
      reset();
      onOpenChat(data.id);
    } catch (error) {
      toast.error(errorText(error, "Could not create the group."));
    }
    setBusy(false);
  }

  const toggle = (person: ChatPerson) =>
    setSelected((list) => (list.some((item) => item.id === person.id) ? list.filter((item) => item.id !== person.id) : [...list, person]));

  return (
    <Modal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title={mode === "direct" ? "New message" : "New group"}
      description="Message creators, brand and agency people. Company pages can't be messaged — reach their team instead."
      icon={<MessageSquarePlus className="h-[18px] w-[18px]" />}
      footer={
        mode === "group" ? (
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMode("direct")}>Back</button>
            <button type="button" className="btn btn-primary btn-sm" disabled={busy || selected.length < 2} onClick={createGroup}>
              <Users className="h-4 w-4" /> Create group ({selected.length + 1})
            </button>
          </>
        ) : null
      }
    >
      <div className="space-y-4">
        <div className="seg-group">
          <button type="button" className="seg" data-active={mode === "direct"} onClick={() => setMode("direct")}>Direct message</button>
          <button type="button" className="seg" data-active={mode === "group"} onClick={() => setMode("group")}>Group chat</button>
        </div>

        {mode === "group" ? (
          <div>
            <label className="field-label" htmlFor="group-name">Group name <span className="field-optional">optional</span></label>
            <input id="group-name" className="field" maxLength={CHAT_LIMITS.groupName} placeholder="Glow Summer 2027 · team" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
        ) : null}

        {mode === "group" && selected.length ? (
          <div className="flex flex-wrap gap-1.5">
            {selected.map((person) => (
              <button key={person.id} type="button" className="chip gap-1.5" data-active="true" onClick={() => toggle(person)}>
                {person.username} <X className="h-3 w-3" />
              </button>
            ))}
          </div>
        ) : null}

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input className="field !pl-10" autoFocus placeholder="Search by name or headline" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>

        <div className="chat-scroll -mx-2 max-h-[46vh] overflow-y-auto px-2">
          {loading && !people.length ? <p className="py-6 text-center text-[12.5px] text-ink-faint">Searching…</p> : null}
          {!loading && !people.length ? <p className="py-6 text-center text-[12.5px] text-ink-faint">No one matches that search.</p> : null}
          {people.map((person) => (
            <PersonRow
              key={person.id}
              person={person}
              multi={mode === "group"}
              selected={selected.some((item) => item.id === person.id)}
              onClick={() => (mode === "group" ? toggle(person) : !busy && openDirect(person))}
            />
          ))}
        </div>
      </div>
    </Modal>
  );
}

/** Add people to an existing group. */
export function AddMembersModal({
  open,
  onClose,
  existing,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  existing: string[];
  onAdd: (ids: string[]) => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const { people } = usePeople(query, open);
  const candidates = people.filter((person) => !existing.includes(person.id));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add people"
      icon={<Users className="h-[18px] w-[18px]" />}
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busy || !selected.length}
            onClick={async () => {
              setBusy(true);
              await onAdd(selected);
              setBusy(false);
              setSelected([]);
            }}
          >
            Add {selected.length || ""}
          </button>
        </>
      }
    >
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
        <input className="field !pl-10" autoFocus placeholder="Search people" value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      <div className="chat-scroll -mx-2 max-h-[46vh] overflow-y-auto px-2">
        {candidates.map((person) => (
          <PersonRow
            key={person.id}
            person={person}
            multi
            selected={selected.includes(person.id)}
            onClick={() => setSelected((list) => (list.includes(person.id) ? list.filter((id) => id !== person.id) : [...list, person.id]))}
          />
        ))}
        {!candidates.length ? <p className="py-6 text-center text-[12.5px] text-ink-faint">No one else to add.</p> : null}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Poll                                                                */
/* ------------------------------------------------------------------ */

export function PollModal({ open, onClose, onSend }: { open: boolean; onClose: () => void; onSend: (poll: { question: string; options: string[]; multiple: boolean }) => Promise<boolean> }) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [multiple, setMultiple] = useState(false);
  const [busy, setBusy] = useState(false);

  async function send() {
    const clean = options.map((option) => option.trim()).filter(Boolean);
    if (!question.trim()) {
      toast.error("Ask a question first.");
      return;
    }
    if (new Set(clean.map((option) => option.toLowerCase())).size < 2) {
      toast.error("Add at least two different options.");
      return;
    }
    setBusy(true);
    const ok = await onSend({ question: question.trim(), options: clean, multiple });
    setBusy(false);
    if (ok) {
      setQuestion("");
      setOptions(["", ""]);
      setMultiple(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create a poll"
      description="Everyone in the chat can vote and add options."
      icon={<BarChart3 className="h-[18px] w-[18px]" />}
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={send}>{busy ? "Sending…" : "Send poll"}</button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="field-label" htmlFor="poll-question">Question</label>
          <input id="poll-question" className="field" autoFocus maxLength={CHAT_LIMITS.pollQuestion} placeholder="Which day works for the shoot?" value={question} onChange={(event) => setQuestion(event.target.value)} />
        </div>
        <div className="space-y-2">
          <span className="field-label">Options</span>
          {options.map((option, index) => (
            <div key={index} className="flex gap-2">
              <input
                className="field min-w-0 flex-1"
                maxLength={CHAT_LIMITS.pollOption}
                placeholder={`Option ${index + 1}`}
                value={option}
                onChange={(event) => setOptions((list) => list.map((item, i) => (i === index ? event.target.value : item)))}
              />
              {options.length > 2 ? (
                <button type="button" className="icon-button self-center" aria-label="Remove option" onClick={() => setOptions((list) => list.filter((_, i) => i !== index))}>
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          ))}
          {options.length < CHAT_LIMITS.pollOptions ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOptions((list) => [...list, ""])}>
              <Plus className="h-4 w-4" /> Add option
            </button>
          ) : null}
        </div>
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-line bg-cream/60 px-4 py-3">
          <span>
            <span className="block text-[13px] font-medium text-ink">Allow several answers</span>
            <span className="block text-[11.5px] text-ink-faint">People can pick more than one option.</span>
          </span>
          <input type="checkbox" className="h-4 w-4 accent-[var(--color-sage)]" checked={multiple} onChange={(event) => setMultiple(event.target.checked)} />
        </label>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Quick create: event, to-do, note                                    */
/* ------------------------------------------------------------------ */

export const SHARE_META: Record<ShareKind, { label: string; icon: typeof CalendarDays; where: string; href: string }> = {
  event: { label: "Event", icon: CalendarDays, where: "calendar", href: "/app/calendar" },
  todo: { label: "To-do", icon: ListTodo, where: "to-do list", href: "/app/todos" },
  note: { label: "Note", icon: StickyNote, where: "notes", href: "/app/notes" },
  file: { label: "File", icon: FileText, where: "files", href: "/app/files" },
};

export function QuickCreateModal({
  kind,
  onClose,
  onCreate,
}: {
  kind: ShareKind | null;
  onClose: () => void;
  onCreate: (kind: ShareKind, item: Record<string, unknown>) => Promise<boolean>;
}) {
  const [event, setEvent] = useState<EventDraft>(() => draftForDay(new Date()));
  const [todo, setTodo] = useState<TodoDraft>(() => emptyTodo());
  const [note, setNote] = useState<NoteDraft>(() => emptyNote());
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!kind || busy) return;
    let body: Record<string, unknown>;
    if (kind === "event") {
      const payload = draftToPayload(event);
      if (!payload.ok) return toast.error(payload.error);
      body = payload.body;
    } else if (kind === "todo") {
      const payload = todoPayload(todo);
      if (!payload.ok) return toast.error(payload.error);
      body = payload.body;
    } else {
      if (!note.title.trim() && !note.body.trim()) return toast.error("The note is empty.");
      body = { ...note };
    }
    setBusy(true);
    const ok = await onCreate(kind, body);
    setBusy(false);
    if (ok) {
      if (kind === "event") setEvent(draftForDay(new Date()));
      if (kind === "todo") setTodo(emptyTodo());
      if (kind === "note") setNote(emptyNote());
    }
  }

  const meta = kind ? SHARE_META[kind] : null;
  const Icon = meta?.icon ?? CalendarDays;

  return (
    <Modal
      open={Boolean(kind)}
      onClose={onClose}
      title={meta ? `New ${meta.label.toLowerCase()} in this chat` : ""}
      description={meta ? `Saved to your ${meta.where} and shared here. Others can add it to their own ${meta.where}.` : undefined}
      icon={<Icon className="h-[18px] w-[18px]" />}
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={submit}>{busy ? "Sharing…" : "Save & share"}</button>
        </>
      }
    >
      <form
        onSubmit={(formEvent) => {
          formEvent.preventDefault();
          void submit();
        }}
      >
        {kind === "event" ? <EventFields draft={event} onChange={setEvent} compact /> : null}
        {kind === "todo" ? <TodoFields draft={todo} onChange={setTodo} compact /> : null}
        {kind === "note" ? <NoteFields draft={note} onChange={setNote} minRows={5} /> : null}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  );
}

/** "Add to my calendar / to-dos / notes" with your own reminder choice. */
export function SaveShareModal({
  share,
  onClose,
  onSave,
}: {
  share: SharedItem | null;
  onClose: () => void;
  onSave: (reminder: Reminder | null) => Promise<void>;
}) {
  const [reminder, setReminder] = useState<Reminder>({ ...NO_REMINDER, offsetMinutes: share?.data.reminderMinutes ?? 15 });
  const [busy, setBusy] = useState(false);
  if (!share) return null;
  const meta = SHARE_META[share.kind];
  const canRemind = share.kind === "event" || (share.kind === "todo" && Boolean(share.data.dueAt));

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={`Add to my ${meta.where}`}
      description={`"${share.data.title || "Untitled"}" will be copied to your own ${meta.where}. Only you will see your copy.`}
      icon={<meta.icon className="h-[18px] w-[18px]" />}
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onSave(canRemind ? reminder : null);
              setBusy(false);
            }}
          >
            {busy ? "Saving…" : "Add"}
          </button>
        </>
      }
    >
      {canRemind ? <ReminderField value={reminder} onChange={setReminder} compact /> : <p className="text-[13px] text-ink-soft">No reminder needed.</p>}
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Who reacted / who voted                                             */
/* ------------------------------------------------------------------ */

export function PeopleModal({
  message,
  mode,
  people,
  me,
  onClose,
  onRemoveReaction,
}: {
  message: ChatMessage | null;
  mode: "reactions" | "votes";
  people: Map<string, ChatPerson>;
  me: string;
  onClose: () => void;
  onRemoveReaction: (message: ChatMessage, emoji: string) => void;
}) {
  const [tab, setTab] = useState("all");

  const nameOf = (id: string) => (id === me ? "You" : people.get(id)?.username ?? "Former member");
  const row = (id: string, trailing: React.ReactNode) => {
    const person = people.get(id);
    return (
      <li key={id} className="flex items-center gap-3 rounded-2xl px-2 py-2">
        <Avatar src={person?.avatarUrl} name={person?.username ?? "?"} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-medium text-ink">{nameOf(id)}</p>
          {person?.headline ? <p className="truncate text-[11.5px] text-ink-faint">{person.headline}</p> : null}
        </div>
        {trailing}
      </li>
    );
  };

  let body: React.ReactNode = null;

  if (message && mode === "reactions") {
    const reactions = message.reactions;
    const all = reactions.flatMap((reaction) => reaction.userIds.map((id) => ({ id, emoji: reaction.emoji })));
    const shown = tab === "all" ? all : all.filter((item) => item.emoji === tab);
    body = (
      <>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          <button type="button" className="chip shrink-0" data-active={tab === "all"} onClick={() => setTab("all")}>
            All {all.length}
          </button>
          {reactions.map((reaction) => (
            <button key={reaction.emoji} type="button" className="chip shrink-0 gap-1" data-active={tab === reaction.emoji} onClick={() => setTab(reaction.emoji)}>
              <AppleEmoji emoji={reaction.emoji} className="h-4 w-4" /> {reaction.userIds.length}
            </button>
          ))}
        </div>
        <ul className="chat-scroll -mx-2 mt-2 max-h-[50vh] overflow-y-auto">
          {shown.map((item) =>
            row(
              `${item.id}`,
              <span className="flex items-center gap-2">
                {item.id === me ? (
                  <button type="button" className="text-[11.5px] font-medium text-danger hover:underline" onClick={() => onRemoveReaction(message, item.emoji)}>
                    Remove
                  </button>
                ) : null}
                <AppleEmoji emoji={item.emoji} className="h-5 w-5" />
              </span>,
            ),
          )}
        </ul>
      </>
    );
  }

  if (message?.poll && mode === "votes") {
    const poll = message.poll;
    const total = new Set(poll.options.flatMap((option) => option.voterIds)).size;
    body = (
      <div className="chat-scroll -mx-2 max-h-[56vh] space-y-4 overflow-y-auto px-2">
        {poll.options.map((option) => (
          <section key={option.id}>
            <div className="flex items-baseline justify-between gap-3 border-b border-line pb-1.5">
              <p className="min-w-0 truncate text-[13px] font-semibold text-ink">{option.text}</p>
              <span className="shrink-0 text-[11.5px] text-ink-faint">
                {option.voterIds.length} vote{option.voterIds.length === 1 ? "" : "s"}
                {total ? ` · ${Math.round((option.voterIds.length / total) * 100)}%` : ""}
              </span>
            </div>
            {option.voterIds.length ? (
              <ul className="-mx-2 mt-1">{option.voterIds.map((id) => row(id, null))}</ul>
            ) : (
              <p className="py-2 text-[12px] text-ink-faint">No votes yet.</p>
            )}
          </section>
        ))}
      </div>
    );
  }

  return (
    <Modal
      open={Boolean(message)}
      onClose={() => {
        setTab("all");
        onClose();
      }}
      title={mode === "votes" ? message?.poll?.question ?? "Votes" : "Reactions"}
      description={mode === "votes" ? (message?.poll?.multiple ? "People could pick more than one answer." : "Who picked each answer.") : "Who reacted to this message."}
      icon={mode === "votes" ? <BarChart3 className="h-[18px] w-[18px]" /> : <Users className="h-[18px] w-[18px]" />}
      size="sm"
    >
      {body}
    </Modal>
  );
}

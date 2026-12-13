"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { Copy, Pencil, Pin, PinOff, Plus, Search, StickyNote, Trash2, X } from "lucide-react";
import { Modal } from "@/components/campaigns/controls";
import { PageHeader, PageShell } from "@/components/ui";
import { WorkspaceTabs } from "@/components/workspace-nav";
import { FromChatTag, SwatchPicker, api, errorText } from "@/components/planner/shared";
import { NOTE_COLORS, formatWhen, type NoteColor, type NoteItem } from "@/lib/planner-types";

export type NoteDraft = { title: string; body: string; color: NoteColor; pinned: boolean };

export function emptyNote(color: NoteColor = "lemon"): NoteDraft {
  return { title: "", body: "", color, pinned: false };
}

export function NoteSwatches({ value, onChange }: { value: NoteColor; onChange: (next: NoteColor) => void }) {
  return (
    <SwatchPicker
      label="Note colour"
      options={NOTE_COLORS}
      value={value}
      onChange={onChange}
      renderSwatch={(color) => <span className="note-paper h-6 w-6 rounded-full" data-color={color} />}
    />
  );
}

/** Title, body and colour. Used on the notes page and in the chat. */
export function NoteFields({
  draft,
  onChange,
  autoFocus = true,
  minRows = 8,
}: {
  draft: NoteDraft;
  onChange: (next: NoteDraft) => void;
  autoFocus?: boolean;
  minRows?: number;
}) {
  return (
    <div className="note-paper rounded-3xl p-4 transition-colors" data-color={draft.color}>
      <input
        className="w-full bg-transparent text-[1.05rem] font-semibold outline-none placeholder:text-current placeholder:opacity-45"
        placeholder="Title"
        maxLength={160}
        autoFocus={autoFocus}
        value={draft.title}
        onChange={(event) => onChange({ ...draft, title: event.target.value })}
      />
      <textarea
        className="mt-2 w-full resize-y bg-transparent text-[14px] leading-relaxed outline-none placeholder:text-current placeholder:opacity-45"
        placeholder="Write anything: ideas, rates, a shot list…"
        rows={minRows}
        maxLength={20000}
        value={draft.body}
        onChange={(event) => onChange({ ...draft, body: event.target.value })}
      />
      <div className="mt-3 border-t border-[var(--note-line)] pt-3">
        <NoteSwatches value={draft.color} onChange={(color) => onChange({ ...draft, color })} />
      </div>
    </div>
  );
}

type Editor = { mode: "create" | "edit"; id?: string; draft: NoteDraft } | null;

export function NotesPage() {
  const [items, setItems] = useState<NoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [colorFilter, setColorFilter] = useState<NoteColor | "all">("all");
  const [viewing, setViewing] = useState<NoteItem | null>(null);
  const [editor, setEditor] = useState<Editor>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<NoteItem | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quick, setQuick] = useState<NoteDraft>(emptyNote());
  const quickRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const data = await api<{ items: NoteItem[] }>("/api/notes");
        if (active) setItems(data.items);
      } catch (error) {
        if (active) toast.error(errorText(error, "Could not load your notes."));
      }
      if (active) setLoading(false);
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  function upsert(item: NoteItem) {
    setItems((list) => (list.some((note) => note.id === item.id) ? list.map((note) => (note.id === item.id ? item : note)) : [item, ...list]));
  }

  async function create(draft: NoteDraft) {
    const data = await api<{ item: NoteItem }>("/api/notes", { method: "POST", json: draft });
    upsert(data.item);
    return data.item;
  }

  async function saveQuick() {
    if (!quick.title.trim() && !quick.body.trim()) {
      setQuickOpen(false);
      return;
    }
    try {
      await create(quick);
      toast.success("Note saved.");
      setQuick(emptyNote(quick.color));
      setQuickOpen(false);
    } catch (error) {
      toast.error(errorText(error, "Could not save the note."));
    }
  }

  async function save() {
    if (!editor) return;
    if (!editor.draft.title.trim() && !editor.draft.body.trim()) {
      toast.error("The note is empty.");
      return;
    }
    setSaving(true);
    try {
      if (editor.mode === "create") {
        await create(editor.draft);
        toast.success("Note saved.");
      } else {
        const data = await api<{ item: NoteItem }>(`/api/notes/${editor.id}`, { method: "PATCH", json: editor.draft });
        upsert(data.item);
        toast.success("Note updated.");
      }
      setEditor(null);
    } catch (error) {
      toast.error(errorText(error, "Could not save the note."));
    }
    setSaving(false);
  }

  async function togglePin(note: NoteItem) {
    upsert({ ...note, pinned: !note.pinned });
    try {
      const data = await api<{ item: NoteItem }>(`/api/notes/${note.id}`, { method: "PATCH", json: { pinned: !note.pinned } });
      upsert(data.item);
      if (viewing?.id === note.id) setViewing(data.item);
      toast.success(note.pinned ? "Note unpinned." : "Note pinned to the top.");
    } catch (error) {
      upsert(note);
      toast.error(errorText(error, "Could not update the note."));
    }
  }

  async function duplicate(note: NoteItem) {
    try {
      await create({ title: note.title ? `${note.title} (copy)` : "", body: note.body, color: note.color, pinned: false });
      toast.success("Note duplicated.");
    } catch (error) {
      toast.error(errorText(error, "Could not duplicate the note."));
    }
  }

  async function remove(note: NoteItem) {
    try {
      await api(`/api/notes/${note.id}`, { method: "DELETE" });
      setItems((list) => list.filter((item) => item.id !== note.id));
      setConfirmDelete(null);
      setViewing(null);
      toast.success("Note deleted.");
    } catch (error) {
      toast.error(errorText(error, "Could not delete the note."));
    }
  }

  async function copyText(note: NoteItem) {
    try {
      await navigator.clipboard.writeText([note.title, note.body].filter(Boolean).join("\n\n"));
      toast.success("Copied to the clipboard.");
    } catch {
      toast.error("Could not copy the note.");
    }
  }

  const needle = query.trim().toLowerCase();
  const visible = items
    .filter((note) => colorFilter === "all" || note.color === colorFilter)
    .filter((note) => !needle || note.title.toLowerCase().includes(needle) || note.body.toLowerCase().includes(needle));
  const pinned = visible.filter((note) => note.pinned);
  const others = visible.filter((note) => !note.pinned);

  const grid = (list: NoteItem[]) => (
    <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 2xl:columns-4">
      {list.map((note) => (
        <article key={note.id} className="mb-4 break-inside-avoid">
          <div
            role="button"
            tabIndex={0}
            onClick={() => setViewing(note)}
            onKeyDown={(event) => {
              if (event.key === "Enter") setViewing(note);
            }}
            className="note-paper group relative cursor-pointer rounded-3xl p-5 shadow-soft outline-none transition-all hover:-translate-y-1 hover:shadow-lift focus-visible:ring-2 focus-visible:ring-sage"
            data-color={note.color}
          >
            <button
              type="button"
              aria-label={note.pinned ? "Unpin note" : "Pin note"}
              onClick={(event) => {
                event.stopPropagation();
                void togglePin(note);
              }}
              className={`absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full transition-opacity hover:bg-black/5 ${note.pinned ? "" : "opacity-0 group-hover:opacity-100 max-sm:opacity-60"}`}
            >
              {note.pinned ? <Pin className="h-4 w-4 fill-current" /> : <Pin className="h-4 w-4" />}
            </button>
            {note.title ? <h3 className="pr-8 text-[15px] font-semibold leading-snug">{note.title}</h3> : null}
            {note.body ? (
              <p className={`whitespace-pre-wrap text-[13.5px] leading-relaxed opacity-85 line-clamp-[10] ${note.title ? "mt-2" : "pr-8"}`}>{note.body}</p>
            ) : null}
            <div className="mt-4 flex items-center justify-between gap-2 text-[11px] opacity-60">
              <span>{formatWhen(note.updatedAt)}</span>
              {note.source ? <FromChatTag conversationId={note.source.conversationId} /> : null}
            </div>
          </div>
        </article>
      ))}
    </div>
  );

  return (
    <PageShell>
      <PageHeader eyebrow="Planner" title="Notes" description="Quick sticky notes only you can see. Pin the ones you need, colour them your way.">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditor({ mode: "create", draft: emptyNote() })}>
          <Plus className="h-4 w-4" /> New note
        </button>
      </PageHeader>
      <WorkspaceTabs />

      <div className="mx-auto mb-8 max-w-xl" ref={quickRef}>
        {quickOpen ? (
          <div className="shadow-lift rounded-3xl">
            <NoteFields draft={quick} onChange={setQuick} minRows={4} />
            <div className="mt-2 flex justify-end gap-2">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setQuickOpen(false); setQuick(emptyNote(quick.color)); }}>
                Discard
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={saveQuick}>Save note</button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setQuickOpen(true)} className="card flex w-full items-center gap-3 px-5 py-4 text-left text-[14px] text-ink-faint transition-colors hover:border-moss">
            <StickyNote className="h-5 w-5" /> Take a note…
          </button>
        )}
      </div>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="chip" data-active={colorFilter === "all"} onClick={() => setColorFilter("all")}>All colours</button>
          {NOTE_COLORS.map((color) => (
            <button
              key={color.value}
              type="button"
              aria-label={`Only ${color.label} notes`}
              title={color.label}
              onClick={() => setColorFilter(colorFilter === color.value ? "all" : color.value)}
              className={`note-paper h-7 w-7 rounded-full transition-transform ${colorFilter === color.value ? "ring-2 ring-sage ring-offset-2 ring-offset-[var(--color-ivory)]" : "hover:scale-110"}`}
              data-color={color.value}
            />
          ))}
        </div>
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input className="field !h-10 !pl-10 !py-2 !text-[13px]" placeholder="Search notes" value={query} onChange={(event) => setQuery(event.target.value)} />
          {query ? (
            <button type="button" aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-faint" onClick={() => setQuery("")}>
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </div>

      {loading ? (
        <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="mb-4 h-40 animate-pulse rounded-3xl bg-mist/50" />
          ))}
        </div>
      ) : visible.length ? (
        <div className="space-y-8">
          {pinned.length ? (
            <section>
              <p className="meta-label mb-3 flex items-center gap-1.5"><Pin className="h-3 w-3" /> Pinned</p>
              {grid(pinned)}
            </section>
          ) : null}
          {others.length ? (
            <section>
              {pinned.length ? <p className="meta-label mb-3">Others</p> : null}
              {grid(others)}
            </section>
          ) : null}
        </div>
      ) : (
        <div className="rounded-panel border border-dashed border-sand/70 bg-white/55 px-6 py-14 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-mist text-sage-dark"><StickyNote className="h-5 w-5" /></span>
          <p className="mt-4 text-[14px] font-semibold text-ink">{needle || colorFilter !== "all" ? "No notes match." : "No notes yet"}</p>
          <p className="mt-1 text-[12.5px] text-ink-faint">Jot down ideas, rates or a shot list. You can also save notes from a chat.</p>
        </div>
      )}

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        size="lg"
        title={viewing?.title || "Note"}
        description={viewing ? `Edited ${formatWhen(viewing.updatedAt)}` : undefined}
        icon={<StickyNote className="h-[18px] w-[18px]" />}
        footer={
          viewing ? (
            <>
              <button type="button" className="btn btn-secondary btn-sm mr-auto !text-danger" onClick={() => setConfirmDelete(viewing)}>
                <Trash2 className="h-4 w-4" /> Delete
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => togglePin(viewing)}>
                {viewing.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />} {viewing.pinned ? "Unpin" : "Pin"}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => copyText(viewing)}>
                <Copy className="h-4 w-4" /> Copy
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => duplicate(viewing)}>Duplicate</button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setEditor({ mode: "edit", id: viewing.id, draft: { title: viewing.title, body: viewing.body, color: viewing.color, pinned: viewing.pinned } });
                  setViewing(null);
                }}
              >
                <Pencil className="h-4 w-4" /> Edit
              </button>
            </>
          ) : null
        }
      >
        {viewing ? (
          <div className="note-paper rounded-3xl p-5" data-color={viewing.color}>
            <p className="whitespace-pre-wrap break-words text-[14.5px] leading-relaxed">{viewing.body || "No text."}</p>
            {viewing.source ? <div className="mt-4"><FromChatTag conversationId={viewing.source.conversationId} /></div> : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(editor)}
        onClose={() => setEditor(null)}
        size="lg"
        title={editor?.mode === "edit" ? "Edit note" : "New note"}
        icon={<StickyNote className="h-[18px] w-[18px]" />}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditor(null)}>Cancel</button>
            <button type="button" className="btn btn-primary btn-sm" disabled={saving} onClick={save}>
              {saving ? "Saving…" : "Save note"}
            </button>
          </>
        }
      >
        {editor ? <NoteFields draft={editor.draft} onChange={(draft) => setEditor({ ...editor, draft })} /> : null}
      </Modal>

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        size="sm"
        title="Delete this note?"
        description="The note will be removed for good. This can't be undone."
        icon={<Trash2 className="h-[18px] w-[18px]" />}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmDelete(null)}>Keep it</button>
            <button type="button" className="btn btn-primary btn-sm !bg-danger" onClick={() => confirmDelete && remove(confirmDelete)}>Delete</button>
          </>
        }
      />
    </PageShell>
  );
}

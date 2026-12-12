"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import { Pin, PinOff, Plus, StickyNote, Trash2, Upload } from "lucide-react";
import { Modal } from "@/components/campaigns/controls";
import { NoteFields, emptyNote, type NoteDraft } from "@/components/planner/notes-page";
import { api, errorText } from "@/components/planner/shared";
import { timeAgo } from "@/components/files/shared";
import type { SharedNote } from "@/lib/workspace-types";
import { EmptyBox, ListSkeleton, PersonLine, PostFromPlanner, SectionHead, useList, type TabProps } from "@/components/campaigns/workspace/shared";

type Editor = { id?: string; draft: NoteDraft; readOnly: boolean } | null;

export function NotesTab({ campaignId }: TabProps) {
  const url = `/api/campaigns/${campaignId}/workspace/notes`;
  const { items, setItems, reload } = useList<SharedNote>(url);
  const [editor, setEditor] = useState<Editor>(null);
  const [saving, setSaving] = useState(false);
  const [postOpen, setPostOpen] = useState(false);
  const [query, setQuery] = useState("");

  async function save() {
    if (!editor || editor.readOnly) return;
    setSaving(true);
    try {
      if (editor.id) {
        const data = await api<{ item: SharedNote }>(`${url}/${editor.id}`, { method: "PATCH", json: editor.draft });
        setItems((list) => (list ?? []).map((note) => (note.id === data.item.id ? data.item : note)));
      } else {
        const data = await api<{ item: SharedNote }>(url, { method: "POST", json: editor.draft });
        setItems((list) => [data.item, ...(list ?? [])]);
      }
      toast.success("Note saved for the team.");
      setEditor(null);
    } catch (err) {
      toast.error(errorText(err));
    }
    setSaving(false);
  }

  async function pin(note: SharedNote) {
    try {
      const data = await api<{ item: SharedNote }>(`${url}/${note.id}`, { method: "PATCH", json: { pinned: !note.pinned } });
      setItems((list) => (list ?? []).map((item) => (item.id === note.id ? data.item : item)));
    } catch (err) {
      toast.error(errorText(err));
    }
  }

  async function remove(note: SharedNote) {
    try {
      await api(`${url}/${note.id}`, { method: "DELETE" });
      setItems((list) => (list ?? []).filter((item) => item.id !== note.id));
      setEditor(null);
      toast.success("Note removed from the dashboard.");
    } catch (err) {
      toast.error(errorText(err));
    }
  }

  const q = query.trim().toLowerCase();
  const shown = (items ?? [])
    .filter((note) => !q || `${note.title} ${note.body}`.toLowerCase().includes(q))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  const current = editor?.id ? items?.find((note) => note.id === editor.id) : null;

  return (
    <section>
      <SectionHead title="Shared notes" hint="Briefs, talking points, shot lists. Everyone in the campaign can read them; the author and Campaign Leads can edit.">
        <input className="field !h-10 !w-48" placeholder="Search notes" value={query} onChange={(event) => setQuery(event.target.value)} />
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPostOpen(true)}><Upload className="h-3.5 w-3.5" /> From my notes</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditor({ draft: emptyNote(), readOnly: false })}><Plus className="h-3.5 w-3.5" /> New note</button>
      </SectionHead>

      <div className="mt-5">
        {items === null ? (
          <ListSkeleton />
        ) : shown.length ? (
          <div className="columns-1 gap-4 sm:columns-2 xl:columns-3">
            {shown.map((note) => (
              <article key={note.id} className="note-paper group mb-4 break-inside-avoid rounded-3xl p-4" data-color={note.color}>
                <button type="button" className="block w-full text-left" onClick={() => setEditor({ id: note.id, draft: { title: note.title, body: note.body, color: note.color, pinned: note.pinned }, readOnly: !note.canEdit })}>
                  {note.title ? <h3 className="text-[15px] font-semibold">{note.title}</h3> : null}
                  {note.body ? <p className="mt-1.5 line-clamp-[10] whitespace-pre-wrap text-[13px] leading-relaxed opacity-90">{note.body}</p> : null}
                </button>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--note-line)] pt-2.5">
                  <PersonLine person={note.author} extra={timeAgo(note.updatedAt)} />
                  {note.canEdit ? (
                    <button type="button" className="rounded-full p-1.5 opacity-70 hover:bg-black/5 hover:opacity-100" aria-label={note.pinned ? "Unpin" : "Pin"} onClick={() => pin(note)}>
                      {note.pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                    </button>
                  ) : note.pinned ? (
                    <Pin className="h-3.5 w-3.5 opacity-60" />
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyBox icon={<StickyNote className="h-5 w-5" />} title={q ? "No notes match" : "No shared notes yet"} text="Write the brief recap, meeting notes or a shot list so every side works from the same page." />
        )}
      </div>

      <Modal
        open={Boolean(editor)}
        onClose={() => setEditor(null)}
        title={editor?.id ? (editor.readOnly ? "Note" : "Edit note") : "New shared note"}
        description={current ? `By ${current.author?.username ?? "a former member"} · updated ${timeAgo(current.updatedAt)}` : "Everyone in the campaign will see it."}
        size="md"
        footer={
          editor?.readOnly ? (
            <button type="button" className="btn btn-secondary" onClick={() => setEditor(null)}>Close</button>
          ) : (
            <>
              {editor?.id ? (
                <button type="button" className="btn btn-secondary mr-auto !text-danger" onClick={() => current && remove(current)}>
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              ) : null}
              <button type="button" className="btn btn-secondary" onClick={() => setEditor(null)}>Cancel</button>
              <button type="button" className="btn btn-primary" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save"}</button>
            </>
          )
        }
      >
        {editor ? (
          editor.readOnly ? (
            <div className="note-paper rounded-3xl p-4" data-color={editor.draft.color}>
              {editor.draft.title ? <h3 className="text-[1.05rem] font-semibold">{editor.draft.title}</h3> : null}
              <p className="mt-2 whitespace-pre-wrap text-[14px] leading-relaxed">{editor.draft.body}</p>
            </div>
          ) : (
            <NoteFields draft={editor.draft} onChange={(draft) => setEditor({ ...editor, draft })} />
          )
        ) : null}
      </Modal>

      <PostFromPlanner open={postOpen} onClose={() => setPostOpen(false)} campaignId={campaignId} kind="notes" onPosted={reload} />
    </section>
  );
}

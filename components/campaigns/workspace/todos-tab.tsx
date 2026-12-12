"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import { CheckSquare, Circle, CircleCheck, Plus, Star, Trash2, Upload } from "lucide-react";
import { Modal } from "@/components/campaigns/controls";
import { TodoFields, draftFromTodo, emptyTodo, todoPayload, type TodoDraft } from "@/components/planner/todo-form";
import { api, errorText } from "@/components/planner/shared";
import { formatWhen } from "@/lib/planner-types";
import type { SharedTodo } from "@/lib/workspace-types";
import { EmptyBox, ListSkeleton, MemberSelect, PersonLine, PostFromPlanner, SectionHead, useList, type TabProps } from "@/components/campaigns/workspace/shared";

type Filter = "open" | "mine" | "overdue" | "done" | "all";
type Editor = { id?: string; draft: TodoDraft; assigneeId: string } | null;

const FILTERS: { id: Filter; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "mine", label: "Assigned to me" },
  { id: "overdue", label: "Overdue" },
  { id: "done", label: "Done" },
  { id: "all", label: "All" },
];

export function TodosTab({ campaignId, data }: TabProps) {
  const url = `/api/campaigns/${campaignId}/workspace/todos`;
  const { items, setItems, reload } = useList<SharedTodo>(url);
  const [filter, setFilter] = useState<Filter>("open");
  const [quick, setQuick] = useState("");
  const [quickAssignee, setQuickAssignee] = useState("");
  const [adding, setAdding] = useState(false);
  const [editor, setEditor] = useState<Editor>(null);
  const [saving, setSaving] = useState(false);
  const [postOpen, setPostOpen] = useState(false);
  const me = data.me.id;
  const [now] = useState(() => Date.now());

  function replace(item: SharedTodo) {
    setItems((list) => (list ?? []).map((todo) => (todo.id === item.id ? item : todo)));
  }

  async function addQuick(event: React.FormEvent) {
    event.preventDefault();
    if (!quick.trim()) return;
    setAdding(true);
    try {
      const result = await api<{ item: SharedTodo }>(url, { method: "POST", json: { title: quick.trim(), assigneeId: quickAssignee || null } });
      setItems((list) => [result.item, ...(list ?? [])]);
      setQuick("");
      toast.success(quickAssignee ? `Added and assigned to ${result.item.assignee?.username ?? "them"}.` : "To-do added.");
    } catch (err) {
      toast.error(errorText(err));
    }
    setAdding(false);
  }

  async function patch(todo: SharedTodo, body: Record<string, unknown>) {
    try {
      const result = await api<{ item: SharedTodo }>(`${url}/${todo.id}`, { method: "PATCH", json: body });
      replace(result.item);
    } catch (err) {
      toast.error(errorText(err));
    }
  }

  async function save() {
    if (!editor) return;
    const payload = todoPayload(editor.draft);
    if (!payload.ok) {
      toast.error(payload.error);
      return;
    }
    setSaving(true);
    try {
      const body = { ...payload.body, assigneeId: editor.assigneeId || null };
      if (editor.id) replace((await api<{ item: SharedTodo }>(`${url}/${editor.id}`, { method: "PATCH", json: body })).item);
      else {
        const result = await api<{ item: SharedTodo }>(url, { method: "POST", json: body });
        setItems((list) => [result.item, ...(list ?? [])]);
      }
      setEditor(null);
    } catch (err) {
      toast.error(errorText(err));
    }
    setSaving(false);
  }

  async function remove(id: string) {
    try {
      await api(`${url}/${id}`, { method: "DELETE" });
      setItems((list) => (list ?? []).filter((todo) => todo.id !== id));
      setEditor(null);
      toast.success("To-do removed.");
    } catch (err) {
      toast.error(errorText(err));
    }
  }

  const overdue = (todo: SharedTodo) => !todo.done && todo.dueAt && new Date(todo.dueAt).getTime() < now;
  const shown = (items ?? [])
    .filter((todo) =>
      filter === "open" ? !todo.done : filter === "mine" ? !todo.done && todo.assignee?.id === me : filter === "overdue" ? overdue(todo) : filter === "done" ? todo.done : true,
    )
    .sort((a, b) => Number(a.done) - Number(b.done) || Number(b.important) - Number(a.important) || (a.dueAt ?? "9").localeCompare(b.dueAt ?? "9"));
  const count = (id: Filter) =>
    (items ?? []).filter((todo) => (id === "open" ? !todo.done : id === "mine" ? !todo.done && todo.assignee?.id === me : id === "overdue" ? overdue(todo) : id === "done" ? todo.done : true)).length;
  const editing = editor?.id ? items?.find((todo) => todo.id === editor.id) : null;

  return (
    <section>
      <SectionHead title="Shared to-dos" hint="Split the work and see who is on what. Anyone can tick a to-do; it records who finished it.">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPostOpen(true)}><Upload className="h-3.5 w-3.5" /> From my to-dos</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditor({ draft: emptyTodo(), assigneeId: "" })}><Plus className="h-3.5 w-3.5" /> Detailed to-do</button>
      </SectionHead>

      <form onSubmit={addQuick} className="card mt-4 flex flex-col gap-2 p-3 sm:flex-row">
        <input className="field flex-1" placeholder="Add a to-do and press Enter…" value={quick} maxLength={160} onChange={(event) => setQuick(event.target.value)} />
        <div className="flex gap-2">
          <div className="min-w-0 flex-1 sm:w-56">
            <MemberSelect members={data.members} value={quickAssignee} onChange={setQuickAssignee} placeholder="Not assigned" />
          </div>
          <button type="submit" className="btn btn-primary" disabled={adding || !quick.trim()}>{adding ? "Adding…" : "Add"}</button>
        </div>
      </form>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {FILTERS.map((item) => (
          <button key={item.id} type="button" className="chip" data-active={filter === item.id} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>
            <span>{item.label}</span>
            <span className="chip-count">{count(item.id)}</span>
          </button>
        ))}
      </div>

      <div className="mt-4">
        {items === null ? (
          <ListSkeleton />
        ) : shown.length ? (
          <ul className="card divide-y divide-line !p-0">
            {shown.map((todo) => (
              <li key={todo.id} className="flex flex-wrap items-start gap-3 px-4 py-3 sm:flex-nowrap">
                <button type="button" className="mt-0.5 text-sage-dark" aria-label={todo.done ? "Mark as not done" : "Mark as done"} onClick={() => patch(todo, { done: !todo.done })}>
                  {todo.done ? <CircleCheck className="h-5 w-5" /> : <Circle className="h-5 w-5 text-ink-faint hover:text-sage-dark" />}
                </button>
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setEditor({ id: todo.id, draft: draftFromTodo(todo), assigneeId: todo.assignee?.id ?? "" })}>
                  <span className={`flex items-center gap-1.5 text-[13.5px] font-medium ${todo.done ? "text-ink-faint line-through" : "text-ink"}`}>
                    {todo.important ? <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" /> : null}
                    <span className="truncate">{todo.title}</span>
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] text-ink-faint">
                    {todo.dueAt ? <span className={overdue(todo) ? "font-semibold text-danger" : ""}>Due {formatWhen(todo.dueAt)}</span> : null}
                    <span>Added by {todo.author?.username ?? "a former member"}</span>
                    {todo.done && todo.doneBy ? <span>· Done by {todo.doneBy.username}</span> : null}
                    {todo.notes ? <span className="truncate">· {todo.notes}</span> : null}
                  </span>
                </button>
                <div className="w-full shrink-0 sm:w-48">
                  {todo.assignee ? (
                    <button type="button" className="w-full text-left" onClick={() => setEditor({ id: todo.id, draft: draftFromTodo(todo), assigneeId: todo.assignee?.id ?? "" })}>
                      <PersonLine person={todo.assignee} />
                    </button>
                  ) : todo.done ? null : (
                    <button type="button" className="text-[12px] font-semibold text-sage-dark hover:underline" onClick={() => patch(todo, { assigneeId: me })}>
                      I&apos;ll take it
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyBox icon={<CheckSquare className="h-5 w-5" />} title={filter === "mine" ? "Nothing assigned to you" : filter === "done" ? "Nothing finished yet" : "No to-dos here"} text="Add tasks like “Send product samples” or “Approve the script” and assign them." />
        )}
      </div>

      <Modal
        open={Boolean(editor)}
        onClose={() => setEditor(null)}
        title={editor?.id ? "To-do" : "New shared to-do"}
        description={editing ? `Added by ${editing.author?.username ?? "a former member"}${editing.canEdit ? "" : " · only they, the assignee or a Campaign Lead can edit it"}` : "Assign it to someone so it doesn't fall through the cracks."}
        size="md"
        footer={
          <>
            {editing?.canEdit ? (
              <button type="button" className="btn btn-secondary mr-auto !text-danger" onClick={() => remove(editing.id)}>
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            ) : null}
            <button type="button" className="btn btn-secondary" onClick={() => setEditor(null)}>{editing && !editing.canEdit ? "Close" : "Cancel"}</button>
            {!editing || editing.canEdit ? (
              <button type="button" className="btn btn-primary" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save"}</button>
            ) : (
              <button type="button" className="btn btn-primary" disabled={saving} onClick={async () => {
                if (!editor) return;
                await patch(editing, { assigneeId: editor.assigneeId || null });
                setEditor(null);
              }}>Save assignee</button>
            )}
          </>
        }
      >
        {editor ? (
          <div className="grid gap-4">
            <fieldset disabled={Boolean(editing && !editing.canEdit)} className="disabled:opacity-80">
              <TodoFields draft={editor.draft} onChange={(draft) => setEditor({ ...editor, draft })} />
            </fieldset>
            <label className="grid gap-1.5">
              <span className="field-label">Assigned to</span>
              <MemberSelect members={data.members} value={editor.assigneeId} onChange={(assigneeId) => setEditor({ ...editor, assigneeId })} placeholder="Not assigned" />
              <span className="text-[11.5px] text-ink-faint">They get a chat message when you save.</span>
            </label>
          </div>
        ) : null}
      </Modal>

      <PostFromPlanner open={postOpen} onClose={() => setPostOpen(false)} campaignId={campaignId} kind="todos" onPosted={reload} />
    </section>
  );
}

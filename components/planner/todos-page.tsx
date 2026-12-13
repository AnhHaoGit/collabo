"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "react-toastify";
import {
  AlarmClock,
  Bell,
  Check,
  ChevronDown,
  ListTodo,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import { Modal } from "@/components/campaigns/controls";
import { PageHeader, PageShell } from "@/components/ui";
import { WorkspaceTabs } from "@/components/workspace-nav";
import { FromChatTag, api, errorText } from "@/components/planner/shared";
import { TodoFields, draftFromTodo, emptyTodo, todoPayload, type TodoDraft } from "@/components/planner/todo-form";
import { describeOffset, formatWhen, relativeTime, startOfDay, type TodoItem } from "@/lib/planner-types";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "today", label: "Today" },
  { value: "upcoming", label: "Upcoming" },
  { value: "overdue", label: "Overdue" },
  { value: "important", label: "Important" },
  { value: "done", label: "Completed" },
] as const;

type Filter = (typeof FILTERS)[number]["value"];

/** Important first, then the nearest due time, then newest. */
function compare(a: TodoItem, b: TodoItem): number {
  if (a.important !== b.important) return a.important ? -1 : 1;
  if (a.dueAt && b.dueAt) return a.dueAt.localeCompare(b.dueAt);
  if (a.dueAt) return -1;
  if (b.dueAt) return 1;
  return b.createdAt.localeCompare(a.createdAt);
}

function matches(todo: TodoItem, filter: Filter, now: number): boolean {
  const due = todo.dueAt ? new Date(todo.dueAt).getTime() : null;
  const endOfToday = startOfDay(new Date(now)).getTime() + 86_400_000;
  switch (filter) {
    case "done":
      return todo.done;
    case "today":
      return !todo.done && due !== null && due < endOfToday && due >= now - 86_400_000 * 365;
    case "upcoming":
      return !todo.done && due !== null && due >= now;
    case "overdue":
      return !todo.done && due !== null && due < now;
    case "important":
      return !todo.done && todo.important;
    default:
      return true;
  }
}

type Editor = { mode: "create" | "edit"; id?: string; draft: TodoDraft } | null;

export function TodosPage() {
  const router = useRouter();
  const params = useSearchParams();
  const [items, setItems] = useState<TodoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [quick, setQuick] = useState("");
  const [quickImportant, setQuickImportant] = useState(false);
  const [editor, setEditor] = useState<Editor>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<TodoItem | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const data = await api<{ items: TodoItem[] }>("/api/todos");
        if (active) setItems(data.items);
      } catch (error) {
        if (active) toast.error(errorText(error, "Could not load your to-dos."));
      }
      if (active) setLoading(false);
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  /* ?todo=id from a reminder email: open it. */
  const linkedId = params.get("todo");
  useEffect(() => {
    if (!linkedId || loading) return;
    const found = items.find((item) => item.id === linkedId);
    async function run() {
      if (found) setEditor({ mode: "edit", id: found.id, draft: draftFromTodo(found) });
      else toast.info("That to-do is no longer on your list.");
      router.replace("/app/todos", { scroll: false });
    }
    void run();
  }, [linkedId, loading, items, router]);

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((item) => [item.value, items.filter((todo) => matches(todo, item.value, now)).length])) as Record<Filter, number>,
    [items, now],
  );

  const needle = query.trim().toLowerCase();
  const visible = items
    .filter((todo) => matches(todo, filter, now))
    .filter((todo) => !needle || todo.title.toLowerCase().includes(needle) || todo.notes.toLowerCase().includes(needle))
    .sort(compare);
  const open = filter === "done" ? [] : visible.filter((todo) => !todo.done);
  const done = filter === "done" ? visible : filter === "all" ? visible.filter((todo) => todo.done) : [];

  function upsert(item: TodoItem) {
    setItems((list) => (list.some((todo) => todo.id === item.id) ? list.map((todo) => (todo.id === item.id ? item : todo)) : [item, ...list]));
  }

  async function addQuick(event: React.FormEvent) {
    event.preventDefault();
    const title = quick.trim();
    if (!title) {
      toast.info("Type a task first.");
      return;
    }
    try {
      const data = await api<{ item: TodoItem }>("/api/todos", { method: "POST", json: { title, important: quickImportant } });
      upsert(data.item);
      setQuick("");
      setQuickImportant(false);
      toast.success("Added to your to-do list.");
    } catch (error) {
      toast.error(errorText(error, "Could not add the task."));
    }
  }

  async function patch(todo: TodoItem, body: Record<string, unknown>, message?: string) {
    const optimistic = { ...todo, ...body } as TodoItem;
    upsert(optimistic);
    try {
      const data = await api<{ item: TodoItem }>(`/api/todos/${todo.id}`, { method: "PATCH", json: body });
      upsert(data.item);
      if (message) toast.success(message);
    } catch (error) {
      upsert(todo);
      toast.error(errorText(error, "Could not update the task."));
    }
  }

  function toggleDone(todo: TodoItem) {
    const next = !todo.done;
    void patch(todo, { done: next });
    if (next) {
      toast.success(
        ({ closeToast }) => (
          <span className="flex items-center justify-between gap-3">
            <span>Done: {todo.title}</span>
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => {
                void patch({ ...todo, done: true }, { done: false }, "Moved back to your list.");
                closeToast?.();
              }}
            >
              Undo
            </button>
          </span>
        ),
        { autoClose: 5000 },
      );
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
      if (editor.mode === "create") {
        const data = await api<{ item: TodoItem }>("/api/todos", { method: "POST", json: payload.body });
        upsert(data.item);
        toast.success("Added to your to-do list.");
      } else {
        const data = await api<{ item: TodoItem }>(`/api/todos/${editor.id}`, { method: "PATCH", json: payload.body });
        upsert(data.item);
        toast.success("Task updated.");
      }
      setEditor(null);
    } catch (error) {
      toast.error(errorText(error, "Could not save the task."));
    }
    setSaving(false);
  }

  async function remove(todo: TodoItem) {
    try {
      await api(`/api/todos/${todo.id}`, { method: "DELETE" });
      setItems((list) => list.filter((item) => item.id !== todo.id));
      setConfirmDelete(null);
      setEditor(null);
      toast.success("Task deleted.");
    } catch (error) {
      toast.error(errorText(error, "Could not delete the task."));
    }
  }

  async function clearCompleted() {
    try {
      const data = await api<{ removed: number }>("/api/todos", { method: "DELETE" });
      setItems((list) => list.filter((item) => !item.done));
      setConfirmClear(false);
      toast.success(`Cleared ${data.removed} completed task${data.removed === 1 ? "" : "s"}.`);
    } catch (error) {
      toast.error(errorText(error, "Could not clear completed tasks."));
    }
  }

  const total = items.length;
  const finished = items.filter((todo) => todo.done).length;
  const progress = total ? Math.round((finished / total) * 100) : 0;

  return (
    <PageShell>
      <PageHeader eyebrow="Planner" title="To-do list" description="Your personal tasks. Important ones stay on top, and reminders reach you by email and pop-up.">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditor({ mode: "create", draft: emptyTodo() })}>
          <Plus className="h-4 w-4" /> New task
        </button>
      </PageHeader>
      <WorkspaceTabs />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className="min-w-0 space-y-5">
          <form onSubmit={addQuick} className="card flex items-center gap-2 p-2 pl-4">
            <Plus className="h-4 w-4 shrink-0 text-ink-faint" />
            <input
              className="min-w-0 flex-1 bg-transparent py-2 text-[14px] text-ink outline-none placeholder:text-ink-faint"
              placeholder="Add a task and press Enter"
              maxLength={160}
              value={quick}
              onChange={(event) => setQuick(event.target.value)}
              aria-label="Quick add a task"
            />
            <button
              type="button"
              aria-pressed={quickImportant}
              aria-label="Mark important"
              onClick={() => setQuickImportant((value) => !value)}
              className={`grid h-9 w-9 place-items-center rounded-full transition-colors ${quickImportant ? "text-[#d97706]" : "text-ink-faint hover:text-[#d97706]"}`}
            >
              <Star className={`h-4 w-4 ${quickImportant ? "fill-current" : ""}`} />
            </button>
            <button type="submit" className="btn btn-primary btn-sm">Add</button>
          </form>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
              {FILTERS.map((item) => (
                <button key={item.value} type="button" className="chip shrink-0 gap-1.5" data-active={filter === item.value} onClick={() => setFilter(item.value)}>
                  {item.label}
                  <span className={`rounded-full px-1.5 text-[10px] ${filter === item.value ? "bg-[#ffffff]/25" : "bg-mist"} ${item.value === "overdue" && counts.overdue ? "text-danger" : ""}`}>
                    {counts[item.value]}
                  </span>
                </button>
              ))}
            </div>
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
              <input className="field !h-10 !pl-10 !py-2 !text-[13px]" placeholder="Search tasks" value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            {loading ? (
              Array.from({ length: 4 }, (_, index) => <div key={index} className="card h-[68px] animate-pulse bg-mist/40" />)
            ) : open.length ? (
              open.map((todo) => (
                <TodoRow
                  key={todo.id}
                  todo={todo}
                  now={now}
                  onToggle={() => toggleDone(todo)}
                  onStar={() => patch(todo, { important: !todo.important }, todo.important ? "Removed from important." : "Marked important.")}
                  onEdit={() => setEditor({ mode: "edit", id: todo.id, draft: draftFromTodo(todo) })}
                  onDelete={() => setConfirmDelete(todo)}
                />
              ))
            ) : filter !== "done" ? (
              <div className="rounded-panel border border-dashed border-sand/70 bg-white/55 px-6 py-12 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-mist text-sage-dark"><ListTodo className="h-5 w-5" /></span>
                <p className="mt-4 text-[14px] font-semibold text-ink">{needle ? "No tasks match your search." : filter === "all" ? "Nothing on your list" : "Nothing here"}</p>
                <p className="mt-1 text-[12.5px] text-ink-faint">Add a task above, or save one from a chat.</p>
              </div>
            ) : null}
          </div>

          {done.length ? (
            <div>
              {filter === "all" ? (
                <button type="button" className="flex items-center gap-2 text-[12.5px] font-medium text-ink-soft" onClick={() => setShowDone((value) => !value)}>
                  <ChevronDown className={`h-4 w-4 transition-transform ${showDone ? "" : "-rotate-90"}`} />
                  Completed ({done.length})
                </button>
              ) : null}
              {filter === "done" || showDone ? (
                <div className="mt-2 space-y-2">
                  {done.map((todo) => (
                    <TodoRow
                      key={todo.id}
                      todo={todo}
                      now={now}
                      onToggle={() => toggleDone(todo)}
                      onStar={() => patch(todo, { important: !todo.important })}
                      onEdit={() => setEditor({ mode: "edit", id: todo.id, draft: draftFromTodo(todo) })}
                      onDelete={() => setConfirmDelete(todo)}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          ) : filter === "done" && !loading ? (
            <p className="py-10 text-center text-[13px] text-ink-faint">No completed tasks yet.</p>
          ) : null}
        </section>

        <aside className="space-y-6">
          <section className="card p-5">
            <p className="meta-label">Progress</p>
            <p className="mt-2 text-[2rem] font-light tracking-[-0.03em] text-ink">{progress}%</p>
            <div className="progress mt-3"><div className="progress-fill" style={{ width: `${progress}%` }} /></div>
            <p className="mt-3 text-[12.5px] text-ink-faint">{finished} of {total} tasks done</p>
            <div className="mt-5 grid grid-cols-3 gap-2 text-center">
              {[
                { label: "Important", value: counts.important, tone: "text-[#d97706]" },
                { label: "Today", value: counts.today, tone: "text-sage-dark" },
                { label: "Overdue", value: counts.overdue, tone: "text-danger" },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl bg-cream/70 px-2 py-3">
                  <p className={`text-[1.2rem] font-semibold ${stat.tone}`}>{stat.value}</p>
                  <p className="text-[10.5px] text-ink-faint">{stat.label}</p>
                </div>
              ))}
            </div>
            {finished ? (
              <button type="button" className="btn btn-secondary btn-sm mt-5 w-full" onClick={() => setConfirmClear(true)}>
                <Trash2 className="h-4 w-4" /> Clear completed
              </button>
            ) : null}
          </section>
        </aside>
      </div>

      <Modal
        open={Boolean(editor)}
        onClose={() => setEditor(null)}
        title={editor?.mode === "edit" ? "Edit task" : "New task"}
        icon={<ListTodo className="h-[18px] w-[18px]" />}
        footer={
          <>
            {editor?.mode === "edit" ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm mr-auto !text-danger"
                onClick={() => {
                  const todo = items.find((item) => item.id === editor.id);
                  if (todo) setConfirmDelete(todo);
                }}
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            ) : null}
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditor(null)}>Cancel</button>
            <button type="button" className="btn btn-primary btn-sm" disabled={saving} onClick={save}>
              {saving ? "Saving…" : editor?.mode === "edit" ? "Save changes" : "Add task"}
            </button>
          </>
        }
      >
        {editor ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <TodoFields draft={editor.draft} onChange={(draft) => setEditor({ ...editor, draft })} />
            <button type="submit" className="sr-only">Save</button>
          </form>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        size="sm"
        title="Delete this task?"
        description={confirmDelete ? `"${confirmDelete.title}" will be removed. This can't be undone.` : undefined}
        icon={<Trash2 className="h-[18px] w-[18px]" />}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmDelete(null)}>Keep it</button>
            <button type="button" className="btn btn-primary btn-sm !bg-danger" onClick={() => confirmDelete && remove(confirmDelete)}>Delete</button>
          </>
        }
      />

      <Modal
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        size="sm"
        title="Clear completed tasks?"
        description={`${finished} completed task${finished === 1 ? "" : "s"} will be deleted. This can't be undone.`}
        icon={<Trash2 className="h-[18px] w-[18px]" />}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmClear(false)}>Cancel</button>
            <button type="button" className="btn btn-primary btn-sm !bg-danger" onClick={clearCompleted}>Clear</button>
          </>
        }
      />
    </PageShell>
  );
}

function TodoRow({
  todo,
  now,
  onToggle,
  onStar,
  onEdit,
  onDelete,
}: {
  todo: TodoItem;
  now: number;
  onToggle: () => void;
  onStar: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const due = todo.dueAt ? new Date(todo.dueAt).getTime() : null;
  const overdue = !todo.done && due !== null && due < now;
  const soon = !todo.done && due !== null && due >= now && due - now < 86_400_000;

  return (
    <div
      className={`card group flex items-start gap-3 px-4 py-3.5 transition-colors ${todo.done ? "opacity-70" : ""} ${
        overdue ? "border-danger/40" : todo.important ? "border-[#f59e0b]/40" : ""
      }`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={todo.done}
        aria-label={todo.done ? "Mark as not done" : "Mark as done"}
        onClick={onToggle}
        className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition-all ${
          todo.done ? "border-sage bg-sage text-[#ffffff]" : "border-moss hover:border-sage hover:bg-mist"
        }`}
      >
        {todo.done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}
      </button>

      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left">
        <span className={`block text-[14px] font-medium text-ink ${todo.done ? "line-through decoration-ink-faint" : ""}`}>{todo.title}</span>
        {todo.notes ? <span className="mt-0.5 block truncate text-[12px] text-ink-faint">{todo.notes}</span> : null}
        <span className="mt-1.5 flex flex-wrap items-center gap-2">
          {todo.dueAt ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                overdue ? "bg-danger/12 text-danger" : soon ? "bg-[#f59e0b]/15 text-[#b45309]" : "bg-mist text-sage-dark"
              }`}
            >
              <AlarmClock className="h-3 w-3" />
              {formatWhen(todo.dueAt)}
              {!todo.done ? ` · ${overdue ? "overdue " : ""}${relativeTime(todo.dueAt, now)}` : ""}
            </span>
          ) : null}
          {todo.reminder.offsetMinutes !== null && !todo.done ? (
            <span className="inline-flex items-center gap-1 text-[11px] text-ink-faint">
              <Bell className="h-3 w-3" /> {describeOffset(todo.reminder.offsetMinutes)}
            </span>
          ) : null}
          {todo.source ? <FromChatTag conversationId={todo.source.conversationId} /> : null}
        </span>
      </button>

      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={onStar}
          aria-pressed={todo.important}
          aria-label={todo.important ? "Unmark important" : "Mark important"}
          className={`grid h-8 w-8 place-items-center rounded-full transition-colors ${todo.important ? "text-[#d97706]" : "text-ink-faint hover:text-[#d97706]"}`}
        >
          <Star className={`h-4 w-4 ${todo.important ? "fill-current" : ""}`} />
        </button>
        <button type="button" onClick={onEdit} aria-label="Edit task" className="grid h-8 w-8 place-items-center rounded-full text-ink-faint hover:bg-mist hover:text-sage-dark sm:opacity-0 sm:group-hover:opacity-100">
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={onDelete} aria-label="Delete task" className="grid h-8 w-8 place-items-center rounded-full text-ink-faint hover:bg-danger/10 hover:text-danger sm:opacity-0 sm:group-hover:opacity-100">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import { CalendarDays, ChevronLeft, ChevronRight, Download, MapPin, Plus, Trash2, Upload } from "lucide-react";
import { Modal } from "@/components/campaigns/controls";
import { EventFields, draftForDay, draftFromEvent, draftToPayload, type EventDraft } from "@/components/planner/event-form";
import { api, errorText } from "@/components/planner/shared";
import { addDays, dayKey, eventSwatch, eventToIcs, formatTime, formatWhen, sameDay, startOfDay } from "@/lib/planner-types";
import type { SharedEvent } from "@/lib/workspace-types";
import { ListSkeleton, PersonLine, PostFromPlanner, SectionHead, useList, type TabProps } from "@/components/campaigns/workspace/shared";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function monthGrid(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const start = addDays(first, -offset);
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

function onDay(events: SharedEvent[], day: Date): SharedEvent[] {
  const start = startOfDay(day).getTime();
  const end = start + 86_400_000;
  return events
    .filter((event) => new Date(event.start).getTime() < end && new Date(event.end).getTime() >= start)
    .sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start.localeCompare(b.start));
}

function chip(color: string): React.CSSProperties {
  const swatch = eventSwatch(color);
  return { backgroundColor: `color-mix(in srgb, ${swatch} 18%, var(--color-white))`, color: "var(--color-ink)", borderLeft: `3px solid ${swatch}` };
}

function range(event: SharedEvent) {
  if (event.allDay) return "All day";
  const start = new Date(event.start);
  const end = new Date(event.end);
  return sameDay(start, end) ? `${formatTime(start)} – ${formatTime(end)}` : `${formatWhen(event.start)} – ${formatWhen(event.end)}`;
}

function downloadIcs(event: SharedEvent) {
  const blob = new Blob([eventToIcs(event)], { type: "text/calendar" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${event.title.replace(/[^\w\s-]+/g, "").trim() || "event"}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

type Editor = { id?: string; draft: EventDraft } | null;

export function CalendarTab({ campaignId }: TabProps) {
  const url = `/api/campaigns/${campaignId}/workspace/events`;
  const { items, setItems, reload } = useList<SharedEvent>(url);
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [picked, setPicked] = useState(() => startOfDay(new Date()));
  const [editor, setEditor] = useState<Editor>(null);
  const [saving, setSaving] = useState(false);
  const [now] = useState(() => Date.now());
  const [postOpen, setPostOpen] = useState(false);
  const today = startOfDay(new Date());
  const events = items ?? [];
  const editing = editor?.id ? events.find((event) => event.id === editor.id) : null;
  const readOnly = Boolean(editing && !editing.canEdit);

  async function save() {
    if (!editor || readOnly) return;
    const payload = draftToPayload(editor.draft);
    if (!payload.ok) {
      toast.error(payload.error);
      return;
    }
    setSaving(true);
    try {
      if (editor.id) {
        const data = await api<{ item: SharedEvent }>(`${url}/${editor.id}`, { method: "PATCH", json: payload.body });
        setItems((list) => (list ?? []).map((event) => (event.id === data.item.id ? data.item : event)));
      } else {
        const data = await api<{ item: SharedEvent }>(url, { method: "POST", json: payload.body });
        setItems((list) => [...(list ?? []), data.item]);
      }
      toast.success("Saved to the shared calendar.");
      setEditor(null);
    } catch (err) {
      toast.error(errorText(err));
    }
    setSaving(false);
  }

  async function remove(id: string) {
    try {
      await api(`${url}/${id}`, { method: "DELETE" });
      setItems((list) => (list ?? []).filter((event) => event.id !== id));
      setEditor(null);
      toast.success("Event removed from the dashboard.");
    } catch (err) {
      toast.error(errorText(err));
    }
  }

  const dayEvents = onDay(events, picked);
  const upcoming = events.filter((event) => new Date(event.end).getTime() >= now).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 8);

  return (
    <section>
      <SectionHead title="Shared calendar" hint="Shoots, posting dates, calls and deadlines for everyone. Reminders go to the person who added the event.">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPostOpen(true)}><Upload className="h-3.5 w-3.5" /> From my calendar</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditor({ draft: draftForDay(picked) })}><Plus className="h-3.5 w-3.5" /> New event</button>
      </SectionHead>

      {items === null ? (
        <div className="mt-5"><ListSkeleton rows={4} /></div>
      ) : (
        <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="card min-w-0 overflow-hidden !p-0">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
              <p className="text-[15px] font-semibold text-ink">{month.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</p>
              <div className="flex items-center gap-1">
                <button type="button" className="icon-button !h-8 !w-8" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft className="h-4 w-4" /></button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setMonth(new Date(today.getFullYear(), today.getMonth(), 1)); setPicked(today); }}>Today</button>
                <button type="button" className="icon-button !h-8 !w-8" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="grid grid-cols-7 border-b border-line bg-cream/60">
              {WEEKDAYS.map((day) => <span key={day} className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">{day}</span>)}
            </div>
            <div className="grid grid-cols-7">
              {monthGrid(month).map((day) => {
                const list = onDay(events, day);
                return (
                  <button
                    key={dayKey(day)}
                    type="button"
                    className="cal-cell"
                    data-out={day.getMonth() !== month.getMonth()}
                    data-today={sameDay(day, today)}
                    aria-pressed={sameDay(day, picked)}
                    style={sameDay(day, picked) ? { boxShadow: "inset 0 0 0 2px var(--color-sage)" } : undefined}
                    onClick={() => setPicked(startOfDay(day))}
                    onDoubleClick={() => setEditor({ draft: draftForDay(day) })}
                  >
                    <span className="cal-day">{day.getDate()}</span>
                    {list.slice(0, 3).map((event) => (
                      <span key={event.id} className="cal-chip hidden sm:block" style={chip(event.color)}>{event.allDay ? "" : `${formatTime(event.start)} `}{event.title}</span>
                    ))}
                    {list.length > 3 ? <span className="hidden text-[10px] text-ink-faint sm:block">+{list.length - 3} more</span> : null}
                    {list.length ? <span className="mt-1 block h-1.5 w-1.5 rounded-full bg-sage sm:hidden" /> : null}
                  </button>
                );
              })}
            </div>
          </div>

          <aside className="min-w-0 space-y-5">
            <section className="card p-5">
              <h3 className="text-[14px] font-semibold text-ink">{picked.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</h3>
              {dayEvents.length ? (
                <ul className="mt-3 grid gap-2">
                  {dayEvents.map((event) => (
                    <li key={event.id}>
                      <button type="button" className="w-full rounded-2xl px-3 py-2.5 text-left" style={chip(event.color)} onClick={() => setEditor({ id: event.id, draft: draftFromEvent(event) })}>
                        <span className="block truncate text-[13px] font-semibold">{event.title}</span>
                        <span className="block text-[11.5px] opacity-80">{range(event)}</span>
                        {event.location ? <span className="mt-0.5 flex items-center gap-1 text-[11.5px] opacity-80"><MapPin className="h-3 w-3" /> {event.location}</span> : null}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-[12.5px] text-ink-soft">Nothing on this day. Double-click a day to add an event.</p>
              )}
            </section>
            <section className="card p-5">
              <h3 className="flex items-center gap-2 text-[14px] font-semibold text-ink"><CalendarDays className="h-4 w-4" /> Coming up</h3>
              {upcoming.length ? (
                <ul className="mt-3 grid gap-2.5">
                  {upcoming.map((event) => (
                    <li key={event.id} className="flex items-start gap-2.5">
                      <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: eventSwatch(event.color) }} />
                      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => { setPicked(startOfDay(new Date(event.start))); setMonth(new Date(new Date(event.start).getFullYear(), new Date(event.start).getMonth(), 1)); }}>
                        <span className="block truncate text-[13px] font-medium text-ink">{event.title}</span>
                        <span className="block text-[11.5px] text-ink-faint">{formatWhen(event.start, event.allDay)} · {event.author?.username ?? "former member"}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-[12.5px] text-ink-soft">No upcoming events.</p>
              )}
            </section>
          </aside>
        </div>
      )}

      <Modal
        open={Boolean(editor)}
        onClose={() => setEditor(null)}
        title={editor?.id ? (readOnly ? "Event" : "Edit event") : "New shared event"}
        description={editing ? `Added by ${editing.author?.username ?? "a former member"}` : "Everyone in the campaign will see it."}
        size="md"
        footer={
          <>
            {editing ? (
              <button type="button" className="btn btn-secondary mr-auto" onClick={() => downloadIcs(editing)}>
                <Download className="h-3.5 w-3.5" /> .ics
              </button>
            ) : null}
            {editing?.canEdit ? (
              <button type="button" className="btn btn-secondary !text-danger" onClick={() => remove(editing.id)}>
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            ) : null}
            <button type="button" className="btn btn-secondary" onClick={() => setEditor(null)}>{readOnly ? "Close" : "Cancel"}</button>
            {readOnly ? null : <button type="button" className="btn btn-primary" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save"}</button>}
          </>
        }
      >
        {editor ? (
          readOnly && editing ? (
            <div className="grid gap-2 text-[13.5px]">
              <p className="text-[16px] font-semibold text-ink">{editing.title}</p>
              <p className="text-ink-soft">{range(editing)} · {formatWhen(editing.start, editing.allDay)}</p>
              {editing.location ? <p className="flex items-center gap-1.5 text-ink-soft"><MapPin className="h-3.5 w-3.5" /> {editing.location}</p> : null}
              {editing.notes ? <p className="whitespace-pre-wrap rounded-2xl bg-cream/70 p-3 text-ink">{editing.notes}</p> : null}
              <PersonLine person={editing.author} extra="added it" />
            </div>
          ) : (
            <EventFields draft={editor.draft} onChange={(draft) => setEditor({ ...editor, draft })} />
          )
        ) : null}
      </Modal>

      <PostFromPlanner open={postOpen} onClose={() => setPostOpen(false)} campaignId={campaignId} kind="events" onPosted={reload} />
    </section>
  );
}

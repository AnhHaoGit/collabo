"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "react-toastify";
import {
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  List,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { Modal } from "@/components/campaigns/controls";
import { PageHeader, PageShell } from "@/components/ui";
import { WorkspaceTabs } from "@/components/workspace-nav";
import {
  EventFields,
  draftForDay,
  draftFromEvent,
  draftToPayload,
  duplicateDraft,
  type EventDraft,
} from "@/components/planner/event-form";
import { FromChatTag, api, errorText } from "@/components/planner/shared";
import {
  addDays,
  dayKey,
  describeOffset,
  eventSwatch,
  eventToIcs,
  formatTime,
  formatWhen,
  sameDay,
  startOfDay,
  type CalendarEvent,
} from "@/lib/planner-types";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** First Monday on or before the 1st, then 6 weeks. */
function monthGrid(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const start = addDays(first, -offset);
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

function eventsOnDay(events: CalendarEvent[], day: Date): CalendarEvent[] {
  const start = startOfDay(day).getTime();
  const end = start + 86_400_000;
  return events
    .filter((event) => new Date(event.start).getTime() < end && new Date(event.end).getTime() >= start)
    .sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start.localeCompare(b.start));
}

function chipStyle(color: string): React.CSSProperties {
  const swatch = eventSwatch(color);
  return {
    backgroundColor: `color-mix(in srgb, ${swatch} 16%, var(--color-white))`,
    borderLeft: `3px solid ${swatch}`,
  };
}

function timeRange(event: CalendarEvent): string {
  if (event.allDay) {
    return sameDay(new Date(event.start), new Date(event.end))
      ? "All day"
      : `All day · until ${formatWhen(event.end, true)}`;
  }
  const start = new Date(event.start);
  const end = new Date(event.end);
  return sameDay(start, end)
    ? `${formatTime(start)} – ${formatTime(end)}`
    : `${formatWhen(event.start)} – ${formatWhen(event.end)}`;
}

type Editor = { mode: "create" | "edit"; id?: string; draft: EventDraft } | null;

export function CalendarPage() {
  const router = useRouter();
  const params = useSearchParams();
  const [month, setMonth] = useState(() => startOfDay(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [selected, setSelected] = useState(() => startOfDay(new Date()));
  const [view, setView] = useState<"month" | "agenda">("month");
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [upcoming, setUpcoming] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState<Editor>(null);
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState<CalendarEvent | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<CalendarEvent | null>(null);
  const [reload, setReload] = useState(0);

  const grid = useMemo(() => monthGrid(month), [month]);
  const today = startOfDay(new Date());

  /* Visible month plus the agenda's next 90 days. */
  useEffect(() => {
    let active = true;
    async function run() {
      const from = grid[0];
      const to = addDays(grid[grid.length - 1], 1);
      try {
        const [monthData, agendaData] = await Promise.all([
          api<{ items: CalendarEvent[] }>(`/api/calendar?from=${from.toISOString()}&to=${to.toISOString()}`),
          api<{ items: CalendarEvent[] }>(
            `/api/calendar?from=${startOfDay(new Date()).toISOString()}&to=${addDays(new Date(), 90).toISOString()}`,
          ),
        ]);
        if (!active) return;
        setEvents(monthData.items);
        setUpcoming(agendaData.items);
      } catch (error) {
        if (active) toast.error(errorText(error, "Could not load your calendar."));
      }
      if (active) setLoading(false);
    }
    void run();
    return () => {
      active = false;
    };
  }, [grid, reload]);

  /* ?event=id from a reminder email or a chat card. */
  const linkedId = params.get("event");
  useEffect(() => {
    if (!linkedId) return;
    let active = true;
    async function run() {
      try {
        const data = await api<{ items: CalendarEvent[] }>("/api/calendar");
        const found = data.items.find((item) => item.id === linkedId);
        if (!active) return;
        if (found) {
          const day = startOfDay(new Date(found.start));
          setMonth(new Date(day.getFullYear(), day.getMonth(), 1));
          setSelected(day);
          setViewing(found);
        } else {
          toast.info("That event is no longer in your calendar.");
        }
      } catch {
        /* The month view still loads. */
      }
      router.replace("/app/calendar", { scroll: false });
    }
    void run();
    return () => {
      active = false;
    };
  }, [linkedId, router]);

  const refresh = useCallback(() => setReload((value) => value + 1), []);

  const shift = (step: number) => setMonth((value) => new Date(value.getFullYear(), value.getMonth() + step, 1));

  function goToday() {
    const now = startOfDay(new Date());
    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelected(now);
  }

  function selectDay(day: Date) {
    setSelected(day);
    if (day.getMonth() !== month.getMonth()) setMonth(new Date(day.getFullYear(), day.getMonth(), 1));
  }

  async function save() {
    if (!editor) return;
    const payload = draftToPayload(editor.draft);
    if (!payload.ok) {
      toast.error(payload.error);
      return;
    }
    setSaving(true);
    try {
      if (editor.mode === "create") {
        await api("/api/calendar", { method: "POST", json: payload.body });
        toast.success("Event added to your calendar.");
      } else {
        await api(`/api/calendar/${editor.id}`, { method: "PATCH", json: payload.body });
        toast.success("Event updated.");
      }
      const start = new Date(payload.body.start as string);
      setSelected(startOfDay(start));
      setMonth(new Date(start.getFullYear(), start.getMonth(), 1));
      setEditor(null);
      refresh();
    } catch (error) {
      toast.error(errorText(error, "Could not save the event."));
    }
    setSaving(false);
  }

  async function remove(event: CalendarEvent) {
    try {
      await api(`/api/calendar/${event.id}`, { method: "DELETE" });
      toast.success("Event deleted.");
      setConfirmDelete(null);
      setViewing(null);
      refresh();
    } catch (error) {
      toast.error(errorText(error, "Could not delete the event."));
    }
  }

  function download(event: CalendarEvent) {
    const blob = new Blob([eventToIcs(event)], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${event.title.replace(/[^\p{L}\p{N}\s-]/gu, "").trim() || "event"}.ics`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Calendar file downloaded. Open it to add the event to Google or Apple Calendar.");
  }

  const selectedEvents = eventsOnDay(events, selected);
  const needle = query.trim().toLowerCase();
  const agenda = upcoming.filter(
    (event) =>
      !needle ||
      event.title.toLowerCase().includes(needle) ||
      event.location.toLowerCase().includes(needle) ||
      event.notes.toLowerCase().includes(needle),
  );
  const agendaDays = agenda.reduce<{ key: string; day: Date; items: CalendarEvent[] }[]>((groups, event) => {
    const day = new Date(Math.max(new Date(event.start).getTime(), today.getTime()));
    const key = dayKey(day);
    const group = groups.find((item) => item.key === key);
    if (group) group.items.push(event);
    else groups.push({ key, day: startOfDay(day), items: [event] });
    return groups;
  }, []);
  const monthCount = events.filter((event) => {
    const start = new Date(event.start);
    return start.getMonth() === month.getMonth() && start.getFullYear() === month.getFullYear();
  }).length;

  return (
    <PageShell>
      <PageHeader
        eyebrow="Planner"
        title="Calendar"
        description="Your personal schedule. Only you can see it — events you save from chats land here too."
      >
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditor({ mode: "create", draft: draftForDay(selected) })}>
          <Plus className="h-4 w-4" /> New event
        </button>
      </PageHeader>
      <WorkspaceTabs />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="card overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-6">
            <div className="flex items-center gap-2">
              <button type="button" className="icon-button" onClick={() => shift(-1)} aria-label="Previous month">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button type="button" className="icon-button" onClick={() => shift(1)} aria-label="Next month">
                <ChevronRight className="h-4 w-4" />
              </button>
              <h2 className="ml-1 text-[1.15rem] font-medium tracking-[-0.01em] text-ink">
                {month.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
              </h2>
              <span className="hidden text-[12px] text-ink-faint sm:inline">
                · {monthCount} event{monthCount === 1 ? "" : "s"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" className="btn btn-secondary btn-sm" onClick={goToday}>Today</button>
              <div className="seg-group" role="tablist" aria-label="Calendar view">
                <button type="button" className="seg" data-active={view === "month"} onClick={() => setView("month")}>
                  <CalendarDays className="h-3.5 w-3.5" /> Month
                </button>
                <button type="button" className="seg" data-active={view === "agenda"} onClick={() => setView("agenda")}>
                  <List className="h-3.5 w-3.5" /> Agenda
                </button>
              </div>
            </div>
          </div>

          {view === "month" ? (
            <div>
              <div className="grid grid-cols-7 border-b border-line bg-cream/60">
                {WEEKDAYS.map((day, index) => (
                  <div key={day} className={`px-2 py-2 text-center text-[11px] font-medium uppercase tracking-[0.12em] ${index > 4 ? "text-danger/80" : "text-ink-faint"}`}>
                    {day}
                  </div>
                ))}
              </div>
              <div className={`grid grid-cols-7 ${loading ? "opacity-60" : ""}`}>
                {grid.map((day) => {
                  const items = eventsOnDay(events, day);
                  const inMonth = day.getMonth() === month.getMonth();
                  const isToday = sameDay(day, today);
                  const isSelected = sameDay(day, selected);
                  const hasEvents = items.length > 0;
                  return (
                    <div
                      key={dayKey(day)}
                      role="button"
                      tabIndex={0}
                      aria-label={`${day.toDateString()}, ${items.length} events`}
                      aria-pressed={isSelected}
                      onClick={() => selectDay(day)}
                      onDoubleClick={() => setEditor({ mode: "create", draft: draftForDay(day) })}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") selectDay(day);
                      }}
                      className={`group relative min-h-[64px] cursor-pointer border-b border-r border-line p-1.5 text-left outline-none transition-colors sm:min-h-[112px] sm:p-2 [&:nth-child(7n)]:border-r-0 ${
                        hasEvents && inMonth ? "bg-[color-mix(in_srgb,var(--color-sage)_7%,var(--color-white))]" : ""
                      } ${inMonth ? "" : "bg-cream/50"} ${isSelected ? "ring-2 ring-inset ring-sage" : "hover:bg-mist/40"}`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`grid h-7 w-7 place-items-center rounded-full text-[12.5px] ${
                            isToday
                              ? "bg-sage font-semibold text-[#ffffff]"
                              : inMonth
                                ? hasEvents
                                  ? "font-semibold text-ink"
                                  : "text-ink-soft"
                                : "text-ink-faint/60"
                          }`}
                        >
                          {day.getDate()}
                        </span>
                        <button
                          type="button"
                          className="hidden h-6 w-6 place-items-center rounded-full text-ink-faint hover:bg-mist hover:text-sage-dark group-hover:grid"
                          aria-label="Add event on this day"
                          onClick={(event) => {
                            event.stopPropagation();
                            setEditor({ mode: "create", draft: draftForDay(day) });
                          }}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Phones: dots. Wider: titles. */}
                      <div className="mt-1 flex flex-wrap gap-1 sm:hidden">
                        {items.slice(0, 4).map((item) => (
                          <span key={item.id} className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: eventSwatch(item.color) }} />
                        ))}
                      </div>
                      <div className="mt-1 hidden space-y-1 sm:block">
                        {items.slice(0, 3).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              setViewing(item);
                            }}
                            className="block w-full truncate rounded-md px-1.5 py-0.5 text-left text-[11px] text-ink transition-opacity hover:opacity-80"
                            style={chipStyle(item.color)}
                            title={`${item.title} · ${timeRange(item)}`}
                          >
                            {!item.allDay && sameDay(new Date(item.start), day) ? (
                              <span className="mr-1 text-ink-soft">{formatTime(item.start)}</span>
                            ) : null}
                            {item.title}
                          </button>
                        ))}
                        {items.length > 3 ? (
                          <span className="block px-1.5 text-[10.5px] font-medium text-sage-dark">+{items.length - 3} more</span>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="p-4 sm:p-6">
              <div className="relative mb-5">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                <input
                  className="field !pl-10"
                  placeholder="Search the next 90 days"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
              {agendaDays.length ? (
                <ol className="space-y-6">
                  {agendaDays.map((group) => (
                    <li key={group.key} className="grid gap-3 sm:grid-cols-[120px_minmax(0,1fr)]">
                      <div className="sm:pt-2">
                        <p className={`text-[13px] font-semibold ${sameDay(group.day, today) ? "text-sage-dark" : "text-ink"}`}>
                          {formatWhen(group.day.toISOString(), true)}
                        </p>
                        <p className="text-[11.5px] text-ink-faint">{group.day.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}</p>
                      </div>
                      <div className="space-y-2">
                        {group.items.map((event) => (
                          <EventRow key={event.id} event={event} onOpen={() => setViewing(event)} />
                        ))}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="py-10 text-center text-[13px] text-ink-faint">
                  {needle ? "No events match your search." : "Nothing planned for the next 90 days."}
                </p>
              )}
            </div>
          )}
        </section>

        <aside className="space-y-6">
          <section className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="meta-label">{sameDay(selected, today) ? "Today" : selected.toLocaleDateString("en-GB", { weekday: "long" })}</p>
                <h3 className="mt-1 text-[1.05rem] font-medium text-ink">
                  {selected.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
                </h3>
              </div>
              <button type="button" className="icon-button" aria-label="Add event on the selected day" onClick={() => setEditor({ mode: "create", draft: draftForDay(selected) })}>
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2">
              {selectedEvents.length ? (
                selectedEvents.map((event) => <EventRow key={event.id} event={event} onOpen={() => setViewing(event)} />)
              ) : (
                <div className="rounded-2xl border border-dashed border-line px-4 py-6 text-center">
                  <p className="text-[13px] text-ink-faint">No events on this day.</p>
                  <button type="button" className="link mt-2 text-[12.5px]" onClick={() => setEditor({ mode: "create", draft: draftForDay(selected) })}>
                    Add one
                  </button>
                </div>
              )}
            </div>
          </section>

          <section className="card p-5">
            <p className="meta-label">Coming up</p>
            <div className="mt-3 space-y-2">
              {upcoming.slice(0, 5).map((event) => (
                <button
                  key={event.id}
                  type="button"
                  onClick={() => setViewing(event)}
                  className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-mist/50"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-center leading-none" style={chipStyle(event.color)}>
                    <span>
                      <span className="block text-[13px] font-semibold text-ink">{new Date(event.start).getDate()}</span>
                      <span className="block text-[9px] uppercase text-ink-soft">
                        {new Date(event.start).toLocaleDateString("en-GB", { month: "short" })}
                      </span>
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-medium text-ink">{event.title}</span>
                    <span className="block truncate text-[11.5px] text-ink-faint">{formatWhen(event.start, event.allDay)}</span>
                  </span>
                </button>
              ))}
              {!upcoming.length ? <p className="text-[12.5px] text-ink-faint">Nothing coming up. Enjoy the calm.</p> : null}
            </div>
          </section>
        </aside>
      </div>

      <Modal
        open={Boolean(editor)}
        onClose={() => setEditor(null)}
        title={editor?.mode === "edit" ? "Edit event" : "New event"}
        icon={<CalendarDays className="h-[18px] w-[18px]" />}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditor(null)}>Cancel</button>
            <button type="button" className="btn btn-primary btn-sm" disabled={saving} onClick={save}>
              {saving ? "Saving…" : editor?.mode === "edit" ? "Save changes" : "Add event"}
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
            <EventFields draft={editor.draft} onChange={(draft) => setEditor({ ...editor, draft })} />
            <button type="submit" className="sr-only">Save</button>
          </form>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.title ?? ""}
        description={viewing ? `${formatWhen(viewing.start, viewing.allDay)} · ${timeRange(viewing)}` : undefined}
        icon={<span className="h-3 w-3 rounded-full" style={{ backgroundColor: eventSwatch(viewing?.color ?? "sage") }} />}
        footer={
          viewing ? (
            <>
              <button type="button" className="btn btn-secondary btn-sm !text-danger" onClick={() => setConfirmDelete(viewing)}>
                <Trash2 className="h-4 w-4" /> Delete
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => download(viewing)}>
                <Download className="h-4 w-4" /> .ics
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setEditor({ mode: "create", draft: duplicateDraft(viewing) });
                  setViewing(null);
                }}
              >
                <Copy className="h-4 w-4" /> Duplicate
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setEditor({ mode: "edit", id: viewing.id, draft: draftFromEvent(viewing) });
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
          <div className="space-y-3 text-[13.5px] text-ink-soft">
            {viewing.location ? (
              <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-faint" /> {viewing.location}</p>
            ) : null}
            <p className="flex items-center gap-2"><Bell className="h-4 w-4 text-ink-faint" /> {describeOffset(viewing.reminder.offsetMinutes)}
              {viewing.reminder.offsetMinutes !== null
                ? ` · ${[viewing.reminder.email ? "email" : "", viewing.reminder.toast ? "pop-up" : ""].filter(Boolean).join(" + ")}`
                : ""}
            </p>
            {viewing.notes ? <p className="whitespace-pre-wrap rounded-2xl bg-cream/70 p-3.5 text-ink">{viewing.notes}</p> : null}
            {viewing.source ? <FromChatTag conversationId={viewing.source.conversationId} /> : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        size="sm"
        title="Delete this event?"
        description={confirmDelete ? `"${confirmDelete.title}" will be removed from your calendar. This can't be undone.` : undefined}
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

function EventRow({ event, onOpen }: { event: CalendarEvent; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-start gap-3 rounded-2xl px-3 py-2.5 text-left transition-transform hover:-translate-y-px"
      style={chipStyle(event.color)}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-medium text-ink">{event.title}</span>
        <span className="mt-0.5 block text-[11.5px] text-ink-soft">{timeRange(event)}</span>
        {event.location ? (
          <span className="mt-0.5 flex items-center gap-1 truncate text-[11.5px] text-ink-faint">
            <MapPin className="h-3 w-3 shrink-0" /> {event.location}
          </span>
        ) : null}
      </span>
      {event.reminder.offsetMinutes !== null ? <Bell className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-faint" aria-label="Has reminder" /> : null}
    </button>
  );
}

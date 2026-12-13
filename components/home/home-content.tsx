"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "react-toastify";
import { ArrowRight, BellRing, CheckCircle2, CircleAlert, FileSignature, FolderKanban, Heart, MessageCircle, Plus, Search, Star, UserRound, type LucideIcon } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { BrandLogo, StatusBadge } from "@/components/campaigns/controls";
import { MyInvitations } from "@/components/campaigns/my-invitations";
import { CheckIcon } from "@/components/icons";
import { useLive } from "@/components/live/live-provider";
import { PageShell } from "@/components/ui";
import { formatDate } from "@/lib/campaign-types";
import type { HomeData, HomeEvent, HomeTodo } from "@/lib/home-types";
import { addDays, eventSwatch, formatTime, formatWhen, relativeTime, sameDay, startOfDay } from "@/lib/planner-types";

const SHOWN = 6;

type Shortcut = { href: string; label: string; icon: LucideIcon };

const CONTRACT: Shortcut = { href: "/app/files?new=contract", label: "Write a contract", icon: FileSignature };
const SAVED: Shortcut = { href: "/app/favourites", label: "Favourites", icon: Heart };
const FIND_CAMPAIGNS: Shortcut = { href: "/app/search/campaign", label: "Find campaigns", icon: Search };
const FIND_CREATORS: Shortcut = { href: "/app/search/kol", label: "Find creators", icon: Search };

const SHORTCUTS: Record<string, Shortcut[]> = {
  brand: [{ href: "/app/campaigns/new", label: "New campaign", icon: Plus }, FIND_CREATORS, CONTRACT, SAVED],
  agency: [FIND_CAMPAIGNS, FIND_CREATORS, CONTRACT, SAVED],
  kol: [FIND_CAMPAIGNS, { href: "/app/profile/edit", label: "Edit profile", icon: UserRound }, CONTRACT, SAVED],
};

function greeting(now: Date): string {
  const hour = now.getHours();
  return hour < 5 || hour >= 18 ? "Good evening" : hour < 12 ? "Good morning" : "Good afternoon";
}

function Card({ title, count, action, children }: { title: string; count?: number; action?: { href: string; label: string }; children: ReactNode }) {
  return (
    <section className="card min-w-0 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="section-title">{title} {count ? <span className="chip-count">{count}</span> : null}</h2>
        {action ? <Link href={action.href} className="shrink-0 text-[12.5px] font-medium text-sage-dark underline-offset-2 hover:underline">{action.label}</Link> : null}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Quiet({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-cream/70 px-4 py-4 text-[12.5px] leading-relaxed text-ink-soft">{children}</p>;
}

function EventRow({ event, today }: { event: HomeEvent; today: boolean }) {
  const when = event.allDay ? (today ? "All day" : formatWhen(event.start, true)) : today ? `${formatTime(event.start)} – ${formatTime(event.end)}` : formatWhen(event.start);
  return (
    <li>
      <Link href={event.href} className="flex items-stretch gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-mist/60">
        <span className="w-1 shrink-0 rounded-full" style={{ backgroundColor: eventSwatch(event.color) }} aria-hidden />
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-medium text-ink">{event.title}</span>
          <span className="block truncate text-[12px] text-ink-faint">{[when, event.place].filter(Boolean).join(" · ")}</span>
        </span>
      </Link>
    </li>
  );
}

function TodoRow({ todo, now, onDone }: { todo: HomeTodo; now: Date; onDone: (todo: HomeTodo) => void }) {
  const late = Boolean(todo.dueAt && new Date(todo.dueAt) < now);
  return (
    <li className="flex items-start gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-mist/60">
      <button type="button" className="group mt-0.5 grid h-[18px] w-[18px] shrink-0 place-items-center rounded-md border border-moss bg-white text-sage transition-colors hover:border-sage" aria-label={`Mark “${todo.title}” as done`} onClick={() => onDone(todo)}>
        <CheckIcon className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
      </button>
      <Link href={`/app/todos?todo=${todo.id}`} className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[13px] font-medium text-ink"><span className="truncate">{todo.title}</span>{todo.important ? <Star className="h-3 w-3 shrink-0 fill-current text-[#d97706]" aria-label="Important" /> : null}</span>
        <span className={`block truncate text-[12px] ${late ? "font-medium text-danger" : "text-ink-faint"}`}>{todo.dueAt ? `${late ? "Overdue · " : ""}${formatWhen(todo.dueAt)}` : "No due date"}</span>
      </Link>
    </li>
  );
}

export function HomeContent() {
  const { data: session } = useSession();
  const { unread } = useLive();
  const welcome = useSearchParams().get("welcome");
  const [data, setData] = useState<HomeData | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [failed, setFailed] = useState(false);
  const [all, setAll] = useState(false);
  const [everyCampaign, setEveryCampaign] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch("/api/home", { cache: "no-store" }).catch(() => null);
    if (response?.ok) {
      setData((await response.json()) as HomeData);
      setNow(new Date());
    }
    setFailed(!response?.ok);
  }, []);

  /* Read again when a message arrives or the member comes back to this tab. */
  useEffect(() => {
    async function run() {
      await load();
    }
    void run();
    window.addEventListener("focus", run);
    return () => window.removeEventListener("focus", run);
  }, [load, unread]);

  async function finish(todo: HomeTodo) {
    setData((current) => current && { ...current, todos: current.todos.filter((item) => item.id !== todo.id) });
    const response = await fetch(`/api/todos/${todo.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ done: true }) }).catch(() => null);
    if (response?.ok) toast.success("Done. Nice work.");
    else {
      toast.error("Could not save. Please try again.");
      await load();
    }
  }

  if (!data || !now) {
    return (
      <PageShell>
        {failed ? (
          <div className="card px-6 py-14 text-center">
            <p className="text-[14px] font-semibold text-ink">We could not load your home page.</p>
            <button type="button" className="btn btn-secondary btn-sm mt-4" onClick={() => void load()}>Try again</button>
          </div>
        ) : (
          <div className="grid animate-pulse gap-5" aria-label="Loading">
            <div className="h-52 rounded-panel bg-white/60" />
            <div className="grid gap-5 lg:grid-cols-3"><div className="h-80 rounded-panel bg-white/60 lg:col-span-2" /><div className="h-80 rounded-panel bg-white/60" /></div>
          </div>
        )}
      </PageShell>
    );
  }

  const username = session?.user?.username || "there";
  const role = session?.user?.role ?? "kol";
  const tomorrow = addDays(startOfDay(now), 1);
  const weekEnd = addDays(startOfDay(now), 8);
  const eventsToday = data.events.filter((event) => new Date(event.start) < tomorrow && new Date(event.end) >= now || (event.allDay && sameDay(new Date(event.start), now)));
  const eventsNext = data.events.filter((event) => !eventsToday.includes(event) && new Date(event.start) >= tomorrow && new Date(event.start) < weekEnd).slice(0, 4);
  const todosToday = data.todos.filter((todo) => todo.dueAt && new Date(todo.dueAt) < tomorrow);
  const todosNext = data.todos.filter((todo) => !todosToday.includes(todo) && (!todo.dueAt || new Date(todo.dueAt) < weekEnd)).slice(0, 4);
  const dueToday = eventsToday.length + todosToday.length;
  const running = data.campaigns.filter((campaign) => campaign.status === "active" || campaign.status === "recruiting").length;
  const shown = all ? data.attention : data.attention.slice(0, SHOWN);

  const numbers = [
    { label: data.attention.length === 1 ? "thing needs you" : "things need you", value: data.attention.length, href: "#needs-you" },
    { label: "on your list today", value: dueToday, href: "#today" },
    { label: unread === 1 ? "unread message" : "unread messages", value: unread, href: "/app/chats" },
    { label: running === 1 ? "open campaign" : "open campaigns", value: running, href: data.campaigns.length ? "#campaigns" : role === "brand" ? "/app/campaigns" : "/app/search/campaign" },
  ];

  return (
    <PageShell>
      <section className="panel-deep relative overflow-hidden rounded-panel px-5 py-7 text-cream shadow-soft sm:px-9 sm:py-9">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border border-cream/15" />
        <div className="relative">
          <p className="eyebrow eyebrow-light">{now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className="mt-3 break-words text-[1.75rem] font-light leading-tight tracking-[-0.03em] sm:text-[2.2rem]">
            {welcome === "signup" ? "Welcome to Collabo" : welcome === "login" ? "Welcome back" : greeting(now)}, {username}<span className="text-moss">.</span>
          </h1>
          <ul className="mt-6 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {numbers.map((item) => (
              <li key={item.label}>
                <Link href={item.href} className="flex h-full items-baseline gap-2.5 rounded-2xl border border-cream/15 bg-cream/10 px-4 py-3 transition-colors hover:bg-cream/20">
                  <span className="text-[1.5rem] font-medium leading-none tabular-nums">{item.value}</span>
                  <span className="text-[12.5px] leading-snug text-cream/75">{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <nav aria-label="Shortcuts" className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {SHORTCUTS[role].map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="card flex items-center gap-3 !rounded-2xl px-3.5 py-3 transition duration-200 hover:-translate-y-0.5 hover:shadow-lift">
            <span className="icon-chip !h-9 !w-9 shrink-0"><Icon className="h-4 w-4" /></span>
            <span className="min-w-0 text-[13px] font-semibold leading-snug text-ink">{label}</span>
          </Link>
        ))}
      </nav>

      <MyInvitations />

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
          {data.steps.length ? (
            <Card title="Get started">
              <ol className="grid grid-cols-[minmax(0,1fr)] gap-2">
                {data.steps.map((step, index) => (
                  <li key={step.id}>
                    <Link href={step.href} className="flex items-center gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3 transition-colors hover:border-moss">
                      <span className="step-dot" data-done={step.done}>{step.done ? <CheckIcon className="h-3 w-3" /> : index + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[13.5px] font-semibold ${step.done ? "text-ink-faint line-through" : "text-ink"}`}>{step.label}</span>
                        <span className="block text-[12px] text-ink-faint">{step.detail}</span>
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-ink-faint" />
                    </Link>
                  </li>
                ))}
              </ol>
            </Card>
          ) : null}

          <div id="needs-you" className="scroll-mt-24">
            <Card title="Needs you" count={data.attention.length}>
              {shown.length ? (
                <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
                  {shown.map((item) => (
                    <li key={item.id}>
                      <Link href={item.href} className="flex items-center gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3 transition-colors hover:border-moss">
                        <span className="tone-pill shrink-0 !p-1.5" data-tone={item.tone}><CircleAlert className="h-3.5 w-3.5" /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-[13.5px] font-semibold leading-snug text-ink">{item.title}</span>
                          <span className="mt-0.5 block break-words text-[12px] leading-snug text-ink-faint">{item.detail} · {item.place}</span>
                        </span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-ink-faint" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flex items-center gap-2 rounded-2xl bg-mist/60 px-4 py-4 text-[13px] text-sage-dark"><CheckCircle2 className="h-4 w-4 shrink-0" /> You are all caught up.</p>
              )}
              {data.attention.length > SHOWN ? <button type="button" className="mt-3 text-[12.5px] font-medium text-sage-dark hover:underline" onClick={() => setAll(!all)}>{all ? "Show less" : `Show all ${data.attention.length}`}</button> : null}
            </Card>
          </div>

          <div id="campaigns" className="scroll-mt-24">
            <Card title="Your campaigns" action={role === "brand" ? { href: "/app/campaigns", label: "All campaigns" } : { href: "/app/search/campaign", label: "Find campaigns" }}>
              {data.campaigns.length ? (
                <ul className="grid grid-cols-[minmax(0,1fr)] gap-2.5 sm:grid-cols-2">
                  {(everyCampaign ? data.campaigns : data.campaigns.slice(0, SHOWN)).map((campaign) => (
                    <li key={campaign.id} className="only:col-span-full">
                      <Link href={campaign.href} className="flex h-full flex-col gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3.5 transition-colors hover:border-moss">
                        <span className="flex items-center gap-3">
                          <BrandLogo brand={campaign.brand} size="sm" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13.5px] font-semibold text-ink">{campaign.name}</span>
                            <span className="block truncate text-[12px] text-ink-faint">{campaign.brand.name}</span>
                          </span>
                        </span>
                        <span className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-ink-soft">
                          <StatusBadge status={campaign.status} />
                          {campaign.startDate ? <span>{formatDate(campaign.startDate)}{campaign.endDate ? ` – ${formatDate(campaign.endDate)}` : ""}</span> : null}
                          {campaign.waiting ? <span className="font-medium text-sage-dark">{campaign.waiting} waiting for you</span> : null}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="rounded-2xl border border-dashed border-line bg-cream/60 px-5 py-7 text-center">
                  <FolderKanban className="mx-auto h-5 w-5 text-ink-faint" aria-hidden />
                  <p className="mt-2 text-[13.5px] font-medium text-ink">No campaigns yet</p>
                  <p className="mt-1 text-[12.5px] text-ink-soft">{role === "brand" ? "Create one and invite the people you need." : "Apply to an open campaign, or wait for an invitation."}</p>
                </div>
              )}
              {data.campaigns.length > SHOWN ? <button type="button" className="mt-3 text-[12.5px] font-medium text-sage-dark hover:underline" onClick={() => setEveryCampaign(!everyCampaign)}>{everyCampaign ? "Show less" : `Show all ${data.campaigns.length}`}</button> : null}
            </Card>
          </div>
        </div>

        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
          <div id="today" className="scroll-mt-24">
            <Card title="Today" count={dueToday} action={{ href: "/app/calendar", label: "Calendar" }}>
              {dueToday ? (
                <ul className="-mx-2 grid grid-cols-[minmax(0,1fr)] gap-0.5">
                  {eventsToday.map((event) => <EventRow key={event.id} event={event} today />)}
                  {todosToday.map((todo) => <TodoRow key={todo.id} todo={todo} now={now} onDone={finish} />)}
                </ul>
              ) : <Quiet>Nothing planned for today.</Quiet>}
              {eventsNext.length || todosNext.length ? (
                <>
                  <h3 className="mt-5 text-[12.5px] font-semibold text-ink">Coming up</h3>
                  <ul className="-mx-2 mt-1.5 grid grid-cols-[minmax(0,1fr)] gap-0.5">
                    {eventsNext.map((event) => <EventRow key={event.id} event={event} today={false} />)}
                    {todosNext.map((todo) => <TodoRow key={todo.id} todo={todo} now={now} onDone={finish} />)}
                  </ul>
                </>
              ) : null}
            </Card>
          </div>

          <Card title="Unread chats" action={{ href: "/app/chats", label: "All chats" }}>
            {data.chats.length ? (
              <ul className="-mx-2 grid grid-cols-[minmax(0,1fr)] gap-0.5">
                {data.chats.map((chat) => (
                  <li key={chat.id}>
                    <Link href={`/app/chats/${chat.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-mist/60">
                      <Avatar src={chat.avatarUrl} name={chat.name} size="sm" className="shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-ink">{chat.name}</span>
                        <span className="block truncate text-[12px] text-ink-faint">{chat.text}</span>
                      </span>
                      <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-danger px-1.5 text-[10.5px] font-semibold text-[#ffffff]" aria-label={`${chat.unread} unread`}>{chat.unread > 99 ? "99+" : chat.unread}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <Quiet><MessageCircle className="mr-1.5 inline h-3.5 w-3.5 text-ink-faint" aria-hidden />No unread messages.</Quiet>}
          </Card>

          <Card title="News from your campaigns">
            {data.news.length ? (
              <ul className="-mx-2 grid grid-cols-[minmax(0,1fr)] gap-0.5">
                {data.news.map((item) => (
                  <li key={item.id}>
                    <Link href={item.href} className="flex items-start gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-mist/60">
                      <Avatar src={item.actor?.avatarUrl} name={item.actor?.username ?? "–"} size="sm" className="!h-7 !w-7 shrink-0 !text-[10px]" />
                      <span className="min-w-0">
                        <span className="line-clamp-2 break-words text-[12.5px] leading-snug text-ink-soft"><strong className="font-semibold text-ink">{item.actor?.username}</strong> {item.text}</span>
                        <span className="mt-0.5 block truncate text-[12px] text-ink-faint">{item.place} · {relativeTime(item.at, now.getTime())}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <Quiet><BellRing className="mr-1.5 inline h-3.5 w-3.5 text-ink-faint" aria-hidden />When your team posts, signs or plans something, it shows here.</Quiet>}
          </Card>
        </div>
      </div>
    </PageShell>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { toast } from "react-toastify";
import { ChartNoAxesCombined, CircleAlert, ExternalLink, RefreshCw, Table2 } from "lucide-react";
import { PlatformIcon } from "@/components/platform-icon";
import { api, errorText } from "@/components/planner/shared";
import type { SocialAccountStats, SocialHistoryPoint, SocialPost, SocialStats, SocialStatus } from "@/lib/social-types";

type Metric = "views" | "likes" | "comments" | "shares";
const METRICS: { id: Metric; label: string }[] = [
  { id: "views", label: "Views" },
  { id: "likes", label: "Likes" },
  { id: "comments", label: "Comments" },
  { id: "shares", label: "Shares" },
];

const STATUS_TEXT: Record<Exclude<SocialStatus, "ok" | "pending">, string> = {
  "not-found": "We can't see this account. Check that the link is right and the account is public.",
  blocked: "The platform did not let us read this account. We will try again automatically.",
  unreadable: "We could not read this account this time. We will try again automatically.",
};

const compact = (value: number | null) => (value === null ? "—" : new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value));
const full = (value: number) => value.toLocaleString("en");
const shortDay = (value: string) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const longDay = (value: string) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** (likes + comments) / followers of the accounts that show likes, in percent. */
function engagementOf(accounts: SocialAccountStats[]): number | null {
  const rated = accounts.filter((item) => item.followers && item.avgLikes !== null);
  if (!rated.length) return null;
  return (rated.reduce((sum, item) => sum + (item.avgLikes! + (item.avgComments ?? 0)) / item.followers!, 0) / rated.length) * 100;
}

/** Followers per day. Days without a reading keep the last known number. */
function growthOf(accounts: SocialAccountStats[], history: SocialHistoryPoint[]): { day: string; value: number }[] {
  const keys = accounts.filter((item) => item.followers !== null).map((item) => item.key);
  const days = [...new Set(history.filter((point) => keys.includes(point.key)).map((point) => point.day))].sort();
  const last = new Map<string, number>();
  return days.flatMap((day) => {
    for (const point of history) if (point.day === day && point.followers !== null) last.set(point.key, point.followers);
    /* A total only makes sense once every account has a number. */
    return keys.every((key) => last.has(key)) ? [{ day, value: keys.reduce((sum, key) => sum + last.get(key)!, 0) }] : [];
  });
}

function Panel({ title, hint, action, children }: { title: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="section-title">{title}</h3>
          {hint ? <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">{hint}</p> : null}
        </div>
        {action}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="card p-4">
      <p className="text-[12px] text-ink-soft">{label}</p>
      <p className="mt-1 text-[1.6rem] font-semibold leading-tight tracking-[-0.02em] text-ink">{value}</p>
      {note ? <p className="mt-1 text-[11.5px] leading-snug text-ink-faint">{note}</p> : null}
    </div>
  );
}

function Tip({ x, children }: { x: number; children: ReactNode }) {
  return (
    <div
      className="pointer-events-none absolute -top-2 z-10 w-max max-w-[220px] -translate-y-full rounded-xl border border-line bg-white px-3 py-2 text-[12px] text-ink shadow-lift"
      style={{ left: `${x}%`, transform: `translate(${x < 25 ? "0" : x > 75 ? "-100%" : "-50%"}, -100%)` }}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Followers by platform                                               */
/* ------------------------------------------------------------------ */

function FollowerBars({ accounts, onPick }: { accounts: SocialAccountStats[]; onPick: (key: string) => void }) {
  const max = Math.max(...accounts.map((item) => item.followers ?? 0), 1);
  return (
    <ul className="grid grid-cols-[minmax(0,1fr)] gap-1">
      {accounts.map((item) => (
        <li key={item.key}>
          <button type="button" onClick={() => onPick(item.key)} className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-cream" title={item.followers === null ? undefined : `${full(item.followers)} followers`}>
            <PlatformIcon platform={item.platform} className="h-9 w-9" />
            <span className="min-w-0">
              <span className="flex items-baseline justify-between gap-3 text-[12.5px]">
                <span className="truncate text-ink-soft">{item.platform} · {item.handle.replace(/^(channel|c|user)\//, "")}</span>
                <span className="shrink-0 font-semibold text-ink">{compact(item.followers)}</span>
              </span>
              <span className="mt-1.5 block h-2.5 rounded-r bg-cream">
                <span className="block h-full rounded-r bg-sage" style={{ width: `${item.followers ? Math.max((item.followers / max) * 100, 1) : 0}%` }} />
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Follower growth                                                     */
/* ------------------------------------------------------------------ */

function GrowthChart({ points }: { points: { day: string; value: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);

  if (points.length < 2) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-cream/60 px-5 py-7 text-center">
        <p className="text-[13.5px] font-medium text-ink">{points.length ? `${full(points[0].value)} followers on ${longDay(points[0].day)}` : "No reading yet"}</p>
        <p className="mx-auto mt-1 max-w-sm text-[12.5px] leading-relaxed text-ink-soft">Collabo saves one reading a day. The line appears after the second day.</p>
      </div>
    );
  }

  const start = Date.parse(points[0].day);
  const span = Date.parse(points[points.length - 1].day) - start;
  const low = Math.min(...points.map((point) => point.value));
  const high = Math.max(...points.map((point) => point.value));
  const pad = Math.max((high - low) * 0.15, high * 0.002, 1);
  const bottom = Math.max(low - pad, 0);
  const range = high + pad - bottom;
  const x = (day: string) => ((Date.parse(day) - start) / span) * 100;
  const y = (value: number) => 100 - ((value - bottom) / range) * 100;
  const path = points.map((point, index) => `${index ? "L" : "M"}${x(point.day)} ${y(point.value)}`).join(" ");
  const active = hover === null ? null : points[hover];

  function move(event: PointerEvent) {
    const area = box.current?.getBoundingClientRect();
    if (!area) return;
    const at = ((event.clientX - area.left) / area.width) * 100;
    let best = 0;
    points.forEach((point, index) => {
      if (Math.abs(x(point.day) - at) < Math.abs(x(points[best].day) - at)) best = index;
    });
    setHover(best);
  }

  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
      <div className="flex h-44 flex-col justify-between py-0 text-right text-[11px] tabular-nums text-ink-faint">
        {[1, 0.5, 0].map((step) => <span key={step} className="leading-none">{compact(Math.round(bottom + range * step))}</span>)}
      </div>
      <div ref={box} className="relative h-44 touch-pan-y" onPointerMove={move} onPointerLeave={() => setHover(null)} role="img" aria-label={`Followers from ${full(points[0].value)} on ${longDay(points[0].day)} to ${full(points[points.length - 1].value)} on ${longDay(points[points.length - 1].day)}`}>
        {[0, 50, 100].map((line) => <span key={line} className="absolute inset-x-0 border-t border-line" style={{ top: `${line}%` }} />)}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          <path d={path} fill="none" stroke="var(--color-sage)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {active ? <span className="absolute inset-y-0 border-l border-ink-faint/60" style={{ left: `${x(active.day)}%` }} /> : null}
        {[active ?? points[points.length - 1]].map((point) => (
          <span key="dot" className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sage ring-2 ring-[var(--color-white)]" style={{ left: `${x(point.day)}%`, top: `${y(point.value)}%` }} />
        ))}
        {active ? <Tip x={x(active.day)}><strong className="block text-[13px]">{full(active.value)}</strong>followers · {longDay(active.day)}</Tip> : null}
      </div>
      <span />
      <div className="mt-2 flex justify-between text-[11px] text-ink-faint"><span>{shortDay(points[0].day)}</span><span>{shortDay(points[points.length - 1].day)}</span></div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Recent posts                                                        */
/* ------------------------------------------------------------------ */

function PostTable({ posts, metrics }: { posts: SocialPost[]; metrics: typeof METRICS }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] text-left text-[12.5px]">
        <thead>
          <tr className="border-b border-line text-ink-faint">
            <th className="py-2 pr-3 font-medium">Post</th>
            <th className="px-3 py-2 font-medium">Date</th>
            {metrics.map((item) => <th key={item.id} className="px-3 py-2 text-right font-medium">{item.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {posts.map((post) => (
            <tr key={post.id} className="border-b border-line last:border-0">
              <td className="max-w-[220px] py-2 pr-3"><a href={post.url} target="_blank" rel="noreferrer" className="block truncate text-ink hover:underline">{post.title || "Untitled post"}</a></td>
              <td className="whitespace-nowrap px-3 py-2 text-ink-soft">{post.publishedAt ? shortDay(post.publishedAt) : "—"}</td>
              {metrics.map((item) => <td key={item.id} className="px-3 py-2 text-right tabular-nums text-ink">{post[item.id] === null ? "—" : full(post[item.id]!)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PostChart({ account }: { account: SocialAccountStats }) {
  const metrics = METRICS.filter((item) => account.posts.some((post) => post[item.id] !== null));
  const [picked, setPicked] = useState<Metric | null>(null);
  const [table, setTable] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const metric = metrics.find((item) => item.id === picked) ?? metrics[0];

  if (!metric) {
    return (
      <Panel title="Recent posts">
        <p className="text-[12.5px] leading-relaxed text-ink-soft">{account.platform} does not show numbers for each post to visitors, so only followers are tracked here.</p>
      </Panel>
    );
  }

  /* Oldest on the left, like a calendar. */
  const posts = account.posts.slice(0, 20).reverse();
  const value = (post: SocialPost) => post[metric.id] ?? 0;
  const max = Math.max(...posts.map(value), 1);
  const known = posts.map((post) => post[metric.id]).filter((item): item is number => item !== null);
  const average = known.reduce((sum, item) => sum + item, 0) / Math.max(known.length, 1);
  const active = hover === null ? null : posts[hover];
  const dated = posts.filter((post) => post.publishedAt);

  return (
    <Panel
      title="Recent posts"
      hint={`The latest ${posts.length} public posts, oldest first. The dashed line is the average. Select a bar to open the post.`}
      action={
        <div className="flex flex-wrap items-center gap-2">
          {metrics.length > 1 ? (
            <div className="flex flex-wrap gap-1">
              {metrics.map((item) => <button key={item.id} type="button" className="chip" data-active={item.id === metric.id} aria-pressed={item.id === metric.id} onClick={() => setPicked(item.id)}>{item.label}</button>)}
            </div>
          ) : <span className="tag">{metric.label}</span>}
          <button type="button" className="icon-button" aria-pressed={table} aria-label={table ? "Show as chart" : "Show as table"} title={table ? "Show as chart" : "Show as table"} onClick={() => setTable(!table)}>
            {table ? <ChartNoAxesCombined className="h-4 w-4" /> : <Table2 className="h-4 w-4" />}
          </button>
        </div>
      }
    >
      {table ? <PostTable posts={account.posts} metrics={metrics} /> : (
        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 pt-2">
          <div className="flex h-48 flex-col justify-between text-right text-[11px] tabular-nums text-ink-faint">
            {[max, max / 2, 0].map((step) => <span key={step} className="leading-none">{compact(Math.round(step))}</span>)}
          </div>
          <div className="relative h-48" onPointerLeave={() => setHover(null)}>
            {[0, 50, 100].map((line) => <span key={line} className="absolute inset-x-0 border-t border-line" style={{ top: `${line}%` }} />)}
            <div className="absolute inset-0 flex items-end gap-[2px]">
              {posts.map((post, index) => (
                <a
                  key={post.id}
                  href={post.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-full min-w-0 flex-1 items-end justify-center"
                  aria-label={`${post.title || "Untitled post"}${post.publishedAt ? `, ${shortDay(post.publishedAt)}` : ""}: ${post[metric.id] === null ? "not shown" : `${full(value(post))} ${metric.label.toLowerCase()}`}`}
                  onPointerEnter={() => setHover(index)}
                  onFocus={() => setHover(index)}
                  onBlur={() => setHover(null)}
                >
                  <span className={`block w-full max-w-[34px] rounded-t transition-colors ${hover === index ? "bg-sage-deep" : "bg-sage"}`} style={{ height: `${value(post) ? Math.max((value(post) / max) * 100, 1) : 0}%` }} />
                </a>
              ))}
            </div>
            <span className="pointer-events-none absolute inset-x-0 border-t border-dashed border-ink-soft" style={{ top: `${100 - (average / max) * 100}%` }} />
            {active ? (
              <Tip x={((hover! + 0.5) / posts.length) * 100}>
                <strong className="block text-[13px]">{active[metric.id] === null ? "Not shown" : `${full(value(active))} ${metric.label.toLowerCase()}`}</strong>
                <span className="line-clamp-2 text-ink-soft">{active.title || "Untitled post"}</span>
                {active.publishedAt ? <span className="block text-ink-faint">{longDay(active.publishedAt)}</span> : null}
              </Tip>
            ) : null}
          </div>
          <span />
          <div className="mt-2 flex justify-between text-[11px] text-ink-faint">
            <span>{dated.length ? shortDay(dated[0].publishedAt) : "Older"}</span>
            <span>{compact(Math.round(average))} on average</span>
            <span>{dated.length ? shortDay(dated[dated.length - 1].publishedAt) : "Newer"}</span>
          </div>
        </div>
      )}
    </Panel>
  );
}

/** The strongest recent post of each platform. Ranked inside one platform, because they count different things. */
function BestPosts({ accounts }: { accounts: SocialAccountStats[] }) {
  const best = accounts.flatMap((account) => {
    const metric: Metric = account.posts.some((post) => post.views !== null) ? "views" : "likes";
    const post = [...account.posts].sort((a, b) => (b[metric] ?? -1) - (a[metric] ?? -1))[0];
    return post && post[metric] !== null ? [{ account, post, metric }] : [];
  });
  if (!best.length) return null;
  return (
    <Panel title="Best recent post on each platform">
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
        {best.map(({ account, post, metric }) => (
          <li key={account.key}>
            <a href={post.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl border border-line px-3.5 py-3 transition-colors hover:border-moss">
              <PlatformIcon platform={account.platform} className="h-9 w-9" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-ink">{post.title || "Untitled post"}</span>
                <span className="block text-[11.5px] text-ink-faint">{post.publishedAt ? longDay(post.publishedAt) : account.platform}</span>
              </span>
              <span className="shrink-0 text-right"><span className="block text-[14px] font-semibold text-ink">{compact(post[metric])}</span><span className="block text-[11px] text-ink-faint">{metric}</span></span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-faint" />
            </a>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/* ------------------------------------------------------------------ */
/* Tab                                                                 */
/* ------------------------------------------------------------------ */

export function SocialStatsTab({ userId, own, linked }: { userId: string; own: boolean; linked: boolean }) {
  const [stats, setStats] = useState<SocialStats | null>(null);
  const [failed, setFailed] = useState("");
  const [picked, setPicked] = useState("all");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api<SocialStats>(`/api/profiles/${userId}/social`);
      setStats(data);
      setFailed("");
      return data;
    } catch (error) {
      setFailed(errorText(error));
      return null;
    }
  }, [userId]);

  /* A link that was just saved is being read: look again until it is done. */
  useEffect(() => {
    let active = true;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function run() {
      const data = await load();
      tries += 1;
      if (active && tries < 12 && data?.accounts.some((item) => item.status === "pending")) timer = setTimeout(() => void run(), 4000);
    }
    void run();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [load]);

  async function refresh() {
    setRefreshing(true);
    try {
      setStats(await api<SocialStats>("/api/profile/social", { method: "POST" }));
      toast.success("Your accounts were checked.");
    } catch (error) {
      toast.error(errorText(error));
    }
    setRefreshing(false);
  }

  if (failed && !stats) return <p role="alert" className="alert alert-error">{failed}</p>;
  if (!stats) return <div className="h-72 animate-pulse rounded-panel bg-white/50" />;

  const { accounts, history } = stats;

  if (!accounts.length) {
    return (
      <div className="card px-6 py-10 text-center">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-mist text-sage-dark"><ChartNoAxesCombined className="h-5 w-5" /></span>
        <p className="mt-3 text-[14px] font-semibold text-ink">No statistics yet</p>
        <p className="mx-auto mt-1 max-w-sm text-[12.5px] leading-relaxed text-ink-soft">
          {own && linked ? "Your social links are saved. Collabo can now read followers, views and reactions from them." : own ? "Add the links to your social accounts. Collabo reads followers, views and reactions from them and keeps the charts up to date." : "This creator has no connected social account with readings yet."}
        </p>
        {own ? (
          <div className="mt-4 flex justify-center">
            {linked ? (
              <button type="button" className="btn btn-primary btn-sm" disabled={refreshing} onClick={refresh}><RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} /> {refreshing ? "Reading…" : "Read my accounts"}</button>
            ) : <Link href="/app/profile/edit" className="btn btn-primary btn-sm">Add social links</Link>}
          </div>
        ) : null}
      </div>
    );
  }

  const ready = accounts.filter((item) => item.fetchedAt);
  const single = accounts.length === 1 ? accounts[0] : accounts.find((item) => item.key === picked) ?? null;
  const scope = single ? [single] : ready;
  const readyScope = scope.filter((item) => item.fetchedAt);
  const known = readyScope.filter((item) => item.followers !== null);
  const followers = known.length ? known.reduce((sum, item) => sum + item.followers!, 0) : null;
  const views = readyScope.flatMap((item) => item.posts.slice(0, 12).map((post) => post.views)).filter((item): item is number => item !== null);
  const rates = readyScope.map((item) => item.postsPerWeek).filter((item): item is number => item !== null);
  const engagement = engagementOf(readyScope);
  const growth = growthOf(readyScope, history);
  const change = growth.length > 1 ? growth[growth.length - 1].value - growth[0].value : null;
  const problems = scope.length ? (single ? [single] : accounts).filter((item) => item.status !== "ok") : accounts;
  const updated = readyScope.map((item) => item.fetchedAt).sort()[0];
  const unreadLikes = readyScope.filter((item) => item.avgLikes === null).map((item) => item.platform);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {accounts.length > 1 ? <button type="button" className="chip" data-active={!single} aria-pressed={!single} onClick={() => setPicked("all")}>All platforms</button> : null}
          {accounts.map((item) => (
            <button key={item.key} type="button" className="chip" data-active={single?.key === item.key} aria-pressed={single?.key === item.key} onClick={() => setPicked(item.key)}>{item.platform}</button>
          ))}
        </div>
        <div className="flex items-center gap-3 text-[11.5px] text-ink-faint">
          {updated ? <span>Updated {longDay(updated)}</span> : null}
          {own ? (
            <button type="button" className="btn btn-secondary btn-sm" disabled={refreshing || !stats.canRefresh} title={stats.canRefresh ? undefined : "You can update again 30 minutes after the last check."} onClick={refresh}>
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} /> {refreshing ? "Reading…" : "Update now"}
            </button>
          ) : null}
        </div>
      </div>

      {problems.map((item) => (
        <p key={item.key} className="flex items-start gap-2.5 rounded-2xl border border-line bg-cream/70 px-4 py-3 text-[12.5px] leading-relaxed text-ink-soft" role="status">
          {item.status === "pending" ? <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-sage" /> : <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-danger" />}
          <span>
            <strong className="font-semibold text-ink">{item.platform} · {item.handle}</strong>{" "}
            {item.status === "pending" ? "Reading the numbers. This takes a few seconds." : STATUS_TEXT[item.status as keyof typeof STATUS_TEXT]}
            {item.status !== "pending" && item.fetchedAt ? ` Showing the numbers from ${longDay(item.fetchedAt)}.` : ""}
          </span>
        </p>
      ))}

      {readyScope.length ? (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Tile label={single ? "Followers" : "Total followers"} value={compact(followers)} note={change !== null ? `${change >= 0 ? "+" : "−"}${full(Math.abs(change))} since ${shortDay(growth[0].day)}` : single ? undefined : `${readyScope.length} platform${readyScope.length === 1 ? "" : "s"}`} />
            <Tile label="Average views" value={compact(views.length ? Math.round(views.reduce((sum, item) => sum + item, 0) / views.length) : null)} note={views.length ? `Last ${views.length} videos` : "Not public on this platform"} />
            <Tile label="Engagement rate" value={engagement === null ? "—" : `${engagement.toFixed(engagement < 10 ? 2 : 1)}%`} note={engagement === null ? "Likes are not public here" : `(Likes + comments) / followers${unreadLikes.length ? `, without ${unreadLikes.join(", ")}` : ""}`} />
            <Tile label="Posts per week" value={rates.length ? `${Math.round(rates.reduce((sum, item) => sum + item, 0) * 10) / 10}` : "—"} note={rates.length ? "From recent post dates" : "Not enough dated posts"} />
          </div>

          {!single && ready.length > 1 ? (
            <Panel title="Followers by platform" hint="Select a platform to see its posts."><FollowerBars accounts={ready} onPick={setPicked} /></Panel>
          ) : null}

          <Panel title="Follower growth" hint={single ? `${single.platform} followers, one reading a day.` : "All platforms together, one reading a day."}><GrowthChart points={growth} /></Panel>

          {single ? <PostChart key={single.key} account={single} /> : <BestPosts accounts={ready} />}

          <p className="text-[11.5px] leading-relaxed text-ink-faint">Collabo reads these numbers once a day from what each platform shows publicly. They are not typed in by the creator. Some platforms round large numbers or hide likes.</p>
        </>
      ) : null}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { BarChart3, CircleAlert, ExternalLink, Link2, RefreshCw, Trash2 } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { CommentsPanel } from "@/components/campaigns/workspace/comments-panel";
import { FREE } from "@/lib/plans";
import { Modal } from "@/components/campaigns/controls";
import { PlatformIcon } from "@/components/platform-icon";
import { timeAgo } from "@/components/files/shared";
import { useUnlock } from "@/components/billing/shared";
import { api, errorText } from "@/components/planner/shared";
import { EmptyBox, ListSkeleton, MemberSelect, PersonLine, SectionHead, type TabProps } from "@/components/campaigns/workspace/shared";
import { Donut, Legend, NoData, Panel, RankBars, Scatter, StackBars, TimeChart, compact, full, longDay, percent, shortDay, type DayValue, type Slice } from "@/components/campaigns/workspace/charts";
import { POST_LIMITS, POST_METRICS, POST_PLATFORMS, PUBLIC_NUMBERS, type AddPostsResult, type CampaignPost, type CampaignPosts, type PostHistoryPoint, type PostMetric, type PostNumbers } from "@/lib/post-types";
import type { SocialStatus } from "@/lib/social-types";

const METRIC_LABEL: Record<PostMetric, string> = { views: "Views", likes: "Likes", comments: "Comments", shares: "Shares", saves: "Saves" };
const REACTION_METRICS = ["likes", "comments", "shares", "saves"] as const;
const REACTION_COLOR = { likes: "var(--chart-1)", comments: "var(--chart-2)", shares: "var(--chart-3)", saves: "var(--chart-4)" };
const platformColor = (platform: string) => `var(--chart-${(POST_PLATFORMS as readonly string[]).indexOf(platform) + 1})`;

const PROBLEM: Record<Exclude<SocialStatus, "ok" | "pending">, string> = {
  "not-found": "We can't see this post. Check that it is public and still online.",
  blocked: "The platform did not let us read this post. We will try again automatically.",
  unreadable: "We could not read this post this time. We will try again automatically.",
};

const PERIODS = [{ days: 7, label: "7 days" }, { days: 30, label: "30 days" }, { days: 0, label: "All" }];

const nameOf = (post: CampaignPost) => post.title || `${post.platform} post`;
const creatorOf = (post: CampaignPost) => post.creator?.username ?? "Former member";
const creatorKey = (post: CampaignPost) => post.creator?.id ?? "former";

/** Adds what is known. null when no post shows this number. */
function sumOf(rows: PostNumbers[], metric: PostMetric): number | null {
  const known = rows.map((row) => row[metric]).filter((value): value is number => value !== null);
  return known.length ? known.reduce((sum, value) => sum + value, 0) : null;
}

const reactionsOf = (numbers: PostNumbers) => REACTION_METRICS.reduce((sum, metric) => sum + (numbers[metric] ?? 0), 0);

/** Reactions for every 100 views, over posts that show their views. */
function engagementOf(rows: PostNumbers[]): number | null {
  const seen = rows.filter((row) => row.views);
  const views = seen.reduce((sum, row) => sum + row.views!, 0);
  return views ? (seen.reduce((sum, row) => sum + reactionsOf(row), 0) / views) * 100 : null;
}

/** Totals per day, and what each day added. A day without a reading keeps the last known number. */
function timelineOf(posts: CampaignPost[], history: PostHistoryPoint[], metric: PostMetric): { totals: DayValue[]; gains: DayValue[] } {
  const ids = new Set(posts.map((post) => post.id));
  const byDay = new Map<string, PostHistoryPoint[]>();
  for (const point of history) if (ids.has(point.postId) && point[metric] !== null) byDay.set(point.day, [...(byDay.get(point.day) ?? []), point]);
  const days = [...byDay.keys()].sort();
  if (!days.length) return { totals: [], gains: [] };

  const last = new Map<string, number>();
  const totals: DayValue[] = [];
  const gains: DayValue[] = [];
  const end = Date.parse(days[days.length - 1]);
  for (let at = Date.parse(days[0]); at <= end; at += 86_400_000) {
    const day = new Date(at).toISOString().slice(0, 10);
    let gained = 0;
    for (const point of byDay.get(day) ?? []) {
      /* The first reading of a post is its past, not something this day added. */
      if (last.has(point.postId)) gained += point[metric]! - last.get(point.postId)!;
      last.set(point.postId, point[metric]!);
    }
    totals.push({ day, value: [...last.values()].reduce((sum, value) => sum + value, 0) });
    if (totals.length > 1) gains.push({ day, value: gained });
  }
  return { totals, gains };
}

/* ------------------------------------------------------------------ */
/* Add links                                                           */
/* ------------------------------------------------------------------ */

function AddModal({ campaignId, data, forOthers, onClose, onAdded }: { campaignId: string; data: TabProps["data"]; forOthers: boolean; onClose: () => void; onAdded: () => Promise<void> }) {
  const [text, setText] = useState("");
  const [creatorId, setCreatorId] = useState(forOthers ? "" : data.me.id);
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<AddPostsResult["problems"]>([]);
  const creators = data.members.filter((member) => member.origin !== "brand");
  const links = text.split(/\s+/).filter(Boolean);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!links.length) {
      toast.error("Paste at least one link.");
      return;
    }
    if (!creatorId) {
      toast.error("Pick the creator who posted it.");
      return;
    }
    setBusy(true);
    try {
      const { item } = await api<{ item: AddPostsResult }>(`/api/campaigns/${campaignId}/posts`, { method: "POST", json: { links, creatorId } });
      if (item.added) {
        toast.success(`${item.added} post${item.added === 1 ? "" : "s"} added. Reading the numbers now…`);
        await onAdded();
      }
      if (item.problems.length) {
        toast.warn(`${item.problems.length} link${item.problems.length === 1 ? " was" : "s were"} not added.`);
        setProblems(item.problems);
        setText(item.problems.map((problem) => problem.link).join("\n"));
      } else onClose();
    } catch (err) {
      toast.error(errorText(err));
    }
    setBusy(false);
  }

  return (
    <Modal
      open
      onClose={() => (busy ? undefined : onClose())}
      title="Add post links"
      description="Paste the links of the published ads. Collabo reads their public numbers now, then once a day."
      size="md"
      footer={
        <>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="submit" form="post-links" className="btn btn-primary" disabled={busy}>{busy ? "Checking links…" : "Add"}</button>
        </>
      }
    >
      <form id="post-links" className="grid gap-4" onSubmit={submit}>
        <label className="grid gap-1.5">
          <span className="field-label">Links <span className="field-optional">One per line, up to {POST_LIMITS.perRequest}</span></span>
          <textarea
            className="field min-h-[7rem]"
            autoFocus
            inputMode="url"
            placeholder={"https://www.tiktok.com/@you/video/…\nhttps://www.instagram.com/reel/…"}
            value={text}
            aria-invalid={problems.length > 0}
            onChange={(event) => {
              setText(event.target.value);
              setProblems([]);
            }}
          />
        </label>
        {problems.length ? (
          <ul className="space-y-2" role="alert">
            {problems.map((problem) => (
              <li key={problem.link} className="rounded-2xl border border-line bg-cream/70 px-4 py-2.5 text-[12px] leading-relaxed">
                <span className="block truncate text-ink">{problem.link}</span>
                <span className="text-danger">{problem.reason}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {forOthers ? (
          <label className="grid gap-1.5">
            <span className="field-label">Posted by</span>
            <MemberSelect members={creators} value={creatorId} onChange={setCreatorId} placeholder="Pick the creator" />
          </label>
        ) : null}
        <div className="rounded-2xl bg-cream/70 px-4 py-3">
          <p className="text-[12px] font-semibold text-ink">What each platform shows publicly</p>
          <dl className="mt-2 grid gap-1.5 text-[12px] leading-snug">
            {POST_PLATFORMS.map((platform) => (
              <div key={platform} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2">
                <dt className="text-ink">{platform}</dt>
                <dd className="text-ink-soft">{PUBLIC_NUMBERS[platform]}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-[11.5px] leading-relaxed text-ink-faint">Replays, reach and watch time are only visible to the account owner, so they can&apos;t be read from a link.</p>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Post list                                                           */
/* ------------------------------------------------------------------ */

type Sort = "newest" | PostMetric | "engagement";

function PostList({ posts, busy, onRemove }: { posts: CampaignPost[]; busy: string; onRemove: (post: CampaignPost) => void }) {
  const [sort, setSort] = useState<Sort>("newest");
  const score = (post: CampaignPost) => (sort === "engagement" ? engagementOf([post.numbers]) : sort === "newest" ? null : post.numbers[sort]) ?? -1;
  const rows = sort === "newest" ? posts : [...posts].sort((a, b) => score(b) - score(a));
  const columns = POST_METRICS;

  return (
    <section className="card min-w-0 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="section-title">All posts <span className="chip-count">{posts.length}</span></h3>
        <select className="field !w-auto !py-2 !text-[12.5px]" value={sort} onChange={(event) => setSort(event.target.value as Sort)} aria-label="Sort posts">
          <option value="newest">Newest first</option>
          {columns.map((metric) => <option key={metric} value={metric}>Most {METRIC_LABEL[metric].toLowerCase()}</option>)}
          <option value="engagement">Best engagement</option>
        </select>
      </div>
      <ul className="mt-4 divide-y divide-line">
        {rows.map((post) => (
          <li key={post.id} className="grid gap-3 py-4 first:pt-0 last:pb-0 xl:grid-cols-[minmax(0,1fr)_auto_auto] xl:items-center xl:gap-5">
            <div className="flex min-w-0 items-start gap-3">
              <PlatformIcon platform={post.platform} className="h-10 w-10" />
              <div className="min-w-0 flex-1">
                <a href={post.url} target="_blank" rel="noreferrer" className="block truncate text-[13.5px] font-medium text-ink hover:underline">{nameOf(post)}</a>
                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] text-ink-faint">
                  <PersonLine person={post.creator} />
                  {post.publishedAt ? <span>Posted {longDay(post.publishedAt)}</span> : null}
                  {post.fetchedAt ? <span>Read {timeAgo(post.fetchedAt)}</span> : null}
                </div>
                {post.reading ? (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-ink-soft" role="status"><RefreshCw className="h-3.5 w-3.5 animate-spin text-sage" /> Reading the numbers…</p>
                ) : post.status !== "ok" && post.status !== "pending" ? (
                  <p className="mt-1.5 flex items-start gap-1.5 text-[12px] leading-snug text-ink-soft"><CircleAlert className="mt-px h-3.5 w-3.5 shrink-0 text-danger" /> {PROBLEM[post.status]}</p>
                ) : null}
              </div>
            </div>
            <dl className="grid grid-cols-3 gap-x-3 gap-y-2 sm:grid-cols-6 xl:w-[27rem]">
              {columns.map((metric) => (
                <div key={metric} title={post.numbers[metric] === null ? "Not public on this platform" : full(post.numbers[metric]!)}>
                  <dt className="text-[11px] text-ink-faint">{METRIC_LABEL[metric]}</dt>
                  <dd className="text-[13px] font-semibold tabular-nums text-ink">{compact(post.numbers[metric])}</dd>
                </div>
              ))}
              <div title="Reactions for every 100 views">
                <dt className="text-[11px] text-ink-faint">Engagement</dt>
                <dd className="text-[13px] font-semibold tabular-nums text-ink">{percent(engagementOf([post.numbers]))}</dd>
              </div>
            </dl>
            <div className="flex justify-end gap-2 xl:w-[5rem]">
              <a href={post.url} target="_blank" rel="noreferrer" className="icon-button" aria-label={`Open ${nameOf(post)}`} title="Open the post"><ExternalLink className="h-4 w-4" /></a>
              {post.canDelete ? <button type="button" className="icon-button" disabled={busy === post.id} aria-label={`Remove ${nameOf(post)}`} title="Remove from the charts" onClick={() => onRemove(post)}><Trash2 className="h-4 w-4" /></button> : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Tab                                                                 */
/* ------------------------------------------------------------------ */

/** How the published ads perform. Creators add links; the numbers come from the platforms. */
export function ChartsTab({ campaignId, data }: TabProps) {
  const url = `/api/campaigns/${campaignId}/posts`;
  const [result, setResult] = useState<CampaignPosts | null>(null);
  const [failed, setFailed] = useState("");
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState("");
  const [platform, setPlatform] = useState("");
  const [creator, setCreator] = useState("");
  const [picked, setPicked] = useState<PostMetric | null>(null);
  const [kind, setKind] = useState<"line" | "columns">("line");
  const [period, setPeriod] = useState(30);
  /* Posts that were being read at the last look, to tell when they are done. */
  const waiting = useRef(new Set<string>());

  const load = useCallback(async () => {
    try {
      const next = await api<CampaignPosts>(url);
      const done = next.posts.filter((post) => !post.reading && waiting.current.has(post.id));
      waiting.current = new Set(next.posts.filter((post) => post.reading).map((post) => post.id));
      setResult(next);
      setFailed("");
      /* One message for the whole batch, not one per post. */
      if (done.length && !waiting.current.size) {
        const bad = done.filter((post) => post.status !== "ok").length;
        if (bad) toast.warn(bad === 1 ? "One post could not be read. See the list for the reason." : `${bad} posts could not be read. See the list for the reasons.`);
        else toast.success("The numbers are up to date.");
      }
    } catch (err) {
      setFailed(errorText(err));
    }
  }, [url]);

  useEffect(() => {
    async function run() {
      await load();
    }
    void run();
  }, [load]);
  useUnlock(result?.pro === false, load);

  /* Look again while posts are being read. Each answer sets the next look, up to two minutes after the last change. */
  const reading = result?.posts.filter((post) => post.reading).length ?? 0;
  useEffect(() => {
    if (!reading) return;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (tries > 40) clearInterval(timer);
      else void load();
    }, 3000);
    return () => clearInterval(timer);
  }, [reading, load]);

  async function refresh() {
    setBusy("refresh");
    try {
      await api(url, { method: "PATCH" });
      toast.info("Reading the latest numbers…");
      await load();
    } catch (err) {
      toast.error(errorText(err));
    }
    setBusy("");
  }

  async function remove(post: CampaignPost) {
    if (!window.confirm(`Remove “${nameOf(post)}” and its daily numbers from the charts?`)) return;
    setBusy(post.id);
    try {
      await api(`${url}/${post.id}`, { method: "DELETE" });
      waiting.current.delete(post.id);
      setResult((current) => (current ? { ...current, posts: current.posts.filter((item) => item.id !== post.id), history: current.history.filter((item) => item.postId !== post.id) } : current));
      toast.success("Removed from the charts.");
    } catch (err) {
      toast.error(errorText(err));
    }
    setBusy("");
  }

  const all = result?.posts ?? [];
  const platforms = POST_PLATFORMS.filter((item) => all.some((post) => post.platform === item));
  const creators = [...new Map(all.map((post) => [creatorKey(post), creatorOf(post)])).entries()];
  /* A filter whose last post was removed no longer applies. */
  const platformNow = platforms.find((item) => item === platform) ?? "";
  const creatorNow = creators.some(([id]) => id === creator) ? creator : "";
  const posts = all.filter((post) => (!platformNow || post.platform === platformNow) && (!creatorNow || creatorKey(post) === creatorNow));
  const read = posts.filter((post) => post.fetchedAt);
  const numbers = read.map((post) => post.numbers);
  const metric = (picked && sumOf(numbers, picked) !== null ? picked : POST_METRICS.find((item) => sumOf(numbers, item) !== null)) ?? "views";
  const timelines = Object.fromEntries(POST_METRICS.map((item) => [item, timelineOf(posts, result?.history ?? [], item)])) as Record<PostMetric, ReturnType<typeof timelineOf>>;

  const header = (
    <SectionHead title="Post performance" hint="Creators add the links of their published ads. Collabo reads the public numbers once a day.">
      {result && all.length ? (
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy === "refresh" || reading > 0 || !result.canRefresh} title={result.canRefresh ? undefined : "You can update again 30 minutes after the last check."} onClick={refresh}>
          <RefreshCw className={`h-3.5 w-3.5 ${reading || busy === "refresh" ? "animate-spin" : ""}`} /> {reading ? "Reading…" : "Update now"}
        </button>
      ) : null}
      {result?.canAdd && all.length ? <button type="button" className="btn btn-primary btn-sm" onClick={() => setAdding(true)}><Link2 className="h-3.5 w-3.5" /> Add post links</button> : null}
    </SectionHead>
  );
  const modal = adding && result ? <AddModal campaignId={campaignId} data={data} forOthers={result.canAddForOthers} onClose={() => setAdding(false)} onAdded={load} /> : null;

  if (!result) {
    return (
      <section className="space-y-5">
        {header}
        {failed ? (
          <div role="alert" className="alert alert-error flex flex-wrap items-center justify-between gap-3"><span>{failed}</span><button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>Try again</button></div>
        ) : <ListSkeleton />}
      </section>
    );
  }

  if (!all.length) {
    return (
      <section className="space-y-5">
        {header}
        <EmptyBox icon={<BarChart3 className="h-5 w-5" />} title="No posts yet" text={result.canAdd ? "Paste the links of the published videos, photos or articles. Views, likes, comments and shares show up here and update every day." : "When creators add the links of their published posts, views, likes, comments and shares show up here."}>
          {result.canAdd ? <button type="button" className="btn btn-primary btn-sm" onClick={() => setAdding(true)}><Link2 className="h-3.5 w-3.5" /> Add post links</button> : null}
        </EmptyBox>
        {modal}
      </section>
    );
  }

  const noun = METRIC_LABEL[metric];
  const lower = noun.toLowerCase();
  const shown = result.pro ? period : FREE.historyDays;
  /* One point per day, so the last N points are the last N days. */
  const points = (kind === "line" ? timelines[metric].totals : timelines[metric].gains).slice(-shown);
  const latest = timelines[metric].totals.at(-1);

  const group = (key: (post: CampaignPost) => string) => {
    const groups = new Map<string, CampaignPost[]>();
    for (const post of read) groups.set(key(post), [...(groups.get(key(post)) ?? []), post]);
    return [...groups.entries()];
  };
  const platformSlices: Slice[] = group((post) => post.platform)
    .map(([id, rows]) => ({ id, label: id, value: sumOf(rows.map((row) => row.numbers), metric) ?? 0, color: platformColor(id) }))
    .filter((slice) => slice.value > 0)
    .sort((a, b) => POST_PLATFORMS.findIndex((item) => item === a.id) - POST_PLATFORMS.findIndex((item) => item === b.id));
  const byCreator = group(creatorKey)
    .map(([id, rows]) => ({ id, label: creatorOf(rows[0]), rows, value: sumOf(rows.map((row) => row.numbers), metric) }))
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  const mix = byCreator
    .map((item) => ({ id: item.id, label: item.label, parts: REACTION_METRICS.map((key) => ({ id: key, label: METRIC_LABEL[key], value: sumOf(item.rows.map((row) => row.numbers), key) ?? 0, color: REACTION_COLOR[key] })) }))
    .filter((row) => row.parts.some((part) => part.value > 0));
  const best = read.filter((post) => post.numbers[metric] !== null).sort((a, b) => b.numbers[metric]! - a.numbers[metric]!).slice(0, 6);
  const dots = read.filter((post) => post.numbers.views).map((post) => ({ id: post.id, title: nameOf(post), note: `${creatorOf(post)} · ${post.platform}`, x: post.numbers.views!, y: engagementOf([post.numbers])! }));
  const rate = engagementOf(numbers);
  const missing = [...new Set(read.filter((post) => post.numbers[metric] === null).map((post) => post.platform))];
  const open = (id: string) => window.open(all.find((post) => post.id === id)?.url, "_blank", "noopener,noreferrer");

  return (
    <section className="charts space-y-5">
      {header}

      {platforms.length > 1 || creators.length > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Platform">
            {platforms.length > 1 ? ["", ...platforms].map((item) => (
              <button key={item || "all"} type="button" className="chip" data-active={platformNow === item} aria-pressed={platformNow === item} onClick={() => setPlatform(item)}>{item || "All platforms"}</button>
            )) : null}
          </div>
          {creators.length > 1 ? (
            <select className="field !w-full !py-2 !text-[12.5px] sm:!w-52" value={creatorNow} onChange={(event) => setCreator(event.target.value)} aria-label="Creator">
              <option value="">All creators</option>
              {creators.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          ) : null}
        </div>
      ) : null}

      {read.length ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-6">
            {POST_METRICS.map((item) => {
              const value = sumOf(numbers, item);
              const gain = timelines[item].gains.at(-1);
              return (
                <button key={item} type="button" className="stat-tile card min-w-0 p-4 text-left" aria-pressed={metric === item} disabled={value === null} onClick={() => setPicked(item)}>
                  <span className="block text-[12px] text-ink-soft">{METRIC_LABEL[item]}</span>
                  <span className="mt-1 block text-[1.5rem] font-semibold leading-tight tracking-[-0.02em] text-ink" title={value === null ? undefined : full(value)}>{compact(value)}</span>
                  <span className="mt-1 block text-[11.5px] leading-snug text-ink-faint">
                    {value === null ? "Not public here" : gain ? `${gain.value >= 0 ? "+" : "−"}${compact(Math.abs(gain.value))} on ${shortDay(gain.day)}` : `${numbers.filter((row) => row[item] !== null).length} of ${read.length} posts`}
                  </span>
                </button>
              );
            })}
            <div className="stat-tile card min-w-0 p-4">
              <span className="block text-[12px] text-ink-soft">Engagement rate</span>
              <span className="mt-1 block text-[1.5rem] font-semibold leading-tight tracking-[-0.02em] text-ink">{percent(rate)}</span>
              <span className="mt-1 block text-[11.5px] leading-snug text-ink-faint">{rate === null ? "Needs public views" : "Reactions ÷ views"}</span>
            </div>
          </div>
          <p className="!mt-3 text-[12px] text-ink-faint">
            Select a number above to show it in the charts. Now showing <strong className="font-semibold text-ink-soft">{lower}</strong>.
            {missing.length ? ` Some posts on ${missing.join(", ")} don't show ${lower} publicly.` : ""}
          </p>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-3">
            <Panel
              className="lg:col-span-2"
              title={kind === "line" ? `Total ${lower}` : `New ${lower} per day`}
              hint={kind === "line" ? "All selected posts together, one reading a day." : "How much each day added since the reading before."}
              action={
                <div className="flex flex-wrap gap-1.5">
                  {(["line", "columns"] as const).map((item) => <button key={item} type="button" className="chip" data-active={kind === item} aria-pressed={kind === item} onClick={() => setKind(item)}>{item === "line" ? "Total" : "Per day"}</button>)}
                  <select className="field !w-auto !py-1.5 !text-[12px]" value={shown} onChange={(event) => setPeriod(Number(event.target.value))} aria-label="Period">
                    {PERIODS.map((item) => <option key={item.days} value={item.days} disabled={!result.pro && item.days !== FREE.historyDays}>{item.label}{!result.pro && item.days !== FREE.historyDays ? " (Pro)" : ""}</option>)}
                  </select>
                </div>
              }
            >
              {points.length > (kind === "line" ? 1 : 0) ? <TimeChart points={points} kind={kind} noun={noun} /> : (
                <NoData title={latest ? `${full(latest.value)} ${lower} on ${shortDay(latest.day)}` : "No reading yet"} text="Collabo saves one reading a day. The chart appears after the second day." />
              )}
            </Panel>
            <Panel title={`${noun} by platform`}>
              {platformSlices.length ? <Donut slices={platformSlices} noun={lower} /> : <NoData title="Nothing to show yet" text={`No post has ${lower} so far.`} />}
            </Panel>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
            <Panel title={`${noun} by creator`} hint={byCreator.length > 1 ? "Select a creator to see only their posts." : undefined}>
              <RankBars
                rows={byCreator.filter((item) => item.value !== null).map((item) => ({ id: item.id, label: item.label, note: `${item.rows.length} post${item.rows.length === 1 ? "" : "s"}`, value: item.value!, lead: <Avatar src={item.rows[0].creator?.avatarUrl} name={item.label} size="sm" className="shrink-0" /> }))}
                onPick={byCreator.length > 1 ? setCreator : undefined}
                pickLabel="Show only this creator"
              />
            </Panel>
            <Panel title="How people react" hint="The mix of reactions for each creator.">
              {mix.length ? (
                <>
                  <Legend items={REACTION_METRICS.filter((key) => mix.some((row) => row.parts.some((part) => part.id === key && part.value > 0))).map((key) => ({ id: key, label: METRIC_LABEL[key], color: REACTION_COLOR[key] }))} />
                  <div className="mt-4"><StackBars rows={mix} /></div>
                </>
              ) : <NoData title="No reactions yet" text="Likes, comments, shares and saves show up here." />}
            </Panel>
            <Panel title={`Posts with the most ${lower}`}>
              <RankBars rows={best.map((post) => ({ id: post.id, label: nameOf(post), value: post.numbers[metric]!, lead: <PlatformIcon platform={post.platform} className="h-9 w-9" /> }))} onPick={open} pickLabel="Open the post" />
            </Panel>
            <Panel title="Views and engagement" hint="Each dot is a post. High up: people react a lot. Far right: many people saw it.">
              {dots.length ? <Scatter dots={dots} onOpen={open} /> : <NoData title="No public views" text="This chart needs posts on a platform that shows views." />}
            </Panel>
          </div>
        </>
      ) : null}

      <CommentsPanel campaignId={campaignId} posts={posts} />
      <PostList posts={posts} busy={busy} onRemove={remove} />
      <p className="text-[11.5px] leading-relaxed text-ink-faint">These numbers come from what each platform shows to visitors. Nobody types them in. Some platforms round large numbers. A dash means the platform does not show that number. Replays, reach and watch time are private to the account owner.</p>
      {modal}
    </section>
  );
}

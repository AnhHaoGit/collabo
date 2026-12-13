"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "react-toastify";
import { MessageSquareText, Trash2 } from "lucide-react";
import { ProLock, useUnlock } from "@/components/billing/shared";
import { Modal } from "@/components/campaigns/controls";
import { api, errorText } from "@/components/planner/shared";
import { NoData, Panel, RankBars, percent } from "@/components/campaigns/workspace/charts";
import { COMMENT_KINDS, COMMENT_LABEL, COMMENT_LIMITS, type CommentKind, type CommentsView } from "@/lib/comment-types";
import type { CampaignPost } from "@/lib/post-types";

const PAGE = 20;
const nameOf = (post: CampaignPost) => `${post.platform} · ${post.title || post.url.replace(/^https?:\/\/(www\.)?/, "")}`;

function AddForm({ url, posts, readable, onClose, onSaved }: { url: string; posts: CampaignPost[]; readable: string[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const [postId, setPostId] = useState(posts.length === 1 ? posts[0].id : "");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const count = text.split(/\r?\n/).filter((line) => line.trim()).length;

  async function send(body: object) {
    if (!postId) {
      toast.error("Pick the post.");
      return;
    }
    setBusy(true);
    try {
      const { item } = await api<{ item: { added: number; repeated: number; unsorted: number } }>(url, { method: "POST", json: { postId, ...body } });
      await onSaved();
      if (item.added) toast.success(`AI read ${item.added} comment${item.added === 1 ? "" : "s"}.${item.repeated ? ` ${item.repeated} were already here.` : ""}`);
      else toast.info("These comments are already here.");
      if (item.unsorted) toast.warn(`${item.unsorted} could not be read. Paste them again later.`);
      onClose();
    } catch (err) {
      toast.error(errorText(err));
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!count) toast.error("Paste at least one comment.");
    else if (count > COMMENT_LIMITS.perRequest) toast.error(`Paste up to ${COMMENT_LIMITS.perRequest} comments at a time.`);
    else void send({ text });
  }

  return (
    <Modal open onClose={() => (busy ? undefined : onClose())} title="Add comments" description="AI sorts them into people who want to buy, ask the price, praise, ask or complain."
      footer={<><button type="button" className="btn btn-secondary" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" form="comments" className="btn btn-primary" disabled={busy}>{busy ? "AI is reading…" : "Read comments"}</button></>}>
      <form id="comments" className="grid gap-4" onSubmit={submit}>
        <label className="grid gap-1.5"><span className="field-label">Post</span>
          <select className="field" value={postId} onChange={(event) => setPostId(event.target.value)}><option value="">Pick the post</option>{posts.map((post) => <option key={post.id} value={post.id}>{nameOf(post).slice(0, 90)}</option>)}</select>
        </label>
        {readable.includes(postId) ? <button type="button" className="btn btn-secondary btn-sm justify-self-start" disabled={busy} onClick={() => void send({ read: true })}>Read them from YouTube</button> : null}
        <label className="grid gap-1.5"><span className="field-label">Comments <span className="field-optional">One per line</span></span>
          <textarea className="field min-h-[11rem]" value={text} placeholder={"Xin link với ạ\nGiá bao nhiêu shop ơi"} onChange={(event) => setText(event.target.value)} />
          <span className="field-hint">{count ? `${count} line${count === 1 ? "" : "s"}. ` : ""}Paste only what people wrote, without their names. Phone numbers, emails, links and @names are taken out before the AI (Google Gemini) reads them.</span>
        </label>
      </form>
    </Modal>
  );
}

/** What people say under the posts. */
export function CommentsPanel({ campaignId, posts }: { campaignId: string; posts: CampaignPost[] }) {
  const url = `/api/campaigns/${campaignId}/comments`;
  const [data, setData] = useState<CommentsView | null>(null);
  const [failed, setFailed] = useState("");
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<CommentKind | "">("");
  const [shown, setShown] = useState(PAGE);

  const load = useCallback(async () => {
    try {
      setData(await api<CommentsView>(url));
      setFailed("");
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
  useUnlock(data?.pro === false, load);

  async function act(work: () => Promise<unknown>) {
    try {
      await work();
      await load();
    } catch (err) {
      toast.error(errorText(err));
    }
  }

  if (data && !data.pro) return <ProLock title="What people say" text="Paste the comments of a post and AI shows who wants to buy, who asks the price and who complains." />;

  const ids = new Set(posts.map((post) => post.id));
  const comments = (data?.comments ?? []).filter((comment) => ids.has(comment.postId));
  const counts = COMMENT_KINDS.map((item) => ({ id: item, label: COMMENT_LABEL[item], value: comments.filter((comment) => comment.kind === item).length }));
  const list = kind ? comments.filter((comment) => comment.kind === kind) : comments;
  const all = data !== null && comments.length === data.comments.length;

  return (
    <Panel title="What people say" hint="Comments under the posts, sorted by AI. It can be wrong, so you can move a comment." action={data?.ready ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAdding(true)}><MessageSquareText className="h-3.5 w-3.5" /> Add comments</button> : undefined}>
      {!data ? <p className="text-[12.5px] text-ink-soft" role="status">{failed || "Loading…"}</p> : !comments.length ? (
        <NoData title="No comments yet" text={data.ready ? "Paste the comments of a post to see who wants to buy and what people complain about." : "The AI is not set up on this server yet."} />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
          <div className="min-w-0">
            <RankBars rows={counts.filter((row) => row.value).map((row) => ({ ...row, note: percent((row.value / comments.length) * 100) }))} onPick={(id) => { setKind(kind === id ? "" : (id as CommentKind)); setShown(PAGE); }} pickLabel="Show only these comments" />
            {data.summary && all ? (
              <div className="mt-5 rounded-2xl border border-line bg-cream/60 p-4">
                <p className="text-[12px] font-semibold text-ink">AI summary</p>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{data.summary.text}</p>
                {data.summary.tips.length ? <ul className="mt-2 list-disc space-y-1 pl-5 text-[12.5px] leading-relaxed text-ink-soft">{data.summary.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul> : null}
              </div>
            ) : null}
          </div>
          <div className="min-w-0">
            <select className="field !w-auto !py-2 !text-[12.5px]" aria-label="Kind of comment" value={kind} onChange={(event) => { setKind(event.target.value as CommentKind | ""); setShown(PAGE); }}>
              <option value="">All comments ({comments.length})</option>
              {counts.map((row) => <option key={row.id} value={row.id}>{row.label} ({row.value})</option>)}
            </select>
            <ul className="mt-3 max-h-[26rem] divide-y divide-line overflow-y-auto">
              {list.slice(0, shown).map((comment) => (
                <li key={comment.id} className="flex items-start gap-2 py-2.5">
                  <span className="min-w-0 flex-1 break-words text-[13px] leading-relaxed text-ink">{comment.text}</span>
                  <select className="field !w-32 shrink-0 !py-1.5 !text-[11.5px]" aria-label="Move this comment" value={comment.kind} onChange={(event) => void act(() => api(`${url}/${comment.id}`, { method: "PATCH", json: { kind: event.target.value } }))}>{COMMENT_KINDS.map((item) => <option key={item} value={item}>{COMMENT_LABEL[item]}</option>)}</select>
                  <button type="button" className="icon-button !h-8 !w-8 shrink-0" aria-label="Remove this comment" onClick={() => void act(() => api(`${url}/${comment.id}`, { method: "DELETE" }))}><Trash2 className="h-3.5 w-3.5" /></button>
                </li>
              ))}
              {!list.length ? <li className="py-4 text-[12.5px] text-ink-faint">No comments of this kind.</li> : null}
            </ul>
            {list.length > shown ? <button type="button" className="btn btn-secondary btn-sm mt-3" onClick={() => setShown(shown + PAGE)}>Show more</button> : null}
          </div>
        </div>
      )}
      {adding && data ? <AddForm url={url} posts={posts} readable={data.readable} onClose={() => setAdding(false)} onSaved={load} /> : null}
    </Panel>
  );
}

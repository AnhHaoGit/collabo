"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import {
  BadgeCheck,
  BarChart3,
  Clapperboard,
  ExternalLink,
  Link2,
  MessageCircle,
  Pencil,
  Plus,
  Rocket,
  Send,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { Modal } from "@/components/campaigns/controls";
import { api, errorText } from "@/components/planner/shared";
import { timeAgo } from "@/components/files/shared";
import {
  DELIVERABLE_LIMITS,
  DELIVERABLE_PLATFORMS,
  DELIVERABLE_STATUS_META,
  DELIVERABLE_TYPES,
  LINK_KIND_LABEL,
  METRIC_KEYS,
  REACTIONS,
  REVIEW_META,
  type Deliverable,
  type DeliverableAttachment,
  type DeliverableLink,
  type DeliverableLinkKind,
  type DeliverableStatus,
  type MetricKey,
  type ReviewDecision,
} from "@/lib/workspace-types";
import { DropZone, EmptyBox, ListSkeleton, MediaThumb, PersonLine, SectionHead, fileHref, uploadAll, when, type TabProps } from "@/components/campaigns/workspace/shared";

type Filter = "all" | "mine" | DeliverableStatus;

type Draft = {
  id?: string;
  title: string;
  type: string;
  platform: string;
  dueDate: string;
  description: string;
  caption: string;
  hashtags: string;
  attachments: DeliverableAttachment[];
  links: DeliverableLink[];
};

const emptyDraft = (): Draft => ({ title: "", type: "Short video", platform: "TikTok", dueDate: "", description: "", caption: "", hashtags: "", attachments: [], links: [{ kind: "video", url: "", label: "" }] });

const draftOf = (item: Deliverable): Draft => ({
  id: item.id,
  title: item.title,
  type: item.type,
  platform: item.platform,
  dueDate: item.dueDate,
  description: item.description,
  caption: item.caption,
  hashtags: item.hashtags,
  attachments: item.attachments,
  links: item.links.length ? item.links : [{ kind: "video", url: "", label: "" }],
});

const METRIC_LABEL: Record<MetricKey, string> = { views: "Views", likes: "Likes", comments: "Comments", shares: "Shares", saves: "Saves", reach: "Reach", clicks: "Clicks", orders: "Orders" };

function Stars({ value, onChange, size = "h-4 w-4" }: { value: number; onChange?: (next: number) => void; size?: string }) {
  return (
    <span className="stars" role={onChange ? "radiogroup" : undefined} aria-label={`${value} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button key={star} type="button" data-on={star <= value} disabled={!onChange} aria-label={`${star} star${star === 1 ? "" : "s"}`} onClick={() => onChange?.(star === value ? 0 : star)}>
          <Star className={`${size} ${star <= value ? "fill-current" : ""}`} />
        </button>
      ))}
    </span>
  );
}

function StatusPill({ status }: { status: DeliverableStatus }) {
  const meta = DELIVERABLE_STATUS_META[status];
  return <span className="tone-pill" data-tone={meta.tone}>{meta.label}</span>;
}

export function DeliverablesTab({ campaignId, data }: TabProps) {
  const url = `/api/campaigns/${campaignId}/deliverables`;
  const me = data.me.id;
  const [items, setItems] = useState<Deliverable[] | null>(null);
  const [canSubmit, setCanSubmit] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState("");

  useEffect(() => {
    async function run() {
      try {
        const result = await api<{ items: Deliverable[]; canSubmit: boolean }>(url);
        setItems(result.items);
        setCanSubmit(result.canSubmit);
      } catch (err) {
        setItems([]);
        toast.error(errorText(err));
      }
    }
    void run();
  }, [url]);

  function replace(item: Deliverable) {
    setItems((list) => (list ?? []).map((row) => (row.id === item.id ? item : row)));
  }

  async function act(id: string, body: Record<string, unknown>, success?: string) {
    try {
      const result = await api<{ item: Deliverable }>(`${url}/${id}`, { method: "PATCH", json: body });
      replace(result.item);
      if (success) toast.success(success);
      return true;
    } catch (err) {
      toast.error(errorText(err));
      return false;
    }
  }

  async function save() {
    if (!draft) return;
    setSaving("Saving…");
    const body = { ...draft, links: draft.links.filter((link) => link.url.trim()) };
    try {
      if (draft.id) {
        const result = await api<{ item: Deliverable }>(`${url}/${draft.id}`, { method: "PATCH", json: { action: "edit", ...body } });
        replace(result.item);
        toast.success(result.item.status === "submitted" ? "Saved and sent for review." : "Saved.");
      } else {
        const result = await api<{ item: Deliverable }>(url, { method: "POST", json: body });
        setItems((list) => [result.item, ...(list ?? [])]);
        toast.success("Submitted. Campaign Leads get a message to review it.");
      }
      setDraft(null);
    } catch (err) {
      toast.error(errorText(err));
    }
    setSaving("");
  }

  async function remove(item: Deliverable) {
    if (!window.confirm(`Delete “${item.title}” and its files for everyone?`)) return;
    try {
      await api(`${url}/${item.id}`, { method: "DELETE" });
      setItems((list) => (list ?? []).filter((row) => row.id !== item.id));
      setOpenId(null);
      toast.success("Deleted.");
    } catch (err) {
      toast.error(errorText(err));
    }
  }

  const counts = (key: Filter) => (items ?? []).filter((item) => (key === "all" ? true : key === "mine" ? item.creator?.id === me : item.status === key)).length;
  const shown = (items ?? []).filter((item) => (filter === "all" ? true : filter === "mine" ? item.creator?.id === me : item.status === filter));
  const open = openId ? items?.find((item) => item.id === openId) ?? null : null;
  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    ...(canSubmit ? [{ id: "mine" as Filter, label: "Mine" }] : []),
    { id: "submitted", label: "To review" },
    { id: "changes", label: "Changes requested" },
    { id: "approved", label: "Approved" },
    { id: "published", label: "Live" },
    { id: "rejected", label: "Not approved" },
  ];

  return (
    <section>
      <SectionHead title="Creator content" hint="KOL / KOC and agencies post their content here. The brand side reviews, rates and comments; every version and decision is kept.">
        {canSubmit ? <button type="button" className="btn btn-primary btn-sm" onClick={() => setDraft(emptyDraft())}><Plus className="h-3.5 w-3.5" /> Submit content</button> : null}
      </SectionHead>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {filters.map((item) => (
          <button key={item.id} type="button" className="chip" data-active={filter === item.id} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>
            <span>{item.label}</span>
            <span className="chip-count">{counts(item.id)}</span>
          </button>
        ))}
      </div>

      <div className="mt-4">
        {items === null ? (
          <ListSkeleton />
        ) : shown.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((item) => {
              const cover = item.attachments.find((file) => file.kind !== "file") ?? item.attachments[0];
              return (
                <button key={item.id} type="button" className="card group flex flex-col overflow-hidden !p-0 text-left transition-all hover:-translate-y-0.5 hover:shadow-lift" onClick={() => setOpenId(item.id)}>
                  <span className="relative block aspect-[16/10] bg-cream">
                    {cover ? <MediaThumb item={cover} rounded="rounded-none" /> : (
                      <span className="grid h-full place-items-center text-sage-dark"><Link2 className="h-7 w-7" /></span>
                    )}
                    <span className="absolute left-3 top-3"><StatusPill status={item.status} /></span>
                    {item.version > 1 ? <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-ink">v{item.version}</span> : null}
                  </span>
                  <span className="flex flex-1 flex-col p-4">
                    <span className="line-clamp-2 text-[14px] font-semibold text-ink">{item.title}</span>
                    <span className="mt-0.5 text-[12px] text-ink-faint">{item.type} · {item.platform}{item.dueDate ? ` · due ${new Date(item.dueDate).toLocaleDateString("en-GB")}` : ""}</span>
                    <span className="mt-3 flex items-center justify-between gap-2">
                      <PersonLine person={item.creator} />
                      <span className="flex shrink-0 items-center gap-2.5 text-[12px] text-ink-faint">
                        {item.averageRating ? <span className="inline-flex items-center gap-0.5"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />{item.averageRating}</span> : null}
                        {item.reactions.length ? <span>{item.reactions.map((reaction) => reaction.emoji).join("")} {item.reactions.reduce((sum, reaction) => sum + reaction.count, 0)}</span> : null}
                        <span className="inline-flex items-center gap-0.5"><MessageCircle className="h-3.5 w-3.5" />{item.comments.length}</span>
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <EmptyBox icon={<Clapperboard className="h-5 w-5" />} title={filter === "all" ? "No content yet" : "Nothing here"} text={canSubmit ? "Upload your video, photos or files — or paste a link if the video is too large — and send it for review." : "Creators post their drafts and published content here for you to review."}>
            {canSubmit && filter === "all" ? <button type="button" className="btn btn-primary btn-sm" onClick={() => setDraft(emptyDraft())}><Plus className="h-3.5 w-3.5" /> Submit content</button> : null}
          </EmptyBox>
        )}
      </div>

      {open ? <DetailModal item={open} onClose={() => setOpenId(null)} act={act} onEdit={() => { setDraft(draftOf(open)); setOpenId(null); }} onDelete={() => remove(open)} /> : null}
      {draft ? <DraftModal draft={draft} setDraft={setDraft} saving={saving} setSaving={setSaving} onSave={save} /> : null}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Submit / edit                                                       */
/* ------------------------------------------------------------------ */

function DraftModal({ draft, setDraft, saving, setSaving, onSave }: { draft: Draft; setDraft: (next: Draft | null) => void; saving: string; setSaving: (value: string) => void; onSave: () => void }) {
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft({ ...draft, [key]: value });

  async function addFiles(files: File[]) {
    if (draft.attachments.length + files.length > DELIVERABLE_LIMITS.attachments) {
      toast.error(`Up to ${DELIVERABLE_LIMITS.attachments} files. For more, share a Drive folder link.`);
      return;
    }
    try {
      setSaving(`Uploading 0 of ${files.length}…`);
      const uploaded = await uploadAll(files, (count) => setSaving(`Uploading ${count} of ${files.length}…`));
      setDraft({ ...draft, attachments: [...draft.attachments, ...uploaded.map((file) => ({ kind: file.kind === "image" || file.kind === "video" ? file.kind : "file", url: file.url, name: file.name, size: file.size, mime: file.mime }) as DeliverableAttachment)] });
    } catch (err) {
      toast.error(`${errorText(err)} For large videos, paste a Drive or YouTube link instead.`);
    }
    setSaving("");
  }

  function setLink(index: number, patch: Partial<DeliverableLink>) {
    set("links", draft.links.map((link, i) => (i === index ? { ...link, ...patch } : link)));
  }

  return (
    <Modal
      open
      onClose={() => (saving ? undefined : setDraft(null))}
      title={draft.id ? "Edit content" : "Submit content for review"}
      description={draft.id ? "Changing the content sends it back for review as a new version. Older reviews stay in the history." : "Add the files, or links when the video is too large. Reviewers get a message."}
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-secondary" disabled={Boolean(saving)} onClick={() => setDraft(null)}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={Boolean(saving)} onClick={onSave}><Send className="h-3.5 w-3.5" /> {saving || (draft.id ? "Save" : "Submit")}</button>
        </>
      }
    >
      <div className="grid gap-4">
        <label className="grid gap-1.5">
          <span className="field-label">Title</span>
          <input className="input" autoFocus maxLength={DELIVERABLE_LIMITS.title} placeholder="e.g. TikTok unboxing — draft 1" value={draft.title} onChange={(event) => set("title", event.target.value)} />
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1.5">
            <span className="field-label">Content type</span>
            <select className="input" value={draft.type} onChange={(event) => set("type", event.target.value)}>
              {DELIVERABLE_TYPES.map((type) => <option key={type}>{type}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5">
            <span className="field-label">Platform</span>
            <select className="input" value={draft.platform} onChange={(event) => set("platform", event.target.value)}>
              {DELIVERABLE_PLATFORMS.map((platform) => <option key={platform}>{platform}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5">
            <span className="field-label">Planned post date</span>
            <input type="date" className="input" value={draft.dueDate} onChange={(event) => set("dueDate", event.target.value)} />
          </label>
        </div>

        <div className="grid gap-2">
          <span className="field-label">Files</span>
          <DropZone busy={saving} label="Drop the video, photos or files here" hint="Images 8 MB, videos 60 MB, files 20 MB. Bigger? Add a link below." onFiles={addFiles} />
          {draft.attachments.length ? (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {draft.attachments.map((file, index) => (
                <li key={file.url} className="relative aspect-square">
                  <MediaThumb item={file} />
                  <button type="button" className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-white/90 text-ink shadow" aria-label={`Remove ${file.name}`} onClick={() => set("attachments", draft.attachments.filter((_, i) => i !== index))}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="grid gap-2">
          <span className="field-label">Links</span>
          {draft.links.map((link, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-[11rem_minmax(0,1fr)_10rem_auto]">
              <select className="input" value={link.kind} onChange={(event) => setLink(index, { kind: event.target.value as DeliverableLinkKind })}>
                {(Object.keys(LINK_KIND_LABEL) as DeliverableLinkKind[]).map((kind) => <option key={kind} value={kind}>{LINK_KIND_LABEL[kind]}</option>)}
              </select>
              <input className="input" placeholder="https://…" value={link.url} onChange={(event) => setLink(index, { url: event.target.value })} />
              <input className="input" placeholder="Label (optional)" maxLength={DELIVERABLE_LIMITS.linkLabel} value={link.label} onChange={(event) => setLink(index, { label: event.target.value })} />
              <button type="button" className="icon-button" aria-label="Remove link" onClick={() => set("links", draft.links.filter((_, i) => i !== index))}><X className="h-4 w-4" /></button>
            </div>
          ))}
          {draft.links.length < DELIVERABLE_LIMITS.links ? (
            <button type="button" className="btn btn-secondary btn-sm w-fit" onClick={() => set("links", [...draft.links, { kind: "other", url: "", label: "" }])}><Plus className="h-3.5 w-3.5" /> Add a link</button>
          ) : null}
          <p className="text-[11.5px] text-ink-faint">Video links (Drive, YouTube), the published post, your social profile, a shop page…</p>
        </div>

        <label className="grid gap-1.5">
          <span className="field-label">Notes for reviewers</span>
          <textarea className="input min-h-[4.5rem]" maxLength={DELIVERABLE_LIMITS.description} placeholder="Idea, what changed in this version, anything to check" value={draft.description} onChange={(event) => set("description", event.target.value)} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1.5">
            <span className="field-label">Post caption</span>
            <textarea className="input min-h-[4.5rem]" maxLength={DELIVERABLE_LIMITS.caption} value={draft.caption} onChange={(event) => set("caption", event.target.value)} />
          </label>
          <label className="grid gap-1.5">
            <span className="field-label">Hashtags & mentions</span>
            <textarea className="input min-h-[4.5rem]" maxLength={DELIVERABLE_LIMITS.hashtags} placeholder="#brand #campaign @brand" value={draft.hashtags} onChange={(event) => set("hashtags", event.target.value)} />
          </label>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Detail: content, review, reactions, comments, results               */
/* ------------------------------------------------------------------ */

function DetailModal({
  item,
  onClose,
  act,
  onEdit,
  onDelete,
}: {
  item: Deliverable;
  onClose: () => void;
  act: (id: string, body: Record<string, unknown>, success?: string) => Promise<boolean>;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [decision, setDecision] = useState<ReviewDecision | null>(null);
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [publish, setPublish] = useState<{ url: string; date: string } | null>(null);
  const [metrics, setMetrics] = useState<Record<MetricKey, string> | null>(null);

  async function review() {
    if (!decision) return;
    setBusy(true);
    if (await act(item.id, { action: "review", decision, rating: rating || null, note }, decision === "approve" ? "Approved. The creator gets a message." : "Sent to the creator.")) {
      setDecision(null);
      setRating(0);
      setNote("");
    }
    setBusy(false);
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!comment.trim()) return;
    setBusy(true);
    if (await act(item.id, { action: "comment", text: comment })) setComment("");
    setBusy(false);
  }

  async function goLive() {
    if (!publish) return;
    const links = [...item.links.filter((link) => link.kind !== "post"), { kind: "post", url: publish.url.trim(), label: "Published post" }];
    setBusy(true);
    if (await act(item.id, { action: "publish", links, publishedAt: publish.date }, "Marked as live.")) setPublish(null);
    setBusy(false);
  }

  async function saveMetrics() {
    if (!metrics) return;
    const body = Object.fromEntries(Object.entries(metrics).map(([key, value]) => [key, value.replace(/[^\d]/g, "")]));
    setBusy(true);
    if (await act(item.id, { action: "metrics", metrics: body }, "Results saved.")) setMetrics(null);
    setBusy(false);
  }

  const hasMetrics = METRIC_KEYS.some((key) => typeof item.metrics[key] === "number");

  return (
    <Modal
      open
      onClose={onClose}
      title={item.title}
      description={`${item.type} · ${item.platform} · version ${item.version} · by ${item.creator?.username ?? "a former member"}`}
      size="lg"
      footer={
        <>
          {item.canDelete ? <button type="button" className="btn btn-secondary mr-auto !text-danger" onClick={onDelete}><Trash2 className="h-3.5 w-3.5" /> Delete</button> : null}
          {item.canEdit && item.status !== "published" ? <button type="button" className="btn btn-secondary" onClick={onEdit}><Pencil className="h-3.5 w-3.5" /> Edit / new version</button> : null}
          {item.canEdit && item.status === "approved" ? (
            <button type="button" className="btn btn-primary" onClick={() => setPublish({ url: item.links.find((link) => link.kind === "post")?.url ?? "", date: new Date().toISOString().slice(0, 10) })}><Rocket className="h-3.5 w-3.5" /> Mark as live</button>
          ) : null}
          <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
        </>
      }
    >
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={item.status} />
          {item.averageRating ? <span className="inline-flex items-center gap-1 text-[12.5px] text-ink-soft"><Stars value={Math.round(item.averageRating)} size="h-3.5 w-3.5" /> {item.averageRating}</span> : null}
          {item.dueDate ? <span className="text-[12px] text-ink-faint">Planned {new Date(item.dueDate).toLocaleDateString("en-GB")}</span> : null}
          {item.publishedAt ? <span className="text-[12px] text-ink-faint">· Live since {new Date(item.publishedAt).toLocaleDateString("en-GB")}</span> : null}
        </div>

        {publish ? (
          <div className="grid gap-2 rounded-2xl border border-sage/40 bg-mist/50 p-4">
            <p className="text-[13px] font-semibold text-ink">Link to the published post</p>
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_10rem]">
              <input className="input" placeholder="https://www.tiktok.com/@you/video/…" value={publish.url} onChange={(event) => setPublish({ ...publish, url: event.target.value })} autoFocus />
              <input type="date" className="input" value={publish.date} onChange={(event) => setPublish({ ...publish, date: event.target.value })} />
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={goLive}>Mark as live</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPublish(null)}>Cancel</button>
            </div>
          </div>
        ) : null}

        {item.attachments.length ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {item.attachments.map((file) =>
              file.kind === "video" ? (
                <video key={file.url} src={file.url} controls playsInline className="max-h-[55vh] w-full rounded-2xl bg-black" />
              ) : file.kind === "image" ? (
                <a key={file.url} href={file.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={file.url} alt={file.name} className="max-h-[55vh] w-full object-contain" />
                </a>
              ) : (
                <a key={file.url} href={fileHref(file)} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl border border-line bg-cream/60 px-4 py-3 text-[13px] font-medium text-ink hover:border-moss">
                  <ExternalLink className="h-4 w-4" /> {file.name}
                </a>
              ),
            )}
          </div>
        ) : null}

        {item.links.length ? (
          <ul className="grid gap-1.5">
            {item.links.map((link) => (
              <li key={link.url}>
                <a href={link.url} target="_blank" rel="noreferrer noopener" className="flex items-center gap-3 rounded-2xl border border-line bg-white/70 px-4 py-2.5 transition-colors hover:border-moss">
                  <Link2 className="h-4 w-4 shrink-0 text-sage-dark" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] font-semibold text-ink">{link.label || LINK_KIND_LABEL[link.kind]}</span>
                    <span className="block truncate text-[12px] text-ink-faint">{link.url}</span>
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-faint" />
                </a>
              </li>
            ))}
          </ul>
        ) : null}

        {item.description || item.caption || item.hashtags ? (
          <div className="grid gap-3 rounded-2xl bg-cream/60 p-4 text-[13px]">
            {item.description ? <div><p className="meta-label">Notes</p><p className="mt-1 whitespace-pre-wrap text-ink">{item.description}</p></div> : null}
            {item.caption ? <div><p className="meta-label">Caption</p><p className="mt-1 whitespace-pre-wrap text-ink">{item.caption}</p></div> : null}
            {item.hashtags ? <div><p className="meta-label">Hashtags</p><p className="mt-1 text-sage-dark">{item.hashtags}</p></div> : null}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-1.5">
          {REACTIONS.map((emoji) => {
            const reaction = item.reactions.find((row) => row.emoji === emoji);
            return (
              <button key={emoji} type="button" className="reaction-chip" data-mine={Boolean(reaction?.mine)} title={reaction ? reaction.people.join(", ") : "React"} onClick={() => act(item.id, { action: "react", emoji })}>
                <span>{emoji}</span>
                {reaction ? <span className="text-[11.5px] font-semibold text-ink-soft">{reaction.count}</span> : null}
              </button>
            );
          })}
        </div>

        {item.status === "published" || hasMetrics || (item.canEdit && item.status === "approved") ? (
          <div className="rounded-2xl border border-line p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-[13.5px] font-semibold text-ink"><BarChart3 className="h-4 w-4" /> Results</p>
              {item.canEdit && !metrics ? (
                <button type="button" className="text-[12.5px] font-semibold text-sage-dark hover:underline" onClick={() => setMetrics(Object.fromEntries(METRIC_KEYS.map((key) => [key, item.metrics[key] !== undefined ? String(item.metrics[key]) : ""])) as Record<MetricKey, string>)}>Update</button>
              ) : null}
            </div>
            {metrics ? (
              <div className="mt-3 grid gap-2">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {METRIC_KEYS.map((key) => (
                    <label key={key} className="grid gap-1">
                      <span className="text-[11.5px] text-ink-faint">{METRIC_LABEL[key]}</span>
                      <input className="input" inputMode="numeric" value={metrics[key]} onChange={(event) => setMetrics({ ...metrics, [key]: event.target.value })} />
                    </label>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={saveMetrics}>Save results</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMetrics(null)}>Cancel</button>
                </div>
              </div>
            ) : hasMetrics ? (
              <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {METRIC_KEYS.filter((key) => typeof item.metrics[key] === "number").map((key) => (
                  <div key={key} className="rounded-xl bg-cream/60 px-3 py-2">
                    <dt className="text-[11px] text-ink-faint">{METRIC_LABEL[key]}</dt>
                    <dd className="text-[15px] font-semibold text-ink">{item.metrics[key]!.toLocaleString("vi-VN")}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-2 text-[12.5px] text-ink-soft">No results yet. The creator adds views, likes and more once the post is live.</p>
            )}
            {item.metricsUpdatedAt ? <p className="mt-2 text-[11px] text-ink-faint">Updated {timeAgo(item.metricsUpdatedAt)}</p> : null}
          </div>
        ) : null}

        {item.canReview && item.status !== "published" ? (
          <div className="rounded-2xl border border-sage/40 bg-mist/40 p-4">
            <p className="text-[13.5px] font-semibold text-ink">Your review of version {item.version}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(["approve", "changes", "reject"] as ReviewDecision[]).map((option) => (
                <button key={option} type="button" className="chip" data-active={decision === option} onClick={() => setDecision(option)}>
                  {option === "approve" ? "Approve" : option === "changes" ? "Ask for changes" : "Don't approve"}
                </button>
              ))}
            </div>
            {decision ? (
              <div className="mt-3 grid gap-2">
                <div className="flex items-center gap-2 text-[12.5px] text-ink-soft">Rating <Stars value={rating} onChange={setRating} /></div>
                <textarea className="input min-h-[4rem]" maxLength={DELIVERABLE_LIMITS.reviewNote} placeholder={decision === "approve" ? "Optional note" : "What should change?"} value={note} onChange={(event) => setNote(event.target.value)} />
                <button type="button" className="btn btn-primary btn-sm w-fit" disabled={busy} onClick={review}><BadgeCheck className="h-3.5 w-3.5" /> Send review</button>
              </div>
            ) : null}
          </div>
        ) : null}

        {item.reviews.length ? (
          <div>
            <p className="meta-label">Review history</p>
            <ol className="mt-2 grid gap-2">
              {[...item.reviews].reverse().map((entry) => (
                <li key={entry.id} className="rounded-2xl border border-line bg-white/70 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <PersonLine person={entry.reviewer} />
                    <span className="tone-pill" data-tone={REVIEW_META[entry.decision].tone}>{REVIEW_META[entry.decision].label}</span>
                    {entry.rating ? <Stars value={entry.rating} size="h-3 w-3" /> : null}
                    <span className="ml-auto text-[11.5px] text-ink-faint">v{entry.version} · {when(entry.at)}</span>
                  </div>
                  {entry.note ? <p className="mt-1.5 whitespace-pre-wrap text-[13px] text-ink">{entry.note}</p> : null}
                </li>
              ))}
            </ol>
          </div>
        ) : null}

        <div>
          <p className="meta-label">Comments · {item.comments.length}</p>
          <ul className="mt-2 grid gap-2">
            {item.comments.map((entry) => (
              <li key={entry.id} className="group rounded-2xl bg-cream/60 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <PersonLine person={entry.author} extra={when(entry.at)} />
                  {entry.canDelete ? (
                    <button type="button" className="ml-auto text-[11.5px] text-ink-faint opacity-0 transition-opacity hover:text-danger group-hover:opacity-100" onClick={() => act(item.id, { action: "uncomment", commentId: entry.id })}>Delete</button>
                  ) : null}
                </div>
                <p className="mt-1 whitespace-pre-wrap text-[13px] text-ink">{entry.text}</p>
              </li>
            ))}
          </ul>
          <form onSubmit={send} className="mt-2 flex gap-2">
            <input className="input flex-1" placeholder="Write a comment…" maxLength={DELIVERABLE_LIMITS.comment} value={comment} onChange={(event) => setComment(event.target.value)} />
            <button type="submit" className="btn btn-primary" disabled={busy || !comment.trim()}><Send className="h-3.5 w-3.5" /></button>
          </form>
        </div>
      </div>
    </Modal>
  );
}

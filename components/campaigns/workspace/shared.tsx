"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "react-toastify";
import { FileText, Film, Inbox, Search, Upload } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Modal } from "@/components/campaigns/controls";
import { api, errorText } from "@/components/planner/shared";
import { checkFile, uploadAttachment } from "@/components/chat/chat-utils";
import { openFileHref, type Attachment } from "@/lib/chat-types";
import { ORIGIN_LABEL, type CampaignRole, type CampaignStatus, type CompanyRef, type MemberOrigin, type PersonRef } from "@/lib/campaign-types";
import type { DocumentSummary } from "@/lib/doc-types";
import type { WorkspaceMember } from "@/lib/workspace-types";

/** What /api/campaigns/{id}/dashboard returns. */
export type DashboardData = {
  campaign: { id: string; name: string; status: CampaignStatus; brand: CompanyRef; agency: CompanyRef | null; startDate: string; endDate: string; currency: string; timezone: string; /** The brand or its agency has Pro. */ pro: boolean };
  me: { id: string; role: CampaignRole; origin: MemberOrigin; canContract: boolean; lead: boolean };
  members: WorkspaceMember[];
  contracts: DocumentSummary[];
  documents: DocumentSummary[];
  stats: { signed: number; waiting: number; drafts: number; mine: number; owed: number };
};

export type TabProps = {
  campaignId: string;
  data: DashboardData;
  /** Reload the header data (members, contracts, files). */
  refresh: () => Promise<void>;
  /** Jump to another tab. */
  go: (tab: string) => void;
};

/* ------------------------------------------------------------------ */
/* Loading a list from the API                                         */
/* ------------------------------------------------------------------ */

export function useList<T>(url: string | null) {
  const [items, setItems] = useState<T[] | null>(null);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    if (!url) return;
    try {
      const data = await api<{ items: T[] }>(url);
      setItems(data.items);
      setError("");
    } catch (err) {
      setError(errorText(err, "Could not load this list."));
    }
  }, [url]);

  useEffect(() => {
    async function run() {
      await reload();
    }
    void run();
  }, [reload]);

  return { items, setItems, error, reload };
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

export function SectionHead({ title, hint, children }: { title: string; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="section-title">{title}</h2>
        {hint ? <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-ink-soft">{hint}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}

export function EmptyBox({ icon, title, text, children }: { icon?: ReactNode; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="rounded-panel border border-dashed border-line bg-white/55 px-6 py-12 text-center">
      <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-mist text-sage-dark">{icon ?? <Inbox className="h-5 w-5" />}</span>
      <p className="mt-4 text-[14px] font-semibold text-ink">{title}</p>
      {text ? <p className="mx-auto mt-1.5 max-w-md text-[12.5px] leading-relaxed text-ink-soft">{text}</p> : null}
      {children ? <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div> : null}
    </div>
  );
}

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="grid gap-3">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="h-20 animate-pulse rounded-card bg-white/55" />
      ))}
    </div>
  );
}

export function PersonLine({ person, extra, size = "xs" }: { person: PersonRef | null; extra?: ReactNode; size?: "xs" | "sm" }) {
  if (!person) return <span className="text-[12px] text-ink-faint">Former member</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <Avatar src={person.avatarUrl} name={person.username} size="sm" className={size === "xs" ? "!h-6 !w-6 !text-[9px]" : ""} />
      <span className="truncate text-[12.5px] font-medium text-ink">{person.username}</span>
      {extra ? <span className="truncate text-[11.5px] text-ink-faint">{extra}</span> : null}
    </span>
  );
}

export function memberLabel(member: WorkspaceMember) {
  return `${member.person.username} · ${ORIGIN_LABEL[member.origin]}`;
}

export function MemberSelect({
  members,
  value,
  onChange,
  placeholder = "Nobody",
  exclude,
  id,
}: {
  members: WorkspaceMember[];
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
  exclude?: string;
  id?: string;
}) {
  return (
    <select id={id} className="field" value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">{placeholder}</option>
      {members
        .filter((member) => member.person.id !== exclude)
        .map((member) => (
          <option key={member.person.id} value={member.person.id}>
            {memberLabel(member)}
          </option>
        ))}
    </select>
  );
}

export function when(value: string) {
  const date = new Date(value);
  return date.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/* ------------------------------------------------------------------ */
/* Uploads                                                             */
/* ------------------------------------------------------------------ */

/** Uploads files one by one; stops at the first one the server rejects. */
export async function uploadAll(files: File[], onStep?: (done: number) => void): Promise<Attachment[]> {
  for (const file of files) {
    const problem = checkFile(file);
    if (problem) throw new Error(problem);
  }
  const out: Attachment[] = [];
  for (const file of files) {
    out.push(await uploadAttachment(file));
    onStep?.(out.length);
  }
  return out;
}

export function DropZone({
  accept,
  multiple = true,
  busy,
  label,
  hint,
  onFiles,
}: {
  accept?: string;
  multiple?: boolean;
  busy?: string;
  label: string;
  hint: string;
  onFiles: (files: File[]) => void;
}) {
  const [over, setOver] = useState(false);
  return (
    <label
      className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed px-4 py-6 text-center transition-colors ${
        over ? "border-sage bg-mist/70" : "border-line bg-cream/50 hover:border-moss"
      }`}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const files = Array.from(event.dataTransfer.files);
        if (files.length) onFiles(multiple ? files : files.slice(0, 1));
      }}
    >
      <Upload className="h-5 w-5 text-sage-dark" />
      <span className="text-[13px] font-semibold text-ink">{busy || label}</span>
      <span className="text-[11.5px] text-ink-faint">{hint}</span>
      <input
        type="file"
        className="sr-only"
        accept={accept}
        multiple={multiple}
        disabled={Boolean(busy)}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </label>
  );
}

/** Image, video or file preview that opens the original. */
export function MediaThumb({ item, className = "", rounded = "rounded-2xl" }: { item: { kind: string; url: string; name: string }; className?: string; rounded?: string }) {
  if (item.kind === "image") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={item.url} alt={item.name} loading="lazy" className={`h-full w-full object-cover ${rounded} ${className}`} />;
  }
  if (item.kind === "video") {
    return (
      <span className={`relative block h-full w-full overflow-hidden bg-ink/90 ${rounded} ${className}`}>
        <video src={item.url} preload="metadata" muted playsInline className="h-full w-full object-cover opacity-90" />
        <span className="absolute inset-0 grid place-items-center text-white"><Film className="h-6 w-6 drop-shadow" /></span>
      </span>
    );
  }
  return (
    <span className={`grid h-full w-full place-items-center bg-cream text-sage-dark ${rounded} ${className}`}>
      <span className="flex flex-col items-center gap-1 px-2 text-center">
        <FileText className="h-6 w-6" />
        <span className="line-clamp-2 break-all text-[11px] text-ink-soft">{item.name}</span>
      </span>
    </span>
  );
}

export function fileHref(item: { kind: string; url: string; name: string }, download = false) {
  return item.kind === "file" ? openFileHref(item.url, item.name, download) : item.url;
}

/* ------------------------------------------------------------------ */
/* Post an item from my own planner                                     */
/* ------------------------------------------------------------------ */

export function PostFromPlanner({
  open,
  onClose,
  campaignId,
  kind,
  onPosted,
}: {
  open: boolean;
  onClose: () => void;
  campaignId: string;
  kind: "notes" | "todos" | "events";
  onPosted: () => void;
}) {
  const noun = kind === "notes" ? "note" : kind === "todos" ? "to-do" : "event";
  const { items } = useList<{ id: string; title: string }>(open ? `/api/campaigns/${campaignId}/workspace/${kind}?postable=1` : null);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState("");
  const shown = (items ?? []).filter((item) => item.title.toLowerCase().includes(query.trim().toLowerCase()));

  async function post(id: string) {
    setBusy(id);
    try {
      await api(`/api/campaigns/${campaignId}/workspace/${kind}`, { method: "POST", json: { fromId: id } });
      toast.success(`Your ${noun} is on the dashboard now. It stays in your own planner too.`);
      onPosted();
      onClose();
    } catch (err) {
      toast.error(errorText(err));
    }
    setBusy("");
  }

  return (
    <Modal open={open} onClose={onClose} title={`Post one of your ${noun}s`} description={`Everyone in the campaign sees it. Edits you make in your planner show here too.`} size="md">
      <label className="relative block">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
        <input className="field !pl-10" placeholder={`Search your ${noun}s`} value={query} onChange={(event) => setQuery(event.target.value)} autoFocus />
      </label>
      <ul className="mt-3 grid max-h-[50vh] gap-1.5 overflow-y-auto">
        {items === null ? (
          <li className="h-12 animate-pulse rounded-2xl bg-cream" />
        ) : shown.length ? (
          shown.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3 text-left transition-colors hover:border-moss disabled:opacity-60"
                disabled={Boolean(busy)}
                onClick={() => post(item.id)}
              >
                <span className="truncate text-[13.5px] font-medium text-ink">{item.title}</span>
                <span className="shrink-0 text-[12px] font-semibold text-sage-dark">{busy === item.id ? "Posting…" : "Post"}</span>
              </button>
            </li>
          ))
        ) : (
          <li className="rounded-2xl bg-cream/70 px-4 py-6 text-center text-[13px] text-ink-soft">
            {items.length ? "Nothing matches." : `You have no ${noun}s to post. Create one right here instead.`}
          </li>
        )}
      </ul>
    </Modal>
  );
}

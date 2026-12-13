"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { FilePlus2, FolderOpen, Monitor, Search } from "lucide-react";
import { createFile } from "@/components/files/files-hub";
import { KindIcon, timeAgo } from "@/components/files/shared";
import { api, errorText } from "@/components/planner/shared";
import { DropZone, fileHref } from "@/components/campaigns/workspace/shared";
import { docCells, sheetCells } from "@/lib/collabo-sheet";
import { TEMPLATES, type DocumentSummary, type DocumentView, type TemplateId } from "@/lib/doc-types";
import { readSheets, type Cell } from "@/lib/sheet-read";
import type { CampaignAsset } from "@/lib/workspace-types";

export type PickedFile = { name: string; sheets: { name: string; rows: Cell[][] }[] };
type Item = { id: string; name: string; note: string; kind: "doc" | "sheet"; read: () => Promise<PickedFile> };

const MAX_SIZE = 25 * 1024 * 1024;

async function readFile(file: File, maxRows: number): Promise<PickedFile> {
  if (file.size > MAX_SIZE) throw new Error("This file is larger than 25 MB. Export a shorter period.");
  return { name: file.name, sheets: await readSheets(file, maxRows) };
}

async function listItems(campaignId: string, docs: boolean, maxRows: number): Promise<Item[]> {
  const [{ documents }, { items }] = await Promise.all([
    api<{ documents: DocumentSummary[] }>("/api/documents"),
    api<{ items: CampaignAsset[] }>(`/api/campaigns/${campaignId}/assets?category=file`),
  ]);
  const made = documents.flatMap((file): Item[] => {
    if (file.kind !== "sheet" && !(docs && file.kind === "doc")) return [];
    const kind = file.kind;
    return [{
      id: file.id,
      name: file.title,
      kind,
      note: `${file.mine ? "Yours" : `From ${file.owner.username}`}${file.campaign ? ` · ${file.campaign.name}` : ""} · edited ${timeAgo(file.updatedAt)}`,
      read: async () => {
        const { document } = await api<{ document: DocumentView }>(`/api/documents/${file.id}`);
        return { name: document.title, sheets: [{ name: "", rows: kind === "sheet" && document.sheet ? sheetCells(document.sheet) : docCells(document.html) }] };
      },
    }];
  });
  const uploaded = items.filter((item) => /\.(xlsx|csv|tsv)$/i.test(item.name)).map((item): Item => ({
    id: item.id,
    name: item.name,
    kind: "sheet",
    note: `Uploaded to this campaign · ${timeAgo(item.createdAt)}`,
    read: async () => {
      const response = await fetch(fileHref(item));
      if (!response.ok) throw new Error("We couldn't open this file. It may have been deleted.");
      return readFile(new File([await response.blob()], item.name), maxRows);
    },
  }));
  return [...made, ...uploaded];
}

/** Takes a table from this computer or from the files on Collabo. */
export function FileSource({ campaignId, docs = false, maxRows, hint, templates, busy, onPick }: {
  campaignId: string;
  /** Docs can be picked too, not only sheets. */
  docs?: boolean;
  maxRows: number;
  hint: string;
  templates: TemplateId[];
  busy: string;
  /** Reads the rows. The promise settles when the window has what it needs. */
  onPick: (read: () => Promise<PickedFile>) => void;
}) {
  const router = useRouter();
  const [from, setFrom] = useState<"computer" | "collabo">("computer");
  const [items, setItems] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState("");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState("");

  useEffect(() => {
    if (from !== "collabo") return;
    let live = true;
    listItems(campaignId, docs, maxRows).then((found) => { if (live) { setItems(found); setFailed(""); } }, (err) => { if (live) setFailed(errorText(err, "Could not load your files.")); });
    return () => { live = false; };
  }, [from, campaignId, docs, maxRows]);

  async function create(id: TemplateId) {
    const template = TEMPLATES.find((item) => item.id === id);
    if (!template) return;
    setCreating(id);
    try {
      const { id: fileId } = await createFile(template.kind, id, { fillFrom: campaignId });
      toast.success("Created in your Files. Fill it in, then pick it here.");
      router.push(`/app/files/${fileId}`);
    } catch (err) {
      toast.error(errorText(err));
      setCreating("");
    }
  }

  const needle = query.trim().toLowerCase();
  const shown = (items ?? []).filter((item) => !needle || item.name.toLowerCase().includes(needle));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Where the file is">
        <button type="button" className="chip inline-flex items-center gap-1.5" data-active={from === "computer"} aria-pressed={from === "computer"} disabled={Boolean(busy)} onClick={() => setFrom("computer")}><Monitor className="h-3.5 w-3.5" /> This computer</button>
        <button type="button" className="chip inline-flex items-center gap-1.5" data-active={from === "collabo"} aria-pressed={from === "collabo"} disabled={Boolean(busy)} onClick={() => setFrom("collabo")}><FolderOpen className="h-3.5 w-3.5" /> Files on Collabo</button>
      </div>
      {from === "computer" ? (
        <DropZone accept=".xlsx,.csv,.tsv,.txt" multiple={false} busy={busy} label="Choose a file or drop it here" hint={hint} onFiles={([file]) => onPick(() => readFile(file, maxRows))} />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input className="field !pl-10" placeholder="Search files" aria-label="Search files" value={query} maxLength={80} onChange={(event) => setQuery(event.target.value)} />
          </label>
          {busy ? <p role="status" className="text-[12.5px] font-medium text-sage-dark">{busy}</p> : null}
          {failed ? <p role="alert" className="alert alert-error">{failed}</p> : (
            <ul className="grid max-h-72 grid-cols-[minmax(0,1fr)] gap-1.5 overflow-y-auto pr-1">
              {items === null ? <li className="h-12 animate-pulse rounded-2xl bg-cream" /> : shown.length ? shown.map((item) => (
                <li key={item.id}>
                  <button type="button" className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3 text-left transition-colors hover:border-moss disabled:opacity-60" disabled={Boolean(busy)} onClick={() => onPick(item.read)}>
                    <KindIcon kind={item.kind} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium text-ink">{item.name}</span>
                      <span className="block truncate text-[11.5px] text-ink-faint">{item.note}</span>
                    </span>
                  </button>
                </li>
              )) : <li className="rounded-2xl bg-cream/70 px-4 py-6 text-center text-[13px] text-ink-soft">{items.length ? "Nothing matches." : docs ? "You have no docs or sheets yet." : "You have no sheets yet."}</li>}
            </ul>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-ink-soft">
        <span>No file yet?</span>
        {templates.map((id) => {
          const template = TEMPLATES.find((item) => item.id === id);
          return template ? <button key={id} type="button" className="inline-flex items-center gap-1.5 font-medium text-sage-dark hover:underline disabled:opacity-60" disabled={Boolean(creating || busy)} onClick={() => void create(id)}><FilePlus2 className="h-3.5 w-3.5" /> {creating === id ? "Creating…" : `${template.title} (${template.kind})`}</button> : null;
        })}
      </div>
    </div>
  );
}

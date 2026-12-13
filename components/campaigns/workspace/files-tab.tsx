"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Download, ExternalLink, FilePlus2, FolderOpen, LayoutTemplate, Lock, Search, Sheet, Trash2, Upload } from "lucide-react";
import { Modal, formatBytes } from "@/components/campaigns/controls";
import { ContextMenu, useMenu } from "@/components/files/context-menu";
import { useFileActions } from "@/components/files/file-actions";
import { FileCard, createFile } from "@/components/files/files-hub";
import { KindIcon, timeAgo } from "@/components/files/shared";
import { api, errorText } from "@/components/planner/shared";
import { TEMPLATES, type DocumentSummary, type TemplateId } from "@/lib/doc-types";
import type { CampaignAsset } from "@/lib/workspace-types";
import { DropZone, EmptyBox, ListSkeleton, PersonLine, SectionHead, fileHref, uploadAll, useList, type TabProps } from "@/components/campaigns/workspace/shared";

function PostFileModal({ open, onClose, campaignId, onPosted }: { open: boolean; onClose: () => void; campaignId: string; onPosted: () => void }) {
  const [files, setFiles] = useState<DocumentSummary[] | null>(null);
  const [query, setQuery] = useState("");
  const [access, setAccess] = useState<"view" | "edit">("edit");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    if (!open) return;
    async function run() {
      try {
        const data = await api<{ documents: DocumentSummary[] }>("/api/documents");
        setFiles(data.documents.filter((file) => file.mine && file.kind !== "contract" && file.campaign?.id !== campaignId));
      } catch {
        setFiles([]);
      }
    }
    void run();
  }, [open, campaignId]);

  async function post(file: DocumentSummary) {
    setBusy(file.id);
    try {
      await api(`/api/documents/${file.id}`, { method: "PATCH", json: { sharing: { campaignId, campaignAccess: access } } });
      toast.success(`“${file.title}” is on the dashboard now.`);
      onPosted();
      onClose();
    } catch (err) {
      toast.error(errorText(err));
    }
    setBusy("");
  }

  const q = query.trim().toLowerCase();
  const shown = (files ?? []).filter((file) => !q || file.title.toLowerCase().includes(q));

  return (
    <Modal open={open} onClose={onClose} title="Post one of your files" description="Docs and sheets you own. A file posted from another campaign moves here." size="md">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="relative block flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input className="field !pl-10" placeholder="Search your files" value={query} onChange={(event) => setQuery(event.target.value)} autoFocus />
        </label>
        <select className="field sm:!w-44" value={access} onChange={(event) => setAccess(event.target.value === "view" ? "view" : "edit")} aria-label="Access">
          <option value="edit">Everyone can edit</option>
          <option value="view">View only</option>
        </select>
      </div>
      <ul className="mt-3 grid max-h-[50vh] gap-1.5 overflow-y-auto">
        {files === null ? (
          <li className="h-12 animate-pulse rounded-2xl bg-cream" />
        ) : shown.length ? (
          shown.map((file) => (
            <li key={file.id}>
              <button type="button" className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3 text-left transition-colors hover:border-moss disabled:opacity-60" disabled={Boolean(busy)} onClick={() => post(file)}>
                <KindIcon kind={file.kind} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium text-ink">{file.title}</span>
                  <span className="block truncate text-[11.5px] text-ink-faint">{file.campaign ? `On ${file.campaign.name}` : "Private"} · edited {timeAgo(file.updatedAt)}</span>
                </span>
                <span className="shrink-0 text-[12px] font-semibold text-sage-dark">{busy === file.id ? "Posting…" : "Post"}</span>
              </button>
            </li>
          ))
        ) : (
          <li className="rounded-2xl bg-cream/70 px-4 py-6 text-center text-[13px] text-ink-soft">{files.length ? "Nothing matches." : "You have no other docs or sheets."}</li>
        )}
      </ul>
    </Modal>
  );
}

export function FilesTab({ campaignId, data, refresh }: TabProps) {
  const router = useRouter();
  const uploads = useList<CampaignAsset>(`/api/campaigns/${campaignId}/assets?category=file`);
  const [creating, setCreating] = useState("");
  const [uploading, setUploading] = useState("");
  const [postOpen, setPostOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const { menu, close, openAt } = useMenu();
  const actions = useFileActions({ onDeleted: () => void refresh(), onDuplicated: () => void refresh() });

  async function create(kind: "doc" | "sheet", template: TemplateId, isPrivate = false) {
    setCreating(template);
    try {
      const result = await createFile(kind, template, isPrivate ? { fillFrom: campaignId } : { campaignId });
      toast.success(isPrivate ? "Created in your Files. Only you can see it." : kind === "doc" ? "Doc created on the dashboard." : "Sheet created on the dashboard.");
      router.push(`/app/files/${result.id}`);
    } catch (err) {
      toast.error(errorText(err));
      setCreating("");
    }
  }

  async function upload(files: File[]) {
    try {
      setUploading(`Uploading 0 of ${files.length}…`);
      const done = await uploadAll(files, (count) => setUploading(`Uploading ${count} of ${files.length}…`));
      const result = await api<{ items: CampaignAsset[] }>(`/api/campaigns/${campaignId}/assets`, { method: "POST", json: { category: "file", files: done } });
      uploads.setItems((list) => [...result.items, ...(list ?? [])]);
      toast.success(done.length === 1 ? "File uploaded." : `${done.length} files uploaded.`);
    } catch (err) {
      toast.error(errorText(err));
    }
    setUploading("");
  }

  async function removeUpload(item: CampaignAsset) {
    if (!window.confirm(`Delete “${item.name}” for everyone?`)) return;
    try {
      await api(`/api/campaigns/${campaignId}/assets/${item.id}`, { method: "DELETE" });
      uploads.setItems((list) => (list ?? []).filter((row) => row.id !== item.id));
      toast.success("File deleted.");
    } catch (err) {
      toast.error(errorText(err));
    }
  }

  return (
    <div className="space-y-6">
      <section>
        <SectionHead title="Docs & sheets" hint="Edited together in Collabo. Right-click a file for copy, print, download and more.">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPostOpen(true)}><Upload className="h-3.5 w-3.5" /> From my files</button>
          <button type="button" className="btn btn-secondary btn-sm" disabled={Boolean(creating)} onClick={() => setTemplatesOpen(true)}><LayoutTemplate className="h-3.5 w-3.5" /> Templates</button>
          <button type="button" className="btn btn-secondary btn-sm" disabled={Boolean(creating)} onClick={() => create("doc", "brief")}><FilePlus2 className="h-3.5 w-3.5" /> {creating === "brief" ? "Creating…" : "Brief"}</button>
          <button type="button" className="btn btn-secondary btn-sm" disabled={Boolean(creating)} onClick={() => create("sheet", "content-plan")}><Sheet className="h-3.5 w-3.5" /> {creating === "content-plan" ? "Creating…" : "Schedule"}</button>
          <button type="button" className="btn btn-primary btn-sm" disabled={Boolean(creating)} onClick={() => create("doc", "blank-doc")}><FilePlus2 className="h-3.5 w-3.5" /> {creating === "blank-doc" ? "Creating…" : "Blank doc"}</button>
        </SectionHead>
        <div className="mt-4">
          {data.documents.length ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {data.documents.map((file) => <FileCard key={file.id} file={file} onMenu={(target, at) => openAt(at.x, at.y, actions.items(target))} />)}
            </div>
          ) : (
            <EmptyBox icon={<FolderOpen className="h-5 w-5" />} title="No docs or sheets yet" text="Create a brief or a content schedule, or post one of your own files." />
          )}
        </div>
      </section>

      <section>
        <SectionHead title="Uploaded files" hint="PDFs, decks, spreadsheets and other files from your computer. Up to 20 MB each." />
        <div className="mt-4 grid gap-3">
          <DropZone busy={uploading} label="Drop files here or click to upload" hint="PDF, Word, Excel, PowerPoint, ZIP, images, audio…" onFiles={upload} />
          {uploads.items === null ? (
            <ListSkeleton rows={2} />
          ) : uploads.items.length ? (
            <ul className="card divide-y divide-line !p-0">
              {uploads.items.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cream text-[10px] font-bold uppercase text-sage-dark">{item.name.split(".").pop()?.slice(0, 4) || "file"}</span>
                  <span className="min-w-0 flex-1">
                    <a href={fileHref(item)} target="_blank" rel="noreferrer" className="block truncate text-[13.5px] font-semibold text-ink hover:text-sage-dark">{item.name}</a>
                    <span className="block truncate text-[11.5px] text-ink-faint">{formatBytes(item.size)} · {timeAgo(item.createdAt)}</span>
                  </span>
                  <PersonLine person={item.uploader} />
                  <span className="flex shrink-0 items-center gap-1">
                    <a href={fileHref(item)} target="_blank" rel="noreferrer" className="icon-button !h-8 !w-8" aria-label="Open"><ExternalLink className="h-3.5 w-3.5" /></a>
                    <a href={fileHref(item, true)} className="icon-button !h-8 !w-8" aria-label="Download"><Download className="h-3.5 w-3.5" /></a>
                    {item.canDelete ? (
                      <button type="button" className="icon-button !h-8 !w-8 hover:!text-danger" aria-label="Delete" onClick={() => removeUpload(item)}><Trash2 className="h-3.5 w-3.5" /></button>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>

      <PostFileModal open={postOpen} onClose={() => setPostOpen(false)} campaignId={campaignId} onPosted={() => void refresh()} />
      <Modal open={templatesOpen} onClose={() => (creating ? undefined : setTemplatesOpen(false))} size="lg" title="Start from a template" description="Names of this campaign and its products are filled in where they fit.">
        <ul className="grid gap-2 sm:grid-cols-2">
          {TEMPLATES.map((item) => (
            <li key={item.id}>
              <button type="button" className="flex h-full w-full items-start gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3 text-left transition-colors hover:border-moss disabled:opacity-60" disabled={Boolean(creating)} onClick={() => create(item.kind, item.id, item.money)}>
                <KindIcon kind={item.kind} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-medium text-ink">{creating === item.id ? "Creating…" : item.title}</span>
                  <span className="block text-[11.5px] leading-snug text-ink-faint">{item.description}</span>
                  {item.money ? <span className="mt-1 flex items-center gap-1 text-[11.5px] font-medium text-sage-dark"><Lock className="h-3 w-3" /> Only you, until you share it</span> : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>
      <ContextMenu menu={menu} onClose={close} />
      {actions.dialog}
    </div>
  );
}

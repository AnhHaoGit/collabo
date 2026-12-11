"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { Copy, Download, ExternalLink, FileText, Link2, Printer, Share2, Trash2 } from "lucide-react";
import { Modal } from "@/components/campaigns/controls";
import type { MenuEntry } from "@/components/files/context-menu";
import { api, errorText } from "@/components/planner/shared";
import { EXPORT_META, exportFile, exportFormats, type ExportFormat } from "@/lib/file-export";
import type { DocumentSummary, DocumentView } from "@/lib/doc-types";

type AnyFile = DocumentSummary | DocumentView;

/** Signed or sent contracts stay as a record, so they can't be deleted. */
export function canDelete(file: AnyFile) {
  return file.mine && (!file.contractStatus || file.contractStatus === "draft" || file.contractStatus === "void");
}

async function loadFull(file: AnyFile): Promise<DocumentView> {
  if ("rev" in file) return file;
  const data = await api<{ document: DocumentView }>(`/api/documents/${file.id}`);
  return data.document;
}

/**
 * The actions every file offers (open, copy, print, export, delete), used by
 * the file cards, their right-click menu and the editor's "⋯" menu.
 */
export function useFileActions({
  onDeleted,
  onDuplicated,
  onShare,
  flush,
}: { onDeleted?: (id: string) => void; onDuplicated?: (id: string) => void; onShare?: () => void; flush?: () => Promise<unknown> } = {}) {
  const router = useRouter();
  const [target, setTarget] = useState<AnyFile | null>(null);
  const [busy, setBusy] = useState(false);

  async function duplicate(file: AnyFile) {
    try {
      /* In the editor: save pending typing first so the copy has it. */
      await flush?.();
      const data = await api<{ id: string }>(`/api/documents/${file.id}`, { method: "POST", json: { action: "duplicate" } });
      toast.success(`Copy of “${file.title}” created.`);
      if (onDuplicated) onDuplicated(data.id);
      else router.push(`/app/files/${data.id}`);
    } catch (error) {
      toast.error(errorText(error, "Could not copy this file."));
    }
  }

  async function download(file: AnyFile, format: ExportFormat) {
    const pending = format === "pdf" ? null : toast.loading(`Preparing ${EXPORT_META[format].label}…`);
    try {
      exportFile(await loadFull(file), format);
      if (pending) toast.update(pending, { render: "Download started.", type: "success", isLoading: false, autoClose: 2000 });
    } catch (error) {
      const text = errorText(error, "Could not export this file.");
      if (pending) toast.update(pending, { render: text, type: "error", isLoading: false, autoClose: 4000 });
      else toast.error(text);
    }
  }

  async function copyLink(file: AnyFile) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/app/files/${file.id}`);
      toast.success("Link copied. Only people with access can open it.");
    } catch {
      toast.error("Your browser blocked the clipboard.");
    }
  }

  async function remove() {
    if (!target) return;
    setBusy(true);
    try {
      await api(`/api/documents/${target.id}`, { method: "DELETE" });
      toast.success(`“${target.title}” deleted.`);
      onDeleted?.(target.id);
      setTarget(null);
    } catch (error) {
      toast.error(errorText(error, "Could not delete this file."));
    }
    setBusy(false);
  }

  function items(file: AnyFile, { inEditor = false }: { inEditor?: boolean } = {}): MenuEntry[] {
    const formats = exportFormats(file.kind);
    return [
      ...(inEditor
        ? []
        : ([
            { label: "Open", icon: <FileText className="h-3.5 w-3.5" />, onSelect: () => router.push(`/app/files/${file.id}`) },
            { label: "Open in new tab", icon: <ExternalLink className="h-3.5 w-3.5" />, onSelect: () => window.open(`/app/files/${file.id}`, "_blank", "noopener") },
            "divider",
          ] as MenuEntry[])),
      ...(onShare && file.mine && file.kind !== "contract" ? [{ label: "Share…", icon: <Share2 className="h-3.5 w-3.5" />, onSelect: onShare } as MenuEntry] : []),
      ...(file.kind !== "contract" ? [{ label: "Make a copy", icon: <Copy className="h-3.5 w-3.5" />, onSelect: () => void duplicate(file) } as MenuEntry] : []),
      { label: "Copy link", icon: <Link2 className="h-3.5 w-3.5" />, onSelect: () => void copyLink(file) },
      { label: "Print", icon: <Printer className="h-3.5 w-3.5" />, onSelect: () => window.open(`/app/print/${file.id}?print=1`, "_blank", "noopener") },
      "divider",
      { heading: "Download as" },
      ...formats.map((format) => ({ label: EXPORT_META[format].label, icon: <Download className="h-3.5 w-3.5" />, onSelect: () => void download(file, format) }) as MenuEntry),
      ...(file.mine ? (["divider"] as MenuEntry[]) : []),
      ...(file.mine
        ? [
            {
              label: "Delete",
              icon: <Trash2 className="h-3.5 w-3.5" />,
              danger: true,
              disabled: !canDelete(file),
              onSelect: () => setTarget(file),
            } as MenuEntry,
          ]
        : []),
    ];
  }

  const dialog = (
    <Modal
      open={Boolean(target)}
      onClose={() => (busy ? undefined : setTarget(null))}
      title={`Delete “${target?.title ?? ""}”?`}
      description="Everyone it was shared with loses access. You can't undo this."
      icon={<Trash2 className="h-[18px] w-[18px]" />}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setTarget(null)}>Keep it</button>
          <button type="button" className="btn btn-primary !bg-danger" disabled={busy} onClick={() => void remove()}>{busy ? "Deleting…" : "Delete"}</button>
        </>
      }
    />
  );

  return { items, dialog, duplicate, download, askDelete: setTarget };
}

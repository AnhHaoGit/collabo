"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { Eye, Loader2, PencilLine, Search, SendHorizontal } from "lucide-react";
import { Modal } from "@/components/campaigns/controls";
import { KindIcon, timeAgo } from "@/components/files/shared";
import { api, errorText } from "@/components/planner/shared";
import type { DocAccess, DocumentSummary } from "@/lib/doc-types";

/** Pick one of my Collabo docs or sheets and send it into this chat. */
export function SendCollaboFileModal({ open, onClose, conversationId }: { open: boolean; onClose: () => void; conversationId: string }) {
  const [files, setFiles] = useState<DocumentSummary[] | null>(null);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [access, setAccess] = useState<DocAccess>("view");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    async function run() {
      try {
        const data = await api<{ documents: DocumentSummary[] }>("/api/documents");
        if (active) setFiles(data.documents.filter((file) => file.mine && file.kind !== "contract"));
      } catch (error) {
        if (active) {
          setFiles([]);
          toast.error(errorText(error, "Could not load your files."));
        }
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [open]);

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (files ?? []).filter((file) => !needle || file.title.toLowerCase().includes(needle));
  }, [files, query]);

  function close() {
    setPicked(null);
    setQuery("");
    setAccess("view");
    onClose();
  }

  async function send(id = picked) {
    if (!id) return;
    setSending(true);
    try {
      await api(`/api/documents/${id}/share`, { method: "POST", json: { conversationId, access } });
      toast.success("File sent to the chat.");
      close();
    } catch (error) {
      toast.error(errorText(error, "Could not send this file."));
    }
    setSending(false);
  }

  return (
    <Modal
      open={open}
      onClose={close}
      size="md"
      title="Send a Collabo file"
      description="Share one of your docs or sheets. People in this chat open it in Collabo."
      icon={<SendHorizontal className="h-[18px] w-[18px]" />}
      footer={
        <>
          <div className="seg-group mr-auto" role="radiogroup" aria-label="What the chat can do">
            <button type="button" role="radio" aria-checked={access === "view"} className="seg" data-active={access === "view"} onClick={() => setAccess("view")}>
              <Eye className="h-3.5 w-3.5" /> Can view
            </button>
            <button type="button" role="radio" aria-checked={access === "edit"} className="seg" data-active={access === "edit"} onClick={() => setAccess("edit")}>
              <PencilLine className="h-3.5 w-3.5" /> Can edit
            </button>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={close}>Cancel</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void send()} disabled={!picked || sending}>
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <SendHorizontal className="h-4 w-4" />} Send
          </button>
        </>
      }
    >
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
        <input className="field !pl-10" placeholder="Search your files" value={query} onChange={(event) => setQuery(event.target.value)} autoFocus />
      </div>
      <div className="chat-scroll mt-3 max-h-[min(52vh,420px)] overflow-y-auto">
        {files === null ? (
          <div className="grid place-items-center py-10"><Loader2 className="h-5 w-5 animate-spin text-sage" /></div>
        ) : shown.length ? (
          <ul className="grid gap-1.5" role="listbox" aria-label="Your files">
            {shown.map((file) => (
              <li key={file.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={picked === file.id}
                  onClick={() => setPicked(file.id)}
                  onDoubleClick={() => void send(file.id)}
                  className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors ${
                    picked === file.id ? "border-sage bg-mist/70" : "border-line hover:border-moss hover:bg-cream/60"
                  }`}
                >
                  <KindIcon kind={file.kind} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium text-ink">{file.title || "Untitled"}</span>
                    <span className="block truncate text-[11.5px] text-ink-faint">
                      {file.kind === "sheet" ? "Sheet" : "Doc"} · edited {timeAgo(file.updatedAt)}
                      {file.campaign ? ` · ${file.campaign.name}` : ""}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="py-10 text-center text-[13px] text-ink-faint">
            {files.length ? "No files match." : "You have no docs or sheets yet."}{" "}
            <Link href="/app/files" className="font-medium text-sage-dark underline-offset-2 hover:underline">Open Files</Link>
          </div>
        )}
      </div>
    </Modal>
  );
}

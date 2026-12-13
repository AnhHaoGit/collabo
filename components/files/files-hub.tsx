"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { FilePlus2, FileSignature, LayoutDashboard, MoreHorizontal, Plus, Search, Sheet, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { api, errorText } from "@/components/planner/shared";
import { NewContractModal } from "@/components/files/new-contract";
import { ContextMenu, useMenu } from "@/components/files/context-menu";
import { useFileActions } from "@/components/files/file-actions";
import { ContractPill, KindIcon, VisibilityPill, timeAgo } from "@/components/files/shared";
import { EmptyState, PageHeader, PageShell } from "@/components/ui";
import { WorkspaceTabs } from "@/components/workspace-nav";
import { DOC_KIND_META, PAIR_META, TEMPLATES, type DocKind, type DocumentSummary, type TemplateId } from "@/lib/doc-types";

type Scope = "all" | "mine" | "shared";
type CampaignItem = { id: string; name: string; brand: string; status: string };

export function createFile(kind: "doc" | "sheet", template: TemplateId, extra: { campaignId?: string; /** Uses this campaign's names, but the file stays private. */ fillFrom?: string } = {}) {
  return api<{ id: string }>("/api/documents", { method: "POST", json: { kind, template, campaignId: extra.campaignId, fillFrom: extra.fillFrom, campaignAccess: "edit" } });
}

/** A file tile. Pass `onMenu` to get the "⋯" button and the right-click menu. */
export function FileCard({ file, onMenu }: { file: DocumentSummary; onMenu?: (file: DocumentSummary, at: { x: number; y: number }) => void }) {
  return (
    <div className="group relative h-full">
    <Link
      href={`/app/files/${file.id}`}
      className="card flex h-full flex-col p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift"
      onContextMenu={
        onMenu
          ? (event) => {
              event.preventDefault();
              onMenu(file, { x: event.clientX, y: event.clientY });
            }
          : undefined
      }
    >
      <div className="flex items-start gap-3">
        <KindIcon kind={file.kind} />
        <div className={`min-w-0 flex-1 ${onMenu ? "pr-7" : ""}`}>
          <p className="line-clamp-2 text-[14px] font-semibold leading-snug text-ink group-hover:text-sage-dark">{file.title}</p>
          <p className="mt-0.5 truncate text-[11.5px] text-ink-faint">
            {file.pairType ? PAIR_META[file.pairType].label : DOC_KIND_META[file.kind].label}
            {file.campaign ? ` · ${file.campaign.name}` : ""}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {file.contractStatus ? <ContractPill status={file.contractStatus} /> : null}
        {file.needsMySignature ? <span className="tone-pill" data-tone="danger">Your signature</span> : null}
        <VisibilityPill kind={file.kind} campaign={file.campaign} campaignAccess={file.campaignAccess} chats={file.sharedInChats} />
      </div>
      <div className="mt-auto flex items-center gap-2 pt-4 text-[11.5px] text-ink-faint">
        <Avatar src={file.owner.avatarUrl} name={file.owner.username} size="sm" />
        <span className="min-w-0 flex-1 truncate">{file.mine ? "You" : file.owner.username}</span>
        <span className="shrink-0">Edited {timeAgo(file.updatedAt)}</span>
      </div>
    </Link>
    {onMenu ? (
      <button
        type="button"
        className="absolute right-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-full text-ink-faint opacity-70 transition-all hover:bg-mist hover:text-sage-dark hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100"
        aria-label={`Actions for ${file.title}`}
        aria-haspopup="menu"
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          onMenu(file, { x: rect.right, y: rect.bottom + 6 });
        }}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
    ) : null}
    </div>
  );
}

export function FilesHub() {
  const router = useRouter();
  const [files, setFiles] = useState<DocumentSummary[] | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [kind, setKind] = useState<"all" | DocKind>("all");
  const [scope, setScope] = useState<Scope>("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState<TemplateId | null>(null);
  const [contractOpen, setContractOpen] = useState(false);
  const { menu, close: closeMenu, openAt } = useMenu();
  const actions = useFileActions({
    onDeleted: (id) => setFiles((list) => (list ? list.filter((file) => file.id !== id) : list)),
    onDuplicated: () => void load(),
  });

  const load = useCallback(async () => {
    try {
      const [data, mine] = await Promise.all([api<{ documents: DocumentSummary[] }>("/api/documents"), api<{ campaigns: CampaignItem[] }>("/api/campaigns/mine")]);
      setFiles(data.documents);
      setCampaigns(mine.campaigns);
    } catch (error) {
      toast.error(errorText(error, "Could not load your files."));
      setFiles([]);
    }
  }, []);

  useEffect(() => {
    async function run() {
      /* Coming back from the editor: the router may have kept this page's state,
         including a template that was "Creating…". Unlock the templates again. */
      setCreating(null);
      await load();
    }
    void run();
    if (new URLSearchParams(window.location.search).get("new") === "contract") {
      const timer = setTimeout(() => setContractOpen(true), 0);
      return () => clearTimeout(timer);
    }
  }, [load]);

  async function create(template: TemplateId) {
    const item = TEMPLATES.find((entry) => entry.id === template);
    if (!item) return;
    setCreating(template);
    try {
      const data = await createFile(item.kind, template);
      toast.success(`${item.title} created.`);
      router.push(`/app/files/${data.id}`);
    } catch (error) {
      toast.error(errorText(error));
    }
    setCreating(null);
  }

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (files ?? []).filter((file) => {
      if (kind !== "all" && file.kind !== kind) return false;
      if (scope === "mine" && !file.mine) return false;
      if (scope === "shared" && file.mine) return false;
      if (needle && !`${file.title} ${file.campaign?.name ?? ""} ${file.owner.username}`.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [files, kind, scope, query]);

  const toSign = (files ?? []).filter((file) => file.needsMySignature);
  const counts = {
    all: files?.length ?? 0,
    contract: files?.filter((file) => file.kind === "contract").length ?? 0,
    doc: files?.filter((file) => file.kind === "doc").length ?? 0,
    sheet: files?.filter((file) => file.kind === "sheet").length ?? 0,
  };

  return (
    <PageShell>
      <PageHeader eyebrow="Documents" title="Files" description="Contracts signed by both sides, plus docs and sheets for your campaigns. Everything saves as you type.">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary btn-sm" disabled={Boolean(creating)} onClick={() => create("blank-doc")}>
            <FilePlus2 className="h-3.5 w-3.5" /> Doc
          </button>
          <button type="button" className="btn btn-secondary btn-sm" disabled={Boolean(creating)} onClick={() => create("blank-sheet")}>
            <Sheet className="h-3.5 w-3.5" /> Sheet
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setContractOpen(true)}>
            <FileSignature className="h-3.5 w-3.5" /> New contract
          </button>
        </div>
      </PageHeader>
      <WorkspaceTabs />

      {toSign.length ? (
        <section className="mb-6 rounded-panel border border-[#fde68a] bg-[#fffbeb] p-4 dark-warn sm:p-5">
          <h2 className="flex items-center gap-2 text-[14px] font-semibold text-ink">
            <FileSignature className="h-4 w-4 text-[#b45309]" /> Waiting for your signature
            <span className="tone-pill" data-tone="warn">{toSign.length}</span>
          </h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {toSign.map((file) => (
              <li key={file.id}>
                <Link href={`/app/files/${file.id}`} className="flex items-center gap-3 rounded-2xl border border-line bg-white/85 px-3.5 py-2.5 transition-colors hover:border-moss">
                  <KindIcon kind="contract" size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-ink">{file.title}</span>
                    <span className="block truncate text-[11.5px] text-ink-faint">{file.campaign?.name}</span>
                  </span>
                  <span className="btn btn-primary btn-sm shrink-0">Review</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="templates" className="mb-8">
        <h2 id="templates" className="text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-faint">Start from a template</h2>
        <div className="-mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5 xl:grid-cols-9">
          <button type="button" className="card flex w-40 shrink-0 snap-start flex-col items-start gap-2 p-3.5 text-left transition-all hover:-translate-y-0.5 hover:shadow-lift sm:w-auto" onClick={() => setContractOpen(true)}>
            <KindIcon kind="contract" size="sm" />
            <span className="text-[13px] font-semibold text-ink">Booking contract</span>
            <span className="line-clamp-2 text-[11.5px] leading-snug text-ink-soft">Fee, deliverables, rights, two signatures.</span>
          </button>
          {TEMPLATES.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={Boolean(creating)}
              className="card flex w-40 shrink-0 snap-start flex-col items-start gap-2 p-3.5 text-left transition-all hover:-translate-y-0.5 hover:shadow-lift disabled:opacity-60 sm:w-auto"
              onClick={() => create(item.id)}
            >
              <KindIcon kind={item.kind} size="sm" />
              <span className="text-[13px] font-semibold text-ink">{creating === item.id ? "Creating…" : item.title}</span>
              <span className="line-clamp-2 text-[11.5px] leading-snug text-ink-soft">{item.description}</span>
            </button>
          ))}
        </div>
      </section>

      {campaigns.length ? (
        <section className="mb-8">
          <h2 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-faint">Campaign dashboards</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {campaigns.map((item) => (
              <Link key={item.id} href={`/app/campaigns/${item.id}/dashboard`} className="inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-white/80 px-3.5 py-2 text-[12.5px] text-ink transition-colors hover:border-moss hover:text-sage-dark">
                <LayoutDashboard className="h-3.5 w-3.5 shrink-0 text-sage" />
                <span className="truncate">{item.name}</span>
                <span className="hidden truncate text-ink-faint sm:inline">· {item.brand}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="File type">
          {(
            [
              ["all", "All"],
              ["contract", "Contracts"],
              ["doc", "Docs"],
              ["sheet", "Sheets"],
            ] as const
          ).map(([value, label]) => (
            <button key={value} type="button" role="tab" aria-selected={kind === value} className="chip" data-active={kind === value} onClick={() => setKind(value)}>
              <span>{label}</span>
              <span className="chip-count">{counts[value]}</span>
            </button>
          ))}
        </div>
        <select className="field w-auto rounded-full py-1.5 pl-3 text-[12.5px]" value={scope} onChange={(event) => setScope(event.target.value as Scope)} aria-label="Owner">
          <option value="all">Owned by anyone</option>
          <option value="mine">Owned by me</option>
          <option value="shared">Shared with me</option>
        </select>
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input className="field rounded-full pl-10 pr-9" placeholder="Search files" value={query} maxLength={80} onChange={(event) => setQuery(event.target.value)} aria-label="Search files" />
          {query ? (
            <button type="button" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-faint hover:text-ink" aria-label="Clear search" onClick={() => setQuery("")}>
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </div>

      {files === null ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 6 }, (_, index) => <div key={index} className="h-40 animate-pulse rounded-card bg-white/50" />)}
        </div>
      ) : visible.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {visible.map((file) => <FileCard key={file.id} file={file} onMenu={(target, at) => openAt(at.x, at.y, actions.items(target))} />)}
        </div>
      ) : (
        <EmptyState
          icon={<Plus className="h-[18px] w-[18px]" />}
          title={files.length ? "Nothing matches" : "Your document space is empty"}
          description={files.length ? "Try another filter or search." : "Start from a template above, or draft a contract with a partner in one of your campaigns."}
        />
      )}

      {contractOpen ? <NewContractModal open={contractOpen} onClose={() => setContractOpen(false)} /> : null}
      <ContextMenu menu={menu} onClose={closeMenu} />
      {actions.dialog}
    </PageShell>
  );
}

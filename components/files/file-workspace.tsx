"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "react-toastify";
import { ArrowLeft, Download, FileWarning, MoreHorizontal, Share2 } from "lucide-react";
import { api, errorText } from "@/components/planner/shared";
import { ContractActivity, ContractBanner, ContractTermsForm, PartiesCard, SignModal, runContractAction } from "@/components/files/contract-parts";
import { RichEditor } from "@/components/files/rich-editor";
import { SheetEditor } from "@/components/files/sheet-editor";
import { ContractPill, KindIcon, PresenceStack, SaveIndicator, ShareDialog, VisibilityPill, useAutosave } from "@/components/files/shared";
import { ContextMenu, useMenu, type MenuEntry } from "@/components/files/context-menu";
import { useFileActions } from "@/components/files/file-actions";
import { EXPORT_META, exportFormats } from "@/lib/file-export";
import { PageShell } from "@/components/ui";
import { DOC_LIMITS, SMART_FIELDS, smartFieldText, type ContractTerms, type DocumentView, type SheetData } from "@/lib/doc-types";

export function FilePage({ id }: { id: string }) {
  const [file, setFile] = useState<DocumentView | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<{ document: DocumentView }>(`/api/documents/${id}`);
      setFile(data.document);
      setError("");
    } catch (err) {
      setError(errorText(err, "Could not open this file."));
    }
  }, [id]);

  useEffect(() => {
    async function run() {
      await load();
    }
    void run();
  }, [load]);

  if (error) {
    return (
      <PageShell>
        <div className="mx-auto max-w-md rounded-panel border border-line bg-white/70 px-6 py-14 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-mist text-sage-dark"><FileWarning className="h-5 w-5" /></span>
          <h1 className="mt-4 text-[16px] font-semibold text-ink">Can&apos;t open this file</h1>
          <p className="mt-2 text-[13px] text-ink-soft">{error}</p>
          <Link href="/app/files" className="btn btn-secondary mt-5">Back to Files</Link>
        </div>
      </PageShell>
    );
  }
  if (!file) {
    return (
      <PageShell>
        <div className="h-10 w-64 animate-pulse rounded-full bg-white/60" />
        <div className="mt-5 h-[60vh] animate-pulse rounded-panel bg-white/50" />
      </PageShell>
    );
  }
  return <Workspace key={file.id} initial={file} />;
}

/* Field-by-field merge: keep what I changed, take the rest from theirs. */
function mergeObject<T extends Record<string, unknown>>(base: T, mine: T, theirs: T): T {
  const out = { ...theirs };
  for (const key of Object.keys(mine) as (keyof T)[]) {
    if (JSON.stringify(mine[key]) !== JSON.stringify(base[key])) out[key] = mine[key];
  }
  return out;
}

function mergeSheet(base: SheetData, mine: SheetData, theirs: SheetData): SheetData {
  const sameShape = JSON.stringify(base.columns.map((c) => c.id)) === JSON.stringify(theirs.columns.map((c) => c.id)) && base.rows.length === theirs.rows.length;
  const columnsChangedByMe = JSON.stringify(base.columns) !== JSON.stringify(mine.columns) || base.rows.length !== mine.rows.length;
  if (!sameShape || columnsChangedByMe) return mine;
  const rows = theirs.rows.map((cells, r) => cells.map((cell, c) => (mine.rows[r]?.[c] !== base.rows[r]?.[c] ? (mine.rows[r]?.[c] ?? cell) : cell)));
  return { ...theirs, rows };
}

function Workspace({ initial }: { initial: DocumentView }) {
  const router = useRouter();
  const { data: session } = useSession();
  const [file, setFile] = useState(initial);
  const [title, setTitle] = useState(initial.title);
  const [html, setHtml] = useState(initial.html);
  const [htmlVersion, setHtmlVersion] = useState(0);
  const [sheet, setSheet] = useState<SheetData | null>(initial.sheet);
  const [terms, setTerms] = useState<ContractTerms | null>(initial.contract?.terms ?? null);
  const [tab, setTab] = useState<"terms" | "text" | "activity">("terms");
  const [shareOpen, setShareOpen] = useState(false);
  const { menu, close: closeMenu, fromButton } = useMenu();
  const headRef = useRef<HTMLDivElement>(null);
  const [headHeight, setHeadHeight] = useState(56);
  const [signOpen, setSignOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const base = useRef({ title: initial.title, html: initial.html, sheet: initial.sheet, terms: initial.contract?.terms ?? null });
  const local = useRef({ title: initial.title, html: initial.html, sheet: initial.sheet, terms: initial.contract?.terms ?? null });

  const contract = file.contract;
  const canEdit = file.access === "edit" && (!contract || contract.can.edit);

  const applyRemote = useCallback((latest: DocumentView) => {
    base.current = { title: latest.title, html: latest.html, sheet: latest.sheet, terms: latest.contract?.terms ?? null };
    local.current = { ...base.current };
    setFile(latest);
    setTitle(latest.title);
    setHtml(latest.html);
    setHtmlVersion((n) => n + 1);
    setSheet(latest.sheet);
    setTerms(latest.contract?.terms ?? null);
  }, []);

  const saver = useAutosave({
    id: file.id,
    initialRev: initial.rev,
    enabled: canEdit,
    onRemote: (latest) => {
      applyRemote(latest);
      toast.info(`${latest.updatedBy || "Someone"} updated this file.`, { toastId: `remote-${latest.id}`, autoClose: 2500 });
    },
    onConflict: (latest, pending) => {
      const patch: Record<string, unknown> = {};
      const before = base.current;
      if (pending.title !== undefined) patch.title = local.current.title;
      if (pending.html !== undefined) {
        if (latest.html !== before.html) toast.warning(`${latest.updatedBy || "Someone"} edited the text at the same time. Your version was kept.`, { toastId: "conflict-html" });
        patch.html = local.current.html;
      }
      if (pending.sheet !== undefined && latest.sheet && before.sheet && local.current.sheet) {
        const merged = mergeSheet(before.sheet, local.current.sheet, latest.sheet);
        patch.sheet = merged;
        local.current.sheet = merged;
        setSheet(merged);
      }
      if (pending.terms !== undefined && latest.contract && before.terms && local.current.terms) {
        const merged = mergeObject(before.terms as unknown as Record<string, unknown>, local.current.terms as unknown as Record<string, unknown>, latest.contract.terms as unknown as Record<string, unknown>) as unknown as ContractTerms;
        patch.terms = merged;
        local.current.terms = merged;
        setTerms(merged);
      }
      base.current = { title: latest.title, html: latest.html, sheet: latest.sheet, terms: latest.contract?.terms ?? null };
      setFile((current) => ({ ...latest, title: current.title }));
      return patch;
    },
    onSaved: (result) => {
      base.current = { ...local.current };
      if (result.resetSignatures) {
        toast.warning("You changed a signed version, so both sides need to sign again.");
        void reload();
      } else if (contract) {
        void refreshContract();
      }
    },
  });

  /* After my own action: load the fresh version without a "someone updated" toast. */
  async function reload() {
    try {
      const data = await api<{ document: DocumentView }>(`/api/documents/${file.id}`);
      saver.setRev(data.document.rev);
      applyRemote(data.document);
    } catch (error) {
      toast.error(errorText(error, "Could not refresh this file."));
    }
  }

  /* Contract checks (missing fields, buttons) come from the server after each save. */
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  async function refreshContract() {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(async () => {
      try {
        const data = await api<{ document: DocumentView }>(`/api/documents/${file.id}`);
        saver.setRev(data.document.rev);
        setFile((current) => ({ ...data.document, title: current.title }));
      } catch {
        /* next save refreshes again */
      }
    }, 400);
  }

  function changeTitle(value: string) {
    setTitle(value);
    local.current.title = value;
    if (value.trim()) saver.queue({ title: value.trim().slice(0, DOC_LIMITS.title) });
  }

  function changeHtml(value: string) {
    if (value.length > DOC_LIMITS.html) {
      toast.error("This document is too long to save. Split it into two.", { toastId: "too-long" });
      return;
    }
    local.current.html = value;
    setHtml(value);
    saver.queue({ html: value });
  }

  function changeSheet(next: SheetData) {
    setSheet(next);
    local.current.sheet = next;
    saver.queue({ sheet: next });
  }

  function changeTerms(next: ContractTerms) {
    setTerms(next);
    local.current.terms = next;
    saver.queue({ terms: next });
  }

  async function act(action: string, extra: Record<string, unknown> = {}): Promise<boolean> {
    await saver.flush();
    setBusy(true);
    const result = await runContractAction(file.id, action, { baseRev: saver.rev.current, ...extra });
    setBusy(false);
    if (!result) {
      await reload();
      return false;
    }
    const messages: Record<string, string> = {
      send: "Sent. Both signers got a chat message and an email.",
      sign: "Signed. Thank you!",
      request_changes: "Your note was sent. The contract is back to draft.",
      withdraw: "Moved back to draft.",
      cancel: "Contract cancelled.",
      set_signer: "Signer updated.",
      amend: "Amendment started as a new draft.",
    };
    toast.success(messages[action] ?? "Done.");
    if (action === "amend" && result.id !== file.id) {
      router.push(`/app/files/${result.id}`);
      return true;
    }
    await reload();
    return true;
  }

  const actions = useFileActions({
    onDeleted: () => router.push(file.campaign ? `/app/campaigns/${file.campaign.id}/dashboard` : "/app/files"),
    onShare: () => setShareOpen(true),
    flush: () => saver.flush(),
  });

  /* Toolbars stick right under the header, whatever its height. */
  useEffect(() => {
    const element = headRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setHeadHeight(element.offsetHeight));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  /* Exports and copies use what is on screen now, not what was loaded. */
  function currentFile(): DocumentView {
    return { ...file, title, html, sheet, contract: contract && terms ? { ...contract, terms } : contract };
  }

  function downloadItems(): MenuEntry[] {
    return [
      { heading: "Download as" },
      ...exportFormats(file.kind).map((format) => ({ label: EXPORT_META[format].label, icon: <Download className="h-3.5 w-3.5" />, onSelect: () => void actions.download(currentFile(), format) }) as MenuEntry),
    ];
  }

  const fields = useMemo(() => {
    if (!contract || !terms) return [];
    const view = { campaign: contract.campaign, parties: contract.parties, terms };
    return SMART_FIELDS.map((field) => ({ id: field.id, label: field.label, value: smartFieldText(field.id, view) }));
  }, [contract, terms]);

  const back = file.campaign ? { href: `/app/campaigns/${file.campaign.id}/dashboard`, label: `Back to ${file.campaign.name} dashboard` } : { href: "/app/files", label: "Back to Files" };

  const header = (
    <div ref={headRef} className="file-head no-print">
      <div className="flex items-center gap-2 sm:gap-3">
        <Link href={back.href} className="icon-button !h-9 !w-9 shrink-0" aria-label={back.label} title={back.label}>
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <span className="hidden sm:block"><KindIcon kind={file.kind} size="sm" /></span>
        <div className="min-w-0 flex-1">
          <input
            className="w-full min-w-0 truncate rounded-md bg-transparent px-1 text-[15.5px] font-semibold leading-tight tracking-[-0.01em] text-ink outline-none transition-colors hover:bg-white/70 focus:bg-white sm:text-[16.5px]"
            value={title}
            maxLength={DOC_LIMITS.title}
            readOnly={!canEdit}
            aria-label="File name"
            onChange={(event) => changeTitle(event.target.value)}
            onBlur={() => {
              if (!title.trim()) {
                toast.error("Give the file a name.");
                changeTitle(base.current.title || "Untitled");
              }
            }}
          />
          <div className="flex min-w-0 items-center gap-2 overflow-hidden px-1 text-[11.5px]">
            <SaveIndicator state={saver.state} savedAt={saver.savedAt} readOnly={!canEdit} />
            {contract ? <span className="hidden sm:inline-flex"><ContractPill status={contract.status} /></span> : null}
            <span className="hidden md:inline-flex"><VisibilityPill kind={file.kind} campaign={file.campaign} campaignAccess={file.campaignAccess} chats={file.sharedInChats} /></span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="hidden sm:block"><PresenceStack people={saver.present} /></span>
          <button type="button" className="icon-button !h-9 !w-9" aria-label="Download" title="Download" aria-haspopup="menu" onClick={(event) => fromButton(event.currentTarget, downloadItems())}>
            <Download className="h-4 w-4" />
          </button>
          {file.kind !== "contract" && file.mine ? (
            <button type="button" className="btn btn-primary btn-sm !px-3" onClick={() => setShareOpen(true)} aria-label="Share">
              <Share2 className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Share</span>
            </button>
          ) : null}
          <button type="button" className="icon-button !h-9 !w-9" aria-label="More actions" aria-haspopup="menu" onClick={(event) => fromButton(event.currentTarget, actions.items(currentFile(), { inEditor: true }))}>
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="file-page" style={{ ["--file-head" as string]: `${headHeight}px` }}>
      {header}

      {file.kind === "doc" ? (
        <div className="card mt-3 overflow-clip !p-0">
          <RichEditor html={html} version={htmlVersion} readOnly={!canEdit} onChange={changeHtml} />
        </div>
      ) : null}

      {file.kind === "sheet" && sheet ? (
        <div className="card mt-3 overflow-clip !p-0">
          <SheetEditor sheet={sheet} readOnly={!canEdit} onChange={changeSheet} />
        </div>
      ) : null}

      {contract && terms ? (
        <>
          <div className="mt-3">
            <ContractBanner id={file.id} contract={contract} busy={busy} onAction={act} onOpenSign={() => setSignOpen(true)} />
          </div>
          <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
            <aside className="order-first space-y-5 xl:order-none xl:col-start-2 xl:row-start-1 xl:sticky xl:top-[calc(var(--file-head)+16px)] xl:self-start">
              <PartiesCard contract={contract} busy={busy} onAction={act} onOpenSign={() => setSignOpen(true)} />
              <section className="card p-5">
                <h2 className="section-title">Campaign</h2>
                <p className="mt-2 text-[13.5px] font-semibold text-ink">{contract.campaign.name}</p>
                <p className="text-[12px] text-ink-faint">{contract.campaign.brand.name}</p>
                <Link href={`/app/campaigns/${contract.campaign.id}/dashboard`} className="btn btn-secondary btn-sm mt-3 w-full">Open campaign dashboard</Link>
              </section>
            </aside>
            <div className="card min-w-0 overflow-clip !p-0 xl:col-start-1 xl:row-start-1">
              <div role="tablist" aria-label="Contract sections" className="no-print flex gap-1 overflow-x-auto border-b border-line px-3 pt-3">
                {(
                  [
                    ["terms", "Terms"],
                    ["text", "Contract text"],
                    ["activity", `Activity · ${contract.history.length}`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={tab === key}
                    className={`shrink-0 rounded-t-xl border-b-2 px-4 py-2.5 text-[13px] transition-colors ${tab === key ? "border-sage font-semibold text-sage-dark" : "border-transparent text-ink-soft hover:text-ink"}`}
                    onClick={() => setTab(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {tab === "terms" ? <ContractTermsForm terms={terms} currency={contract!.campaign.currency} onChange={changeTerms} readOnly={!canEdit} /> : null}
              {tab === "text" ? (
                <>
                  {canEdit ? (
                    <p className="no-print border-b border-line bg-cream/60 px-5 py-2.5 text-[12px] text-ink-soft">
                      Highlighted values come from the Terms tab and update by themselves. Use <span className="font-semibold">Insert field</span> to add more.
                    </p>
                  ) : null}
                  <RichEditor html={html} version={htmlVersion} readOnly={!canEdit} onChange={changeHtml} fields={fields} placeholder="Write the contract clauses…" />
                </>
              ) : null}
              {tab === "activity" ? <ContractActivity contract={contract} /> : null}
            </div>
          </div>
          {signOpen ? (
            <SignModal
              open={signOpen}
              onClose={() => setSignOpen(false)}
              contract={contract}
              defaultName={session?.user?.name ?? ""}
              busy={busy}
              onSign={(input) => act("sign", input)}
            />
          ) : null}
        </>
      ) : null}

      {shareOpen ? <ShareDialog open={shareOpen} onClose={() => setShareOpen(false)} file={file} onChanged={() => void reload()} /> : null}

      <ContextMenu menu={menu} onClose={closeMenu} />
      {actions.dialog}
    </div>
  );
}

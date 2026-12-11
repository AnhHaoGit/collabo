"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { Check, CloudOff, FileSignature, FileSpreadsheet, FileText, Globe2, Lock, MessageCircle, Send, Trash2, Users } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Modal } from "@/components/campaigns/controls";
import { api, errorText } from "@/components/planner/shared";
import { CONTRACT_STATUS_META, type ContractStatus, type DocAccess, type DocKind, type DocumentView, type PresenceView } from "@/lib/doc-types";

/* ------------------------------------------------------------------ */
/* HTML allowlist. Every doc is cleaned here before it touches the DOM. */
/* ------------------------------------------------------------------ */

const ALLOWED = new Set(["P", "BR", "H1", "H2", "H3", "STRONG", "B", "EM", "I", "U", "S", "STRIKE", "SUP", "SUB", "UL", "OL", "LI", "A", "BLOCKQUOTE", "HR", "TABLE", "THEAD", "TBODY", "TR", "TH", "TD", "SPAN", "FONT"]);
const RENAME: Record<string, string> = { DIV: "P", B: "STRONG", I: "EM", STRIKE: "S", H4: "H3", H5: "H3", H6: "H3", FONT: "SPAN" };
const ALIGNABLE = new Set(["P", "H1", "H2", "H3", "LI", "TD", "TH"]);

/** Fonts offered in the doc editor. The first one is the app's own font. */
export const DOC_FONTS: { label: string; value: string }[] = [
  { label: "Default", value: "" },
  { label: "Arial", value: "Arial" },
  { label: "Helvetica", value: "Helvetica" },
  { label: "Verdana", value: "Verdana" },
  { label: "Tahoma", value: "Tahoma" },
  { label: "Trebuchet MS", value: "Trebuchet MS" },
  { label: "Times New Roman", value: "Times New Roman" },
  { label: "Georgia", value: "Georgia" },
  { label: "Garamond", value: "Garamond" },
  { label: "Courier New", value: "Courier New" },
  { label: "Comic Sans MS", value: "Comic Sans MS" },
];
const FONT_NAMES = new Set(DOC_FONTS.map((font) => font.value.toLowerCase()).filter(Boolean));
/** execCommand("fontSize") levels 1–7 and the sizes they stand for. */
export const DOC_SIZES: { label: string; level: string; css: string }[] = [
  { label: "10", level: "1", css: "x-small" },
  { label: "13", level: "2", css: "small" },
  { label: "15", level: "3", css: "medium" },
  { label: "18", level: "4", css: "large" },
  { label: "24", level: "5", css: "x-large" },
  { label: "32", level: "6", css: "xx-large" },
  { label: "48", level: "7", css: "xxx-large" },
];
const SIZE_KEYWORDS = new Set(DOC_SIZES.map((size) => size.css));
const MATH_CLASSES = new Set(["math-frac", "math-num", "math-den", "math-sqrt", "math-sign", "math-index", "math-rad"]);

function safeColor(value: string): string {
  const text = value.trim().toLowerCase();
  return /^#[0-9a-f]{3,8}$/.test(text) || /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*[\d.]+\s*)?\)$/.test(text) ? text : "";
}

/* Keeps only font, colour and size from inline styles (and <font> tags). */
function copyTextStyle(from: HTMLElement, to: HTMLElement) {
  const family = (from.style?.fontFamily || from.getAttribute("face") || "").split(",")[0].replace(/["']/g, "").trim();
  if (family && FONT_NAMES.has(family.toLowerCase())) to.style.fontFamily = `"${family}"`;
  const color = safeColor(from.style?.color || from.getAttribute("color") || "");
  if (color) to.style.color = color;
  const background = safeColor(from.style?.backgroundColor || "");
  if (background && background !== "rgba(0, 0, 0, 0)" && background !== "transparent") to.style.backgroundColor = background;
  const size = from.style?.fontSize || "";
  const level = from.getAttribute("size");
  if (SIZE_KEYWORDS.has(size)) to.style.fontSize = size;
  else if (level && DOC_SIZES.some((item) => item.level === level)) to.style.fontSize = DOC_SIZES.find((item) => item.level === level)!.css;
  if (from.style?.fontWeight === "bold" || Number(from.style?.fontWeight) >= 600) to.style.fontWeight = "bold";
  if (from.style?.fontStyle === "italic") to.style.fontStyle = "italic";
}

function cleanNode(node: Node, out: Node, doc: Document) {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      out.appendChild(doc.createTextNode(child.textContent ?? ""));
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const element = child as HTMLElement;
    const tag = RENAME[element.tagName] ?? element.tagName;
    if (!ALLOWED.has(tag)) {
      if (["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "SVG", "MATH", "TEMPLATE"].includes(element.tagName)) continue;
      cleanNode(element, out, doc);
      continue;
    }
    if (tag === "SPAN") {
      const field = element.getAttribute("data-field");
      if (field && /^[a-zA-Z]+$/.test(field)) {
        const span = doc.createElement("span");
        span.setAttribute("data-field", field);
        span.setAttribute("contenteditable", "false");
        out.appendChild(span);
        continue;
      }
      const span = doc.createElement("span");
      const math = Array.from(element.classList).filter((name) => MATH_CLASSES.has(name));
      if (math.length) span.className = math.join(" ");
      copyTextStyle(element, span);
      if (!span.className && !span.getAttribute("style")) {
        cleanNode(element, out, doc);
        continue;
      }
      cleanNode(element, span, doc);
      out.appendChild(span);
      continue;
    }
    const next = doc.createElement(tag);
    if (tag === "A") {
      const href = element.getAttribute("href") ?? "";
      if (/^(https?:|mailto:)/i.test(href.trim())) {
        next.setAttribute("href", href.trim());
        next.setAttribute("target", "_blank");
        next.setAttribute("rel", "noopener noreferrer nofollow");
      }
    }
    if ((tag === "TD" || tag === "TH") && element.getAttribute("colspan")) {
      const span = Number(element.getAttribute("colspan"));
      if (span > 1 && span < 20) next.setAttribute("colspan", String(span));
    }
    const align = element.style?.textAlign;
    if (ALIGNABLE.has(tag) && ["left", "center", "right", "justify"].includes(align)) next.style.textAlign = align;
    cleanNode(element, next, doc);
    out.appendChild(next);
  }
}

export function sanitizeHtml(html: string): string {
  if (typeof window === "undefined") return "";
  const parsed = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const target = document.implementation.createHTMLDocument("");
  const wrapper = target.createElement("div");
  cleanNode(parsed.body, wrapper, target);
  return wrapper.innerHTML;
}

/* ------------------------------------------------------------------ */
/* Autosave + live sync                                                */
/* ------------------------------------------------------------------ */

export type SaveState = "saved" | "dirty" | "saving" | "error";

type SaveResponse = { rev: number; updatedAt: string; resetSignatures: boolean };

export function useAutosave({
  id,
  initialRev,
  enabled,
  delay = 900,
  onConflict,
  onRemote,
  onSaved,
}: {
  id: string;
  initialRev: number;
  enabled: boolean;
  delay?: number;
  /** Someone saved first. Return the patch to send on top of their version, or null to take theirs. */
  onConflict: (latest: DocumentView, pending: Record<string, unknown>) => Record<string, unknown> | null;
  /** Someone else saved while we were idle. */
  onRemote: (latest: DocumentView) => void;
  onSaved?: (result: SaveResponse) => void;
}) {
  const [state, setState] = useState<SaveState>("saved");
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [present, setPresent] = useState<PresenceView[]>([]);
  const revRef = useRef(initialRev);
  const pending = useRef<Record<string, unknown> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef(false);
  const handlers = useRef({ onConflict, onRemote, onSaved });
  const again = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    handlers.current = { onConflict, onRemote, onSaved };
  });

  const flush = useCallback(async (): Promise<void> => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (saving.current || !pending.current) return;
    const patch = pending.current;
    pending.current = null;
    saving.current = true;
    setState("saving");
    try {
      const response = await fetch(`/api/documents/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...patch, baseRev: revRef.current }),
      });
      const data = (await response.json().catch(() => ({}))) as SaveResponse & { error?: string; latest?: DocumentView };
      if (response.status === 409 && data.latest) {
        revRef.current = data.latest.rev;
        const merged = handlers.current.onConflict(data.latest, { ...patch, ...(pending.current ?? {}) });
        pending.current = merged && Object.keys(merged).length ? merged : null;
      } else if (!response.ok) {
        pending.current = { ...patch, ...(pending.current ?? {}) };
        throw new Error(data.error || "Could not save.");
      } else {
        revRef.current = data.rev;
        setSavedAt(new Date());
        handlers.current.onSaved?.(data);
      }
      saving.current = false;
      if (pending.current) {
        setState("dirty");
        timer.current = setTimeout(() => void again.current(), 200);
      } else {
        setState("saved");
      }
    } catch (error) {
      saving.current = false;
      setState("error");
      toast.error(errorText(error, "Could not save. We'll keep trying."), { toastId: `save-${id}` });
      timer.current = setTimeout(() => void again.current(), 5000);
    }
  }, [id]);

  useEffect(() => {
    again.current = flush;
  }, [flush]);

  const queue = useCallback(
    (patch: Record<string, unknown>) => {
      if (!enabled) return;
      pending.current = { ...(pending.current ?? {}), ...patch };
      setState("dirty");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), delay);
    },
    [delay, enabled, flush],
  );

  /* Pick up other people's changes and who else is here. */
  useEffect(() => {
    let active = true;
    async function poll() {
      if (!active || document.hidden) return;
      try {
        const data = await api<{ rev: number; view: DocumentView | null; present: PresenceView[] }>(`/api/documents/${id}/sync?rev=${revRef.current}`);
        if (!active) return;
        setPresent(data.present);
        if (data.view && !pending.current && !saving.current && data.view.rev !== revRef.current) {
          revRef.current = data.view.rev;
          handlers.current.onRemote(data.view);
        }
      } catch {
        /* Offline for a moment: the next poll tries again. */
      }
    }
    void poll();
    const interval = setInterval(() => void poll(), 4000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [id]);

  /* Save what's left when the tab closes or the editor unmounts. */
  useEffect(() => {
    function sendNow() {
      if (!pending.current) return;
      const body = JSON.stringify({ ...pending.current, baseRev: revRef.current });
      pending.current = null;
      void fetch(`/api/documents/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body, keepalive: true });
    }
    function beforeUnload(event: BeforeUnloadEvent) {
      if (pending.current || saving.current) {
        sendNow();
        event.preventDefault();
      }
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      sendNow();
    };
  }, [id]);

  const setRev = useCallback((rev: number) => {
    revRef.current = rev;
  }, []);

  return { state, savedAt, present, queue, flush, setRev, rev: revRef };
}

export function SaveIndicator({ state, savedAt, readOnly }: { state: SaveState; savedAt: Date | null; readOnly?: boolean }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => tick((n) => n + 1), 20_000);
    return () => clearInterval(interval);
  }, []);
  if (readOnly) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-faint">
        <Lock className="h-3.5 w-3.5" /> View only
      </span>
    );
  }
  const label =
    state === "saving" ? "Saving…" : state === "dirty" ? "Unsaved changes" : state === "error" ? "Offline — retrying" : savedAt ? `Saved ${timeAgo(savedAt.toISOString())}` : "All changes saved";
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] text-ink-faint" aria-live="polite">
      {state === "error" ? <CloudOff className="h-3.5 w-3.5 text-danger" /> : <span className="save-dot" data-state={state} />}
      {label}
    </span>
  );
}

export function PresenceStack({ people }: { people: PresenceView[] }) {
  if (!people.length) return null;
  return (
    <div className="flex items-center -space-x-2" title={`${people.map((person) => person.username).join(", ")} ${people.length === 1 ? "is" : "are"} here`}>
      {people.slice(0, 4).map((person) => (
        <span key={person.id} className="rounded-full ring-2 ring-white">
          <Avatar src={person.avatarUrl} name={person.username} size="sm" />
        </span>
      ))}
      {people.length > 4 ? <span className="grid h-8 w-8 place-items-center rounded-full bg-mist text-[11px] font-semibold text-sage-dark ring-2 ring-white">+{people.length - 4}</span> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 45_000) return "just now";
  const minutes = Math.round(diff / 60_000);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function KindIcon({ kind, size = "md" }: { kind: DocKind; size?: "sm" | "md" | "lg" }) {
  const box = size === "sm" ? "h-8 w-8" : size === "lg" ? "h-12 w-12" : "h-10 w-10";
  const icon = size === "lg" ? "h-6 w-6" : size === "sm" ? "h-4 w-4" : "h-5 w-5";
  const Icon = kind === "sheet" ? FileSpreadsheet : kind === "contract" ? FileSignature : FileText;
  return (
    <span className={`kind-icon ${box}`} data-kind={kind} aria-hidden>
      <Icon className={icon} />
    </span>
  );
}

export function ContractPill({ status }: { status: ContractStatus }) {
  const meta = CONTRACT_STATUS_META[status];
  return (
    <span className="tone-pill" data-tone={meta.tone}>
      {status === "signed" ? <Check className="h-3 w-3" /> : null}
      {meta.label}
    </span>
  );
}

export function VisibilityPill({ campaign, campaignAccess, chats, kind }: { campaign: { name: string } | null; campaignAccess: DocAccess | null; chats: number; kind: DocKind }) {
  if (kind === "contract") {
    return (
      <span className="tone-pill" data-tone="muted">
        <Lock className="h-3 w-3" /> Both sides only
      </span>
    );
  }
  if (campaign && campaignAccess) {
    return (
      <span className="tone-pill" data-tone="info" title={`Everyone in ${campaign.name} can ${campaignAccess}`}>
        <Globe2 className="h-3 w-3" /> Campaign · {campaignAccess === "edit" ? "can edit" : "can view"}
      </span>
    );
  }
  if (chats) {
    return (
      <span className="tone-pill" data-tone="info">
        <MessageCircle className="h-3 w-3" /> In {chats} chat{chats === 1 ? "" : "s"}
      </span>
    );
  }
  return (
    <span className="tone-pill" data-tone="muted">
      <Lock className="h-3 w-3" /> Private
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Share dialog for docs and sheets                                    */
/* ------------------------------------------------------------------ */

type ChatOption = { id: string; name: string; type: string };
type CampaignOption = { id: string; name: string; brand: string };

export function ShareDialog({ open, onClose, file, onChanged }: { open: boolean; onClose: () => void; file: DocumentView; onChanged: () => void }) {
  const [campaigns, setCampaigns] = useState<CampaignOption[] | null>(null);
  const [chats, setChats] = useState<ChatOption[] | null>(null);
  const [mode, setMode] = useState<"private" | "campaign">(file.campaign && file.campaignAccess ? "campaign" : "private");
  const [campaignId, setCampaignId] = useState(file.campaign?.id ?? "");
  const [campaignAccess, setCampaignAccess] = useState<DocAccess>(file.campaignAccess ?? "edit");
  const [chatId, setChatId] = useState("");
  const [chatAccess, setChatAccess] = useState<DocAccess>("view");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    async function run() {
      try {
        const [mine, list] = await Promise.all([
          api<{ campaigns: CampaignOption[] }>("/api/campaigns/mine"),
          api<{ items: { id: string; name: string; type: string; peer: { username: string } | null }[] }>("/api/chats"),
        ]);
        if (!active) return;
        setCampaigns(mine.campaigns);
        setChats(list.items.map((item) => ({ id: item.id, name: item.name || item.peer?.username || "Chat", type: item.type })));
      } catch (error) {
        toast.error(errorText(error, "Could not load your campaigns and chats."));
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [open]);

  async function saveVisibility() {
    if (mode === "campaign" && !campaignId) {
      toast.error("Pick a campaign to post to.");
      return;
    }
    setBusy(true);
    try {
      await api(`/api/documents/${file.id}`, {
        method: "PATCH",
        json: { sharing: mode === "campaign" ? { campaignId, campaignAccess } : { campaignId: null } },
      });
      toast.success(mode === "campaign" ? "Posted to the campaign dashboard." : "Only you (and the chats below) can open it now.");
      onChanged();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function sendToChat() {
    if (!chatId) {
      toast.error("Pick a chat.");
      return;
    }
    if (note.length > 500) {
      toast.error("Keep the message under 500 characters.");
      return;
    }
    setBusy(true);
    try {
      await api(`/api/documents/${file.id}/share`, { method: "POST", json: { conversationId: chatId, access: chatAccess, note } });
      toast.success("Sent to the chat.");
      setChatId("");
      setNote("");
      onChanged();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function stopSharing(conversationId: string) {
    setBusy(true);
    try {
      await api(`/api/documents/${file.id}/share?conversationId=${conversationId}`, { method: "DELETE" });
      toast.success("That chat can't open the file anymore.");
      onChanged();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={() => (busy ? undefined : onClose())} title={`Share “${file.title}”`} description="Keep it to yourself, post it to a campaign dashboard, or send it to a chat." icon={<Users className="h-[18px] w-[18px]" />} size="lg">
      <section>
        <h3 className="text-[13px] font-semibold text-ink">Campaign dashboard</h3>
        <div className="seg-group mt-2">
          <button type="button" className="seg" data-active={mode === "private"} onClick={() => setMode("private")}>
            <Lock className="h-3.5 w-3.5" /> Only me
          </button>
          <button type="button" className="seg" data-active={mode === "campaign"} onClick={() => setMode("campaign")}>
            <Globe2 className="h-3.5 w-3.5" /> Post to a campaign
          </button>
        </div>
        {mode === "campaign" ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_170px]">
            <label className="block">
              <span className="field-label">Campaign</span>
              <select className="field" value={campaignId} onChange={(event) => setCampaignId(event.target.value)} disabled={!campaigns}>
                <option value="">{campaigns ? (campaigns.length ? "Pick a campaign" : "You are not in any campaign yet") : "Loading…"}</option>
                {(campaigns ?? []).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {item.brand}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="field-label">Campaign members</span>
              <select className="field" value={campaignAccess} onChange={(event) => setCampaignAccess(event.target.value as DocAccess)}>
                <option value="edit">Can edit</option>
                <option value="view">Can view</option>
              </select>
            </label>
          </div>
        ) : null}
        <div className="mt-3 flex justify-end">
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={saveVisibility}>
            Save
          </button>
        </div>
      </section>

      <section className="mt-5 border-t border-line pt-5">
        <h3 className="text-[13px] font-semibold text-ink">Send to a chat</h3>
        <p className="mt-0.5 text-[12px] text-ink-soft">Everyone in the chat gets a card that opens the file.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_150px]">
          <select className="field" value={chatId} onChange={(event) => setChatId(event.target.value)} disabled={!chats} aria-label="Chat">
            <option value="">{chats ? (chats.length ? "Pick a chat" : "No chats yet") : "Loading…"}</option>
            {(chats ?? []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.type === "group" ? "👥 " : ""}
                {item.name}
              </option>
            ))}
          </select>
          <select className="field" value={chatAccess} onChange={(event) => setChatAccess(event.target.value as DocAccess)} aria-label="Access">
            <option value="view">Can view</option>
            <option value="edit">Can edit</option>
          </select>
        </div>
        <textarea className="field mt-3 min-h-[70px]" maxLength={500} placeholder="Add a message (optional)" value={note} onChange={(event) => setNote(event.target.value)} />
        <div className="mt-3 flex justify-end">
          <button type="button" className="btn btn-primary btn-sm" disabled={busy || !chatId} onClick={sendToChat}>
            <Send className="h-3.5 w-3.5" /> Send
          </button>
        </div>
        {file.chatShares.length ? (
          <ul className="mt-4 grid gap-2">
            {file.chatShares.map((share) => (
              <li key={share.conversationId} className="flex items-center gap-3 rounded-2xl border border-line bg-cream/60 px-3.5 py-2.5">
                <MessageCircle className="h-4 w-4 shrink-0 text-sage" />
                <span className="min-w-0 flex-1 truncate text-[13px] text-ink">{share.name}</span>
                <span className="tag">{share.access === "edit" ? "Can edit" : "Can view"}</span>
                <button type="button" className="icon-button h-8 w-8" aria-label={`Stop sharing with ${share.name}`} disabled={busy} onClick={() => stopSharing(share.conversationId)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </Modal>
  );
}

export function BackToFiles({ campaign }: { campaign: { id: string; name: string } | null }) {
  return (
    <Link
      href={campaign ? `/app/campaigns/${campaign.id}/dashboard` : "/app/files"}
      className="inline-flex max-w-full items-center gap-1.5 truncate text-[12.5px] text-ink-soft transition-colors hover:text-sage-dark"
    >
      ← {campaign ? `${campaign.name} dashboard` : "Files"}
    </Link>
  );
}

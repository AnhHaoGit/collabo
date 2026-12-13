"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { toast } from "react-toastify";
import { CheckIcon, FileIcon, PlusIcon, TrashIcon } from "@/components/icons";
import {
  STATUS_META,
  daysUntil,
  type CampaignFile,
  type CampaignStatus,
  type CompanyRef,
} from "@/lib/campaign-types";
import { openFileHref } from "@/lib/chat-types";
import { useCampaignPlace } from "@/components/campaigns/money";

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

export function Modal({
  open,
  onClose,
  title,
  description,
  icon,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  icon?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  // Callers pass inline handlers; keep the latest in a ref so the effect
  // below only runs when the modal opens/closes (not on every keystroke,
  // which used to steal focus from the field being typed in).
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  const width = size === "sm" ? "max-w-md" : size === "lg" ? "max-w-2xl" : "max-w-lg";

  /* Portal: a transformed ancestor (hover lift on cards) would otherwise
     trap this fixed overlay inside it. */
  return createPortal(
    <div
      className="vv-fixed fixed inset-0 z-[90] flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`rise card max-h-[92dvh] w-full overscroll-contain ${width} overflow-y-auto rounded-b-none p-6 outline-none sm:rounded-b-[var(--radius-card)] sm:p-7`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          {icon ? <span className="icon-chip shrink-0">{icon}</span> : null}
          <div className="min-w-0">
            <h2 id={titleId} className="text-[1.2rem] font-medium leading-snug tracking-[-0.01em] text-ink">
              {title}
            </h2>
            {description ? (
              <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{description}</p>
            ) : null}
          </div>
        </div>
        {children ? <div className="mt-5">{children}</div> : null}
        {footer ? <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

/** Free text tags: Enter or comma adds one. */
export function TagInput({
  value,
  onChange,
  placeholder,
  max = 20,
  prefix,
  ariaLabel,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  max?: number;
  prefix?: string;
  ariaLabel?: string;
}) {
  const [draft, setDraft] = useState("");

  function add(raw: string) {
    const parts = raw
      .split(/[,\n]/)
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => (prefix && !part.startsWith(prefix) ? `${prefix}${part}` : part));
    if (!parts.length) return;
    const next = [...value];
    for (const part of parts) {
      if (next.length >= max) {
        toast.info(`You can add up to ${max}.`);
        break;
      }
      if (!next.some((item) => item.toLowerCase() === part.toLowerCase())) next.push(part);
    }
    onChange(next);
    setDraft("");
  }

  return (
    <div className="field flex min-h-[46px] flex-wrap items-center gap-1.5 py-1.5">
      {value.map((item) => (
        <span key={item} className="tag gap-1 pr-1">
          <span className="max-w-[220px] truncate">{item}</span>
          <button
            type="button"
            className="grid h-4 w-4 place-items-center rounded-full text-ink-faint hover:bg-line hover:text-ink"
            aria-label={`Remove ${item}`}
            onClick={() => onChange(value.filter((entry) => entry !== item))}
          >
            ×
          </button>
        </span>
      ))}
      <input
        className="min-w-[140px] flex-1 bg-transparent py-1 text-[13.5px] outline-none placeholder:text-ink-faint"
        value={draft}
        placeholder={value.length ? "" : placeholder}
        aria-label={ariaLabel ?? placeholder}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === ",") {
            event.preventDefault();
            add(draft);
          } else if (event.key === "Backspace" && !draft && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => add(draft)}
      />
    </div>
  );
}

/** Number input that shows thousands separators. */
export function NumberInput({
  value,
  onChange,
  placeholder,
  suffix,
  decimals = false,
  max,
  invalid,
  ariaLabel,
}: {
  value: number | null;
  onChange: (next: number | null) => void;
  placeholder?: string;
  suffix?: string;
  decimals?: boolean;
  max?: number;
  invalid?: boolean;
  ariaLabel?: string;
}) {
  const { count } = useCampaignPlace();
  const shown = value === null ? "" : decimals ? String(value) : count(value);

  return (
    <div className="relative">
      <input
        className={`field ${suffix ? "pr-14" : ""}`}
        inputMode={decimals ? "decimal" : "numeric"}
        value={shown}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        data-invalid={invalid || undefined}
        onChange={(event) => {
          const raw = decimals
            ? event.target.value.replace(",", ".").replace(/[^\d.]/g, "")
            : event.target.value.replace(/[^\d]/g, "");
          if (!raw) return onChange(null);
          let parsed = Number(raw);
          if (!Number.isFinite(parsed)) return;
          if (max !== undefined) parsed = Math.min(parsed, max);
          onChange(parsed);
        }}
      />
      {suffix ? (
        <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[12px] font-medium text-ink-faint">
          {suffix}
        </span>
      ) : null}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-line bg-cream/60 px-4 py-3">
      <span className="min-w-0">
        <span className="block text-[13.5px] font-medium text-ink">{label}</span>
        {hint ? <span className="mt-0.5 block text-[12px] leading-relaxed text-ink-faint">{hint}</span> : null}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span className="h-6 w-11 rounded-full bg-line transition-colors peer-checked:bg-sage peer-focus-visible:ring-2 peer-focus-visible:ring-sage/40" />
        <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-[#ffffff] shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

/** Pick one of a few options as pill buttons. */
export function OptionPills({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (next: string) => void;
  ariaLabel: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          className="chip"
          data-active={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {value === option.value ? <CheckIcon className="h-3.5 w-3.5" /> : null}
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Many of a few labelled options. */
export function OptionChips({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: readonly { value: string; label: string }[];
  value: string[];
  onChange: (next: string[]) => void;
  ariaLabel: string;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const active = value.includes(option.value);
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            className="chip"
            data-active={active}
            onClick={() =>
              onChange(active ? value.filter((item) => item !== option.value) : [...value, option.value])
            }
          >
            {active ? <CheckIcon className="h-3.5 w-3.5" /> : null}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <span className="field-error mt-1.5 block">{message}</span>;
}

/* ------------------------------------------------------------------ */
/* Documents                                                           */
/* ------------------------------------------------------------------ */

const DOC_LIMIT = 20 * 1024 * 1024;
const DOC_ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip";

export function formatBytes(size: number): string {
  if (!size) return "";
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(size / 1024))} KB`;
}

export function DocumentUploader({
  files,
  onChange,
  max,
  newId,
}: {
  files: CampaignFile[];
  onChange: (next: CampaignFile[]) => void;
  max: number;
  newId: () => string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function upload(list: FileList | null) {
    if (!list?.length) return;
    const room = max - files.length;
    if (room <= 0) {
      toast.info(`You can attach up to ${max} files.`);
      return;
    }
    setBusy(true);
    const added: CampaignFile[] = [];

    for (const file of Array.from(list).slice(0, room)) {
      if (file.size > DOC_LIMIT) {
        toast.error(`${file.name} is larger than 20 MB.`);
        continue;
      }
      const form = new FormData();
      form.append("file", file);
      form.append("purpose", "document");
      try {
        const response = await fetch("/api/upload", { method: "POST", body: form });
        const data = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
        if (!response.ok || !data.url) throw new Error(data.error ?? "The upload failed.");
        added.push({
          id: newId(),
          name: file.name.slice(0, 120),
          url: data.url,
          size: file.size,
          type: file.type,
          access: "members",
        });
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "The upload failed.");
      }
    }

    if (added.length) {
      onChange([...files, ...added]);
      toast.success(added.length === 1 ? "File attached." : `${added.length} files attached.`);
    }
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div>
      {files.length ? (
        <ul className="mb-3 grid gap-2">
          {files.map((file) => (
            <li key={file.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-cream/60 px-3.5 py-2.5">
              <span className="icon-chip h-9 w-9 shrink-0">
                <FileIcon className="h-4 w-4" />
              </span>
              <a href={openFileHref(file.url, file.name)} target="_blank" rel="noreferrer" className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-ink">{file.name}</span>
                <span className="block text-[11.5px] text-ink-faint">{formatBytes(file.size)}</span>
              </a>
              <select
                className="field w-auto py-1.5 text-[12px]"
                value={file.access}
                aria-label={`Who can open ${file.name}`}
                onChange={(event) =>
                  onChange(
                    files.map((item) =>
                      item.id === file.id ? { ...item, access: event.target.value as CampaignFile["access"] } : item,
                    ),
                  )
                }
              >
                <option value="members">Members only</option>
                <option value="public">Everyone who sees it</option>
              </select>
              <button
                type="button"
                className="icon-button"
                aria-label={`Remove ${file.name}`}
                onClick={() => onChange(files.filter((item) => item.id !== file.id))}
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <input
        ref={inputRef}
        type="file"
        accept={DOC_ACCEPT}
        multiple
        className="sr-only"
        onChange={(event) => upload(event.target.files)}
      />
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        disabled={busy || files.length >= max}
        onClick={() => inputRef.current?.click()}
      >
        <PlusIcon className="h-3.5 w-3.5" />
        {busy ? "Uploading…" : "Attach files"}
      </button>
      <span className="field-hint mt-2 block">PDF, Word, Excel, PowerPoint, TXT, CSV or ZIP · up to 20 MB each.</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Display bits                                                        */
/* ------------------------------------------------------------------ */

const TONE_CLASS: Record<string, string> = {
  muted: "border-line bg-cream text-ink-faint",
  accent: "border-[#f59e0b]/40 bg-[#fef3c7] text-[#b45309]",
  good: "border-[#10b981]/35 bg-[#ecfdf5] text-[#047857]",
  done: "border-[#6366f1]/30 bg-[#eef2ff] text-[#4338ca]",
  bad: "border-[#ef4444]/30 bg-[#fef2f2] text-[#b91c1c]",
};

export function StatusBadge({ status, className = "" }: { status: CampaignStatus; className?: string }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`campaign-status inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${TONE_CLASS[meta.tone]} ${className}`}
      data-tone={meta.tone}
      title={meta.hint}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {meta.label}
    </span>
  );
}

/** "Closes in 3 days" style hint for an application deadline. */
export function DeadlineHint({ date, zone, status }: { date: string; zone: string; status: CampaignStatus }) {
  const days = daysUntil(date, zone);
  if (days === null || status !== "recruiting") return null;
  if (days < 0) return <span className="text-[11.5px] font-medium text-ink-faint">Applications closed</span>;
  const urgent = days <= 3;
  return (
    <span className={`text-[11.5px] font-semibold ${urgent ? "text-danger" : "text-[#b45309]"}`}>
      {days === 0 ? "Closes today" : `Closes in ${days} day${days === 1 ? "" : "s"}`}
    </span>
  );
}

export function BrandLogo({ brand, size = "md" }: { brand: CompanyRef; size?: "sm" | "md" | "lg" }) {
  const box = size === "sm" ? "h-8 w-8 rounded-xl text-[11px]" : size === "lg" ? "h-20 w-20 rounded-3xl text-lg sm:h-24 sm:w-24" : "h-11 w-11 rounded-2xl text-[13px]";
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden bg-cream font-semibold text-sage-dark ${box}`}>
      {brand.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={brand.logoUrl} alt={brand.name} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
      ) : (
        (brand.name.slice(0, 2) || "B").toUpperCase()
      )}
    </span>
  );
}

export async function readError(response: Response, fallback: string): Promise<string> {
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error || fallback;
}

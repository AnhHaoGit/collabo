import { ATTACHMENT_LIMITS, attachmentKind, formatBytes, type Attachment, type ChatPerson } from "@/lib/chat-types";

/** Public profile of a person: creators under "kol", brand and agency staff under "staff". */
export function profileHref(person: Pick<ChatPerson, "id" | "role">): string {
  return `/app/search/${person.role === "kol" ? "kol" : "staff"}/${person.id}`;
}

export function lastSeenText(person: ChatPerson | null): string {
  if (!person) return "";
  if (person.online) return "Active now";
  if (!person.lastSeenAt) return "Offline";
  const minutes = Math.round((Date.now() - new Date(person.lastSeenAt).getTime()) / 60_000);
  if (minutes < 60) return `Active ${Math.max(1, minutes)}m ago`;
  if (minutes < 1440) return `Active ${Math.round(minutes / 60)}h ago`;
  return `Active ${Math.round(minutes / 1440)}d ago`;
}

export function shortTime(value: string): string {
  const date = new Date(value);
  const now = new Date();
  const days = Math.floor((new Date(now.toDateString()).getTime() - new Date(date.toDateString()).getTime()) / 86_400_000);
  if (days === 0) return date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (days === 1) return "Yesterday";
  if (days < 7) return date.toLocaleDateString("en-GB", { weekday: "short" });
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function dayLabel(value: string): string {
  const date = new Date(value);
  const now = new Date();
  const days = Math.floor((new Date(now.toDateString()).getTime() - new Date(date.toDateString()).getTime()) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return date.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  });
}

/** Checks the size limit before uploading. Returns an error to show, or null. */
export function checkFile(file: File): string | null {
  const kind = attachmentKind(file.type);
  const limit = ATTACHMENT_LIMITS[kind];
  if (file.size > limit) {
    const label = kind === "image" ? "Images" : kind === "video" ? "Videos" : "Files";
    return `${file.name} is ${formatBytes(file.size)}. ${label} can be ${formatBytes(limit)} at most.`;
  }
  return null;
}

/** Uploads one chat attachment to Cloudinary through /api/upload. */
export async function uploadAttachment(file: File): Promise<Attachment> {
  const form = new FormData();
  form.append("file", file);
  form.append("purpose", "chat");
  const response = await fetch("/api/upload", { method: "POST", body: form });
  const data = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!response.ok || !data.url) throw new Error(data.error || `Could not upload ${file.name}.`);
  return { kind: attachmentKind(file.type), url: data.url, name: file.name, size: file.size, mime: file.type || "application/octet-stream" };
}

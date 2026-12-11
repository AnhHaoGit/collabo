/* Shared chat types: what the API returns and what the live stream sends. */

import type { UserRole } from "@/lib/validation";

export const CHAT_LIMITS = {
  text: 4000,
  groupName: 80,
  groupMembers: 50,
  attachments: 10,
  pollOptions: 10,
  pollOption: 120,
  pollQuestion: 200,
  pins: 30,
  pageSize: 40,
} as const;

/** Upload limits shown in the composer. The upload route enforces them. */
export const ATTACHMENT_LIMITS = {
  image: 8 * 1024 * 1024,
  video: 60 * 1024 * 1024,
  file: 20 * 1024 * 1024,
} as const;

export const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"] as const;

export type ChatPerson = {
  id: string;
  username: string;
  avatarUrl: string;
  role?: UserRole;
  headline: string;
  /** Seen on the live stream in the last 70 seconds. */
  online: boolean;
  lastSeenAt: string | null;
};

export type GroupRole = "owner" | "admin" | "member";

export type ConversationMember = ChatPerson & {
  groupRole: GroupRole;
  joinedAt: string;
  lastReadAt: string | null;
};

export type Attachment = {
  kind: "image" | "video" | "file";
  url: string;
  name: string;
  size: number;
  mime: string;
};

export type PollOption = { id: string; text: string; voterIds: string[] };

export type Poll = {
  question: string;
  options: PollOption[];
  multiple: boolean;
  closed: boolean;
};

export type ShareKind = "event" | "todo" | "note" | "file";

/** A calendar event, to-do or note posted in a chat. `data` is a snapshot. */
export type SharedItem = {
  kind: ShareKind;
  data: {
    title: string;
    start?: string;
    end?: string;
    allDay?: boolean;
    location?: string;
    notes?: string;
    dueAt?: string | null;
    important?: boolean;
    body?: string;
    color?: string;
    reminderMinutes?: number | null;
    /** A doc or sheet from Files, opened with the given access. */
    file?: { id: string; kind: "doc" | "sheet"; access: "view" | "edit" };
  };
  /** Members who saved it to their own planner. */
  savedBy: string[];
};

export type MessageType = "text" | "poll" | "share" | "system";

export type ChatMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  type: MessageType;
  text: string;
  attachments: Attachment[];
  mentions: string[];
  replyTo: { id: string; senderId: string; text: string; type: MessageType; deleted: boolean } | null;
  reactions: { emoji: string; userIds: string[] }[];
  poll: Poll | null;
  share: SharedItem | null;
  editedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
};

export type ConversationSummary = {
  id: string;
  type: "direct" | "group";
  name: string;
  avatarUrl: string;
  /** The other person in a direct chat. */
  peer: ChatPerson | null;
  memberCount: number;
  memberPreview: ChatPerson[];
  lastMessage: { text: string; senderId: string; senderName: string; at: string; type: MessageType } | null;
  unread: number;
  mentioned: boolean;
  mutedUntil: string | null;
  pinnedAt: string | null;
  updatedAt: string;
};

export type PinnedMessage = { messageId: string; pinnedBy: string; pinnedAt: string };

export type ConversationDetail = ConversationSummary & {
  members: ConversationMember[];
  pinned: PinnedMessage[];
  createdBy: string;
  myRole: GroupRole;
};

/** Events on the live stream. */
export type ChatEvent =
  | { kind: "message.new"; conversationId: string; message: ChatMessage; mutedFor: string[]; senderName: string; conversationName: string }
  | { kind: "message.update"; conversationId: string; message: ChatMessage }
  | { kind: "conversation.update"; conversationId: string }
  | { kind: "conversation.removed"; conversationId: string }
  | { kind: "read"; conversationId: string; userId: string; at: string }
  | { kind: "typing"; conversationId: string; userId: string; username: string };

export function attachmentKind(mime: string): Attachment["kind"] {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  return "file";
}

/** One line preview for the conversation list. */
export function previewText(message: Pick<ChatMessage, "type" | "text" | "attachments" | "poll" | "share" | "deletedAt">): string {
  if (message.deletedAt) return "Message unsent";
  if (message.type === "poll") return `📊 Poll: ${message.poll?.question ?? ""}`;
  if (message.type === "share" && message.share) {
    const kind = message.share.kind;
    const label = kind === "event" ? "📅 Event" : kind === "todo" ? "✅ To-do" : kind === "file" ? (message.share.data.file?.kind === "sheet" ? "📊 Sheet" : "📄 Doc") : "🗒️ Note";
    return `${label}: ${message.share.data.title || "Untitled"}`;
  }
  if (message.text) return message.text;
  const first = message.attachments[0];
  if (!first) return "";
  const count = message.attachments.length;
  if (first.kind === "image") return count > 1 ? `📷 ${count} photos` : "📷 Photo";
  if (first.kind === "video") return count > 1 ? `🎬 ${count} videos` : "🎬 Video";
  return count > 1 ? `📎 ${count} files` : `📎 ${first.name}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Link that opens an uploaded file. Raw files (PDF, Word, ZIP…) go through
    our server because Cloudinary may refuse to deliver them directly. */
export function openFileHref(url: string, name = "", download = false): string {
  if (!/^https:\/\/res\.cloudinary\.com\/[^/]+\/raw\/upload\//.test(url)) return url;
  const query = new URLSearchParams({ url, name });
  if (download) query.set("download", "1");
  return `/api/media/open?${query}`;
}

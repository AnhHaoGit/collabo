/* What people write under the posts of a campaign, sorted by AI. Shared by API and UI. */

export const COMMENT_KINDS = ["wants", "price", "praise", "question", "complaint", "other"] as const;
export type CommentKind = (typeof COMMENT_KINDS)[number];
export const COMMENT_LABEL: Record<CommentKind, string> = { wants: "Wants to buy", price: "Asks the price", praise: "Praise", question: "Other questions", complaint: "Complaints", other: "Other" };

export type PostComment = { id: string; postId: string; text: string; kind: CommentKind };
export type CommentsView = {
  pro: boolean;
  /** The server has a key for the AI. */
  ready: boolean;
  /** Posts whose comments can be read without pasting. */
  readable: string[];
  comments: PostComment[];
  summary: { text: string; tips: string[]; at: string } | null;
};

export const COMMENT_LIMITS = { perRequest: 300, perCampaign: 3000, perDay: 1500, length: 500 };

/** Names, phone numbers, addresses of pages and emails are not needed to understand a comment. */
export function cleanComment(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+|www\.\S+/gi, "")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "")
    .replace(/@[\p{L}\p{N}_.]+/gu, "")
    .replace(/(?:\+?84|0)(?:[\s.-]?\d){8,10}/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, COMMENT_LIMITS.length);
}

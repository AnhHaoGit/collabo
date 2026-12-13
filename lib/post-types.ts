import type { PersonRef } from "@/lib/campaign-types";
import type { SocialStatus } from "@/lib/social-types";

/* Advertising posts of a campaign: creators add the link, the system reads the
   public numbers once a day. Shared by API and UI. */

export const POST_METRICS = ["views", "likes", "comments", "shares", "saves"] as const;
export type PostMetric = (typeof POST_METRICS)[number];

/** null: the platform does not show this number to visitors. */
export type PostNumbers = Record<PostMetric, number | null>;

export const NO_NUMBERS: PostNumbers = { views: null, likes: null, comments: null, shares: null, saves: null };

export const POST_PLATFORMS = ["TikTok", "Facebook", "Instagram", "YouTube", "Threads"] as const;
export type PostPlatform = (typeof POST_PLATFORMS)[number];

/** What each platform shows to anyone who is not signed in. */
export const PUBLIC_NUMBERS: Record<PostPlatform, string> = {
  TikTok: "Views, likes, comments, shares, saves",
  Facebook: "Likes, comments, shares. Views for videos only",
  Instagram: "Likes, comments. Views for Reels only",
  YouTube: "Views, likes, comments",
  Threads: "Views, likes, comments, shares",
};

export type CampaignPost = {
  id: string;
  platform: PostPlatform;
  url: string;
  title: string;
  publishedAt: string;
  creator: PersonRef | null;
  status: SocialStatus;
  numbers: PostNumbers;
  /** Last successful read. */
  fetchedAt: string;
  /** Being read right now. */
  reading: boolean;
  createdAt: string;
  canDelete: boolean;
};

/** One reading per post and day. */
export type PostHistoryPoint = PostNumbers & { postId: string; day: string };

export type CampaignPosts = {
  posts: CampaignPost[];
  /** Only the last days without Pro. */
  history: PostHistoryPoint[];
  pro: boolean;
  canAdd: boolean;
  /** Agencies and leads may add a link for a creator. */
  canAddForOthers: boolean;
  canRefresh: boolean;
};

export type AddPostsResult = { added: number; problems: { link: string; reason: string }[] };

export const POST_LIMITS = { perRequest: 10, perCampaign: 200 };

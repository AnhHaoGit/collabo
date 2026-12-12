export type SocialPost = {
  id: string;
  title: string;
  url: string;
  /** Empty when the platform does not say. */
  publishedAt: string;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
};

/** pending: first read not done. ok: last read worked. The rest say why it did not. */
export type SocialStatus = "pending" | "ok" | "not-found" | "blocked" | "unreadable";

export type SocialAverages = {
  avgViews: number | null;
  avgLikes: number | null;
  avgComments: number | null;
  postsPerWeek: number | null;
};

export type SocialAccountStats = SocialAverages & {
  key: string;
  platform: string;
  handle: string;
  url: string;
  status: SocialStatus;
  followers: number | null;
  totalLikes: number | null;
  postCount: number | null;
  posts: SocialPost[];
  /** Last successful read. */
  fetchedAt: string;
  /** Last try, successful or not. */
  checkedAt: string;
};

/** One reading per account and day. */
export type SocialHistoryPoint = { key: string; day: string; followers: number | null; avgViews: number | null };

export type SocialStats = { accounts: SocialAccountStats[]; history: SocialHistoryPoint[]; canRefresh: boolean };

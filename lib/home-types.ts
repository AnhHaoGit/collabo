/* Home page: what needs the member, what is next, and what is new. Shared by API and UI. */

import type { CampaignStatus, CompanyRef, PersonRef } from "@/lib/campaign-types";

export type HomeAttention = {
  id: string;
  tone: string;
  title: string;
  detail: string;
  /** Campaign or company the item belongs to. */
  place: string;
  href: string;
};

export type HomeEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  color: string;
  place: string;
  href: string;
};

export type HomeTodo = { id: string; title: string; dueAt: string | null; important: boolean };

export type HomeCampaign = {
  id: string;
  name: string;
  brand: CompanyRef;
  status: CampaignStatus;
  startDate: string;
  endDate: string;
  memberCount: number;
  /** Things in this campaign that wait for the viewer. */
  waiting: number;
  href: string;
};

export type HomeNews = { id: string; actor: PersonRef | null; text: string; place: string; at: string; href: string };

export type HomeChat = { id: string; name: string; avatarUrl: string; text: string; at: string; unread: number };

export type HomeStep = { id: string; label: string; detail: string; done: boolean; href: string };

export type HomeData = {
  attention: HomeAttention[];
  events: HomeEvent[];
  todos: HomeTodo[];
  campaigns: HomeCampaign[];
  news: HomeNews[];
  chats: HomeChat[];
  /** First steps for a member without campaigns. Empty for everyone else. */
  steps: HomeStep[];
};

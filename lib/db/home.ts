import { listCampaignsForScope, pendingCounts, summaryOf, appliedCampaignIds, type CampaignDocument, type Viewer } from "@/lib/db/campaigns";
import { salesView } from "@/lib/db/campaign-sales";
import { listConversations } from "@/lib/db/chats";
import { listCompaniesForUser } from "@/lib/db/companies";
import { countPendingJoinRequests } from "@/lib/db/company-requests";
import { listTodos, upcomingEvents } from "@/lib/db/planner";
import { findUserProfileById } from "@/lib/db/users";
import { spaceOf, workspaceOverview } from "@/lib/db/workspace";
import type { HomeAttention, HomeData, HomeEvent, HomeNews, HomeStep } from "@/lib/home-types";
import type { ProfileUser } from "@/lib/profile";
import { alertsOf } from "@/lib/sales-alerts";
import { dayIn, zoneOf } from "@/lib/zone";

/** Each open campaign is read in full, so only the latest ones are. */
const MAX_CAMPAIGNS = 10;
const TONE_ORDER = ["danger", "warn", "info", "ok", "muted"];

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

async function readCampaign(campaign: CampaignDocument, viewer: Viewer, pending: number) {
  const space = spaceOf(campaign, viewer);
  if (!space) return null;
  const card = summaryOf(campaign, viewer.id, pending);
  const base = `/app/campaigns/${space.id}`;
  const open = campaign.status === "recruiting" || campaign.status === "active";
  const [overview, sales] = await Promise.all([workspaceOverview(space), open && space.lead ? salesView(space) : null]);

  const attention: HomeAttention[] = overview.attention.map((item) => ({
    id: item.id,
    tone: item.tone,
    title: item.title,
    detail: item.detail,
    place: card.name,
    href: `${base}/dashboard?tab=${item.tab}`,
  }));
  if (pending && space.lead) {
    attention.push({
      id: `a-${space.id}`,
      tone: "info",
      title: `${plural(pending, "application", "applications")} to answer`,
      detail: "People want to join this campaign",
      place: card.name,
      href: `${base}/members?tab=applications`,
    });
  }
  if (sales?.costs) {
    const today = dayIn(zoneOf(space.campaign.fields));
    for (const alert of alertsOf(sales, { start: card.startDate, end: card.endDate, today })) {
      attention.push({ id: `s-${space.id}-${alert.id}`, tone: alert.tone === "bad" ? "danger" : "warn", title: alert.title, detail: "From the Sales tab", place: card.name, href: `${base}/dashboard?tab=sales` });
    }
  }

  const events: HomeEvent[] = overview.upcoming.map((event) => ({
    id: event.id,
    title: event.title,
    start: event.start,
    end: event.end,
    allDay: event.allDay,
    color: event.color,
    place: card.name,
    href: `${base}/dashboard?tab=calendar`,
  }));
  const news: HomeNews[] = overview.log
    .filter((entry) => entry.actor && entry.actor.id !== viewer.id)
    .map((entry) => ({
      id: `${space.id}-${entry.id}`,
      actor: entry.actor,
      text: entry.text,
      place: card.name,
      at: entry.at,
      href: entry.tab && entry.tab !== "overview" ? `${base}/dashboard?tab=${entry.tab}` : `${base}/dashboard`,
    }));

  return { id: space.id, attention, events, news };
}

/** What a member without campaigns can do first. */
async function firstSteps(viewer: Viewer, profile: ProfileUser | null, hasCompany: boolean): Promise<HomeStep[]> {
  const complete: HomeStep = {
    id: "profile",
    label: "Complete your profile",
    detail: "A photo and a short bio help people trust you.",
    done: Boolean(profile?.avatarUrl && profile.bio),
    href: "/app/profile/edit",
  };
  if (viewer.role === "brand" || viewer.role === "agency") {
    const brand = viewer.role === "brand";
    return [
      complete,
      { id: "company", label: brand ? "Create your brand" : "Create your agency", detail: "Or ask to join a team that is already here.", done: hasCompany, href: "/app/companies/new" },
      brand
        ? { id: "campaign", label: "Create your first campaign", detail: "Write the goal, the product and the budget.", done: false, href: "/app/campaigns/new" }
        : { id: "campaign", label: "Join your first campaign", detail: "Read open briefs and apply for your creators.", done: (await appliedCampaignIds(viewer.id)).size > 0, href: "/app/search/campaign" },
    ];
  }
  return [
    complete,
    { id: "social", label: "Add your social accounts", detail: "Brands look at your platforms and reach first.", done: Boolean(profile?.kol?.platforms.length), href: "/app/profile/edit" },
    { id: "campaign", label: "Apply to your first campaign", detail: "Read open briefs and pick the ones that fit.", done: (await appliedCampaignIds(viewer.id)).size > 0, href: "/app/search/campaign" },
  ];
}

export async function homeData(viewer: Viewer): Promise<HomeData> {
  const [all, companies, personalEvents, todos, conversations] = await Promise.all([
    listCampaignsForScope(viewer, [], "mine"),
    listCompaniesForUser(viewer.id),
    upcomingEvents(viewer.id, 20),
    listTodos(viewer.id),
    listConversations(viewer.id),
  ]);

  /* Finished campaigns can still have a payment or a contract waiting. */
  const rank = (campaign: CampaignDocument) => (campaign.status === "active" || campaign.status === "recruiting" ? 0 : campaign.status === "draft" ? 1 : 2);
  const listed = all.filter((campaign) => campaign.status !== "cancelled").sort((a, b) => rank(a) - rank(b));
  const pending = await pendingCounts(listed.map((campaign) => String(campaign._id)));
  const read = listed.filter((campaign) => campaign.status !== "draft").slice(0, MAX_CAMPAIGNS);
  const [spaces, requests] = await Promise.all([
    Promise.all(read.map((campaign) => readCampaign(campaign, viewer, pending.get(String(campaign._id)) ?? 0))),
    Promise.all(companies.filter((company) => company.myRole === "admin").map(async (company) => ({ company, count: await countPendingJoinRequests(company.id) }))),
  ]);
  const found = spaces.filter((space) => space !== null);

  const attention: HomeAttention[] = [
    ...found.flatMap((space) => space.attention),
    ...requests
      .filter((item) => item.count)
      .map(({ company, count }) => ({
        id: `r-${company.id}`,
        tone: "info",
        title: `${plural(count, "person wants", "people want")} to join your team`,
        detail: "Accept or decline the request",
        place: company.name,
        href: `/app/companies/${company.id}/team#requests`,
      })),
  ].sort((a, b) => TONE_ORDER.indexOf(a.tone) - TONE_ORDER.indexOf(b.tone));

  /* A personal item can also be posted to a campaign. It shows once. */
  const events = new Map<string, HomeEvent>();
  for (const event of personalEvents) {
    events.set(event.id, { id: event.id, title: event.title, start: event.start, end: event.end, allDay: event.allDay, color: event.color, place: event.location, href: `/app/calendar?event=${event.id}` });
  }
  for (const event of found.flatMap((space) => space.events)) if (!events.has(event.id)) events.set(event.id, event);
  const assigned = new Set(attention.map((item) => item.id));

  return {
    attention,
    events: [...events.values()].sort((a, b) => a.start.localeCompare(b.start)).slice(0, 30),
    todos: todos
      .filter((todo) => !todo.done && !assigned.has(`t-${todo.id}`))
      .sort((a, b) => (a.dueAt ?? "9").localeCompare(b.dueAt ?? "9") || Number(b.important) - Number(a.important))
      .slice(0, 30)
      .map(({ id, title, dueAt, important }) => ({ id, title, dueAt, important })),
    campaigns: listed.slice(0, 6).map((campaign) => {
      const card = summaryOf(campaign, viewer.id);
      return {
        id: card.id,
        name: card.name,
        brand: card.brand,
        status: card.status,
        startDate: card.startDate,
        endDate: card.endDate,
        memberCount: card.memberCount,
        waiting: found.find((space) => space.id === card.id)?.attention.length ?? 0,
        href: card.status === "draft" ? `/app/campaigns/${card.id}/edit` : `/app/campaigns/${card.id}/dashboard`,
      };
    }),
    news: found.flatMap((space) => space.news).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6),
    chats: conversations
      .filter((chat) => chat.unread)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 4)
      .map((chat) => ({ id: chat.id, name: chat.name, avatarUrl: chat.avatarUrl, text: chat.lastMessage?.text ?? "", at: chat.lastMessage?.at ?? chat.updatedAt, unread: chat.unread })),
    steps: listed.length ? [] : await firstSteps(viewer, await findUserProfileById(viewer.id), companies.length > 0),
  };
}

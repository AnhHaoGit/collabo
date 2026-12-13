import { createHash } from "node:crypto";
import { jsonError } from "@/lib/api-response";
import { MAX_AI_CANDIDATES, isAiConfigured, rankWithAi } from "@/lib/ai-search";
import { appliedCampaignIds, listPublicCampaigns } from "@/lib/db/campaigns";
import { listCompanies } from "@/lib/db/companies";
import { getFavouriteIds } from "@/lib/db/favourites";
import { aiSearchTurn, spotlightIds } from "@/lib/db/plans";
import { listProfiles } from "@/lib/db/users";
import {
  campaignCard,
  companyCard,
  keywordScore,
  matchesCampaignFilters,
  matchesCompanyFilters,
  matchesProfileFilters,
  profileCard,
  publicCard,
  sortCards,
} from "@/lib/search";
import {
  SEARCH_PAGE_SIZE,
  isSearchKind,
  isSortFor,
  type SearchCard,
  type SearchFilters,
  type SearchKind,
  type SearchResult,
} from "@/lib/search-types";
import { PRO } from "@/lib/plans";
import { getCurrentUser } from "@/lib/session";

type Payload = {
  kind?: unknown;
  q?: unknown;
  page?: unknown;
  filters?: unknown;
  sort?: unknown;
};

function readFilters(raw: unknown): SearchFilters {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }

  const result: SearchFilters = {};

  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === "string") {
      const trimmed = value.trim();

      if (trimmed) {
        result[key] = trimmed.slice(0, 120);
      }

      continue;
    }

    if (Array.isArray(value)) {
      const list = value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 24);

      if (list.length) {
        result[key] = list;
      }
    }
  }

  return result;
}

const SPOTLIGHT_SIZE = 3;

/** A different order every hour, so each creator in the Spotlight gets a fair turn. */
function takeTurns(cards: SearchCard[]): SearchCard[] {
  const hour = Math.floor(Date.now() / 3_600_000);
  const place = (id: string) => createHash("sha1").update(`${hour}:${id}`).digest("hex");
  return [...cards].sort((a, b) => place(a.id).localeCompare(place(b.id))).slice(0, SPOTLIGHT_SIZE);
}

async function loadCards(
  kind: SearchKind,
  filters: SearchFilters,
  viewerId: string,
): Promise<SearchCard[]> {
  if (kind === "kol" || kind === "staff") {
    const roles = kind === "kol" ? (["kol"] as const) : (["brand", "agency"] as const);
    const profiles = await listProfiles([...roles]);

    return profiles
      .filter((profile) => profile.status !== "inactive" || filters.status === "inactive")
      .filter((profile) => matchesProfileFilters(profile, filters))
      .map(profileCard);
  }

  if (kind === "campaign") {
    const [documents, applied] = await Promise.all([
      listPublicCampaigns(),
      appliedCampaignIds(viewerId),
    ]);
    const joined = new Set(
      documents
        .filter((document) => document.members.some((member) => member.userId === viewerId))
        .map((document) => document._id!.toString()),
    );

    return documents
      .filter((document) => matchesCampaignFilters(document, filters, { joined, applied }))
      .map(campaignCard);
  }

  const companies = await listCompanies(kind);

  return companies
    .filter((company) => matchesCompanyFilters(company, filters))
    .map(companyCard);
}

export async function POST(request: Request) {
  const current = await getCurrentUser();

  if (!current) {
    return jsonError("You need to sign in first.", 401);
  }

  let payload: Payload;

  try {
    payload = (await request.json()) as Payload;
  } catch {
    return jsonError("Invalid request body.");
  }

  if (!isSearchKind(payload.kind)) {
    return jsonError("Unknown profile type.");
  }

  const kind = payload.kind;
  const query = typeof payload.q === "string" ? payload.q.trim().slice(0, 240) : "";
  const filters = readFilters(payload.filters);
  const requestedPage = Number(payload.page);
  const sort = isSortFor(kind, payload.sort) ? payload.sort : "relevance";

  /* 1. Filters run first, on the database result. */
  let cards = await loadCards(kind, filters, current.id);

  let ai: SearchResult["ai"] = "off";
  let note = "";
  let summary = "";
  let limit = 0;

  /* 2. Then the text query. AI orders the filtered list; keyword match is the fallback. */
  if (query) {
    /* A typo-tolerant keyword pass decides which profiles reach the model first. */
    const prepared = cards
      .map((card, index) => ({ card, index, score: keywordScore(card, query) }))
      .sort((a, b) => b.score - a.score || a.index - b.index);

    const turn = isAiConfigured() && prepared.length ? await aiSearchTurn(current, query, { kind, filters }) : null;

    if (turn && !turn.allowed) {
      limit = turn.limit;
    } else if (turn) {
      const ranked = await rankWithAi(
        kind,
        query,
        prepared.map((entry) => entry.card),
      );

      if (ranked) {
        await turn.count();
        const byId = new Map(cards.map((card) => [card.id, card]));
        cards = ranked.items.flatMap((item): SearchCard[] => {
          const card = byId.get(item.id);

          return card ? [{ ...card, score: item.score, reason: item.reason }] : [];
        });

        ai = "on";
        summary = ranked.summary;
        note = `AI ranked ${Math.min(prepared.length, MAX_AI_CANDIDATES)} ${kind === "campaign" ? "campaign(s)" : "profile(s)"} that pass your filters.`;
      } else {
        ai = "fallback";
      }
    }

    if (ai !== "on") {
      cards = prepared
        .filter((entry) => entry.score > 0)
        .map((entry) => ({ ...entry.card, score: entry.score }));

      if (limit) {
        note = `You used your ${limit} AI searches for this month. Results use keyword matching.${limit < PRO.aiSearches ? " Pro has more. See Billing." : ""}`;
      } else if (ai === "fallback") {
        note = "The AI service did not answer. Results use keyword matching.";
      } else {
        note = "AI ranking needs GEMINI_API_KEY. Results use keyword matching.";
      }
    }
  }

  /* 3. The sort the member picked, then favourites, then the page. */
  cards = sortCards(cards, sort);

  const favouriteIds = await getFavouriteIds(current.id, kind);
  const favouriteSet = new Set(favouriteIds);
  const promoted = kind === "kol" ? await spotlightIds() : null;
  cards = cards.map((card) => ({ ...card, favourite: favouriteSet.has(card.id), ...(promoted?.pro.has(card.id) ? { pro: true } : {}) }));

  const total = cards.length;
  const pageCount = Math.max(1, Math.ceil(total / SEARCH_PAGE_SIZE));
  const page = Number.isFinite(requestedPage)
    ? Math.min(Math.max(1, Math.trunc(requestedPage)), pageCount)
    : 1;
  const start = (page - 1) * SEARCH_PAGE_SIZE;

  const result: SearchResult = {
    kind,
    spotlight: promoted && page === 1 ? takeTurns(cards.filter((card) => promoted.spotlight.has(card.id))).map(publicCard) : [],
    items: cards.slice(start, start + SEARCH_PAGE_SIZE).map(publicCard),
    total,
    page,
    pageCount,
    ai,
    sort,
    summary,
    note,
  };

  return Response.json(result);
}

import type { SearchCard, SearchKind } from "@/lib/search-types";
import { SEARCH_KIND_META } from "@/lib/search-types";

/**
 * Ranking through the Gemini REST API. No SDK: one fetch call, so the project
 * keeps its small dependency list.
 *
 * Google retires model ids for new keys from time to time (gemini-2.5-flash-lite
 * now answers 404), so the call walks a short list: GEMINI_MODEL first, then
 * the current cheap model, then the "latest" alias that always points at a
 * live lite model.
 */
const DEFAULT_MODELS = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"];
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
/** The best pre-ranked profiles go to the model, to keep each call cheap. */
export const MAX_AI_CANDIDATES = 30;
/** Answers stay fresh for ten minutes, so paging or re-sorting costs nothing. */
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 200;

export type AiRankItem = { id: string; score: number; reason: string };

export type AiRank = {
  summary: string;
  items: AiRankItem[];
};

const cache = new Map<string, { at: number; value: AiRank }>();

export function isAiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function models(): string[] {
  const configured = process.env.GEMINI_MODEL?.trim();

  return [...new Set([configured, ...DEFAULT_MODELS].filter(Boolean))] as string[];
}

function prompt(kind: SearchKind, query: string, cards: SearchCard[]): string {
  const meta = SEARCH_KIND_META[kind];

  return [
    `You are the search ranker of Collabo, a Vietnamese platform where brands, agencies and creators (KOL/KOC) find each other.`,
    `Section: "${meta.title}" — ${meta.description}`,
    `The member typed this request: """${query}"""`,
    ``,
    `How to read the request:`,
    `- It may have typos, missing Vietnamese accents ("lam dep" = "làm đẹp"), slang, abbreviations or a mix of Vietnamese and English. Work out what the member most likely means before you compare.`,
    `- Match meaning, not exact words: "skincare" fits "beauty", "đồ ăn" fits "Food & Drink", "HCM"/"Sài Gòn" fits "TP. Hồ Chí Minh".`,
    `- Numbers in the request ("over 100k followers", "team > 20") are hard limits when the stats can prove them.`,
    ``,
    kind === "campaign"
      ? `Candidates are brand campaigns (JSON). Fields: id, name, headline, location (the brand running it), tags, stats, about.`
      : `Candidates (JSON). Fields: id, name, headline, location, tags, stats, about.`,
    JSON.stringify(
      cards.map((card) => ({
        id: card.id,
        name: card.title,
        headline: card.subtitle,
        location: card.location,
        tags: card.tags,
        stats: card.stats.map((stat) => `${stat.label}: ${stat.value}`),
        about: card.context ?? "",
      })),
    ),
    ``,
    `Return every candidate that is a reasonable match, best first, with a score:`,
    `90-100 fits every part of the request, 60-89 fits the main need, 30-59 loosely related. Leave out anything below 30.`,
    `If nothing fits, return an empty items list and say so in the summary.`,
    `reason: why this candidate fits, at most 12 words, naming the concrete fact (niche, city, reach…).`,
    `summary: one short sentence about the results.`,
    `Write reason and summary in the language of the request. If the request is Vietnamese (even typed without accents), answer in proper Vietnamese with full accents. If it only has English or brand words, answer in English.`,
    `Use only ids from the list.`,
  ].join("\n");
}

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING" },
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          id: { type: "STRING" },
          score: { type: "INTEGER" },
          reason: { type: "STRING" },
        },
        required: ["id", "score", "reason"],
      },
    },
  },
  required: ["summary", "items"],
};

export function readJson(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

export async function callModel(model: string, key: string, body: string): Promise<string | null> {
  const response = await fetch(`${ENDPOINT}/${model}:generateContent`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": key,
    },
    body,
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.warn(
      `[ai-search] ${model} answered ${response.status}: ${detail.slice(0, 200)}`,
    );
    return null;
  }

  const payload = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  };

  /* Thinking models may add thought parts; keep only the answer text. */
  return (payload.candidates?.[0]?.content?.parts ?? [])
    .filter((part) => !part.thought && typeof part.text === "string")
    .map((part) => part.text)
    .join("");
}

/** One question with a JSON answer. null when there is no key or no model answers. */
export async function askModel(tag: string, prompt: string, schema: object, maxOutputTokens = 6000): Promise<Record<string, unknown> | null> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  const body = JSON.stringify({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0, maxOutputTokens, responseMimeType: "application/json", responseSchema: schema, thinkingConfig: { thinkingLevel: "low" } },
  });
  for (const model of models()) {
    try {
      const answer = await callModel(model, key, body);
      const parsed = answer === null ? null : readJson(answer);
      if (parsed && typeof parsed === "object") return parsed as Record<string, unknown>;
    } catch (error) {
      console.warn(`[${tag}] ${model} failed: ${(error as Error).message}`);
    }
  }
  return null;
}

/**
 * Ask the model to order the filtered candidates.
 * Returns null when there is no key, every model fails or the answer is
 * unusable, so the caller can fall back to local keyword ranking.
 */
export async function rankWithAi(
  kind: SearchKind,
  query: string,
  cards: SearchCard[],
): Promise<AiRank | null> {
  const key = process.env.GEMINI_API_KEY?.trim();

  if (!key || !cards.length) {
    return null;
  }

  const candidates = cards.slice(0, MAX_AI_CANDIDATES);
  const cacheKey = `${kind}|${query.toLowerCase()}|${candidates.map((card) => card.id).join(",")}`;
  const cached = cache.get(cacheKey);

  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.value;
  }

  const body = JSON.stringify({
    contents: [{ role: "user", parts: [{ text: prompt(kind, query, candidates) }] }],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 4000,
      responseMimeType: "application/json",
      responseSchema: RESPONSE_SCHEMA,
      thinkingConfig: { thinkingLevel: "low" },
    },
  });

  for (const model of models()) {
    try {
      const text = await callModel(model, key, body);

      if (text === null) {
        continue;
      }

      const parsed = readJson(text) as { summary?: unknown; items?: unknown } | null;

      if (!parsed) {
        console.warn(`[ai-search] ${model} sent an answer that is not JSON.`);
        continue;
      }

      const known = new Set(candidates.map((card) => card.id));
      const items: AiRankItem[] = [];

      for (const item of Array.isArray(parsed.items) ? parsed.items : []) {
        const entry = item as { id?: unknown; score?: unknown; reason?: unknown };
        const id = typeof entry.id === "string" ? entry.id : "";

        if (!known.has(id) || items.some((existing) => existing.id === id)) {
          continue;
        }

        const score = Number(entry.score);
        const safeScore = Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : 50;

        if (safeScore < 30) {
          continue;
        }

        items.push({
          id,
          score: safeScore,
          reason: typeof entry.reason === "string" ? entry.reason.slice(0, 160) : "",
        });
      }

      items.sort((a, b) => b.score - a.score);

      const value: AiRank = {
        summary: typeof parsed.summary === "string" ? parsed.summary.slice(0, 240) : "",
        items,
      };

      if (cache.size >= CACHE_MAX) {
        cache.delete(cache.keys().next().value as string);
      }

      cache.set(cacheKey, { at: Date.now(), value });

      return value;
    } catch (error) {
      console.warn(`[ai-search] ${model} failed: ${(error as Error).message}`);
    }
  }

  return null;
}

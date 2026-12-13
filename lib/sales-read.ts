/* What the AI may see of a shop's order file, and how its answers are checked.
   Runs in the browser, so customers' names, phones and addresses stay there. */

import { CURRENCIES } from "@/lib/money";
import { IMPORT_FIELDS, REQUIRED_FIELDS, guessProduct, plain, toDay, toNumber, type AmountKind, type ColumnMap, type ImportField } from "@/lib/sales-import";
import type { Cell } from "@/lib/sheet-read";
import { SALES_CHANNELS, type SalesChannel, type SalesProduct } from "@/lib/sales-types";

export const READ_LIMITS = { columns: 120, title: 80, samples: 8, statuses: 40, products: 200, name: 200, costRows: 400, costChars: 40_000, perDay: 150 };

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

const PERSONAL = /\b(buyer|customer|recipient|receiver|consignee|nguoi mua|nguoi nhan|khach hang|phone|mobile|dien thoai|sdt|email|address|dia chi|street|ward|district|postal|zip|zipcode|tax|cccd|cmnd|bank|stk|so tai khoan|note|ghi chu|message|loi nhan)\b/;
const MONEY = /\b(tien|gia|phi|amount|price|fee|total|subtotal|paid|discount|voucher|thanh toan|doanh thu)\b/;
const isPersonal = (title: string) => PERSONAL.test(plain(title)) && !MONEY.test(plain(title));

/** In either order: 25/3/2026 and 3/25/2026. */
const isDay = (value: Cell) => Boolean(toDay(value) || toDay(value, true));
const MARK = [...CURRENCIES.flatMap(({ code, symbol }) => [code, symbol]), "vnđ", "đ"].map((mark) => mark.replaceAll("$", "[$]")).sort((a, b) => b.length - a.length).join("|");
const MARKS = new RegExp(`^(?:${MARK})\\s*(?=[\\d-])|\\s*(?:${MARK}|%)$`, "gi");

/** Hides everything but dates, amounts and counts. Equal values get the same mark. */
function masked(rows: Cell[][], column: number, title: string): string[] {
  const marks = new Map<string, number>();
  const hide = (value: Cell, what: string) => {
    const key = String(value);
    if (!marks.has(key)) marks.set(key, marks.size + 1);
    return `<${what} #${marks.get(key)}>`;
  };
  return rows.map((row) => {
    const value = row[column] ?? "";
    if (value === "") return "";
    if (isPersonal(title)) return hide(value, "hidden");
    const text = String(value).trim();
    if (typeof value === "string" && isDay(value)) return text.slice(0, 24);
    const bare = text.replace(MARKS, "");
    const digits = bare.replace(/\D/g, "");
    if (/^-?[\d.,]+$/.test(bare) && !/^0\d/.test(digits)) {
      const number = toNumber(bare);
      if (number !== null && Math.abs(number) < 100_000_000) return text.slice(0, 24);
    }
    return hide(value, /\p{L}/u.test(text) ? `text, ${text.split(/\s+/).length} words` : `${digits.length} digits`);
  });
}

/** A row of titles holds words only. A row of data always has a number or a date. */
export function titleRow(rows: Cell[][]): number {
  const width = Math.max(...rows.slice(0, 30).map((row) => row.filter((cell) => cell !== "").length));
  return rows.slice(0, 15).findIndex((row) => {
    const filled = row.filter((cell) => cell !== "");
    return filled.length >= Math.max(3, width * 0.6) && filled.every((cell) => typeof cell === "string" && /\p{L}/u.test(cell) && !isDay(cell));
  });
}

export type ColumnQuestion = { titles: string[]; samples: string[][] };

/** Titles and a few masked rows. Rows of one order and rows with several units say the most. */
export function columnQuestion(header: string[], rows: Cell[][], map: ColumnMap): ColumnQuestion {
  const pool = rows.slice(0, 2000);
  const picked = new Set<number>();
  const take = (indexes: number[], count: number) => indexes.slice(0, count).forEach((index) => picked.size < READ_LIMITS.samples && picked.add(index));
  if (map.orderNo >= 0) {
    const groups = new Map<string, number[]>();
    pool.forEach((row, index) => {
      const key = String(row[map.orderNo] ?? "");
      if (key) groups.set(key, [...(groups.get(key) ?? []), index]);
    });
    take([...groups.values()].filter((group) => group.length > 1).slice(0, 2).flatMap((group) => group.slice(0, 2)), 4);
  }
  if (map.units >= 0) take(pool.flatMap((row, index) => ((toNumber(row[map.units] ?? "") ?? 0) > 1 ? [index] : [])), 2);
  take(pool.map((_, index) => index), READ_LIMITS.samples);
  const chosen = [...picked].sort((a, b) => a - b).map((index) => pool[index]);
  const titles = header.slice(0, READ_LIMITS.columns).map((title) => title.slice(0, READ_LIMITS.title));
  const columns = titles.map((title, column) => masked(chosen, column, title));
  return { titles, samples: chosen.map((_, row) => columns.map((values) => values[row])) };
}

/** Does the column really hold this? The AI's pick only counts when it does. */
export function fits(field: ImportField, column: number, rows: Cell[][]): boolean {
  const filled = rows.slice(0, 500).map((row) => row[column] ?? "").filter((value) => value !== "");
  if (!filled.length) return false;
  const share = (test: (value: Cell) => boolean) => filled.filter(test).length / filled.length;
  if (field === "day") return share((value) => isDay(value)) > 0.6;
  if (field === "units") return share((value) => Number.isInteger(toNumber(value))) > 0.6;
  if (field === "amount") return share((value) => toNumber(value) !== null && !isDay(value)) > 0.6;
  if (field === "orderNo") return filled.length >= Math.min(rows.length, 500) * 0.3;
  return share((value) => /\p{L}/u.test(String(value))) > 0.5;
}

/** The AI's columns where they hold up, the rules' columns everywhere else. */
export function mergeColumns(answer: { map: ColumnMap; amount: AmountKind }, rules: { map: ColumnMap; amount: AmountKind }, header: string[], rows: Cell[][]) {
  const map = { ...rules.map };
  let amount = rules.amount;
  const changed: ImportField[] = [];
  for (const field of IMPORT_FIELDS) {
    const column = answer.map[field];
    if (column === map[field]) {
      if (field === "amount" && column >= 0) amount = answer.amount;
      continue;
    }
    if (column < 0) {
      /* A required column found by its name is kept; an optional one the AI does not trust is dropped. */
      if (!REQUIRED_FIELDS.includes(field) && map[field] >= 0) {
        map[field] = -1;
        changed.push(field);
      }
      continue;
    }
    if (column >= header.length || !fits(field, column, rows)) continue;
    if ((field === "product" || field === "code" || field === "status" || field === "issue") && isPersonal(header[column])) continue;
    map[field] = column;
    if (field === "amount") amount = answer.amount;
    changed.push(field);
  }
  /* One column can't be two things. The rules' version is safer then. */
  const used = IMPORT_FIELDS.map((field) => map[field]).filter((column) => column >= 0);
  if (new Set(used).size !== used.length) return { ...rules, changed: [] as ImportField[] };
  return { map, amount, changed };
}

/** Different values of a column, or none when the column may hold personal data. */
export function valuesOf(rows: Cell[][], column: number, header: string[], max: number): string[] {
  if (column < 0 || isPersonal(header[column] ?? "")) return [];
  const values = [...new Set(rows.map((row) => String(row[column] ?? "").trim()).filter(Boolean))];
  return values.length > max ? [] : values;
}

/* ------------------------------------------------------------------ */
/* Costs                                                               */
/* ------------------------------------------------------------------ */

export const COST_KINDS = ["product", "shop_percent", "shop_fixed", "per_order", "per_return", "campaign"] as const;
export type CostKind = (typeof COST_KINDS)[number];

/** Names used in Collabo's own cost templates. These files need no AI. */
export const COST_TYPE_LABEL: Record<CostKind, string> = {
  product: "Product cost",
  shop_percent: "Shop fee %",
  shop_fixed: "Shop fee per order",
  per_order: "Delivery per order",
  per_return: "Cost of a return",
  campaign: "Campaign cost",
};

export type CostFinding = {
  kind: CostKind;
  productId: string;
  channel: SalesChannel | "";
  creatorId: string;
  label: string;
  amount: number;
  /** Index of the row it comes from. */
  row: number;
  /** The number, or a simple sum with it, is written in that row. */
  sure: boolean;
};
export type CostReading = { found: CostFinding[]; left: { row: number; why: string }[] };
type Person = { id: string; username: string };

const UNITS: Record<string, number> = { ty: 1e9, trieu: 1e6, tr: 1e6, m: 1e6, k: 1e3, nghin: 1e3, ngan: 1e3 };

/** Every number in a text: 200.000, 1,5 triệu, 8tr, 1tr5, 500k. */
export function numbersIn(value: Cell): number[] {
  if (typeof value === "number") return [value];
  return [...plain(value).matchAll(/(\d+)(tr|k)(\d)(?!\d)|(\d[\d.,]*)(?:\s*(ty|trieu|tr|nghin|ngan|m|k)(?![a-z0-9]))?/g)].flatMap((match) => {
    if (match[2]) return [(Number(match[1]) + Number(match[3]) / 10) * UNITS[match[2]]];
    const number = toNumber(match[4]);
    return number === null ? [] : [number * (UNITS[match[5]] ?? 1)];
  });
}

const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.005, Math.abs(b) * 0.001);

/** Is the amount in the row, or one number of the row times, or split by, another? */
export function backedBy(amount: number, row: Cell[], percent: boolean): boolean {
  const numbers = row.flatMap(numbersIn);
  if (numbers.some((number) => close(number, amount) || (percent && close(number * 100, amount)))) return true;
  return !percent && numbers.some((a, i) => numbers.some((b, j) => i !== j && (close(a * b, amount) || (b !== 0 && (close(a / b, amount) || close(Math.round(a / b), amount))))));
}

/** Compares what the AI read with the real cells of the row. */
export function checkCost(found: CostFinding, row: Cell[], products: SalesProduct[]): CostFinding {
  const next = { ...found, sure: backedBy(found.amount, row, found.kind === "shop_percent") };
  if (found.kind !== "product") return next;
  /* The total of a purchase is an easy mix-up with the cost of one unit: 100 × 85.000 = 8.500.000. */
  const numbers = row.flatMap(numbersIn);
  const price = products.find((product) => product.id === found.productId)?.price ?? null;
  for (const [i, count] of numbers.entries()) {
    const unit = numbers.find((number, j) => i !== j && count > 1 && number >= count && close(number * count, found.amount));
    if (unit !== undefined && (price === null || found.amount > price)) return { ...next, amount: unit, sure: true };
  }
  return { ...next, sure: next.sure && (price === null || found.amount < price) };
}

const channelIn = (text: string) => {
  const name = plain(text);
  return name ? SALES_CHANNELS.find((channel) => name.includes(plain(channel).split(" ")[0])) ?? "" : "";
};

/** Reads Collabo's own cost template. `whole` is false when a filled row could not be placed. */
export function readCostTemplate(rows: Cell[][], products: SalesProduct[], creators: Person[]): (CostReading & { whole: boolean }) | null {
  const kinds = new Map(COST_KINDS.map((kind) => [plain(COST_TYPE_LABEL[kind]), kind]));
  const at = rows.findIndex((row) => { const titles = row.map(plain); return titles.includes("type") && titles.includes("amount"); });
  if (at < 0) return null;
  const titles = rows[at].map(plain);
  const pick = (row: Cell[], title: string) => row[titles.indexOf(title)] ?? "";
  const found: CostFinding[] = [];
  const left: CostReading["left"] = [];
  rows.forEach((row, index) => {
    const amountCell = pick(row, "amount");
    if (index <= at || amountCell === "") return;
    const kind = kinds.get(plain(pick(row, "type")));
    const amount = numbersIn(amountCell)[0];
    const name = String(pick(row, "name")).trim();
    const person = plain(pick(row, "creator")).replace(/^@/, "");
    const creatorId = creators.find((item) => plain(item.username) === person)?.id ?? "";
    const productId = kind === "product" ? guessProduct(name, products) : "";
    const channel = kind === "shop_percent" || kind === "shop_fixed" ? channelIn(name) : "";
    const why = !kind ? "The type is not known." : amount === undefined ? "The amount is not a number." : kind === "product" && !productId ? "This product is not in the campaign." : (kind === "shop_percent" || kind === "shop_fixed") && !channel ? "The shop is not known." : kind === "campaign" && person && !creatorId ? `${pick(row, "creator")} is not in this campaign.` : "";
    if (why || !kind) left.push({ row: index, why });
    else found.push({ kind, productId, channel, creatorId: kind === "campaign" ? creatorId : "", label: name || "Cost", amount, row: index, sure: true });
  });
  return { found, left, whole: !left.length };
}

/** Rows as the AI gets them: no emails, phones or bank numbers. */
export function costRows(rows: Cell[][]): string[] {
  const secret = new Set<number>();
  const title = /\b(phone|mobile|dien thoai|sdt|email|address|dia chi|stk|so tai khoan|tai khoan|bank|ngan hang|cccd|cmnd|mst|tax id)\b/;
  rows.slice(0, 15).forEach((row) => row.forEach((cell, column) => { if (typeof cell === "string" && cell.length < 40 && title.test(plain(cell))) secret.add(column); }));
  return rows.map((row) =>
    row
      .map((cell, column) => {
        if (cell === "") return "";
        if (secret.has(column) && numbersIn(cell).length) return "<hidden>";
        if (typeof cell === "number") return String(Math.round(cell * 10_000) / 10_000);
        return cell.replace(/\s+/g, " ").replace(/[^\s@|]+@[^\s@|]+/g, "<hidden>").replace(/(?:\+84|\b0)(?:[ .-]?\d){8,10}\b/g, "<hidden>").replace(/\b\d{10,}\b/g, "<hidden>").slice(0, 200);
      })
      .join(" | ")
      .replace(/[\s|]+$/, ""),
  );
}

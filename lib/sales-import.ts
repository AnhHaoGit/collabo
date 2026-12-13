/* Turns the rows of a shop's order file into order lines. */

import { roundMoney } from "@/lib/money";
import type { Cell } from "@/lib/sheet-read";
import { normalCode, type ImportLine, type OrderStatus, type SalesPartner, type SalesProduct } from "@/lib/sales-types";
import { writesMonthFirst } from "@/lib/zone";

export const IMPORT_FIELDS = ["orderNo", "day", "product", "units", "amount", "status", "issue", "code"] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];

export const FIELD_LABEL: Record<ImportField, string> = {
  orderNo: "Order number",
  day: "Order date",
  product: "Product name",
  units: "Quantity",
  amount: "Amount paid",
  status: "Order status",
  issue: "Cancel or return",
  code: "Code or creator",
};
export const REQUIRED_FIELDS: ImportField[] = ["orderNo", "day", "product", "units", "amount"];

/** What the amount column holds. Shops repeat the whole order's total on each of its lines. */
export type AmountKind = "line" | "unit" | "order";
/** Column index of each field, or -1. */
export type ColumnMap = Record<ImportField, number>;

export const plain = (value: Cell) => String(value).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[_\s]+/g, " ").trim();

/* Best names first. A name matches when the header starts with it or equals it. */
const NAMES: Record<Exclude<ImportField, "amount">, string[]> = {
  orderNo: ["ma don hang", "order id", "order number", "order no", "order sn", "ma don", "don hang", "order"],
  day: ["ngay dat hang", "thoi gian dat hang", "created time", "order creation", "order date", "create time", "thoi gian tao", "ngay tao", "created at", "ngay", "date"],
  product: ["ten san pham", "product name", "item name", "lineitem name", "san pham", "product"],
  units: ["so luong", "quantity", "lineitem quantity", "qty"],
  status: ["trang thai don hang", "order status", "trang thai", "status", "financial status"],
  issue: ["trang thai tra hang", "cancelation/return type", "cancellation/return type", "return status", "refund status"],
  code: ["creator username", "creator", "affiliate", "ma giam gia", "ma voucher", "voucher code", "discount code", "coupon", "sub id", "utm campaign", "kol", "code"],
};
const AMOUNTS: [string, AmountKind][] = [
  ["sku subtotal after discount", "line"], ["tong gia ban", "line"], ["thanh tien", "line"], ["line total", "line"], ["doanh thu", "line"], ["amount paid", "line"],
  ["gia uu dai", "unit"], ["deal price", "unit"], ["unit price", "unit"], ["don gia", "unit"], ["lineitem price", "unit"],
  ["tong gia tri don hang", "order"], ["order amount", "order"], ["tong so tien", "order"], ["tong tien", "order"], ["total", "order"], ["subtotal", "order"],
  ["revenue", "line"], ["amount", "line"],
];

export function toNumber(value: Cell): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  let text = value.replace(/[^\d.,-]/g, "").replace(/[.,]+$/, "");
  if (!/\d/.test(text)) return null;
  const dot = text.lastIndexOf(".");
  const comma = text.lastIndexOf(",");
  if (dot >= 0 && comma >= 0) text = dot > comma ? text.replace(/,/g, "") : text.replace(/\./g, "").replace(",", ".");
  /* 200.000 and 1,250,000 are thousands here, not fractions. */
  else if (/^-?[1-9]\d{0,2}([.,]\d{3})+$/.test(text)) text = text.replace(/[.,]/g, "");
  else text = text.replace(",", ".");
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

const two = (value: number) => String(value).padStart(2, "0");
function isoDay(year: number, month: number, day: number): string {
  const date = new Date(Date.UTC(year, month - 1, day));
  return year > 2000 && year < 2100 && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? `${year}-${two(month)}-${two(day)}` : "";
}

/** Is 3/4/2026 the 4th of March? The column itself often shows it. If not, the campaign's place decides. */
export function monthFirst(values: Cell[], usual: boolean): boolean {
  for (const value of values) {
    const match = String(value).match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{4}/);
    if (match && Number(match[2]) > 12) return true;
    if (match && Number(match[1]) > 12) return false;
  }
  return usual;
}

export function toDay(value: Cell, usOrder = false): string {
  if (typeof value === "number") return value > 36_500 && value < 73_000 ? new Date(Math.round((Math.floor(value) - 25_569) * 86_400_000)).toISOString().slice(0, 10) : "";
  const iso = value.match(/(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})/);
  if (iso) return isoDay(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const local = value.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (!local) return "";
  return usOrder ? isoDay(Number(local[3]), Number(local[1]), Number(local[2])) : isoDay(Number(local[3]), Number(local[2]), Number(local[1]));
}

export function toStatus(value: Cell): OrderStatus | null {
  const text = plain(value);
  if (!text) return null;
  if (/tu choi|reject|khong duoc chap/.test(text)) return null;
  if (/chua giao|not delivered|undelivered/.test(text)) return "pending";
  if (/hoan thanh|hoan tat/.test(text)) return "completed";
  if (/huy|cancel|void/.test(text)) return "cancelled";
  if (/tra hang|hoan tien|hoan hang|return|refund/.test(text)) return "returned";
  if (/da giao|da nhan|giao thanh cong|delivered|complete|fulfilled|thanh cong/.test(text) && !/unfulfilled|incomplete/.test(text)) return "completed";
  return "pending";
}

/** Finds the header row and guesses which column holds what. */
export function detect(rows: Cell[][]): { header: number; map: ColumnMap; amount: AmountKind } {
  const find = (header: string[], names: string[], used: Set<number>, fits: (index: number) => boolean = () => true) => {
    for (const test of [(title: string, name: string) => title === name, (title: string, name: string) => title.startsWith(name)]) {
      for (const name of names) {
        const index = header.findIndex((title, at) => !used.has(at) && test(title, name) && fits(at));
        if (index >= 0) return index;
      }
    }
    return -1;
  };

  let best = { header: 0, map: Object.fromEntries(IMPORT_FIELDS.map((field) => [field, -1])) as ColumnMap, amount: "line" as AmountKind, score: -1 };
  for (let at = 0; at < Math.min(rows.length, 15); at += 1) {
    const header = rows[at].map(plain);
    const below = rows.slice(at + 1, at + 200);
    const used = new Set<number>();
    const map = { ...best.map };
    const numeric = (index: number) => below.some((row) => toNumber(row[index] ?? "") !== null);
    /* "Mã giảm giá của Shop" is an amount in some exports, so a code column must hold words. */
    const words = (index: number) => {
      const filled = below.map((row) => row[index] ?? "").filter((value) => value !== "");
      return !filled.length || filled.filter((value) => typeof value === "string" && /[a-z]/i.test(value)).length >= filled.length / 2;
    };
    for (const field of IMPORT_FIELDS) {
      if (field === "amount") continue;
      map[field] = find(header, NAMES[field], used, field === "units" ? numeric : field === "code" ? words : undefined);
      if (map[field] >= 0) used.add(map[field]);
    }
    let kind: AmountKind = "line";
    map.amount = -1;
    for (const [name, type] of AMOUNTS) {
      const index = find(header, [name], used, numeric);
      if (index < 0) continue;
      map.amount = index;
      kind = type;
      break;
    }
    const score = IMPORT_FIELDS.filter((field) => map[field] >= 0).length;
    if (score > best.score) best = { header: at, map, amount: kind, score };
  }
  return { header: best.header, map: best.map, amount: best.amount };
}

const RANK: OrderStatus[] = ["completed", "pending", "returned", "cancelled"];
export const bestStatus = (statuses: OrderStatus[]) => RANK.find((status) => statuses.includes(status)) ?? "pending";

/** The campaign product a shop's product name most likely means. */
export function guessProduct(name: string, products: SalesProduct[]): string {
  const label = plain(name);
  const exact = products.find((product) => plain(product.name) === label);
  return (exact ?? products.find((product) => plain(product.name).length > 3 && (label.includes(plain(product.name)) || (label.length > 3 && plain(product.name).includes(label)))))?.id ?? "";
}

export type ImportOptions = {
  map: ColumnMap;
  amount: AmountKind;
  /** Product name in the file → product of this campaign. Missing or "" leaves the line out. */
  products: Record<string, string>;
  /** Status in the file → status here. A missing one is read by its words. */
  statuses?: Record<string, OrderStatus>;
  /** The same for the cancel or return column. "none" leaves the order's own status. */
  issues?: Record<string, OrderStatus | "none">;
  /** Every order belongs to this creator. "" reads the code column. */
  creatorId: string;
  partners: SalesPartner[];
  currency: string;
  zone: string;
  /** Keep orders that do not belong to a creator. */
  keepOthers: boolean;
};

export type ImportResult = {
  lines: ImportLine[];
  skipped: { unreadable: number; product: number; creator: number };
  /** Codes in the file that belong to nobody yet. */
  unknownCodes: string[];
};

export function productNames(rows: Cell[][], column: number): string[] {
  if (column < 0) return [];
  return [...new Set(rows.map((row) => String(row[column] ?? "").trim()).filter(Boolean))];
}

export function buildLines(rows: Cell[][], options: ImportOptions): ImportResult {
  const { map } = options;
  const owner = new Map(options.partners.flatMap((partner) => partner.codes.map((code) => [normalCode(code), partner.creatorId] as const)));
  const at = (row: Cell[], field: ImportField) => (map[field] < 0 ? "" : row[map[field]] ?? "");
  const usOrder = monthFirst(rows.map((row) => at(row, "day")), writesMonthFirst(options.zone));
  const skipped = { unreadable: 0, product: 0, creator: 0 };
  const unknown = new Map<string, string>();

  type Raw = { orderNo: string; day: string; label: string; units: number; amount: number; status: OrderStatus; code: string };
  const orders = new Map<string, Raw[]>();
  for (const row of rows) {
    const number = at(row, "orderNo");
    const raw: Raw = {
      orderNo: String(number).trim().slice(0, 60),
      day: toDay(at(row, "day"), usOrder),
      label: String(at(row, "product")).trim().slice(0, 300),
      units: Math.round(toNumber(at(row, "units")) ?? 0),
      amount: toNumber(at(row, "amount")) ?? NaN,
      status: "pending",
      code: String(at(row, "code")).trim().slice(0, 60),
    };
    const issue = options.issues?.[String(at(row, "issue")).trim()] ?? toStatus(at(row, "issue"));
    raw.status = issue === "cancelled" || issue === "returned" ? issue : options.statuses?.[String(at(row, "status")).trim()] ?? toStatus(at(row, "status")) ?? "pending";
    /* Also drops the line of explanations some shops put under the header. */
    if (!raw.orderNo || !raw.day || !raw.label || raw.units <= 0 || !Number.isFinite(raw.amount) || raw.amount < 0) {
      skipped.unreadable += 1;
      continue;
    }
    orders.set(raw.orderNo, [...(orders.get(raw.orderNo) ?? []), raw]);
  }

  const merged = new Map<string, ImportLine>();
  for (const items of orders.values()) {
    /* A shop may write the code on the first line of an order only. */
    const code = items.find((item) => owner.has(normalCode(item.code)))?.code ?? items.find((item) => item.code)?.code ?? "";
    const creatorId = options.creatorId || owner.get(normalCode(code)) || "";
    if (code && !owner.has(normalCode(code))) unknown.set(normalCode(code), code);
    const allUnits = items.reduce((sum, item) => sum + item.units, 0);
    for (const item of items) {
      const productId = options.products[item.label] ?? "";
      if (!productId) {
        skipped.product += 1;
        continue;
      }
      if (!creatorId && !options.keepOthers) {
        skipped.creator += 1;
        continue;
      }
      const revenue = roundMoney(options.amount === "unit" ? item.amount * item.units : options.amount === "order" ? (items[0].amount * item.units) / allUnits : item.amount, options.currency);
      const key = `${item.orderNo}\n${item.label}\n${item.status}`;
      const same = merged.get(key);
      if (same) {
        same.units += item.units;
        same.revenue = roundMoney(same.revenue + revenue, options.currency);
      } else merged.set(key, { orderNo: item.orderNo, day: item.day, productId, productLabel: item.label, creatorId, code, status: item.status, units: item.units, revenue });
    }
  }
  return { lines: [...merged.values()], skipped, unknownCodes: [...unknown.values()] };
}

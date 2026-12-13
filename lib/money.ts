/* Money of a campaign. Every campaign has one currency and nothing is ever converted.
   Amounts are stored in whole units of that currency (12.5 is $12.50), never in cents. */

type Currency = {
  code: string;
  name: string;
  symbol: string;
  /** Digits after the decimal point that people really use. */
  decimals: 0 | 2;
  /** Roughly how many of these buy what one dollar buys. Only picks sensible budget ranges and sorts lists. */
  size: number;
};

const money = (code: string, name: string, symbol: string, decimals: 0 | 2, size: number): Currency => ({ code, name, symbol, decimals, size });

export const CURRENCIES: readonly Currency[] = [
  money("VND", "Vietnamese dong", "₫", 0, 20_000),
  money("USD", "US dollar", "$", 2, 1),
  money("EUR", "Euro", "€", 2, 1),
  money("GBP", "British pound", "£", 2, 1),
  money("AED", "UAE dirham", "AED", 2, 5),
  money("AUD", "Australian dollar", "A$", 2, 1),
  money("BDT", "Bangladeshi taka", "৳", 2, 100),
  money("BRL", "Brazilian real", "R$", 2, 5),
  money("CAD", "Canadian dollar", "C$", 2, 1),
  money("CHF", "Swiss franc", "CHF", 2, 1),
  money("CLP", "Chilean peso", "CLP$", 0, 1000),
  money("CNY", "Chinese yuan", "CN¥", 2, 5),
  money("COP", "Colombian peso", "COP$", 0, 5000),
  money("CZK", "Czech koruna", "Kč", 2, 20),
  money("DKK", "Danish krone", "DKK", 2, 5),
  money("EGP", "Egyptian pound", "E£", 2, 50),
  money("HKD", "Hong Kong dollar", "HK$", 2, 10),
  money("HUF", "Hungarian forint", "Ft", 0, 500),
  money("IDR", "Indonesian rupiah", "Rp", 0, 20_000),
  money("ILS", "Israeli shekel", "₪", 2, 5),
  money("INR", "Indian rupee", "₹", 2, 100),
  money("JPY", "Japanese yen", "¥", 0, 100),
  money("KHR", "Cambodian riel", "KHR", 0, 5000),
  money("KRW", "South Korean won", "₩", 0, 1000),
  money("LAK", "Lao kip", "₭", 0, 20_000),
  money("MMK", "Myanmar kyat", "K", 0, 5000),
  money("MXN", "Mexican peso", "MX$", 2, 20),
  money("MYR", "Malaysian ringgit", "RM", 2, 5),
  money("NGN", "Nigerian naira", "₦", 2, 1000),
  money("NOK", "Norwegian krone", "NOK", 2, 10),
  money("NZD", "New Zealand dollar", "NZ$", 2, 1),
  money("PHP", "Philippine peso", "₱", 2, 50),
  money("PKR", "Pakistani rupee", "PKR", 2, 200),
  money("PLN", "Polish zloty", "zł", 2, 5),
  money("SAR", "Saudi riyal", "SAR", 2, 5),
  money("SEK", "Swedish krona", "SEK", 2, 10),
  money("SGD", "Singapore dollar", "S$", 2, 1),
  money("THB", "Thai baht", "฿", 2, 50),
  money("TRY", "Turkish lira", "₺", 2, 50),
  money("TWD", "New Taiwan dollar", "NT$", 0, 50),
  money("ZAR", "South African rand", "R", 2, 20),
];

/** Campaigns made before they had a currency are in dong. */
export const DEFAULT_CURRENCY = "VND";
export const CURRENCY_CODES: readonly string[] = CURRENCIES.map((item) => item.code);
export const CURRENCY_OPTIONS = CURRENCIES.map(({ code, name }) => ({ value: code, label: `${code} — ${name}` }));
const BY_CODE = new Map(CURRENCIES.map((item) => [item.code, item]));

export const currencyInfo = (code: string | undefined): Currency => BY_CODE.get(code ?? "") ?? CURRENCIES[0];
export const isCurrency = (code: unknown): code is string => typeof code === "string" && BY_CODE.has(code);
export const currencyOf = (fields: { overview: { currency?: string } }): string => currencyInfo(fields.overview.currency).code;

export function roundMoney(value: number, currency: string): number {
  const scale = 10 ** currencyInfo(currency).decimals;
  /* The tiny step keeps 1.005 from turning into 1.00. */
  return Math.sign(value) * Math.round(Math.abs(value) * scale * (1 + Number.EPSILON)) / scale || 0;
}

/** Splits an amount by percent so that rounded parts still add up to the whole. */
export function splitMoney(total: number, percents: number[], currency: string): number[] {
  let share = 0;
  let given = 0;
  return percents.map((percent) => {
    share += percent;
    const part = roundMoney(roundMoney((total * share) / 100, currency) - given, currency);
    given += part;
    return part;
  });
}

/* Dong and rupiah are read with dots: 61.249.500. */
const localeOf = (currency: string) => (currency === "VND" || currency === "IDR" ? "vi-VN" : "en-US");

/** The number alone, with separators: 1,234.50 or 61.249.500. */
export function formatAmount(value: number, currency: string): string {
  const rounded = roundMoney(value, currency);
  const digits = Number.isInteger(rounded) ? 0 : currencyInfo(currency).decimals;
  return new Intl.NumberFormat(localeOf(currency), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(rounded);
}

const AFTER = new Set(["VND", "CZK", "HUF", "PLN"]);
function withSymbol(amount: string, currency: string): string {
  const { code, symbol } = currencyInfo(currency);
  if (AFTER.has(code)) return `${amount} ${symbol}`;
  return `${symbol}${/[a-z]$/i.test(symbol) ? " " : ""}${amount}`;
}

/** 61.249.500 ₫, $1,234.50, −$20. */
export function moneyText(value: number, currency: string): string {
  const rounded = roundMoney(value, currency);
  return `${rounded < 0 ? "−" : ""}${withSymbol(formatAmount(Math.abs(rounded), currency), currency)}`;
}

/** The same, with a dash when there is no amount. */
export function formatMoney(value: number | null | undefined, currency: string): string {
  return value ? moneyText(value, currency) : "—";
}

const trim = (value: number) => value.toFixed(value >= 10 ? 0 : 1).replace(/\.0$/, "");

/** 50M ₫, $1.2K. */
export function compactMoney(value: number, currency: string): string {
  if (value >= 1e9) return withSymbol(`${trim(value / 1e9)}B`, currency);
  if (value >= 1e6) return withSymbol(`${trim(value / 1e6)}M`, currency);
  if (value >= 1e3) return withSymbol(`${trim(value / 1e3)}K`, currency);
  return moneyText(value, currency);
}

const shortNumber = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/** For tiles and charts, where losses show too: 61.2M ₫, −$1.2K, $12.50. */
export function shortMoney(value: number, currency: string): string {
  if (Math.abs(value) < 1000) return moneyText(value, currency);
  return `${value < 0 ? "−" : ""}${withSymbol(shortNumber.format(Math.abs(value)), currency)}`;
}

/** A plain count, written the way the campaign writes its amounts. */
export const formatCount = (value: number, currency: string) => new Intl.NumberFormat(localeOf(currency)).format(value);

/** A believable amount for a placeholder. */
export const exampleAmount = (dollars: number, currency: string) => dollars * currencyInfo(currency).size;

/** Reads what a person typed: 1,234.50, 1.234,50, 12,5 and 200.000 all work. */
export function readAmount(typed: string, currency: string): number | null {
  const { decimals } = currencyInfo(currency);
  if (!/\d/.test(typed)) return null;
  if (!decimals) return Number(typed.replace(/\D/g, ""));
  const text = typed.replace(/[^\d.,]/g, "");
  const at = Math.max(text.lastIndexOf("."), text.lastIndexOf(","));
  const after = at < 0 ? "" : text.slice(at + 1);
  const mark = at < 0 ? "" : text[at];
  /* Three digits after the only kind of separator are thousands, unless the number starts with 0. */
  const other = mark === "." ? "," : ".";
  const grouped = after.length === 3 && !text.includes(other) && !/^0[.,]/.test(text);
  if (at < 0 || grouped || text.split(mark).length > 2) return Number(text.replace(/[.,]/g, ""));
  return roundMoney(Number(`${text.slice(0, at).replace(/[.,]/g, "") || "0"}.${after || "0"}`), currency);
}

const STEPS = [500, 2_500, 5_000, 15_000, 25_000, 50_000, 250_000];

/** Budget words a partner sees, following the brand's visibility choice. */
export function budgetLabel(total: number | null, visibility: string, currency: string): string {
  if (!total) return "Budget not set";
  if (visibility === "hidden") return "Budget on request";
  if (visibility === "exact") return compactMoney(total, currency);

  const steps = STEPS.map((step) => step * currencyInfo(currency).size);
  const upper = steps.findIndex((step) => total <= step);
  if (upper < 0) return `Over ${compactMoney(steps[steps.length - 1], currency)}`;
  return upper ? `${compactMoney(steps[upper - 1], currency)}–${compactMoney(steps[upper], currency)}` : `Under ${compactMoney(steps[0], currency)}`;
}

/** Puts budgets of different currencies in a rough order. Never shown to anyone. */
export const roughSize = (value: number | null, currency: string) => (value ?? 0) / currencyInfo(currency).size;

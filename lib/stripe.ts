/* Stripe in test mode. A live key is never used, so nobody's card can be charged for real. */

const API = "https://api.stripe.com/v1";

/* Stripe counts these in whole units and everything else in hundredths. */
const WHOLE = new Set(["CLP", "JPY", "KRW", "VND"]);
/* Stripe takes these in hundredths, but only whole amounts. Collabo never uses decimals for them. */
const toStripe = (amount: number, currency: string) => Math.round(amount * (WHOLE.has(currency) ? 1 : 100));

function key(): string {
  const value = process.env.STRIPE_SECRET_KEY?.trim() ?? "";
  return /^(sk|rk)_test_/.test(value) ? value : "";
}

/** A key is set, but it would move real money. */
export const hasLiveKey = () => /^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY?.trim() ?? "");
export const stripeReady = () => Boolean(key());

async function call<T>(path: string, body?: Record<string, string>, once?: string): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      authorization: `Bearer ${key()}`,
      ...(body ? { "content-type": "application/x-www-form-urlencoded" } : {}),
      ...(once ? { "idempotency-key": once } : {}),
    },
    body: body ? new URLSearchParams(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: { message?: string; type?: string } };
  if (!response.ok) throw Object.assign(new Error(data.error?.message ?? `Stripe answered ${response.status}.`), { card: data.error?.type === "card_error" });
  return data;
}

type Session = { id: string; url: string | null; status: string; payment_status: string; customer: string | null; livemode: boolean; payment_intent: { id: string; payment_method: string | null } | null };

/** A payment page at Stripe. `keepCard` saves the card for the next renewal. */
export async function createSession(input: { id: string; lines: { label: string; amount: number }[]; currency: string; successUrl: string; cancelUrl: string; keepCard: boolean }): Promise<{ id: string; url: string }> {
  const body: Record<string, string> = { mode: "payment", success_url: input.successUrl, cancel_url: input.cancelUrl, client_reference_id: input.id };
  input.lines.forEach((line, index) => {
    const at = `line_items[${index}]`;
    body[`${at}[quantity]`] = "1";
    body[`${at}[price_data][currency]`] = input.currency.toLowerCase();
    body[`${at}[price_data][unit_amount]`] = String(toStripe(line.amount, input.currency));
    body[`${at}[price_data][product_data][name]`] = line.label;
  });
  if (input.keepCard) {
    body.customer_creation = "always";
    body["payment_intent_data[setup_future_usage]"] = "off_session";
  }
  const session = await call<Session>("/checkout/sessions", body);
  if (!session.url) throw new Error("Stripe did not open a payment page.");
  return { id: session.id, url: session.url };
}

export async function readSession(id: string): Promise<{ paid: boolean; intent: string; customer: string; card: string }> {
  const session = await call<Session>(`/checkout/sessions/${encodeURIComponent(id)}?expand[]=payment_intent`);
  return { paid: session.payment_status === "paid" && !session.livemode, intent: session.payment_intent?.id ?? "", customer: session.customer ?? "", card: session.payment_intent?.payment_method ?? "" };
}

/** Charges the saved card. false when the bank says no. Anything else throws, so it is tried again later. */
export async function chargeSaved(input: { customer: string; card: string; amount: number; currency: string; once: string }): Promise<{ paid: boolean; intent: string }> {
  try {
    const intent = await call<{ id: string; status: string }>(
      "/payment_intents",
      { amount: String(toStripe(input.amount, input.currency)), currency: input.currency.toLowerCase(), customer: input.customer, payment_method: input.card, off_session: "true", confirm: "true" },
      input.once,
    );
    return { paid: intent.status === "succeeded", intent: intent.id };
  } catch (error) {
    if ((error as { card?: boolean }).card) return { paid: false, intent: "" };
    throw error;
  }
}

export async function refund(intent: string): Promise<void> {
  await call("/refunds", { payment_intent: intent }, `refund-${intent}`);
}

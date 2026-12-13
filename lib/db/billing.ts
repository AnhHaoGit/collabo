import { ObjectId, type Filter } from "mongodb";
import { findCampaign } from "@/lib/db/campaigns";
import { findCompanyById, listCompaniesForUser } from "@/lib/db/companies";
import { peopleMap } from "@/lib/db/documents";
import { appUrl, notifyDirect } from "@/lib/db/notify";
import { accountsOf, aiSearchesUsed, billNumber, billing, companyKey, planTitle, runningCampaigns, userKey, type AccountKey, type BillDocument, type PayoutDocument } from "@/lib/db/plans";
import type { PublicUser } from "@/lib/db/users";
import { logAction, type Result, type Space } from "@/lib/db/workspace";
import type { Bill, BillingAccount, BillingView, Payout, PayoutRelease, Provider } from "@/lib/billing-types";
import { currencyOf, moneyText, roundMoney } from "@/lib/money";
import { COMMISSION_DUE_DAYS, COMMISSION_PERCENT, FREE, PLAN_CURRENCY, PRICES, PRO, addInterval, commissionOn, isInterval, type AccountKind } from "@/lib/plans";
import { createSession, hasLiveKey, readSession, refund, stripeReady } from "@/lib/stripe";
import type { CampaignAsset } from "@/lib/workspace-types";

type Input = Record<string, unknown>;
type User = Pick<PublicUser, "id" | "username" | "role" | "avatarUrl">;

const DAY = 86_400_000;
const fail = (error: string, status = 422) => ({ ok: false as const, error, status });
const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const objectId = (value: string) => (ObjectId.isValid(value) ? new ObjectId(value) : null);
export const provider = (): Provider => (stripeReady() ? "stripe" : "test");

/* ------------------------------------------------------------------ */
/* Accounts                                                            */
/* ------------------------------------------------------------------ */

type Owner = { key: AccountKey; kind: AccountKind; name: string; imageUrl: string; canManage: boolean; brandId: string };

/** What a person pays for, or looks at: their own plan for creators, their companies for everyone else. */
async function ownersOf(user: User): Promise<Owner[]> {
  if (user.role === "kol") return [{ key: userKey(user.id), kind: "creator", name: user.username, imageUrl: user.avatarUrl ?? "", canManage: true, brandId: "" }];
  return (await listCompaniesForUser(user.id)).map((company) => ({
    key: companyKey(company.id), kind: "company", name: company.name, imageUrl: company.logoUrl, canManage: company.myRole === "admin", brandId: company.kind === "brand" ? company.id : "",
  }));
}

async function managed(user: User, key: string): Promise<{ ok: true; owner: Owner } | ReturnType<typeof fail>> {
  const owner = (await ownersOf(user)).find((item) => item.key === key);
  if (!owner) return fail("We couldn't find this account.", 404);
  return owner.canManage ? { ok: true, owner } : fail("Only company admins can change the plan or pay.", 403);
}

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

function billView(doc: BillDocument): Bill {
  return {
    id: String(doc._id), number: doc.number, kind: doc.kind, title: doc.title, lines: doc.lines, amount: doc.amount, currency: doc.currency, status: doc.status, provider: doc.provider,
    account: { key: doc.accountKey, name: doc.accountName }, campaign: doc.campaignId ? { id: doc.campaignId, name: doc.campaignName ?? "" } : null,
    createdAt: doc.createdAt.toISOString(), paidAt: doc.paidAt?.toISOString() ?? "", dueAt: doc.dueAt?.toISOString() ?? "",
  };
}

async function payoutViews(docs: PayoutDocument[], viewer: { id: string; leads: (campaignId: string) => boolean; pays: (key: AccountKey) => boolean }): Promise<Payout[]> {
  const people = await peopleMap(docs.flatMap((doc) => [doc.payeeId, doc.payerId]));
  return docs.map((doc) => ({
    id: String(doc._id), campaign: { id: doc.campaignId, name: doc.campaignName }, payee: people.get(doc.payeeId) ?? null, payer: people.get(doc.payerId) ?? null,
    amount: doc.amount, fee: viewer.pays(doc.payerKey) ? doc.fee : null, currency: doc.currency, note: doc.note, release: doc.release, status: doc.status,
    heldAt: doc.heldAt.toISOString(), closedAt: doc.closedAt?.toISOString() ?? "",
    canRelease: doc.status === "held" && viewer.leads(doc.campaignId), canReturn: doc.status === "held" && doc.payeeId === viewer.id,
  }));
}

export async function billingView(user: User): Promise<BillingView> {
  const owners = await ownersOf(user);
  const keys = owners.map((owner) => owner.key);
  const { bills, payouts } = await billing();
  await Promise.all((await bills.find({ accountKey: { $in: keys }, status: { $in: ["open", "due"] }, stripeSession: { $exists: true } }).sort({ createdAt: -1 }).limit(5).toArray()).map(checkStripe));

  const [plans, due, history, paid, searches] = await Promise.all([
    accountsOf(keys),
    bills.find({ accountKey: { $in: keys }, status: "due" }).sort({ dueAt: 1 }).limit(100).toArray(),
    bills.find({ accountKey: { $in: keys }, status: { $in: ["paid", "failed", "refunded"] } }).sort({ createdAt: -1 }).limit(100).toArray(),
    payouts.find({ $or: [{ payerKey: { $in: keys } }, { payeeKey: { $in: keys } }] }).sort({ heldAt: -1 }).limit(100).toArray(),
    aiSearchesUsed(user.id),
  ]);

  const accounts = await Promise.all(
    owners.map(async (owner): Promise<BillingAccount> => {
      const plan = plans.get(owner.key);
      const pro = Boolean(plan && plan.endsAt.getTime() > Date.now());
      return {
        key: owner.key, kind: owner.kind, name: owner.name, imageUrl: owner.imageUrl, canManage: owner.canManage, pro,
        interval: plan?.interval ?? null, nextInterval: plan?.nextInterval ?? null, since: plan?.since.toISOString() ?? "", endsAt: plan?.endsAt.toISOString() ?? "",
        daysLeft: pro ? Math.ceil((plan!.endsAt.getTime() - Date.now()) / DAY) : 0, renews: Boolean(plan?.renews && !plan.failedAt), failed: Boolean(plan?.failedAt), spotlight: plan?.spotlight ?? true,
        usage: [
          ...(owner.brandId ? [{ label: "Running campaigns", used: await runningCampaigns(owner.brandId), limit: pro ? null : FREE.campaigns }] : []),
          { label: "Your AI searches this month", used: searches, limit: pro ? PRO.aiSearches : FREE.aiSearches },
        ],
      };
    }),
  );
  /* Campaign Leads release money on the campaign's own page. */
  const views = await payoutViews(paid, { id: user.id, leads: () => false, pays: (key) => keys.includes(key) });
  return { provider: provider(), accounts, due: due.map(billView), history: history.map(billView), payouts: views };
}

/** One paid bill, for the receipt. Everyone in the company may read it. */
export async function receiptOf(user: User, id: string): Promise<Bill | null> {
  const _id = objectId(id);
  const bill = _id ? await (await billing()).bills.findOne({ _id, status: { $in: ["paid", "refunded"] } }) : null;
  if (!bill) return null;
  return (await ownersOf(user)).some((owner) => owner.key === bill.accountKey) ? billView(bill) : null;
}

/* ------------------------------------------------------------------ */
/* Checkout                                                            */
/* ------------------------------------------------------------------ */

type NewBill = Pick<BillDocument, "kind" | "accountKey" | "accountName" | "title" | "lines" | "amount" | "currency"> & Partial<BillDocument>;

async function openBill(user: User, input: NewBill): Promise<BillDocument> {
  const now = new Date();
  const doc: BillDocument = { ...input, _id: new ObjectId(), number: billNumber(), status: "open", provider: provider(), createdBy: user.id, createdAt: now, paidAt: null, dueAt: null, expiresAt: new Date(now.getTime() + 2 * DAY) };
  await (await billing()).bills.insertOne(doc);
  return doc;
}

/** Where the browser goes to pay this bill. */
async function checkoutUrl(bill: BillDocument): Promise<Result<{ url: string }>> {
  if (hasLiveKey()) return fail("Collabo only takes test payments. Put a Stripe test key in STRIPE_SECRET_KEY, or leave it empty.", 503);
  const kind = provider();
  const { bills } = await billing();
  if (kind === "test") {
    await bills.updateOne({ _id: bill._id }, { $set: { provider: kind }, $unset: { stripeSession: "" } });
    return { ok: true, value: { url: `/app/billing/checkout/${bill._id}` } };
  }
  try {
    const session = await createSession({
      id: String(bill._id), lines: bill.lines, currency: bill.currency, keepCard: bill.kind === "plan",
      successUrl: appUrl(`/api/billing/return?bill=${bill._id}`), cancelUrl: appUrl(backFrom(bill)),
    });
    await bills.updateOne({ _id: bill._id }, { $set: { provider: kind, stripeSession: session.id } });
    return { ok: true, value: { url: session.url } };
  } catch (error) {
    console.error("[billing] Stripe:", error instanceof Error ? error.message : error);
    return fail("Stripe did not open the payment page. Try again in a minute.", 502);
  }
}

export const backFrom = (bill: Pick<BillDocument, "kind" | "campaignId">) => (bill.kind === "payout" ? `/app/campaigns/${bill.campaignId}/dashboard?tab=media&show=payment` : "/app/billing");

/** { account, interval }: buys Pro, or adds another period to it. */
export async function buyPlan(user: User, input: Input): Promise<Result<{ url: string }>> {
  const found = await managed(user, text(input.account, 80));
  if (!found.ok) return found;
  if (!isInterval(input.interval)) return fail("Pick monthly or yearly.");
  const { key, kind, name } = found.owner;
  const title = planTitle(input.interval);
  const amount = PRICES[kind][input.interval];
  return checkoutUrl(await openBill(user, { kind: "plan", accountKey: key, accountName: name, title, lines: [{ label: title, amount }], amount, currency: PLAN_CURRENCY, plan: { kind, interval: input.interval } }));
}

/** Pays a commission that is due. */
export async function payDue(user: User, id: string): Promise<Result<{ url: string }>> {
  const _id = objectId(id);
  const bill = _id ? await (await billing()).bills.findOne({ _id, status: "due" }) : null;
  if (!bill) return fail("We couldn't find this fee. It may be paid already.", 404);
  const found = await managed(user, bill.accountKey);
  if (!found.ok) return found;
  if (bill.stripeSession && (await checkStripe(bill))) return fail("This fee is paid already.", 409);
  return checkoutUrl(bill);
}

/** A bill at the practice checkout. Only the person who opened it, or a company admin for a fee, can pay it. */
async function atCheckout(user: User, id: string): Promise<BillDocument | null> {
  const _id = objectId(id);
  const bill = _id ? await (await billing()).bills.findOne({ _id }) : null;
  if (!bill) return null;
  if (bill.createdBy === user.id && bill.kind !== "commission") return bill;
  return (await managed(user, bill.accountKey)).ok ? bill : null;
}

export async function readCheckout(user: User, id: string): Promise<(Bill & { back: string }) | null> {
  const bill = await atCheckout(user, id);
  return bill ? { ...billView(bill), back: backFrom(bill) } : null;
}

/** The practice checkout: { card: "works" | "declined" }. No card number ever reaches the server. */
export async function payTest(user: User, id: string, input: Input): Promise<Result<{ url: string }>> {
  const bill = await atCheckout(user, id);
  if (!bill) return fail("We couldn't find this payment.", 404);
  if (bill.status !== "open" && bill.status !== "due") return fail("This payment is already finished.", 409);
  if (bill.provider !== "test" || provider() !== "test") return fail("This payment goes through Stripe. Start it again.", 409);
  if (input.card !== "works") return fail("The test card was declined. Nothing was paid. Try the other card.", 402);
  if (bill.payout && !(await stillOpen(bill))) return fail("This person is no longer in the campaign, so the payment was stopped.", 409);
  if (!(await complete(bill))) return fail("This payment is already finished.", 409);
  return { ok: true, value: { url: `${backFrom(bill)}${bill.kind === "payout" ? "&" : "?"}paid=${bill.kind}` } };
}

async function stillOpen(bill: BillDocument): Promise<boolean> {
  const campaign = await findCampaign(bill.campaignId ?? "");
  return Boolean(campaign?.members.some((member) => member.userId === bill.payout!.payeeId));
}

/** Asks Stripe whether this bill is paid, and finishes it when it is. */
async function checkStripe(bill: BillDocument): Promise<boolean> {
  if (!bill.stripeSession || !stripeReady()) return false;
  try {
    const session = await readSession(bill.stripeSession);
    if (!session.paid) return false;
    await complete(bill, session);
    return true;
  } catch (error) {
    console.error("[billing] Stripe:", error instanceof Error ? error.message : error);
    return false;
  }
}

/** Stripe sends the browser back here. The payment is read from Stripe, never from the address. */
export async function finishStripe(id: string): Promise<string> {
  const _id = objectId(id);
  const bill = _id ? await (await billing()).bills.findOne({ _id }) : null;
  if (!bill) return "/app/billing";
  const paid = bill.status === "paid" || (await checkStripe(bill));
  return `${backFrom(bill)}${paid ? `${bill.kind === "payout" ? "&" : "?"}paid=${bill.kind}` : ""}`;
}

/** Marks a bill paid once, then does what was paid for. false when it was finished before. */
async function complete(bill: BillDocument, stripe?: { intent: string; customer: string; card: string }): Promise<boolean> {
  const { accounts, bills, payouts } = await billing();
  const now = new Date();
  const won = await bills.findOneAndUpdate(
    { _id: bill._id, status: { $in: ["open", "due"] } },
    { $set: { status: "paid", paidAt: now, ...(stripe ? { stripeIntent: stripe.intent } : {}) }, $unset: { expiresAt: "" } },
  );
  if (!won) return false;

  if (bill.plan) {
    const card = stripe?.customer && stripe.card ? { customer: stripe.customer, card: stripe.card } : null;
    const before = (await accountsOf([bill.accountKey])).get(bill.accountKey);
    /* Days that are already paid are kept. */
    const running = before && before.endsAt > now;
    await accounts.updateOne(
      { _id: bill.accountKey },
      {
        $set: { kind: bill.plan.kind, interval: bill.plan.interval, nextInterval: null, endsAt: addInterval(running ? before.endsAt : now, bill.plan.interval), renews: true, failedAt: null, provider: bill.provider, stripe: card, ...(running ? {} : { since: now }) },
        $setOnInsert: { spotlight: true },
      },
      { upsert: true },
    );
  }

  if (bill.payout) {
    const { payeeId, payeeKey, amount, fee, note, release } = bill.payout;
    const campaign = { campaignId: bill.campaignId!, campaignName: bill.campaignName! };
    await payouts.insertOne({ _id: new ObjectId(), billId: String(bill._id), ...campaign, payerId: bill.createdBy, payerKey: bill.accountKey, payeeId, payeeKey, amount, fee, currency: bill.currency, note, release, status: "held", heldAt: now, closedAt: null, closedBy: "" });
    const sum = moneyText(amount, bill.currency);
    const document = await findCampaign(campaign.campaignId);
    if (document) await logPayout(document, bill.createdBy, `paid ${sum} into Collabo for ${(await peopleMap([payeeId])).get(payeeId)?.username ?? "a partner"}`);
    void notifyDirect(bill.createdBy, payeeId, `🔒 I paid ${sum} for “${campaign.campaignName}”. Collabo holds it and sends it to you ${release === "approval" ? "when the brand approves your next content" : "when the brand releases it"}.\n${appUrl(backFrom(bill))}`);
  }
  return true;
}

async function logPayout(campaign: Space["campaign"], actorId: string, line: string) {
  const actor = (await peopleMap([actorId])).get(actorId);
  await logAction({ id: String(campaign._id), campaign, viewer: { id: actorId, username: actor?.username ?? "" } } as Space, "payment", line, "media");
}

/* ------------------------------------------------------------------ */
/* Changing a plan                                                     */
/* ------------------------------------------------------------------ */

/** { account, action: "cancel" | "resume" | "switch" | "spotlight", interval?, on? } */
export async function changePlan(user: User, input: Input): Promise<Result<null>> {
  const found = await managed(user, text(input.account, 80));
  if (!found.ok) return found;
  const { key, kind } = found.owner;
  const plan = (await accountsOf([key])).get(key);
  if (!plan || plan.endsAt < new Date()) return fail("This account has no Pro plan right now.", 409);
  const { accounts } = await billing();

  if (input.action === "cancel") await accounts.updateOne({ _id: key }, { $set: { renews: false, nextInterval: null } });
  else if (input.action === "resume") await accounts.updateOne({ _id: key }, { $set: { renews: true, failedAt: null } });
  else if (input.action === "switch") {
    if (!isInterval(input.interval)) return fail("Pick monthly or yearly.");
    await accounts.updateOne({ _id: key }, { $set: { nextInterval: input.interval === plan.interval ? null : input.interval, renews: true } });
  } else if (input.action === "spotlight" && kind === "creator" && typeof input.on === "boolean") await accounts.updateOne({ _id: key }, { $set: { spotlight: input.on } });
  else return fail("Unknown action.", 400);
  return { ok: true, value: null };
}

/** Why a company can't be deleted yet, or nothing when it can. Its plan stops renewing. */
export async function closeAccount(companyId: string): Promise<string> {
  const { accounts, bills, payouts } = await billing();
  const key = companyKey(companyId);
  if (await payouts.findOne({ status: "held", $or: [{ payerKey: key }, { payeeKey: key }] })) return "Collabo still holds money for this company. Release or return it first.";
  if (await bills.findOne({ accountKey: key, status: "due" })) return "This company still has fees to pay in Billing.";
  await accounts.updateOne({ _id: key }, { $set: { renews: false } });
  return "";
}

/* ------------------------------------------------------------------ */
/* Paying creators and agencies                                        */
/* ------------------------------------------------------------------ */

/** Who can be paid in this campaign, and on which account the money counts. */
function payeeIn(space: Pick<Space, "campaign">, userId: string): AccountKey | null {
  const member = space.campaign.members.find((item) => item.userId === userId);
  if (!member || member.origin === "brand") return null;
  return member.origin === "agency" && member.companyId ? companyKey(member.companyId) : userKey(userId);
}

/** { payeeId, amount, note, release } */
export async function startPayout(space: Space, user: User, input: Input): Promise<Result<{ url: string }>> {
  if (!space.lead) return fail("Campaign Leads pay for the campaign.", 403);
  const { campaign } = space;
  if (campaign.status === "draft" || campaign.status === "cancelled") return fail("This campaign is not running, so it can't be paid for.", 409);
  const currency = currencyOf(campaign.fields);
  const amount = typeof input.amount === "number" && Number.isFinite(input.amount) ? roundMoney(input.amount, currency) : 0;
  if (amount <= 0 || amount > 1e11) return fail("Enter the amount the receiver gets.");
  const payeeId = text(input.payeeId, 40);
  const payeeKey = payeeIn(space, payeeId);
  if (!payeeKey) return fail("Pick a creator or agency member of this campaign.");
  /* Agencies have no content of their own to approve. */
  const release: PayoutRelease = input.release === "approval" && payeeKey.startsWith("user:") ? "approval" : "manual";
  const fee = commissionOn(amount, currency);
  const payee = (await peopleMap([payeeId])).get(payeeId)?.username ?? "a partner";
  const campaignName = campaign.fields.overview.name || "Untitled campaign";
  const brand = await findCompanyById(campaign.brandId);
  return checkoutUrl(
    await openBill(user, {
      kind: "payout", accountKey: companyKey(campaign.brandId), accountName: brand?.name ?? campaign.brandSnapshot.name, title: `Payment to ${payee}`,
      lines: [{ label: `${payee} gets`, amount }, ...(fee ? [{ label: `Collabo commission ${COMMISSION_PERCENT}%`, amount: fee }] : [])], amount: roundMoney(amount + fee, currency), currency,
      campaignId: space.id, campaignName, payout: { payeeId, payeeKey, amount, fee, note: text(input.note, 300), release },
    }),
  );
}

/** Brand members see all payments of the campaign. Everyone else sees the ones made to them. */
export async function listPayouts(space: Space): Promise<Payout[]> {
  const { payouts } = await billing();
  const brand = space.me.origin === "brand";
  const mine = payeeIn(space, space.viewer.id);
  const filter: Filter<PayoutDocument> = { campaignId: space.id, ...(brand ? {} : { payeeKey: mine ?? "" }) };
  return payoutViews(await payouts.find(filter).sort({ heldAt: -1 }).limit(200).toArray(), { id: space.viewer.id, leads: () => space.lead, pays: () => brand });
}

/** { action: "release" } by a lead, { action: "return" } by the receiver. */
export async function closePayout(space: Space, id: string, input: Input): Promise<Result<null>> {
  const { bills, payouts } = await billing();
  const _id = objectId(id);
  const doc = _id ? await payouts.findOne({ _id, campaignId: space.id }) : null;
  if (!doc) return fail("We couldn't find this payment.", 404);
  if (input.action !== "release" && input.action !== "return") return fail("Unknown action.", 400);
  const release = input.action === "release";
  if (release && !space.lead) return fail("Campaign Leads release the money.", 403);
  if (!release && doc.payeeId !== space.viewer.id) return fail("Only the receiver can give the money back.", 403);

  const saved = await payouts.updateOne({ _id: doc._id, status: "held" }, { $set: { status: release ? "released" : "returned", closedAt: new Date(), closedBy: space.viewer.id } });
  if (!saved.modifiedCount) return fail("This payment is already closed.", 409);
  const sum = moneyText(doc.amount, doc.currency);

  if (!release) {
    const bill = await bills.findOne({ _id: new ObjectId(doc.billId) });
    if (bill?.stripeIntent) {
      try {
        await refund(bill.stripeIntent);
      } catch (error) {
        console.error("[billing] Stripe refund:", error instanceof Error ? error.message : error);
        await payouts.updateOne({ _id: doc._id }, { $set: { status: "held", closedAt: null, closedBy: "" } });
        return fail("Stripe did not take the refund. Nothing changed. Try again in a minute.", 502);
      }
    }
    await bills.updateOne({ _id: new ObjectId(doc.billId) }, { $set: { status: "refunded" } });
  }
  await logAction(space, "payment", release ? `released ${sum} to ${(await peopleMap([doc.payeeId])).get(doc.payeeId)?.username ?? "a partner"}` : `returned ${sum} to the brand`, "media");
  if (release) void notifyDirect(space.viewer.id, doc.payeeId, `💸 ${sum} for “${doc.campaignName}” is released to you.\n${appUrl("/app/billing")}`);
  else void notifyDirect(space.viewer.id, doc.payerId, `I returned ${sum} for “${doc.campaignName}”. You get it back with the commission.\n${appUrl("/app/billing")}`);
  return { ok: true, value: null };
}

/** One approved piece of content releases one waiting payment, the oldest first. */
export async function releaseOnApproval(space: Space, creatorId: string, contentId: string): Promise<void> {
  const { payouts } = await billing();
  /* Approving a new version of the same content does not pay twice. */
  if (await payouts.findOne({ campaignId: space.id, contentId }, { projection: { _id: 1 } })) return;
  const doc = await payouts.findOneAndUpdate(
    { campaignId: space.id, payeeId: creatorId, release: "approval", status: "held" },
    { $set: { status: "released", closedAt: new Date(), closedBy: space.viewer.id, contentId } },
    { sort: { heldAt: 1 } },
  );
  if (!doc) return;
  const sum = moneyText(doc.amount, doc.currency);
  await logAction(space, "payment", `released ${sum} by approving the content`, "media");
  void notifyDirect(space.viewer.id, doc.payeeId, `💸 Your content is approved, so ${sum} for “${doc.campaignName}” is released to you.\n${appUrl("/app/billing")}`);
}

/** A brand paid a partner outside Collabo and the partner confirmed it: the commission is due. */
export async function commissionOnPayment(space: Space, asset: CampaignAsset): Promise<void> {
  const { payment, uploader } = asset;
  const payer = space.campaign.members.find((member) => member.userId === uploader?.id);
  const payeeKey = payment?.payee ? payeeIn(space, payment.payee.id) : null;
  if (!payment || payment.status !== "confirmed" || payer?.origin !== "brand" || !payeeKey) return;
  const fee = commissionOn(payment.amount, payment.currency);
  if (!fee) return;
  const now = new Date();
  const brand = await findCompanyById(space.campaign.brandId);
  await (await billing()).bills
    .insertOne({
      _id: new ObjectId(), number: billNumber(), kind: "commission", accountKey: companyKey(space.campaign.brandId), accountName: brand?.name ?? space.campaign.brandSnapshot.name,
      title: `Commission on a payment to ${payment.payee!.username}`, lines: [{ label: `${COMMISSION_PERCENT}% of ${moneyText(payment.amount, payment.currency)}`, amount: fee }], amount: fee, currency: payment.currency,
      status: "due", provider: provider(), createdBy: uploader!.id, createdAt: now, paidAt: null, dueAt: new Date(now.getTime() + COMMISSION_DUE_DAYS * DAY), campaignId: space.id, campaignName: space.campaign.fields.overview.name, payeeKey, once: `asset:${asset.id}`,
    })
    .catch((error) => {
      if ((error as { code?: number }).code !== 11000) throw error;
    });
}


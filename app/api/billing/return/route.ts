import { finishStripe } from "@/lib/db/billing";
import { appUrl } from "@/lib/db/notify";

/** Stripe sends people back here after they paid. */
export async function GET(request: Request) {
  const path = await finishStripe(new URL(request.url).searchParams.get("bill") ?? "");
  return Response.redirect(appUrl(path), 303);
}

import { jsonError } from "@/lib/api-response";
import { currentViewer } from "@/lib/campaign-api";
import { takeToastReminders } from "@/lib/db/planner";
import { dispatchEmailReminders } from "@/lib/reminders";

/** Due toast reminders for the signed-in member. Also nudges the email sender. */
export async function GET() {
  const viewer = await currentViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);
  void dispatchEmailReminders();
  return Response.json({ items: await takeToastReminders(viewer.id) });
}

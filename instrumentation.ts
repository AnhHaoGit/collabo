export async function register() {
  /* Reminder emails need Node (MongoDB and SMTP). */
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.MONGODB_URI) {
    const { startReminderLoop } = await import("@/lib/reminders");
    startReminderLoop();
    const { startSocialStatsLoop } = await import("@/lib/db/social-stats");
    startSocialStatsLoop();
    const { startShopLoop } = await import("@/lib/db/campaign-shops");
    startShopLoop();
  }
}

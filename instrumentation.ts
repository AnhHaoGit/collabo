export async function register() {
  /* Reminder emails need Node (MongoDB and SMTP). */
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.MONGODB_URI) {
    const { startReminderLoop } = await import("@/lib/reminders");
    startReminderLoop();
  }
}

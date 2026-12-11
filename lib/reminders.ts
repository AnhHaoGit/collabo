import { claimEmailReminders } from "@/lib/db/planner";
import { findUsersByIds } from "@/lib/db/users";
import { getDatabase } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { reminderEmail, sendMail } from "@/lib/mailer";

declare global {
  var _collaboReminderRun: Promise<number> | undefined;
  var _collaboReminderTimer: ReturnType<typeof setInterval> | undefined;
}

function appUrl(path: string): string {
  const base = (process.env.AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path}`;
}

function formatWhen(date: Date, allDay: boolean, timeZone: string): string {
  const options: Intl.DateTimeFormatOptions = allDay
    ? { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone }
    : { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone };
  try {
    return date.toLocaleString("en-GB", options);
  } catch {
    return date.toLocaleString("en-GB", { ...options, timeZone: "Asia/Ho_Chi_Minh" });
  }
}

async function timezones(ids: string[]): Promise<Map<string, string>> {
  const db = await getDatabase();
  const docs = await db
    .collection("users")
    .find({ _id: { $in: ids.filter(ObjectId.isValid).map((id) => new ObjectId(id)) } })
    .project<{ _id: ObjectId; timezone?: string }>({ timezone: 1 })
    .toArray();
  return new Map(docs.map((doc) => [String(doc._id), doc.timezone || "Asia/Ho_Chi_Minh"]));
}

async function run(): Promise<number> {
  const { dispatchContractReminders } = await import("@/lib/db/documents");
  const contractReminders = await dispatchContractReminders().catch((error) => {
    console.error("[contracts]", error instanceof Error ? error.message : error);
    return 0;
  });
  return contractReminders + (await runPlanner());
}

async function runPlanner(): Promise<number> {
  const claimed = await claimEmailReminders();
  if (!claimed.length) return 0;

  const userIds = [...new Set(claimed.map((item) => item.doc.userId))];
  const [users, zones] = await Promise.all([findUsersByIds(userIds), timezones(userIds)]);
  const emails = new Map(users.map((user) => [user.id, user.email]));
  let sent = 0;

  for (const item of claimed) {
    const to = emails.get(item.doc.userId);
    if (!to) continue;
    const zone = zones.get(item.doc.userId) ?? "Asia/Ho_Chi_Minh";
    const mail =
      item.kind === "event"
        ? reminderEmail({
            kind: "event",
            title: item.doc.title,
            when: formatWhen(item.doc.start, item.doc.allDay, zone),
            location: item.doc.location,
            notes: item.doc.notes,
            link: appUrl(`/app/calendar?event=${String(item.doc._id)}`),
          })
        : reminderEmail({
            kind: "todo",
            title: item.doc.title,
            when: item.doc.dueAt ? `Due ${formatWhen(item.doc.dueAt, false, zone)}` : "No due time",
            notes: item.doc.notes,
            link: appUrl(`/app/todos?todo=${String(item.doc._id)}`),
          });
    if (await sendMail({ to, ...mail })) sent += 1;
  }

  return sent;
}

/** Sends due reminder emails. Only one run at a time per server. */
export function dispatchEmailReminders(): Promise<number> {
  if (!global._collaboReminderRun) {
    global._collaboReminderRun = run()
      .catch((error) => {
        console.error("[reminders]", error instanceof Error ? error.message : error);
        return 0;
      })
      .finally(() => {
        global._collaboReminderRun = undefined;
      });
  }
  return global._collaboReminderRun;
}

/** Checks for due emails every minute while the server runs. */
export function startReminderLoop() {
  if (global._collaboReminderTimer) return;
  global._collaboReminderTimer = setInterval(() => {
    void dispatchEmailReminders();
  }, 60_000);
}

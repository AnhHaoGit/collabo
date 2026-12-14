import nodemailer, { type Transporter } from "nodemailer";

declare global {
  var _collaboMailer: Transporter | null | undefined;
}

/** SMTP settings come from .env.local. Without them, emails are skipped. */
export function mailerConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function transporter(): Transporter | null {
  if (global._collaboMailer !== undefined) return global._collaboMailer;

  if (!mailerConfigured()) {
    global._collaboMailer = null;
    return null;
  }

  const port = Number(process.env.SMTP_PORT || 587);
  global._collaboMailer = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return global._collaboMailer;
}

export type MailInput = { to: string; subject: string; text: string; html: string };

/** Sends one email. Returns false when SMTP is not set up or sending failed. */
export async function sendMail(input: MailInput): Promise<boolean> {
  const client = transporter();

  if (!client) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[mail] SMTP is not set up. Skipped "${input.subject}".`);
    }
    return false;
  }

  try {
    await client.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      ...input,
    });
    return true;
  } catch (error) {
    console.error("[mail] Sending failed:", error instanceof Error ? error.message : error);
    return false;
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] as string,
  );
}

/** Simple branded layout for reminder emails. */
export function reminderEmail(input: {
  kind: "event" | "todo";
  title: string;
  when: string;
  location?: string;
  notes?: string;
  link: string;
}): { subject: string; text: string; html: string } {
  const label = input.kind === "event" ? "Event reminder" : "To-do reminder";
  const subject = `${label}: ${input.title}`;
  const rows = [
    ["When", input.when],
    input.location ? ["Where", input.location] : null,
    input.notes ? ["Notes", input.notes] : null,
  ].filter(Boolean) as [string, string][];

  const text = [`${label}`, input.title, ...rows.map(([k, v]) => `${k}: ${v}`), "", input.link].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f4efe8;font-family:Arial,sans-serif;color:#232b25">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<p style="margin:0 0 16px;font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#6b7f6e">Collabo · ${label}</p>
<div style="background:#ffffff;border:1px solid #e5ded2;border-radius:20px;padding:24px">
<h1 style="margin:0 0 16px;font-size:20px;font-weight:600">${escapeHtml(input.title)}</h1>
${rows
  .map(
    ([k, v]) =>
      `<p style="margin:0 0 8px;font-size:14px;line-height:1.5"><span style="color:#8c948d">${k}:</span> ${escapeHtml(v).replace(/\n/g, "<br>")}</p>`,
  )
  .join("")}
<a href="${input.link}" style="display:inline-block;margin-top:16px;background:#6b7f6e;color:#fff;text-decoration:none;padding:10px 18px;border-radius:999px;font-size:14px">Open in Collabo</a>
</div></div></body></html>`;
  return { subject, text, html };
}

/** Contract notices: sent for signature, reminders, fully signed. */
export function contractEmail(input: {
  headline: string;
  title: string;
  campaign: string;
  body: string;
  link: string;
}): { subject: string; text: string; html: string } {
  const subject = `${input.headline}: ${input.title}`;
  const text = [input.headline, input.title, `Campaign: ${input.campaign}`, "", input.body, "", input.link].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f4efe8;font-family:Arial,sans-serif;color:#232b25">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<p style="margin:0 0 16px;font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#6b7f6e">Collabo · Contracts</p>
<div style="background:#ffffff;border:1px solid #e5ded2;border-radius:20px;padding:24px">
<p style="margin:0 0 6px;font-size:13px;color:#8c948d">${escapeHtml(input.headline)}</p>
<h1 style="margin:0 0 6px;font-size:20px;font-weight:600">${escapeHtml(input.title)}</h1>
<p style="margin:0 0 16px;font-size:13px;color:#5c665f">Campaign: ${escapeHtml(input.campaign)}</p>
<p style="margin:0;font-size:14px;line-height:1.55">${escapeHtml(input.body)}</p>
<a href="${input.link}" style="display:inline-block;margin-top:18px;background:#6b7f6e;color:#fff;text-decoration:none;padding:10px 18px;border-radius:999px;font-size:14px">Open the contract</a>
</div></div></body></html>`;
  return { subject, text, html };
}

/** The code that proves a new member owns the address. */
export function signupCodeEmail(code: string): { subject: string; text: string; html: string } {
  const subject = `${code} is your Collabo code`;
  const lines = ["Type this code to finish creating your account. It works for 15 minutes.", "Never share this code. If you did not ask for it, ignore this email and no account is created."];
  const text = [lines[0], "", code, "", lines[1]].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f4efe8;font-family:Arial,sans-serif;color:#232b25">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<p style="margin:0 0 16px;font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#6b7f6e">Collabo · Confirm your email</p>
<div style="background:#ffffff;border:1px solid #e5ded2;border-radius:20px;padding:24px">
<p style="margin:0;font-size:14px;line-height:1.55">${lines[0]}</p>
<p style="margin:18px 0;font-size:32px;font-weight:600;letter-spacing:.2em">${code}</p>
<p style="margin:0;font-size:13px;line-height:1.55;color:#5c665f">${lines[1]}</p>
</div></div></body></html>`;
  return { subject, text, html };
}

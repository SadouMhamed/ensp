// Server code only (imported by src/lib/auth.ts, which `npm run db:seed` also loads,
// so no `import "server-only"` here: it would break the seed script).
import nodemailer, { type Transporter } from "nodemailer";
import { BRAND_NAME } from "@/components/brand/logo";

/**
 * Sends emails with nodemailer over SMTP. Settings come from .env:
 *   SMTP_HOST, SMTP_PORT (465 = SSL, 587 = STARTTLS), SMTP_USER, SMTP_PASSWORD,
 *   EMAIL_FROM (e.g. "ENSP <no-reply@ensp.dz>")
 *
 * Without SMTP settings:
 * - development: the email is printed in the server log (so the flow can be tested)
 * - production: an error is logged and nothing is sent
 *
 * Every send is logged with the "[email]" tag. To test the settings locally,
 * open http://localhost:3000/api/dev/test-email (development only).
 */

let transporter: Transporter | null = null;
let transporterKey = "";

/** Gmail shows App Passwords as "abcd efgh ijkl mnop": the spaces are not part of it. */
function smtpPassword() {
  const { SMTP_HOST = "", SMTP_PASSWORD = "" } = process.env;
  return SMTP_HOST.includes("gmail") ? SMTP_PASSWORD.replace(/\s/g, "") : SMTP_PASSWORD;
}

function getTransporter(): Transporter | null {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER } = process.env;
  const pass = smtpPassword();
  if (!SMTP_HOST || !SMTP_USER || !pass) return null;

  // Build a new one when .env changes (Next reloads .env without restarting).
  const key = JSON.stringify([SMTP_HOST, SMTP_PORT, SMTP_USER, pass]);
  if (!transporter || key !== transporterKey) {
    transporter?.close();
    const port = Number(SMTP_PORT ?? 587);
    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465, // 465 = SSL from the start; 587 = upgrade with STARTTLS
      requireTLS: port !== 465, // never send the password over an unencrypted line
      auth: { user: SMTP_USER, pass },
    });
    transporterKey = key;
  }
  return transporter;
}

type Email = { to: string; subject: string; text: string; html: string };

/** What went wrong with SMTP, in a shape that is easy to log or show. */
export type EmailErrorInfo = {
  code?: string; // nodemailer code: EAUTH, ECONNECTION, ETIMEDOUT, EDNS, EENVELOPE…
  responseCode?: number; // SMTP code from the mail server, e.g. 535
  response?: string; // the mail server's own words
  message: string;
  hint: string; // plain-English "what to check"
};

/** Turns a nodemailer error into readable info, with a hint about what to fix. */
export function describeEmailError(error: unknown): EmailErrorInfo {
  const e = (error ?? {}) as {
    code?: string;
    responseCode?: number;
    response?: string;
    message?: string;
  };
  const text = `${e.response ?? ""} ${e.message ?? ""}`;
  let hint = "Check the SMTP_* and EMAIL_FROM values in .env, then restart the server.";

  if (e.code === "EAUTH" || e.responseCode === 535 || e.responseCode === 534) {
    hint =
      "The mail server refused the login. Check SMTP_USER and SMTP_PASSWORD. " +
      "Gmail: use a 16-letter App Password (needs 2-Step Verification), not your normal password. " +
      "Outlook: the IT admin must enable SMTP AUTH for this mailbox.";
  } else if (text.includes("5.7.30") || text.includes("5.7.139")) {
    hint =
      "Microsoft blocked password login (Basic auth) for this mailbox. Ask the IT admin to enable SMTP AUTH, or switch to OAuth / Microsoft Graph.";
  } else if (e.code === "EDNS") {
    hint = "SMTP_HOST was not found. Check the spelling (e.g. smtp.gmail.com).";
  } else if (
    e.code === "ECONNECTION" ||
    e.code === "ETIMEDOUT" ||
    e.code === "ESOCKET" ||
    e.code === "ECONNREFUSED"
  ) {
    hint =
      "Could not connect to the mail server. Check SMTP_HOST and SMTP_PORT (587 or 465), and that your network/firewall allows it.";
  } else if (e.code === "EENVELOPE" || e.responseCode === 553 || e.responseCode === 550) {
    hint =
      "The server refused the sender or the recipient. EMAIL_FROM must be the same address as SMTP_USER (or one it may send as).";
  } else if (e.code === "ENOCONFIG") {
    hint = "Fill in SMTP_HOST, SMTP_USER, SMTP_PASSWORD and EMAIL_FROM in .env.";
  }

  return {
    code: e.code,
    responseCode: e.responseCode,
    response: e.response,
    message: e.message ?? String(error),
    hint,
  };
}

/** The settings in use, without the password: safe to print in the log. */
export function emailSettingsSummary() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, EMAIL_FROM } = process.env;
  const SMTP_PASSWORD = smtpPassword();
  return {
    host: SMTP_HOST ?? "(missing)",
    port: Number(SMTP_PORT ?? 587),
    user: SMTP_USER ?? "(missing)",
    password: SMTP_PASSWORD ? `set (${SMTP_PASSWORD.length} characters)` : "(missing)",
    from: EMAIL_FROM ?? SMTP_USER ?? "(missing)",
  };
}

/** Objects become "{}" in some log outputs, so print them as readable text. */
function show(details: object) {
  return JSON.stringify(details, null, 2);
}

class EmailNotConfiguredError extends Error {
  code = "ENOCONFIG";
  constructor() {
    super("Email is not configured (SMTP_HOST / SMTP_USER / SMTP_PASSWORD / EMAIL_FROM missing).");
  }
}

/**
 * Sends one email. Every attempt is logged on the server with the "[email]" tag:
 * success (with the server's answer) or failure (with the reason and a hint).
 * On failure the error is thrown again, so the caller can return it.
 */
export async function sendEmail(email: Email) {
  const from = process.env.EMAIL_FROM ?? process.env.SMTP_USER;
  const t = getTransporter();

  if (!t || !from) {
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `\n[email] SMTP is not set up, so this email was NOT sent.\nTo: ${email.to}\nSubject: ${email.subject}\n\n${email.text}\n`,
      );
      return;
    }
    const error = new EmailNotConfiguredError();
    console.error(`[email] ✖ not sent: ${show(describeEmailError(error))}`);
    throw error;
  }

  const started = performance.now();
  console.info(`[email] sending "${email.subject}" to ${email.to}…`);
  try {
    const info = await t.sendMail({ from, ...email });
    console.info(
      `[email] ✔ sent in ${Math.round(performance.now() - started)} ms ${show({
        messageId: info.messageId,
        accepted: info.accepted,
        rejected: info.rejected,
        serverResponse: info.response,
      })}`,
    );
    return info;
  } catch (error) {
    console.error(
      `[email] ✖ FAILED to send to ${email.to} after ${Math.round(performance.now() - started)} ms ${show(
        { ...describeEmailError(error), settings: emailSettingsSummary() },
      )}`,
    );
    throw error;
  }
}

/**
 * Checks the SMTP settings without sending anything: connects and logs in.
 * Returns the error info instead of throwing.
 */
export async function verifyEmailSetup(): Promise<
  { ok: true } | { ok: false; error: EmailErrorInfo }
> {
  const t = getTransporter();
  if (!t) return { ok: false, error: describeEmailError(new EmailNotConfiguredError()) };
  try {
    await t.verify();
    console.info(`[email] ✔ SMTP login works ${show(emailSettingsSummary())}`);
    return { ok: true };
  } catch (error) {
    const info = describeEmailError(error);
    console.error(
      `[email] ✖ SMTP check failed ${show({ ...info, settings: emailSettingsSummary() })}`,
    );
    return { ok: false, error: info };
  }
}

/** Escapes text before putting it inside the HTML email. */
function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function sendPasswordResetEmail({
  to,
  name,
  url,
  expiresInMinutes,
}: {
  to: string;
  name: string;
  url: string;
  expiresInMinutes: number;
}): Promise<void> {
  const subject = `Réinitialisation de votre mot de passe – ${BRAND_NAME}`;
  const text = [
    `Bonjour ${name},`,
    "",
    `Une demande de réinitialisation du mot de passe de votre compte ${BRAND_NAME} a été faite.`,
    `Pour choisir un nouveau mot de passe, ouvrez ce lien (valable ${expiresInMinutes} minutes, une seule fois) :`,
    "",
    url,
    "",
    "Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre mot de passe ne change pas.",
  ].join("\n");

  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(url);
  const html = `<!doctype html>
<html lang="fr">
  <body style="margin:0;padding:24px;background:#f6f6f4;font-family:Arial,Helvetica,sans-serif;color:#1c1c1a">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px">
      <tr><td>
        <p style="margin:0 0 16px;font-size:18px;font-weight:bold">${escapeHtml(BRAND_NAME)}</p>
        <p style="margin:0 0 12px">Bonjour ${safeName},</p>
        <p style="margin:0 0 20px;line-height:1.5">Une demande de réinitialisation du mot de passe de votre compte a été faite. Cliquez sur le bouton pour choisir un nouveau mot de passe.</p>
        <p style="margin:0 0 20px"><a href="${safeUrl}" style="display:inline-block;background:#e8762b;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Choisir un nouveau mot de passe</a></p>
        <p style="margin:0 0 8px;font-size:13px;color:#6b6b66;line-height:1.5">Ce lien est valable ${expiresInMinutes} minutes et ne fonctionne qu'une seule fois.</p>
        <p style="margin:0;font-size:13px;color:#6b6b66;line-height:1.5">Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre mot de passe ne change pas.</p>
      </td></tr>
    </table>
  </body>
</html>`;

  await sendEmail({ to, subject, text, html });
}

import { z } from "zod";
import {
  describeEmailError,
  emailSettingsSummary,
  sendEmail,
  verifyEmailSetup,
} from "@/lib/email";

/**
 * LOCAL ONLY: checks that nodemailer works and returns the error if it doesn't.
 *
 *   http://localhost:3000/api/dev/test-email            → sends to SMTP_USER (yourself)
 *   http://localhost:3000/api/dev/test-email?to=a@b.com → sends to another address
 *   http://localhost:3000/api/dev/test-email?send=no    → only checks the login
 *
 * Step 1 logs in to the mail server (nothing sent), step 2 sends a test email.
 * The password is never shown. Returns 404 in production.
 */
export async function GET(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return new Response("Not found", { status: 404 });
  }

  const settings = emailSettingsSummary();
  const params = new URL(request.url).searchParams;
  const toParam = params.get("to");
  const to = z.email().safeParse(toParam ?? process.env.SMTP_USER);
  if (!to.success) {
    return Response.json(
      { ok: false, step: "input", error: "Add ?to=your@email.com (or set SMTP_USER).", settings },
      { status: 400 },
    );
  }

  const check = await verifyEmailSetup();
  if (!check.ok) {
    return Response.json(
      { ok: false, step: "login to SMTP server", error: check.error, settings },
      { status: 500 },
    );
  }
  if (params.get("send") === "no") {
    return Response.json({ ok: true, message: "SMTP login works (no email sent).", settings });
  }

  try {
    const info = await sendEmail({
      to: to.data,
      subject: "Test e-mail – ENSP",
      text: `Ça marche ! Cet e-mail de test a été envoyé le ${new Date().toLocaleString("fr-FR")}.`,
      html: `<p>Ça marche&nbsp;! Cet e-mail de test a été envoyé le ${new Date().toLocaleString("fr-FR")}.</p>`,
    });
    return Response.json({
      ok: true,
      message: `Sent to ${to.data}. Check the inbox (and the spam folder).`,
      messageId: info?.messageId,
      accepted: info?.accepted,
      rejected: info?.rejected,
      serverResponse: info?.response,
      settings,
    });
  } catch (error) {
    return Response.json(
      { ok: false, step: "send email", error: describeEmailError(error), settings },
      { status: 500 },
    );
  }
}

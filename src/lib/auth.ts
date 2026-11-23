import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { ac, adminRole, editorRole } from "@/lib/auth-roles";
import { after } from "next/server";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { sendPasswordResetEmail } from "@/lib/email";
import { rateLimitEnabled } from "@/lib/rate-limit";

const RESET_TOKEN_MINUTES = 30;

function isLocalBaseURL() {
  const url = process.env.BETTER_AUTH_URL ?? "";
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(url);
}

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),

  // Local machine only: accept logins from any localhost port (e.g. a second dev
  // server on :3001). In production BETTER_AUTH_URL is the real domain, so this is off.
  trustedOrigins: isLocalBaseURL()
    ? ["http://localhost:*", "http://127.0.0.1:*"]
    : [],

  emailAndPassword: {
    enabled: true,
    // Private company dashboard: nobody can register from the website.
    // Accounts are created by admins (dashboard → Users) or by `npm run db:seed`.
    disableSignUp: true,

    // "Forgot password" (pages /forgot-password → email → /reset-password).
    // Account privacy: Better Auth answers the SAME message whether the email exists
    // or not, and does dummy work for unknown emails. The email itself is sent in the
    // background (see advanced.backgroundTasks) so sending it doesn't make the answer
    // slower for real accounts. The API route also pads every answer to the same
    // minimum time (src/app/api/auth/[...all]/route.ts).
    sendResetPassword: ({ user, url }) =>
      sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        url,
        expiresInMinutes: RESET_TOKEN_MINUTES,
      }),
    resetPasswordTokenExpiresIn: RESET_TOKEN_MINUTES * 60, // single-use link
    revokeSessionsOnPasswordReset: true, // a reset signs out every device
  },

  // Rate limiting: too many requests from the same IP → 429 "Too many requests".
  // Counted per IP address AND per page (logging in doesn't use up the reset quota).
  // `window` is in seconds, `max` is how many requests are allowed in that window.
  // Paths are written WITHOUT the /api/auth prefix (Better Auth removes it).
  rateLimit: {
    // On in production. To test it locally, add AUTH_RATE_LIMIT=true to .env.
    enabled: rateLimitEnabled,
    // Shared by every Vercel instance (memory would be per instance and reset
    // on every cold start). Table: rate_limit (src/db/schema/auth.ts).
    storage: "database",
    window: 60, // every other auth endpoint: 100 requests per minute
    max: 100,
    customRules: {
      // Password guessing: 5 tries per minute.
      "/sign-in/email": { window: 60, max: 5 },
      // Each request sends an email: 3 per 10 minutes (protects inboxes and the
      // email account's sending limit).
      "/request-password-reset": { window: 10 * 60, max: 3 },
      // Setting the new password from the email link.
      "/reset-password": { window: 60, max: 5 },
      // Only counts browser calls. The Settings page uses a Server Action,
      // which has its own limit (src/server/actions/account.ts).
      "/change-password": { window: 60, max: 5 },
      // Read on almost every page: never block it.
      "/get-session": false,
    },
  },

  advanced: {
    // Runs slow work (sending emails) after the answer is sent. `after` keeps the
    // serverless function alive on Vercel until the email is out.
    backgroundTasks: {
      handler: (promise) => after(() => promise),
    },
  },

  plugins: [
    // Admin API: create / delete users and change roles. Only "admin" users may call it.
    // "editor" has no rights on the admin API; what editors may manage in the dashboard
    // is decided by their `permissions` column (see src/lib/permissions.ts).
    admin({
      ac,
      roles: { admin: adminRole, editor: editorRole },
      defaultRole: "editor",
      adminRoles: ["admin"],
    }),
    // Must stay the last plugin: lets Server Actions set auth cookies.
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
export type { Role } from "@/lib/permissions";

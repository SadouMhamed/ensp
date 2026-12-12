import type { NextConfig } from "next";

/**
 * Task 31: the Java Spring Boot API (local: http://localhost:8080,
 * cloud test: https://ensp-api.onrender.com). Not set = no proxy (old backend only).
 */
const API_URL = process.env.API_URL?.trim().replace(/\/+$/, "");

/**
 * Java auth addresses (API contract, "1. Connexion"). Better Auth's catch-all route
 * src/app/api/auth/[...all] owns every other /api/auth/* address until task 33,
 * and none of its addresses (sign-in/email, get-session, reset-password…) is in this list.
 */
const JAVA_AUTH_PATHS = [
  "/api/auth/csrf",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/me",
  "/api/auth/password/forgot",
  "/api/auth/password/reset",
];

const nextConfig: NextConfig = {
  /**
   * Task 31: the browser calls /api/** on this site (same domain) and Next.js forwards it
   * to Spring Boot. Cookies (SESSION, XSRF-TOKEN), the Origin header and the body are
   * passed on unchanged; Set-Cookie comes back unchanged.
   *
   * Safe transition: the old Next.js routes keep working until tasks 33/35 delete them.
   * - "afterFiles" runs BEFORE dynamic routes, so the 6 Java auth addresses win over
   *   Better Auth's catch-all /api/auth/[...all].
   * - "fallback" runs AFTER every Next.js route: /api/upload, /api/dev/* and the other
   *   /api/auth/* addresses stay in Next.js; everything else (/api/me/**, /api/admin/**,
   *   /api/posts/**, /api/sections/**) goes to Java. When a Next.js route is deleted,
   *   its address falls through to Java on its own.
   */
  async rewrites() {
    if (!API_URL) return [];
    return {
      beforeFiles: [],
      afterFiles: JAVA_AUTH_PATHS.map((path) => ({
        source: path,
        destination: `${API_URL}${path}`,
      })),
      fallback: [
        { source: "/api/:path*", destination: `${API_URL}/api/:path*` },
      ],
    };
  },
  // Allow <Image> to load photos uploaded to Neon Object Storage (bucket "site-media").
  // AWS_ENDPOINT_URL_S3 comes from `neon deploy` / `neon env pull`.
  images: {
    remotePatterns: process.env.AWS_ENDPOINT_URL_S3
      ? [
          new URL(
            `${process.env.AWS_ENDPOINT_URL_S3.replace(/\/$/, "")}/${process.env.MEDIA_BUCKET ?? "site-media"}/**`,
          ),
        ]
      : [],
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

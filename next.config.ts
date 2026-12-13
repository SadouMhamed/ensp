import type { NextConfig } from "next";

/**
 * Task 31: the Java Spring Boot API (local: http://localhost:8080,
 * cloud test: https://ensp-api.onrender.com). Not set = no proxy (old backend only).
 */
const API_URL = process.env.API_URL?.trim().replace(/\/+$/, "");

const nextConfig: NextConfig = {
  /**
   * Task 31: the browser calls /api/** on this site (same domain) and Next.js forwards it
   * to Spring Boot. Cookies (SESSION, XSRF-TOKEN), the Origin header and the body are
   * passed on unchanged; Set-Cookie comes back unchanged.
   *
   * "fallback" runs AFTER every Next.js route: the dev routes still in Next.js
   * (/api/dev/*) keep working; everything else goes to Java (since task 33 all of
   * /api/auth/**, since task 35 the photo upload /api/admin/media: /api/upload is gone).
   * When a Next.js route is deleted, its address falls through to Java on its own.
   */
  async rewrites() {
    if (!API_URL) return [];
    return {
      beforeFiles: [],
      afterFiles: [],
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

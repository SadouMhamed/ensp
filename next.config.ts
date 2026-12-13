import type { NextConfig } from "next";

/**
 * The Java Spring Boot API that does all the backend work (local: http://localhost:8080,
 * cloud test: https://ensp-api.onrender.com). Required: without it the site has no data.
 */
const API_URL = process.env.API_URL?.trim().replace(/\/+$/, "");

const nextConfig: NextConfig = {
  /**
   * Task 31: the browser calls /api/** on this site (same domain) and Next.js forwards it
   * to Spring Boot. Cookies (SESSION, XSRF-TOKEN), the Origin header and the body are
   * passed on unchanged; Set-Cookie comes back unchanged.
   *
   * "fallback" runs AFTER every Next.js route. Next.js has no /api route of its own any
   * more (task 36), so every /api/** address goes to Java.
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
  // Allow <Image> to load the photos the Java API stores in Neon Object Storage
  // (bucket "site-media"). Only the address is needed here, no storage keys.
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

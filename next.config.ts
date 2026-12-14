import type { NextConfig } from "next";

/**
 * The Java Spring Boot API that does all the backend work (local: http://localhost:8080,
 * cloud test: https://ensp-api.onrender.com). Required: without it the site has no data.
 */
const API_URL = process.env.API_URL?.trim().replace(/\/+$/, "");

/**
 * Storage addresses whose photos may be shown: AWS_ENDPOINT_URL_S3 (where new uploads go)
 * plus EXTRA_PHOTO_STORAGE_URLS (comma-separated). Task 43: the test site's data (Neon branch
 * java-dev) is a copy of production, so its older photos still live in the production storage.
 */
function photoStorageUrls(): string[] {
  const all = [process.env.AWS_ENDPOINT_URL_S3, ...(process.env.EXTRA_PHOTO_STORAGE_URLS ?? "").split(",")];
  const clean = all.map((url) => url?.trim().replace(/\/+$/, "")).filter((url): url is string => !!url);
  return [...new Set(clean)];
}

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
  // (bucket "site-media"). Only the addresses are needed here, no storage keys.
  images: {
    remotePatterns: photoStorageUrls().map(
      (url) => new URL(`${url}/${process.env.MEDIA_BUCKET ?? "site-media"}/**`),
    ),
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

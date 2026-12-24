import type { NextConfig } from "next";

const isIndexable = process.env.SITE_INDEXABLE === "true";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const noindex = { key: "X-Robots-Tag", value: "noindex, nofollow" };
// Never in search, not even after launch.
const PRIVATE = "/:area(book|login|account|admin|coordinator|therapist|clinician|join|dev|api)/:path*";

const nextConfig: NextConfig = {
  experimental: {
    globalNotFound: true,
  },
  // Addresses that are easy to remember. The pages check who is logged in.
  async redirects() {
    return [
      { source: "/admin", destination: "/coordinator", permanent: false },
      { source: "/therapist", destination: "/clinician", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      // The address of a private form is its key, so no other page hears it.
      { source: "/join/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "Cache-Control", value: "private, no-store" }] },
      // Pictures, paper and fonts from public/. Without this, every page asks again for each of them, which is slow in Safari.
      // A changed picture gets a new file name, or people keep seeing the old one.
      {
        source: "/:folder(home|ink|brand)/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=31536000" }],
      },
      { source: isIndexable ? PRIVATE : "/:path*", headers: [noindex] },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        condition: {
          path: /app\/\(app\)\/.*\.css$/,
        },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

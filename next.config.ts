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
const PRIVATE = "/:area(book|login|account|coordinator|clinician|dev|api)/:path*";

const nextConfig: NextConfig = {
  experimental: {
    globalNotFound: true,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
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

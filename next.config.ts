import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    // The in-browser fake backend ships only in mock mode (`pnpm dev:mock`); otherwise a stub.
    resolveAlias: {
      "ponleu-mock": process.env.NEXT_PUBLIC_MOCK === "true" ? "./src/mock/index.ts" : "./src/mock/disabled.ts",
    },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Same-origin proxy to the Spring backend, so the browser needs no CORS setup.
  // Server-only variable: set API_TARGET when starting `next dev` / `next start`.
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${process.env.API_TARGET ?? "http://localhost:8080"}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;

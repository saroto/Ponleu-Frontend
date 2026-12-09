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
  async rewrites() {
    const apiTarget = process.env.API_TARGET?.trim() || "http://localhost:8080";
    const apiUrl = process.env.API_URL?.trim() || `${apiTarget.replace(/\/+$/, "")}/api/v1`;
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiUrl.replace(/\/+$/, "")}/:path*`,
      },
    ];
  },
};

export default nextConfig;

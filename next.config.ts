import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    return [
      { source: "/my-tasks/:path*", destination: "/task/:path*", permanent: true },
    ];
  },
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
};

export default nextConfig;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components (PPR) deferred until after launch; it conflicts with
  // session-clock reads until we add Suspense boundaries per page.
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
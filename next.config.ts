import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  typedRoutes: true,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  redirects: async () => [
    {
      source: "/",
      has: [{ type: "header", key: "accept-language", value: "pt.*" }],
      destination: "/pt-BR",
      permanent: false,
    },
    { source: "/", destination: "/en", permanent: false },
  ],
};

export default nextConfig;

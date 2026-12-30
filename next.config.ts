import type { NextConfig } from "next";

const contentSecurityPolicy = [
  "default-src 'none'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
];

const renamedPages = {
  "day-close": "production",
  week: "production/next-nights",
  recipes: "products",
  breads: "products",
  charts: "results",
};

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  cacheComponents: true,
  images: { unoptimized: true },
  partialPrefetching: true,
  poweredByHeader: false,
  reactCompiler: true,
  typedRoutes: true,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  headers: async () => (process.env.NODE_ENV === "production" ? [{ source: "/:path*", headers: securityHeaders }] : []),
  redirects: async () => [
    {
      source: "/:language(en|pt-BR)/charts",
      has: [{ type: "query", key: "topic", value: "earnings" }],
      destination: "/:language/results?topic=margin",
      permanent: true,
    },
    ...Object.entries(renamedPages).map(([before, now]) => ({
      source: `/:language(en|pt-BR)/${before}`,
      destination: `/:language/${now}`,
      permanent: true,
    })),
  ],
  rewrites: async () => ({
    beforeFiles: [],
    afterFiles: [],
    fallback: [{ source: "/:language/:path*", destination: "/:language/not-found" }],
  }),
};

export default nextConfig;

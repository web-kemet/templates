import type { NextConfig } from "next";
const config: NextConfig = {
  transpilePackages: ["@bubbles/ui", "@bubbles/locale"],
  allowedDevOrigins: ["*.e2b.app", "127.0.0.1", "localhost"],
  poweredByHeader: false,
  serverExternalPackages: ["@js-temporal/polyfill", "jsbi"],
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  async headers() {
    return [
      ...["content", "media"].map((name) => ({
        source: `/:locale/${name}`,
        headers: [{ key: "Referrer-Policy", value: "same-origin" }],
      })),
      {
        source: "/:locale/blog/:path*",
        headers: [{ key: "Referrer-Policy", value: "same-origin" }],
      },
      {
        source: "/:locale/agents",
        headers: [
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
      {
        source: "/:locale/discounts",
        headers: [{ key: "Referrer-Policy", value: "same-origin" }],
      },
      {
        source: "/:locale/products/:path*",
        headers: [{ key: "Referrer-Policy", value: "same-origin" }],
      },
      {
        source: "/:locale/orders/reviews",
        headers: [{ key: "Referrer-Policy", value: "same-origin" }],
      },
      {
        source: "/:locale/orders/shipments",
        headers: [{ key: "Referrer-Policy", value: "same-origin" }],
      },
      {
        source: "/:locale/customers/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/:locale/orders/lifecycle",
        headers: [{ key: "Referrer-Policy", value: "same-origin" }],
      },
      {
        source: "/:locale/customers/:id/edit",
        headers: [{ key: "Referrer-Policy", value: "same-origin" }],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/media/:file",
        destination: `${process.env.MEDUSA_BACKEND_URL || "http://127.0.0.1:9000"}/static/:file`,
      },
    ];
  },
};
export default config;

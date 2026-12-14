import { assertStorefrontPaymentRelease } from "./lib/payment-release";
import type { NextConfig } from "next";
assertStorefrontPaymentRelease();
const config: NextConfig = {
  transpilePackages: ["@bubbles/ui", "@bubbles/locale"],
  allowedDevOrigins: ["*.e2b.app", "127.0.0.1", "localhost"],
  poweredByHeader: false,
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

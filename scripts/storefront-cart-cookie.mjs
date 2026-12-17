// Match the running local storefront configuration without reading/logging other env values.
import { existsSync, readFileSync } from "node:fs";
const file = new URL("../apps/storefront/.env.local", import.meta.url);
const local = existsSync(file)
  ? readFileSync(file, "utf8").match(
      /^STOREFRONT_EMBEDDED_PREVIEW=(true|false)\s*$/m,
    )?.[1]
  : undefined;
export const storefrontCartCookieName =
  (process.env.STOREFRONT_EMBEDDED_PREVIEW ?? local) === "true"
    ? "bubbles-cart-preview"
    : "bubbles-cart";

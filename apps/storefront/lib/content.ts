import "server-only";
import { cache } from "react";
import { store } from "./commerce";
export const storefrontContent = cache(async () => {
  const { content } = await store<{ content: Record<string, string> }>(
    "/storefront-content",
  );
  return content;
});

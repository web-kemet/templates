import "server-only";
import { cache } from "react";
import { store } from "./commerce";
export const brandSettings = cache(async () => {
  const { settings } = await store<{ settings: Record<string, string> }>(
    "/brand-settings",
  );
  return settings;
});

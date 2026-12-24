"use server";

import type { CSSProperties, ReactNode } from "react";
import { merchantLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "./medusa-admin";
import { FurniStorefront } from "../../storefront/components/furni-storefront";

export async function renderContentPreview(
  form: FormData,
): Promise<{ view: ReactNode; error?: never } | { error: true; view?: never }> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const language = form.get("_preview_language");
  const page = form.get("_preview_page");
  if (
    !["en", "ar"].includes(String(language)) ||
    ![
      "",
      "shop",
      "about",
      "contact",
      "privacy",
      "terms",
      "shipping",
      "returns",
    ].includes(String(page))
  )
    return { error: true };
  const values: Record<string, string> = {};
  let bytes = 0;
  for (const [key, value] of form.entries()) {
    if (typeof value !== "string") return { error: true };
    bytes += Buffer.byteLength(key) + Buffer.byteLength(value);
    if (bytes > 512 * 1024 || Object.hasOwn(values, key))
      return { error: true };
    values[key] = value;
  }
  try {
    // This endpoint only validates. Unlike save/publish it never persists the draft.
    const { content } = await admin<{ content: Record<string, string> }>(
      "/storefront-content/preview",
      values,
    );
    const { settings } = await admin<{ settings: Record<string, string> }>(
      "/brand-settings",
    );
    const asset = (value: string) =>
      value.startsWith("/bubbles/")
        ? value.replace("/bubbles/", "/api/merchant/content-preview/assets/")
        : value;
    const previewContent = Object.fromEntries(
      Object.entries(content).map(([key, value]) => [
        key,
        /^(slide_\d+_(image|hero_image|background)|why_image|help_image(?:_[23])?)$/.test(
          key,
        )
          ? asset(value)
          : value,
      ]),
    );
    const identity = Object.fromEntries(
      Object.entries(settings).map(([key, value]) => [
        key,
        ["logo", "logo_light", "favicon"].includes(key) ? asset(value) : value,
      ]),
    ) as Record<string, string>;
    const colors: Record<string, string> = {
      foam: "foam-white",
      aqua: "aqua-foam",
      mint: "sparkling-mint",
      periwinkle: "periwinkle-calm",
      apricot: "sunbeam-apricot",
      ink: "deep-teal-ink",
    };
    const theme = Object.fromEntries(
      Object.entries(colors).map(([key, token]) => [
        `--color-${token}`,
        settings[key],
      ]),
    ) as CSSProperties;
    const selectedLanguage = language as "en" | "ar";
    const selectedPage = page as string;
    const emptyPolicy =
      ["privacy", "terms", "shipping", "returns"].includes(selectedPage) &&
      !content[`${selectedPage}_${selectedLanguage}`];
    return {
      view: (
        <div
          style={theme}
          lang={selectedLanguage}
          dir={selectedLanguage === "ar" ? "rtl" : "ltr"}
          inert
          data-storefront-draft-preview
        >
          {emptyPolicy ? (
            <p>
              {selectedLanguage === "ar"
                ? "لم تتم إضافة نص لهذه السياسة بعد."
                : "No text has been added to this policy yet."}
            </p>
          ) : (
            await FurniStorefront({
              locale: selectedLanguage,
              page: selectedPage,
              preview: { content: previewContent, identity },
            })
          )}
        </div>
      ),
    };
  } catch {
    return { error: true };
  }
}

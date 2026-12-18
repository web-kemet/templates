"use client";
import { message } from "@bubbles/locale/merchant-messages";
import { useActionState, useState } from "react";
import { saveBrand } from "../lib/brand-actions";
const labels: Record<string, [string, string, string]> = {
  name_en: [
    message("en", "m0837"),
    message("ar", "m0837"),
    message("tr", "m0837"),
  ],
  name_ar: [
    message("en", "m0838"),
    message("ar", "m0838"),
    message("tr", "m0838"),
  ],
  description_en: [
    message("en", "m0839"),
    message("ar", "m0839"),
    message("tr", "m0839"),
  ],
  description_ar: [
    message("en", "m0840"),
    message("ar", "m0840"),
    message("tr", "m0840"),
  ],
  logo: [
    message("en", "m0841"),
    message("ar", "m0841"),
    message("tr", "m0841"),
  ],
  logo_light: [
    message("en", "m0842"),
    message("ar", "m0842"),
    message("tr", "m0842"),
  ],
  favicon: [
    message("en", "m0843"),
    message("ar", "m0843"),
    message("tr", "m0843"),
  ],
  email: [
    message("en", "m0844"),
    message("ar", "m0844"),
    message("tr", "m0844"),
  ],
  phone: [
    message("en", "m0164"),
    message("ar", "m0164"),
    message("tr", "m0164"),
  ],
  address_en: [
    message("en", "m0845"),
    message("ar", "m0845"),
    message("tr", "m0845"),
  ],
  address_ar: [
    message("en", "m0846"),
    message("ar", "m0846"),
    message("tr", "m0846"),
  ],
  instagram: [
    message("en", "m0847"),
    message("ar", "m0847"),
    message("tr", "m0847"),
  ],
  default_locale: [
    message("en", "m0848"),
    message("ar", "m0848"),
    message("tr", "m0848"),
  ],
  locales: [
    message("en", "m0849"),
    message("ar", "m0849"),
    message("tr", "m0849"),
  ],
  foam: [
    message("en", "m0850"),
    message("ar", "m0850"),
    message("tr", "m0850"),
  ],
  aqua: [
    message("en", "m0851"),
    message("ar", "m0851"),
    message("tr", "m0851"),
  ],
  mint: [
    message("en", "m0852"),
    message("ar", "m0852"),
    message("tr", "m0852"),
  ],
  periwinkle: [
    message("en", "m0853"),
    message("ar", "m0853"),
    message("tr", "m0853"),
  ],
  apricot: [
    message("en", "m0854"),
    message("ar", "m0854"),
    message("tr", "m0854"),
  ],
  ink: [message("en", "m0855"), message("ar", "m0855"), message("tr", "m0855")],
};
function contrast(a: string, b: string) {
  const luminance = (hex: string) => {
    const c = hex
      .replace("#", "")
      .match(/../g)
      ?.map((v) => parseInt(v, 16) / 255)
      .map((v) =>
        v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
      ) || [0, 0, 0];
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export function MerchantBrand({
  initial,
  locale,
}: {
  initial: Record<string, string>;
  locale: "en" | "ar" | "tr";
}) {
  const [state, action, pending] = useActionState(saveBrand, {
    values: initial,
  });
  const ar = locale === "ar";
  const [palette, setPalette] = useState(initial);
  const pairs = [
    ["ink", "foam"],
    ["ink", "aqua"],
    ["foam", "mint"],
    ["foam", "periwinkle"],
    ["ink", "apricot"],
  ];
  const failures = pairs.filter(
    ([a, b]) => contrast(palette[a], palette[b]) < 4.5,
  );

  return (
    <form action={action} className="m-panel" aria-busy={pending}>
      <input type="hidden" name="locale" value={locale} />
      <input
        type="hidden"
        name="_revision"
        value={state.values._revision || ""}
      />
      <p>{message(locale, "m0056")}</p>
      {state.notice && (
        <p role={state.notice === "saved" ? "status" : "alert"}>
          {state.notice === "saved"
            ? message(locale, "m0057")
            : message(locale, "m0058")}
        </p>
      )}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,280px),1fr))",
          gap: 20,
        }}
      >
        {Object.entries(labels).map(([key, label]) => (
          <label key={key} style={{ display: "grid", gap: 8 }}>
            {label[locale === "tr" ? 2 : ar ? 1 : 0]}
            {key === "default_locale" || key === "locales" ? (
              <select name={key} defaultValue={state.values[key]}>
                {(key === "locales" ? ["en", "ar", "en,ar"] : ["en", "ar"]).map(
                  (v) => (
                    <option key={v} value={v}>
                      {v === "en,ar"
                        ? "English + العربية"
                        : v === "ar"
                          ? "العربية"
                          : "English"}
                    </option>
                  ),
                )}
              </select>
            ) : (
              <input
                name={key}
                onChange={(event) =>
                  setPalette((previous) => ({
                    ...previous,
                    [key]: event.target.value,
                  }))
                }
                defaultValue={state.values[key]}
                maxLength={key.startsWith("description") ? 1000 : 300}
                type={
                  [
                    "foam",
                    "aqua",
                    "mint",
                    "periwinkle",
                    "apricot",
                    "ink",
                  ].includes(key)
                    ? "color"
                    : key === "email"
                      ? "email"
                      : "text"
                }
                required={["name_en", "name_ar", "logo", "favicon"].includes(
                  key,
                )}
              />
            )}
          </label>
        ))}
      </div>
      <div role="status" aria-live="polite">
        {failures.length > 0 && (
          <p>
            {message(locale, "m0059")}
            {failures.map((p) => p.join(" / ")).join(", ")}
          </p>
        )}
      </div>
      <p>{message(locale, "m0060")}</p>
      <button type="submit" disabled={pending}>
        {pending ? message(locale, "m0027") : message(locale, "m0061")}
      </button>
    </form>
  );
}

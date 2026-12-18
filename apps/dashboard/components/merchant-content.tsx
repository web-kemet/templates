"use client";
import { message } from "@bubbles/locale/merchant-messages";
import { useActionState, useState } from "react";
import { saveContent } from "../lib/content-actions";
const names: Record<string, [string, string, string]> = {
  home_title: [
    message("en", "m0856"),
    message("ar", "m0856"),
    message("tr", "m0856"),
  ],
  hero_description: [
    message("en", "m0857"),
    message("ar", "m0857"),
    message("tr", "m0857"),
  ],
  primary_cta: [
    message("en", "m0858"),
    message("ar", "m0858"),
    message("tr", "m0858"),
  ],
  secondary_cta: [
    message("en", "m0859"),
    message("ar", "m0859"),
    message("tr", "m0859"),
  ],
  privacy: [
    message("en", "m0860"),
    message("ar", "m0860"),
    message("tr", "m0860"),
  ],
  terms: [
    message("en", "m0861"),
    message("ar", "m0861"),
    message("tr", "m0861"),
  ],
  shipping: [
    message("en", "m0862"),
    message("ar", "m0862"),
    message("tr", "m0862"),
  ],
  returns: [
    message("en", "m0863"),
    message("ar", "m0863"),
    message("tr", "m0863"),
  ],
  seo_description: [
    message("en", "m0864"),
    message("ar", "m0864"),
    message("tr", "m0864"),
  ],
};
Object.assign(names, {
  products_title: [
    message("en", "m0865"),
    message("ar", "m0865"),
    message("tr", "m0865"),
  ],
  products_body: [
    message("en", "m0866"),
    message("ar", "m0866"),
    message("tr", "m0866"),
  ],
  why_title: [
    message("en", "m0867"),
    message("ar", "m0867"),
    message("tr", "m0867"),
  ],
  why_body: [
    message("en", "m0868"),
    message("ar", "m0868"),
    message("tr", "m0868"),
  ],
  why_alt: [
    message("en", "m0869"),
    message("ar", "m0869"),
    message("tr", "m0869"),
  ],
  help_title: [
    message("en", "m0870"),
    message("ar", "m0870"),
    message("tr", "m0870"),
  ],
  help_body: [
    message("en", "m0871"),
    message("ar", "m0871"),
    message("tr", "m0871"),
  ],
  help_alt: [
    message("en", "m0872"),
    message("ar", "m0872"),
    message("tr", "m0872"),
  ],
  help_points: [
    message("en", "m0873"),
    message("ar", "m0873"),
    message("tr", "m0873"),
  ],
  about_title: [
    message("en", "m0874"),
    message("ar", "m0874"),
    message("tr", "m0874"),
  ],
  about_body: [
    message("en", "m0875"),
    message("ar", "m0875"),
    message("tr", "m0875"),
  ],
  footer_note: [
    message("en", "m0876"),
    message("ar", "m0876"),
    message("tr", "m0876"),
  ],
});
for (let i = 1; i <= 4; i++) {
  names[`feature_${i}_title`] = [
    `Feature ${i} heading`,
    `عنوان الميزة ${i}`,
    `Özellik ${i} başlığı`,
  ];
  names[`feature_${i}_body`] = [
    `Feature ${i} description`,
    `وصف الميزة ${i}`,
    `Özellik ${i} açıklaması`,
  ];
}
export function MerchantContent({
  initial,
  locale,
  products,
}: {
  initial: Record<string, string>;
  locale: "en" | "ar" | "tr";
  products: { handle: string; title: string }[];
}) {
  const [state, action, pending] = useActionState(saveContent, {
    values: initial,
  });
  const [preview, setPreview] = useState(false);
  const ar = locale === "ar";
  const contentLocale = ar ? "ar" : "en";
  return (
    <form action={action} className="m-panel m-content" aria-busy={pending}>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="_revision" value={state.values._revision} />
      <p>{message(locale, "m0101")}</p>
      {state.notice && (
        <p role={state.notice === "error" ? "alert" : "status"}>
          {state.notice === "error"
            ? message(locale, "m0102")
            : state.notice === "published"
              ? message(locale, "m0103")
              : message(locale, "m0104")}
        </p>
      )}
      <label style={{ display: "grid", gap: 8 }}>
        {message(locale, "m0105")}
        <input
          name="navigation"
          defaultValue={state.values.navigation}
          required
          maxLength={100}
        />
      </label>
      <p>{message(locale, "m0106")}</p>
      <fieldset>
        <legend>{message(locale, "m0107")}</legend>
        <p>{message(locale, "m0108")}</p>
        {[
          ["home_sections", message(locale, "m0109")],
          ["featured_handles", message(locale, "m0110")],
          ...[1, 2, 3].map((i) => [
            `footer_links_${i}`,
            `${message(locale, "m0111")} ${i}`,
          ]),
        ].map(([key, label]) => (
          <label key={key} style={{ display: "grid", gap: 8, marginBlock: 12 }}>
            {label}
            <input
              name={key}
              defaultValue={state.values[key]}
              maxLength={300}
            />
          </label>
        ))}
        <p>{message(locale, "m0112")}</p>
      </fieldset>
      <datalist id="published-product-handles">
        {products.map((p) => (
          <option key={p.handle} value={p.handle}>
            {p.title}
          </option>
        ))}
      </datalist>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,320px),1fr))",
          gap: 20,
        }}
      >
        {Object.entries(names).flatMap(([key, labels]) =>
          ["en", "ar"].map((language) => (
            <label
              key={`${key}_${language}`}
              style={{ display: "grid", gap: 8 }}
            >
              {labels[locale === "tr" ? 2 : ar ? 1 : 0]} —{" "}
              {language === "ar" ? "العربية" : "English"}
              <textarea
                name={`${key}_${language}`}
                dir={language === "ar" ? "rtl" : "ltr"}
                defaultValue={state.values[`${key}_${language}`]}
                rows={
                  ["privacy", "terms", "shipping", "returns"].includes(key)
                    ? 8
                    : 3
                }
                maxLength={
                  ["privacy", "terms", "shipping", "returns"].includes(key)
                    ? 20000
                    : key === "hero_description" ||
                        key.includes("_body") ||
                        key === "help_points"
                      ? 1000
                      : 300
                }
              />
            </label>
          )),
        )}
      </div>
      <fieldset>
        <legend>{message(locale, "m0113")}</legend>
        <p>{message(locale, "m0114")}</p>
        <label>
          {message(locale, "m0115")}
          <select name="slide_count" defaultValue={state.values.slide_count}>
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
        </label>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <details key={i}>
            <summary>
              {message(locale, "m0116")} {i}
            </summary>
            <div style={{ display: "grid", gap: 12, paddingBlock: 16 }}>
              {Object.entries({
                product: message(locale, "m0117"),
                name_en: message(locale, "m0118"),
                name_ar: message(locale, "m0119"),
                image: message(locale, "m0120"),
                hero_image: message(locale, "m0121"),
                background: message(locale, "m0122"),
                alt_en: message(locale, "m0025"),
                alt_ar: message(locale, "m0026"),
              }).map(([field, label]) => (
                <label key={field} style={{ display: "grid", gap: 6 }}>
                  {label}
                  <input
                    name={`slide_${i}_${field}`}
                    list={
                      field === "product"
                        ? "published-product-handles"
                        : undefined
                    }
                    defaultValue={state.values[`slide_${i}_${field}`]}
                    required={field !== "product"}
                    maxLength={300}
                  />
                </label>
              ))}
            </div>
          </details>
        ))}
      </fieldset>
      <fieldset>
        <legend>{message(locale, "m0123")}</legend>
        {Object.entries({
          why_image: message(locale, "m0124"),
          help_image: message(locale, "m0125"),
          help_image_2: message(locale, "m0126"),
          help_image_3: message(locale, "m0127"),
        }).map(([key, label]) => (
          <label key={key} style={{ display: "grid", gap: 8, marginBlock: 12 }}>
            {label}
            <input
              name={key}
              defaultValue={state.values[key]}
              required
              maxLength={300}
            />
          </label>
        ))}
      </fieldset>
      <p>{message(locale, "m0128")}</p>
      <p>{message(locale, "m0129")}</p>
      <button type="submit" name="_operation" value="save" disabled={pending}>
        {message(locale, "m0052")}
      </button>{" "}
      <button
        type="submit"
        name="_operation"
        value="publish"
        disabled={pending}
      >
        {message(locale, "m0130")}
      </button>{" "}
      <button
        type="button"
        onClick={() => setPreview(!preview)}
        aria-expanded={preview}
      >
        {message(locale, "m0131")}
      </button>
      {preview && (
        <section aria-label={message(locale, "m0132")}>
          <h2>{state.values[`home_title_${contentLocale}`]}</h2>
          <p style={{ whiteSpace: "pre-wrap" }}>
            {state.values[`hero_description_${contentLocale}`]}
          </p>
          {["privacy", "terms", "shipping", "returns"].map((key) => (
            <div key={key}>
              <h3>{names[key][locale === "tr" ? 2 : ar ? 1 : 0]}</h3>
              <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                {state.values[`${key}_${contentLocale}`] || "—"}
              </p>
            </div>
          ))}
        </section>
      )}
    </form>
  );
}

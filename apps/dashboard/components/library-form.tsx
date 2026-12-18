"use client";
import { message } from "@bubbles/locale/merchant-messages";
import { useActionState } from "react";
import { saveLibrary } from "../lib/library-actions";
export function LibraryForm({
  revision,
  locale,
  asset,
}: {
  revision: string;
  locale: "en" | "ar" | "tr";
  asset?: { id: string; alt_en: string; alt_ar: string };
}) {
  const [state, action, pending] = useActionState(saveLibrary, {
    values: {
      _revision: revision,
      alt_en: asset?.alt_en || "",
      alt_ar: asset?.alt_ar || "",
    },
  });
  const ar = locale === "ar";
  return (
    <form
      action={action}
      aria-busy={pending}
      style={{ display: "grid", gap: 12 }}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="_revision" value={state.values._revision} />
      <input
        type="hidden"
        name="operation"
        value={asset ? "update" : "upload"}
      />
      {asset && <input type="hidden" name="id" value={asset.id} />}
      {state.notice && (
        <p role={state.notice === "saved" ? "status" : "alert"}>
          {state.notice === "saved"
            ? message(locale, "m0022")
            : message(locale, "m0023")}
        </p>
      )}
      {!asset && (
        <label>
          {message(locale, "m0024")}
          <input
            type="file"
            name="image"
            accept="image/jpeg,image/png,image/webp"
            required
          />
        </label>
      )}
      <label>
        {message(locale, "m0025")}
        <input
          name="alt_en"
          defaultValue={state.values.alt_en}
          required
          maxLength={300}
        />
      </label>
      <label>
        {message(locale, "m0026")}
        <input
          name="alt_ar"
          dir="rtl"
          defaultValue={state.values.alt_ar}
          required
          maxLength={300}
        />
      </label>
      <button type="submit" disabled={pending}>
        {pending
          ? message(locale, "m0027")
          : asset
            ? message(locale, "m0028")
            : message(locale, "m0029")}
      </button>
    </form>
  );
}

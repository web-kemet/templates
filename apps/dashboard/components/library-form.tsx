"use client";
import { useActionState } from "react";
import { saveLibrary } from "../lib/library-actions";
export function LibraryForm({
  revision,
  locale,
  asset,
}: {
  revision: string;
  locale: "en" | "ar";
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
            ? ar
              ? "حُفظت الصورة أو أوصافها."
              : "Image or descriptions saved."
            : ar
              ? "لم يتم الحفظ. راجع الصورة والأوصاف؛ أعد التحميل إذا تغيّرت المكتبة."
              : "Not saved. Check image and descriptions; reload if the library changed. Re-select the file before retrying."}
        </p>
      )}
      {!asset && (
        <label>
          {ar ? "الصورة" : "Image"}
          <input
            type="file"
            name="image"
            accept="image/jpeg,image/png,image/webp"
            required
          />
        </label>
      )}
      <label>
        {ar ? "الوصف البديل — الإنجليزية" : "Alternative text — English"}
        <input
          name="alt_en"
          defaultValue={state.values.alt_en}
          required
          maxLength={300}
        />
      </label>
      <label>
        {ar ? "الوصف البديل — العربية" : "Alternative text — Arabic"}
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
          ? ar
            ? "جارٍ الحفظ…"
            : "Saving…"
          : asset
            ? ar
              ? "حفظ الأوصاف"
              : "Save descriptions"
            : ar
              ? "رفع الصورة"
              : "Upload image"}
      </button>
    </form>
  );
}

"use client";
import { useActionState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { message } from "@bubbles/locale/merchant-messages";
import { saveOfferState } from "../lib/promotion-actions";
import { simpleSchedule, type Offer } from "../lib/promotion-validation";
import type { OfferField, OfferFormState } from "../lib/offer-form-state";
type Locale = "en" | "ar" | "tr";
export function OfferMessage({ locale }: { locale: Locale }) {
  const query = useSearchParams();
  return query.get("error") ? (
    <p className="m-notice" role="alert">
      {message(locale, "m0280")}
    </p>
  ) : query.get("saved") ? (
    <p className="m-notice" role="status" data-offer-saved>
      {message(locale, "m0281")}
    </p>
  ) : null;
}
export function MerchantOfferForm({
  locale,
  offer,
  operation,
}: {
  locale: Locale;
  offer?: Offer;
  operation: "create" | "edit" | "status";
}) {
  const [state, action, pending] = useActionState(saveOfferState, {
    status: "idle",
    attempt: 0,
    values: {},
    fields: [],
  } as OfferFormState);
  const notice = useRef<HTMLDivElement>(null);
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  const formId =
    operation === "create" ? "offer-create" : `offer-${operation}-${offer?.id}`;
  const labels: Record<OfferField, string> = {
    code: message(locale, "m0285"),
    percentage: message(locale, "m0286"),
    mode: message(locale, "m0287"),
    confirm_code: message(locale, "m0299"),
    starts_at: t(
      "Starts at (UTC, optional)",
      "البداية (UTC، اختياري)",
      "Başlangıç (UTC, isteğe bağlı)",
    ),
    ends_at: t(
      "Expires at (UTC, optional)",
      "الانتهاء (UTC، اختياري)",
      "Bitiş (UTC, isteğe bağlı)",
    ),
  };
  useEffect(() => {
    if (state.status === "idle") return;
    const url = new URL(location.href);
    url.searchParams.delete("saved");
    url.searchParams.delete("error");
    history.replaceState(null, "", url.pathname + url.search);
    notice.current?.focus();
  }, [state]);
  const schedule = simpleSchedule(offer?.campaign) ? offer.campaign : undefined;
  const field = (name: OfferField, value = "") => ({
    id: `${formId}-${name}`,
    name,
    defaultValue: state.values[name] ?? value,
    "aria-invalid": state.fields.includes(name) || undefined,
  });
  const active = operation === "edit" && offer?.status === "active";
  return (
    <form
      action={action}
      id={formId}
      className="m-action-form"
      aria-busy={pending}
      key={state.attempt}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="operation" value={operation} />
      {offer && (
        <>
          <input type="hidden" name="id" value={offer.id} />
          <input type="hidden" name="expected" value={offer.updated_at} />
        </>
      )}
      {operation === "status" && (
        <input
          type="hidden"
          name="status"
          value={offer?.status === "active" ? "inactive" : "active"}
        />
      )}
      {operation === "edit" && (
        <input
          type="hidden"
          name="mode"
          value={offer?.is_automatic ? "automatic" : "code"}
        />
      )}
      {schedule && (
        <input
          type="hidden"
          name="campaign_expected"
          value={schedule.updated_at}
        />
      )}
      {state.status !== "idle" && (
        <div
          className="m-notice"
          ref={notice}
          tabIndex={-1}
          role="alert"
          data-offer-save-error
        >
          <p>
            {state.status === "unconfirmed"
              ? t(
                  "Saving was not confirmed. Check saved discounts and schedule before retrying; some changes may already have been applied. Your entered text is kept below.",
                  "لم يتم تأكيد الحفظ. تحقق من الخصومات المحفوظة والمواعيد قبل المحاولة مجددًا؛ ربما طُبقت بعض التغييرات. النص محفوظ أدناه.",
                  "Kaydetme onaylanamadı. Yeniden denemeden önce kayıtlı indirimleri ve takvimi kontrol edin; bazı değişiklikler uygulanmış olabilir. Metniniz aşağıda korunmuştur.",
                )
              : t(
                  "Review the marked fields and confirmation. Your text is kept below. If this discount changed elsewhere, reload it before retrying.",
                  "راجع الحقول المحددة والتأكيد. النص محفوظ أدناه. إذا تغير الخصم في مكان آخر فأعد تحميله قبل المحاولة مجددًا.",
                  "İşaretli alanları ve onayı inceleyin. Metniniz aşağıda korunmuştur. İndirim başka bir yerde değiştiyse yeniden denemeden önce yenileyin.",
                )}
          </p>
          <ul>
            {state.fields.map((name) => (
              <li key={name}>
                <a href={`#${formId}-${name}`}>{labels[name]}</a>
              </li>
            ))}
          </ul>
          <a href={`/${locale}/discounts`}>
            {t(
              "Check saved discounts",
              "مراجعة الخصومات المحفوظة",
              "Kayıtlı indirimleri kontrol et",
            )}
          </a>
        </div>
      )}
      <fieldset
        disabled={pending || active}
        className="m-product-fields"
        aria-label={
          operation === "create" ? message(locale, "m0284") : offer?.code
        }
      >
        {operation === "status" ? (
          <label>
            {labels.confirm_code} <bdi>{offer?.code}</bdi>
            <input
              {...field("confirm_code")}
              required
              maxLength={40}
              dir="ltr"
              autoComplete="off"
            />
          </label>
        ) : (
          <>
            <div className="m-form-grid">
              <label>
                {labels.code}
                <input
                  {...field("code", offer?.code || "")}
                  required
                  pattern="[A-Za-z0-9][A-Za-z0-9_-]{2,39}"
                  minLength={3}
                  maxLength={40}
                  dir="ltr"
                />
              </label>
              <label>
                {labels.percentage}
                <input
                  {...field(
                    "percentage",
                    offer ? String(offer.application_method.value) : "",
                  )}
                  type="number"
                  min="0.01"
                  max="100"
                  step="0.01"
                  required
                  dir="ltr"
                />
              </label>
              {operation === "create" && (
                <label>
                  {labels.mode}
                  <select {...field("mode", "code")}>
                    <option value="code">{message(locale, "m0288")}</option>
                    <option value="automatic">
                      {message(locale, "m0289")}
                    </option>
                  </select>
                </label>
              )}
            </div>
            {(["starts_at", "ends_at"] as const).map((name) => (
              <label key={name}>
                {labels[name]}
                <input
                  {...field(name, schedule?.[name]?.slice(0, 16) || "")}
                  type="datetime-local"
                />
              </label>
            ))}
            <p className="m-help">
              {t(
                "Dates use UTC. Activation is still required; start is inclusive and expiry exclusive. Deactivate before changing dates.",
                "التواريخ بتوقيت UTC. يجب التفعيل أيضاً؛ البداية مشمولة والنهاية غير مشمولة. عدّل المواعيد بعد إلغاء التفعيل.",
                "Tarihler UTC saatindedir. Etkinleştirme yine gereklidir; başlangıç dahil, bitiş hariçtir. Tarih değişiklikleri yalnızca devre dışıyken yapılabilir.",
              )}
            </p>
            {operation === "create" && (
              <p className="m-help">{message(locale, "m0290")}</p>
            )}
          </>
        )}
        {!active && (
          <>
            <label className="m-check">
              <input name="confirm" type="checkbox" value="yes" required />
              {message(locale, "m0277")}
            </label>
            <button type="submit" className="m-button" disabled={pending}>
              {pending
                ? t("Saving…", "جارٍ الحفظ…", "Kaydediliyor…")
                : operation === "create"
                  ? message(locale, "m0291")
                  : operation === "edit"
                    ? message(locale, "m0297")
                    : offer?.status === "active"
                      ? message(locale, "m0300")
                      : message(locale, "m0301")}
            </button>
          </>
        )}
      </fieldset>
      {active && <p className="m-help">{message(locale, "m0298")}</p>}
    </form>
  );
}

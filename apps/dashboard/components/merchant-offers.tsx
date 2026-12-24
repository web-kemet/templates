import {
  MerchantListFeedback,
  MerchantListRange,
} from "./merchant-list-feedback";
import { message } from "@bubbles/locale/merchant-messages";
import { MerchantShell } from "./merchant-shell";
import { MerchantSubmit } from "./merchant-submit";
import { admin, requireMerchant } from "../lib/medusa-admin";
import { simpleSchedule } from "../lib/promotion-validation";
import { simpleOffer, type Offer } from "../lib/promotion-validation";
import { saveOffer } from "../lib/promotion-actions";
export async function MerchantOffers({
  locale,
  query,
}: {
  locale: "ar" | "en" | "tr";
  query: Record<string, string | undefined>;
}) {
  await requireMerchant(locale);
  const ar = locale === "ar";
  const raw = Number(query.p || 1);
  const page = Number.isSafeInteger(raw) && raw > 0 ? Math.min(raw, 10000) : 1;
  let promotions: Offer[] = [],
    count = 0,
    loadError = false;
  try {
    const result = await admin<{ promotions: Offer[]; count: number }>(
      `/promotions?limit=20&offset=${(page - 1) * 20}`,
    );
    if (
      !Array.isArray(result.promotions) ||
      !Number.isSafeInteger(result.count) ||
      result.count < 0
    )
      throw new Error("Invalid promotion list");
    ({ promotions, count } = result);
  } catch {
    loadError = true;
  }
  const base = `/${locale}/discounts`;
  const fields = (p?: Offer) => (
    <>
      <input name="locale" value={locale} type="hidden" />
      {p && (
        <>
          <input name="id" value={p.id} type="hidden" />
          <input name="expected" value={p.updated_at} type="hidden" />
        </>
      )}
    </>
  );
  const scheduleFields = (p?: Offer) => {
    const campaign = simpleSchedule(p?.campaign) ? p.campaign : undefined;
    const text =
      locale === "tr"
        ? [
            "Başlangıç (UTC, isteğe bağlı)",
            "Bitiş (UTC, isteğe bağlı)",
            "Tarihler UTC saatindedir. Etkinleştirme yine gereklidir; başlangıç dahil, bitiş hariçtir. Tarih değişiklikleri yalnızca devre dışıyken yapılabilir.",
          ]
        : ar
          ? [
              "البداية (UTC، اختياري)",
              "الانتهاء (UTC، اختياري)",
              "التواريخ بتوقيت UTC. يجب التفعيل أيضاً؛ البداية مشمولة والنهاية غير مشمولة. عدّل المواعيد بعد إلغاء التفعيل.",
            ]
          : [
              "Starts at (UTC, optional)",
              "Expires at (UTC, optional)",
              "Dates use UTC. Activation is still required; start is inclusive and expiry exclusive. Deactivate before changing dates.",
            ];
    return (
      <>
        {campaign && (
          <input
            type="hidden"
            name="campaign_expected"
            value={campaign.updated_at}
          />
        )}
        <label>
          {text[0]}
          <input
            name="starts_at"
            type="datetime-local"
            defaultValue={campaign?.starts_at?.slice(0, 16) || ""}
            disabled={p?.status === "active"}
          />
        </label>
        <label>
          {text[1]}
          <input
            name="ends_at"
            type="datetime-local"
            defaultValue={campaign?.ends_at?.slice(0, 16) || ""}
            disabled={p?.status === "active"}
          />
        </label>
        <p className="m-help">{text[2]}</p>
      </>
    );
  };
  const confirm = (
    <label className="m-check">
      <input name="confirm" type="checkbox" value="yes" required />
      {message(locale, "m0277")}
    </label>
  );
  const labels = {
    draft: message(locale, "m0014"),
    active: message(locale, "m0278"),
    inactive: message(locale, "m0279"),
  };
  return (
    <MerchantShell locale={locale} active="discounts">
      <header className="m-page-heading">
        <h1>{message(locale, "m0008")}</h1>
      </header>
      {query.error && (
        <p className="m-notice" role="alert">
          {message(locale, "m0280")}
        </p>
      )}
      {!query.error && query.saved && (
        <p className="m-notice" role="status">
          {message(locale, "m0281")}
        </p>
      )}
      <section className="m-panel">
        <h2>{message(locale, "m0282")}</h2>
        <p>{message(locale, "m0283")}</p>
      </section>
      {!loadError && (
        <section className="m-panel">
          <h2>{message(locale, "m0284")}</h2>
          <form action={saveOffer} className="m-action-form" id="offer-create">
            {fields()}
            <input name="operation" value="create" type="hidden" />
            <div className="m-form-grid">
              <label>
                {message(locale, "m0285")}
                <input
                  name="code"
                  required
                  pattern="[A-Za-z0-9][A-Za-z0-9_-]{2,39}"
                  minLength={3}
                  maxLength={40}
                  dir="ltr"
                />
              </label>
              <label>
                {message(locale, "m0286")}
                <input
                  name="percentage"
                  type="number"
                  min="0.01"
                  max="100"
                  step="0.01"
                  required
                  dir="ltr"
                />
              </label>
              <label>
                {message(locale, "m0287")}
                <select name="mode">
                  <option value="code">{message(locale, "m0288")}</option>
                  <option value="automatic">{message(locale, "m0289")}</option>
                </select>
              </label>
            </div>
            {scheduleFields()}
            <p className="m-help">{message(locale, "m0290")}</p>
            {confirm}
            <MerchantSubmit>{message(locale, "m0291")}</MerchantSubmit>
          </form>
        </section>
      )}
      <section className="m-panel">
        <h2>
          {message(locale, "m0292")} {!loadError && `(${count})`}
        </h2>
        {loadError ? (
          <MerchantListFeedback
            locale={locale}
            resource="discounts"
            kind="error"
            href={page > 1 ? `${base}?p=${page}` : base}
          />
        ) : (
          <>
            <MerchantListRange
              locale={locale}
              count={count}
              offset={(page - 1) * 20}
              size={promotions.length}
            />
            <div className="m-variant-list">
              {promotions.map((p) => (
                <details className="m-variant" key={p.id} data-offer={p.id}>
                  <summary>
                    <bdi>{p.code}</bdi> ·{" "}
                    {labels[p.status as keyof typeof labels] || p.status} ·{" "}
                    {p.is_automatic
                      ? message(locale, "m0293")
                      : message(locale, "m0294")}
                  </summary>
                  {simpleSchedule(p.campaign) && (
                    <p dir="ltr">
                      UTC: {p.campaign.starts_at || "—"} →{" "}
                      {p.campaign.ends_at || "—"}
                    </p>
                  )}
                  <p>
                    {message(locale, "m0295")}: {p.application_method?.value}{" "}
                    {p.application_method?.type === "percentage"
                      ? "%"
                      : p.application_method?.currency_code}{" "}
                    · {message(locale, "m0296")}: {p.used || 0}
                  </p>
                  {simpleOffer(p) ? (
                    <>
                      <form action={saveOffer} className="m-action-form">
                        {fields(p)}
                        <input name="operation" value="edit" type="hidden" />
                        <input
                          name="mode"
                          value={p.is_automatic ? "automatic" : "code"}
                          type="hidden"
                        />
                        <label>
                          {message(locale, "m0285")}
                          <input
                            name="code"
                            required
                            defaultValue={p.code}
                            maxLength={40}
                            pattern="[A-Za-z0-9][A-Za-z0-9_-]{2,39}"
                            dir="ltr"
                            disabled={p.status === "active"}
                          />
                        </label>
                        <label>
                          {message(locale, "m0286")}
                          <input
                            name="percentage"
                            type="number"
                            required
                            min="0.01"
                            max="100"
                            step="0.01"
                            defaultValue={p.application_method.value}
                            dir="ltr"
                            disabled={p.status === "active"}
                          />
                        </label>
                        {scheduleFields(p)}
                        {p.status !== "active" ? (
                          <>
                            {confirm}
                            <MerchantSubmit>
                              {message(locale, "m0297")}
                            </MerchantSubmit>
                          </>
                        ) : (
                          <p className="m-help">{message(locale, "m0298")}</p>
                        )}
                      </form>
                      <form action={saveOffer} className="m-action-form">
                        {fields(p)}
                        <input name="operation" value="status" type="hidden" />
                        <input
                          name="status"
                          value={p.status === "active" ? "inactive" : "active"}
                          type="hidden"
                        />
                        <label>
                          {message(locale, "m0299")} <bdi>{p.code}</bdi>
                          <input
                            name="confirm_code"
                            required
                            maxLength={200}
                            dir="ltr"
                            autoComplete="off"
                          />
                        </label>
                        {confirm}
                        <MerchantSubmit>
                          {p.status === "active"
                            ? message(locale, "m0300")
                            : message(locale, "m0301")}
                        </MerchantSubmit>
                      </form>
                    </>
                  ) : (
                    <p>{message(locale, "m0302")}</p>
                  )}
                </details>
              ))}
            </div>
            {!promotions.length && (
              <MerchantListFeedback
                locale={locale}
                resource="discounts"
                kind={page > 1 ? "page" : "empty"}
                href={base}
              />
            )}
            <nav className="m-pagination" aria-label={message(locale, "m0304")}>
              {page > 1 && promotions.length > 0 && (
                <a href={`?p=${page - 1}`}>{message(locale, "m0154")}</a>
              )}
              <span>{page}</span>
              {page * 20 < count && (
                <a href={`?p=${page + 1}`}>{message(locale, "m0155")}</a>
              )}
            </nav>
          </>
        )}
      </section>
    </MerchantShell>
  );
}

import {
  MerchantListFeedback,
  MerchantListRange,
} from "./merchant-list-feedback";
import { message } from "@bubbles/locale/merchant-messages";
import { MerchantShell } from "./merchant-shell";
import { MerchantOfferForm, OfferMessage } from "./merchant-offer-form";
import { admin, requireMerchant } from "../lib/medusa-admin";
import { simpleSchedule } from "../lib/promotion-validation";
import { simpleOffer, type Offer } from "../lib/promotion-validation";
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
      <OfferMessage locale={locale} />
      <section className="m-panel">
        <h2>{message(locale, "m0282")}</h2>
        <p>{message(locale, "m0283")}</p>
      </section>
      {!loadError && (
        <section className="m-panel">
          <h2>{message(locale, "m0284")}</h2>
          <MerchantOfferForm locale={locale} operation="create" />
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
                      <MerchantOfferForm
                        locale={locale}
                        operation="edit"
                        offer={p}
                      />
                      <MerchantOfferForm
                        locale={locale}
                        operation="status"
                        offer={p}
                      />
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

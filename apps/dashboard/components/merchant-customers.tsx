import {
  MerchantListFeedback,
  MerchantListRange,
} from "./merchant-list-feedback";
import { countryName } from "@bubbles/locale/merchant";
import { MerchantResourceRecovery } from "./merchant-resource-recovery";
import { message } from "@bubbles/locale/merchant-messages";
import { MerchantShell } from "./merchant-shell";
import type {
  CustomerDirectoryData,
  CustomerDetailData,
  CustomerProfile,
} from "../lib/customer-types";
type Locale = "en" | "ar" | "tr";
function name(customer: CustomerProfile, locale: Locale) {
  return (
    [customer.first_name, customer.last_name].filter(Boolean).join(" ") ||
    customer.company_name ||
    customer.email ||
    message(locale, "m0135")
  );
}
function date(value: string, locale: Locale) {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC",
        calendar: "gregory",
      }).format(date)
    : "—";
}
function Shortened({ locale }: { locale: Locale }) {
  return <p role="status">{message(locale, "m0136")}</p>;
}
export function MerchantCustomerDirectory({
  locale,
  data,
  query,
}: {
  locale: Locale;
  data?: CustomerDirectoryData;
  query: { q?: string; account?: string };
}) {
  const ar = locale === "ar";
  const href = (offset: number) => {
    const q = new URLSearchParams({ offset: String(offset) });
    const filters = data?.filters || query;
    if (filters.q) q.set("q", filters.q.slice(0, 80));
    if (["registered", "guest"].includes(filters.account || ""))
      q.set("account", filters.account!);
    return `/${locale}/customers?${q}`;
  };
  return (
    <MerchantShell locale={locale} active="customers">
      <div className="m-page-heading">
        <h1>{message(locale, "m0137")}</h1>
      </div>
      <section className="m-panel m-customer-panel">
        <p>{message(locale, "m0138")}</p>
        <form action={`/${locale}/customers`} method="get">
          <label>
            {message(locale, "m0139")}
            <input
              name="q"
              maxLength={80}
              defaultValue={query.q?.slice(0, 80) || ""}
            />
          </label>
          <label>
            {message(locale, "m0140")}
            <select
              name="account"
              defaultValue={
                ["all", "registered", "guest"].includes(query.account || "")
                  ? query.account
                  : "all"
              }
            >
              <option value="all">{message(locale, "m0141")}</option>
              <option value="registered">{message(locale, "m0142")}</option>
              <option value="guest">{message(locale, "m0143")}</option>
            </select>
          </label>
          <button type="submit" className="m-button">
            {message(locale, "m0144")}
          </button>
          <a href={`/${locale}/customers`} className="m-text-link">
            {locale === "ar"
              ? "مسح التصفية"
              : locale === "tr"
                ? "Filtreleri temizle"
                : "Clear filters"}
          </a>
        </form>
        {!data ? (
          <MerchantListFeedback
            locale={locale}
            kind="error"
            resource="customers"
            href={href(0)}
          />
        ) : (
          <>
            <p>
              {message(locale, "m0146")}{" "}
              {new Intl.NumberFormat(locale).format(data.count)}
            </p>
            <MerchantListRange
              locale={locale}
              offset={data.offset}
              count={data.count}
              size={data.customers.length}
            />
            {data.customers.length === 0 ? (
              <MerchantListFeedback
                locale={locale}
                resource="customers"
                kind={
                  data.offset > 0
                    ? "page"
                    : data.filters.q || data.filters.account !== "all"
                      ? "filtered"
                      : "empty"
                }
                href={data.offset > 0 ? href(0) : `/${locale}/customers`}
              />
            ) : (
              <div
                className="m-table-scroll"
                tabIndex={0}
                role="region"
                aria-label={message(locale, "m0148")}
              >
                <table className="m-table">
                  <caption>{message(locale, "m0148")}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{message(locale, "m0149")}</th>
                      <th scope="col">{message(locale, "m0150")}</th>
                      <th scope="col">{message(locale, "m0151")}</th>
                      <th scope="col">{message(locale, "m0152")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.customers.map((c) => (
                      <tr key={c.id}>
                        <td>
                          {/^cus_[A-Za-z0-9]{1,100}$/.test(c.id) ? (
                            <a
                              href={`/${locale}/customers/${encodeURIComponent(c.id)}`}
                            >
                              <bdi>{name(c, locale)}</bdi>
                            </a>
                          ) : (
                            <bdi>{name(c, locale)}</bdi>
                          )}
                          {c.display_shortened && <Shortened locale={locale} />}
                        </td>
                        <td>
                          <bdi>{c.email || "—"}</bdi>
                          <br />
                          <bdi>{c.phone || "—"}</bdi>
                        </td>
                        <td>
                          {c.has_account
                            ? message(locale, "m0142")
                            : message(locale, "m0143")}
                        </td>
                        <td>
                          <bdi>{date(c.created_at, locale)}</bdi>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <nav className="m-pagination" aria-label={message(locale, "m0153")}>
              {data.offset > 0 && (
                <a href={href(Math.max(0, data.offset - data.limit))}>
                  {message(locale, "m0154")}
                </a>
              )}{" "}
              {data.offset + data.limit < data.count &&
                data.offset + data.limit <= 10000 && (
                  <a href={href(data.offset + data.limit)}>
                    {message(locale, "m0155")}
                  </a>
                )}
            </nav>
            {data.count > 10000 && <p>{message(locale, "m0156")}</p>}
          </>
        )}
      </section>
    </MerchantShell>
  );
}
export function MerchantCustomerDetail({
  locale,
  data,
  retryHref,
}: {
  locale: Locale;
  data?: CustomerDetailData;
  retryHref: string;
}) {
  const ar = locale === "ar",
    c = data?.customer;
  const href = (kind: "address_offset" | "order_offset", offset: number) => {
    const q = new URLSearchParams({
      address_offset: String(data!.addresses.offset),
      order_offset: String(data!.orders.offset),
    });
    q.set(kind, String(offset));
    return `/${locale}/customers/${encodeURIComponent(c!.id)}?${q}`;
  };
  return (
    <MerchantShell locale={locale} active="customers">
      <div className="m-page-heading">
        <h1>{message(locale, "m0157")}</h1>
        <a href={`/${locale}/customers`}>{message(locale, "m0158")}</a>
      </div>
      {!data || !c ? (
        <MerchantResourceRecovery locale={locale} href={retryHref} />
      ) : (
        <>
          <section className="m-panel m-customer-panel">
            <h2 style={{ overflowWrap: "anywhere" }}>
              <bdi>{name(c, locale)}</bdi>
            </h2>
            <p>{message(locale, "m0160")}</p>
            <a href={`/${locale}/customers/${c.id}/edit`}>
              {message(locale, "customerEditorTitle")}
            </a>
            {c.display_shortened && <Shortened locale={locale} />}
            <dl>
              <dt>{message(locale, "m0161")}</dt>
              <dd>
                <bdi>{c.id}</bdi>
              </dd>
              <dt>{message(locale, "m0162")}</dt>
              <dd>
                <bdi>{c.company_name || "—"}</bdi>
              </dd>
              <dt>{message(locale, "m0163")}</dt>
              <dd>
                <bdi>{c.email || "—"}</bdi>
              </dd>
              <dt>{message(locale, "m0164")}</dt>
              <dd>
                <bdi>{c.phone || "—"}</bdi>
              </dd>
              <dt>{message(locale, "m0151")}</dt>
              <dd>
                {c.has_account
                  ? message(locale, "m0142")
                  : message(locale, "m0143")}
              </dd>
              <dt>{message(locale, "m0165")}</dt>
              <dd>
                <bdi>{date(c.updated_at, locale)}</bdi>
              </dd>
            </dl>
          </section>
          <section className="m-panel m-customer-panel">
            <h2>
              {message(locale, "m0166")} ({data.addresses.count})
            </h2>
            <p>{message(locale, "m0167")}</p>
            {data.addresses.items.length === 0 ? (
              <p>{message(locale, "m0168")}</p>
            ) : (
              data.addresses.items.map((a) => (
                <article key={a.id} className="m-panel m-customer-panel">
                  <h3>
                    <bdi>{a.address_name || message(locale, "m0169")}</bdi>
                  </h3>
                  {a.display_shortened && <Shortened locale={locale} />}
                  <p>{[a.first_name, a.last_name].filter(Boolean).join(" ")}</p>
                  {[
                    a.company,
                    a.address_1,
                    a.address_2,
                    [a.city, a.province, a.postal_code]
                      .filter(Boolean)
                      .join(", "),
                    a.country_code ? countryName(locale, a.country_code) : "",
                    a.phone,
                  ]
                    .filter(Boolean)
                    .map((v, i) => (
                      <div key={i}>
                        <bdi>{v}</bdi>
                      </div>
                    ))}
                  {a.is_default_shipping && <p>{message(locale, "m0170")}</p>}
                  {a.is_default_billing && <p>{message(locale, "m0171")}</p>}
                </article>
              ))
            )}
            <nav aria-label={message(locale, "m0172")}>
              {data.addresses.offset > 0 && (
                <a
                  href={href(
                    "address_offset",
                    Math.max(0, data.addresses.offset - data.addresses.limit),
                  )}
                >
                  {message(locale, "m0154")}
                </a>
              )}{" "}
              {data.addresses.offset + data.addresses.limit <
                data.addresses.count &&
                data.addresses.offset + data.addresses.limit <= 10000 && (
                  <a
                    href={href(
                      "address_offset",
                      data.addresses.offset + data.addresses.limit,
                    )}
                  >
                    {message(locale, "m0155")}
                  </a>
                )}
            </nav>
          </section>
          <section className="m-panel m-customer-panel">
            <h2>
              {message(locale, "m0173")} ({data.orders.count})
            </h2>
            <p>{message(locale, "m0174")}</p>
            {data.orders.items.length === 0 ? (
              <p>{message(locale, "m0175")}</p>
            ) : (
              <div className="m-table-scroll">
                <table className="m-table">
                  <caption>{message(locale, "m0176")}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{message(locale, "m0177")}</th>
                      <th scope="col">{message(locale, "m0178")}</th>
                      <th scope="col">{message(locale, "m0152")}</th>
                      <th scope="col">{message(locale, "m0179")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.orders.items.map((o) => (
                      <tr key={o.id}>
                        <td>
                          <bdi>#{o.display_id}</bdi>
                          <br />
                          <bdi>{o.id}</bdi>
                        </td>
                        <td>
                          <bdi>
                            {(
                              {
                                pending: message(locale, "orderPending"),
                                completed: message(locale, "orderCompleted"),
                                canceled: message(locale, "orderCanceled"),
                                archived: message(locale, "orderArchived"),
                                requires_action: message(
                                  locale,
                                  "orderRequiresAction",
                                ),
                              } as Record<string, string>
                            )[o.status] || message(locale, "orderUnknown")}
                          </bdi>
                        </td>
                        <td>
                          <bdi>{date(o.created_at, locale)}</bdi>
                        </td>
                        <td>
                          {!o.accounting ? (
                            <span>{message(locale, "m0180")}</span>
                          ) : (
                            <dl>
                              <dt>{message(locale, "m0181")}</dt>
                              <dd>
                                <bdi>
                                  {o.accounting.current_order_total}{" "}
                                  {o.currency_code.toUpperCase()}
                                </bdi>
                              </dd>
                              <dt>{message(locale, "m0182")}</dt>
                              <dd>
                                <bdi>
                                  {o.accounting.paid_total}{" "}
                                  {o.currency_code.toUpperCase()}
                                </bdi>
                              </dd>
                              <dt>{message(locale, "m0183")}</dt>
                              <dd>
                                <bdi>
                                  {o.accounting.refunded_total}{" "}
                                  {o.currency_code.toUpperCase()}
                                </bdi>
                              </dd>
                            </dl>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <nav aria-label={message(locale, "m0184")}>
              {data.orders.offset > 0 && (
                <a
                  href={href(
                    "order_offset",
                    Math.max(0, data.orders.offset - data.orders.limit),
                  )}
                >
                  {message(locale, "m0154")}
                </a>
              )}{" "}
              {data.orders.offset + data.orders.limit < data.orders.count &&
                data.orders.offset + data.orders.limit <= 10000 && (
                  <a
                    href={href(
                      "order_offset",
                      data.orders.offset + data.orders.limit,
                    )}
                  >
                    {message(locale, "m0155")}
                  </a>
                )}
            </nav>
          </section>
        </>
      )}
    </MerchantShell>
  );
}

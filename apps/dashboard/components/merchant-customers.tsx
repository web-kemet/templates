import { MerchantShell } from "./merchant-shell";
import type {
  CustomerDirectoryData,
  CustomerDetailData,
  CustomerProfile,
} from "../lib/customer-types";
type Locale = "en" | "ar";
function name(customer: CustomerProfile, ar: boolean) {
  return (
    [customer.first_name, customer.last_name].filter(Boolean).join(" ") ||
    customer.company_name ||
    customer.email ||
    (ar ? "عميل بلا اسم" : "Unnamed customer")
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
function Shortened({ ar }: { ar: boolean }) {
  return (
    <p role="status">
      {ar
        ? "تم اختصار أو تنقية بعض حقول العرض؛ لم تتغير البيانات الأصلية."
        : "Some display fields were shortened or cleaned; original records were not changed."}
    </p>
  );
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
    if (data?.filters.q) q.set("q", data.filters.q);
    if (data?.filters.account) q.set("account", data.filters.account);
    return `/${locale}/customers?${q}`;
  };
  return (
    <MerchantShell locale={locale} active="customers">
      <div className="m-page-heading">
        <h1>{ar ? "العملاء" : "Customers"}</h1>
      </div>
      <section className="m-panel m-customer-panel">
        <p>
          {ar
            ? "دليل للقراءة فقط من سجلات Medusa الأصلية. لا يغير الحسابات أو كلمات المرور أو الموافقات التسويقية. طلبات الضيوف بلا سجل عميل لا تنشئ صفوفًا وهمية هنا."
            : "Read-only directory of native Medusa records. No account, password or marketing-consent changes. Guest orders without a customer record do not create fictional customer rows here."}
        </p>
        <form action={`/${locale}/customers`} method="get">
          <label>
            {ar
              ? "بحث بالاسم أو الشركة أو البريد"
              : "Search name, company or email"}
            <input
              name="q"
              maxLength={80}
              defaultValue={query.q?.slice(0, 80) || ""}
            />
          </label>
          <label>
            {ar ? "نوع السجل الأصلي" : "Native record type"}
            <select
              name="account"
              defaultValue={
                ["all", "registered", "guest"].includes(query.account || "")
                  ? query.account
                  : "all"
              }
            >
              <option value="all">{ar ? "الكل" : "All"}</option>
              <option value="registered">
                {ar ? "سجل حساب" : "Account record"}
              </option>
              <option value="guest">{ar ? "سجل ضيف" : "Guest record"}</option>
            </select>
          </label>
          <button type="submit" className="m-button">
            {ar ? "بحث" : "Search"}
          </button>
        </form>
        {!data ? (
          <p role="alert">
            {ar
              ? "تعذر تحميل العملاء. تحقق من المرشحات ثم أعد المحاولة."
              : "Customers unavailable. Check filters and try again."}
          </p>
        ) : (
          <>
            <p>
              {ar ? "السجلات المطابقة:" : "Matching records:"}{" "}
              {new Intl.NumberFormat(locale).format(data.count)}
            </p>
            {data.customers.length === 0 ? (
              <p>{ar ? "لا توجد سجلات مطابقة." : "No matching records."}</p>
            ) : (
              <div className="m-table-scroll">
                <table className="m-table">
                  <caption>
                    {ar
                      ? "سجلات العملاء — لا تعرض حالات التحقق من الحساب"
                      : "Customer records — account verification is not shown"}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">{ar ? "العميل" : "Customer"}</th>
                      <th scope="col">
                        {ar ? "البريد والهاتف" : "Email and phone"}
                      </th>
                      <th scope="col">{ar ? "نوع السجل" : "Record type"}</th>
                      <th scope="col">
                        {ar ? "تاريخ الإنشاء (UTC)" : "Created (UTC)"}
                      </th>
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
                              <bdi>{name(c, ar)}</bdi>
                            </a>
                          ) : (
                            <bdi>{name(c, ar)}</bdi>
                          )}
                          {c.display_shortened && <Shortened ar={ar} />}
                        </td>
                        <td>
                          <bdi>{c.email || "—"}</bdi>
                          <br />
                          <bdi>{c.phone || "—"}</bdi>
                        </td>
                        <td>
                          {c.has_account
                            ? ar
                              ? "سجل حساب"
                              : "Account record"
                            : ar
                              ? "سجل ضيف"
                              : "Guest record"}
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
            <nav aria-label={ar ? "صفحات العملاء" : "Customer pages"}>
              {data.offset > 0 && (
                <a href={href(Math.max(0, data.offset - data.limit))}>
                  {ar ? "السابق" : "Previous"}
                </a>
              )}{" "}
              {data.offset + data.limit < data.count &&
                data.offset + data.limit <= 10000 && (
                  <a href={href(data.offset + data.limit)}>
                    {ar ? "التالي" : "Next"}
                  </a>
                )}
            </nav>
            {data.count > 10000 && (
              <p>
                {ar
                  ? "إزاحات الصفحات محدودة بـ ١٠٠٠٠؛ ضيّق البحث للوصول إلى سجلات أقدم."
                  : "Page offsets are capped at 10,000; narrow the search for older records."}
              </p>
            )}
          </>
        )}
      </section>
    </MerchantShell>
  );
}
export function MerchantCustomerDetail({
  locale,
  data,
}: {
  locale: Locale;
  data?: CustomerDetailData;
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
        <h1>{ar ? "سجل العميل" : "Customer record"}</h1>
        <a href={`/${locale}/customers`}>
          {ar ? "العودة إلى العملاء" : "Back to customers"}
        </a>
      </div>
      {!data || !c ? (
        <p role="alert">
          {ar ? "سجل العميل غير متاح." : "Customer record unavailable."}
        </p>
      ) : (
        <>
          <section className="m-panel m-customer-panel">
            <h2 style={{ overflowWrap: "anywhere" }}>
              <bdi>{name(c, ar)}</bdi>
            </h2>
            <p>
              {ar
                ? "عرض للقراءة فقط. نوع السجل لا يثبت التحقق من البريد أو الهوية ولا الموافقة التسويقية."
                : "Read-only view. Record type does not prove email/identity verification or marketing consent."}
            </p>
            {c.display_shortened && <Shortened ar={ar} />}
            <dl>
              <dt>{ar ? "المعرّف" : "ID"}</dt>
              <dd>
                <bdi>{c.id}</bdi>
              </dd>
              <dt>{ar ? "الشركة" : "Company"}</dt>
              <dd>
                <bdi>{c.company_name || "—"}</bdi>
              </dd>
              <dt>{ar ? "البريد" : "Email"}</dt>
              <dd>
                <bdi>{c.email || "—"}</bdi>
              </dd>
              <dt>{ar ? "الهاتف" : "Phone"}</dt>
              <dd>
                <bdi>{c.phone || "—"}</bdi>
              </dd>
              <dt>{ar ? "نوع السجل" : "Record type"}</dt>
              <dd>
                {c.has_account
                  ? ar
                    ? "سجل حساب"
                    : "Account record"
                  : ar
                    ? "سجل ضيف"
                    : "Guest record"}
              </dd>
              <dt>{ar ? "آخر تحديث (UTC)" : "Updated (UTC)"}</dt>
              <dd>
                <bdi>{date(c.updated_at, locale)}</bdi>
              </dd>
            </dl>
          </section>
          <section className="m-panel m-customer-panel">
            <h2>
              {ar ? "العناوين المحفوظة" : "Saved addresses"} (
              {data.addresses.count})
            </h2>
            <p>
              {ar
                ? "هذه عناوين السجل الحالية، وليست تعديلًا لعناوين الطلبات السابقة."
                : "These are current saved addresses, not changes to historical order addresses."}
            </p>
            {data.addresses.items.length === 0 ? (
              <p>
                {ar
                  ? "لا توجد عناوين في هذه الصفحة."
                  : "No addresses on this page."}
              </p>
            ) : (
              data.addresses.items.map((a) => (
                <article key={a.id} className="m-panel m-customer-panel">
                  <h3>
                    <bdi>
                      {a.address_name || (ar ? "عنوان محفوظ" : "Saved address")}
                    </bdi>
                  </h3>
                  {a.display_shortened && <Shortened ar={ar} />}
                  <p>{[a.first_name, a.last_name].filter(Boolean).join(" ")}</p>
                  {[
                    a.company,
                    a.address_1,
                    a.address_2,
                    [a.city, a.province, a.postal_code]
                      .filter(Boolean)
                      .join(", "),
                    a.country_code,
                    a.phone,
                  ]
                    .filter(Boolean)
                    .map((v, i) => (
                      <div key={i}>
                        <bdi>{v}</bdi>
                      </div>
                    ))}
                  {a.is_default_shipping && (
                    <p>
                      {ar
                        ? "عنوان الشحن الافتراضي"
                        : "Default shipping address"}
                    </p>
                  )}
                  {a.is_default_billing && (
                    <p>
                      {ar
                        ? "عنوان الفوترة الافتراضي"
                        : "Default billing address"}
                    </p>
                  )}
                </article>
              ))
            )}
            <nav aria-label={ar ? "صفحات العناوين" : "Address pages"}>
              {data.addresses.offset > 0 && (
                <a
                  href={href(
                    "address_offset",
                    Math.max(0, data.addresses.offset - data.addresses.limit),
                  )}
                >
                  {ar ? "السابق" : "Previous"}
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
                    {ar ? "التالي" : "Next"}
                  </a>
                )}
            </nav>
          </section>
          <section className="m-panel m-customer-panel">
            <h2>
              {ar
                ? "الطلبات المرتبطة بالعميل"
                : "Orders linked to this customer"}{" "}
              ({data.orders.count})
            </h2>
            <p>
              {ar
                ? "الربط بمعرّف العميل فقط، وليس بتطابق البريد. تُستبعد المسودات والطلبات المحذوفة. المبالغ من المحاسبة الحالية لكل عملة دون جمع عملات مختلفة. لا تعني حالة الطلب حالة الدفع أو الشحن."
                : "Linked by customer ID only, never by email matching. Draft/deleted orders are excluded. Amounts are current accounting per currency; unlike currencies are not combined. Order status is not payment or shipping status."}
            </p>
            {data.orders.items.length === 0 ? (
              <p>
                {ar
                  ? "لا توجد طلبات في هذه الصفحة."
                  : "No orders on this page."}
              </p>
            ) : (
              <div className="m-table-scroll">
                <table className="m-table">
                  <caption>
                    {ar
                      ? "طلبات العميل والمحاسبة الحالية"
                      : "Customer orders and current accounting"}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">{ar ? "الطلب" : "Order"}</th>
                      <th scope="col">
                        {ar ? "الحالة الأصلية" : "Native status"}
                      </th>
                      <th scope="col">
                        {ar ? "التاريخ (UTC)" : "Created (UTC)"}
                      </th>
                      <th scope="col">
                        {ar ? "المحاسبة الحالية" : "Current accounting"}
                      </th>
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
                          <bdi>{o.status}</bdi>
                        </td>
                        <td>
                          <bdi>{date(o.created_at, locale)}</bdi>
                        </td>
                        <td>
                          {!o.accounting ? (
                            <span>
                              {ar
                                ? "المحاسبة غير متاحة؛ ليست صفرًا."
                                : "Accounting unavailable; not zero."}
                            </span>
                          ) : (
                            <dl>
                              <dt>
                                {ar ? "الإجمالي الحالي" : "Current total"}
                              </dt>
                              <dd>
                                <bdi>
                                  {o.accounting.current_order_total}{" "}
                                  {o.currency_code.toUpperCase()}
                                </bdi>
                              </dd>
                              <dt>{ar ? "المدفوع" : "Paid"}</dt>
                              <dd>
                                <bdi>
                                  {o.accounting.paid_total}{" "}
                                  {o.currency_code.toUpperCase()}
                                </bdi>
                              </dd>
                              <dt>{ar ? "المسترد" : "Refunded"}</dt>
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
            <nav
              aria-label={ar ? "صفحات طلبات العميل" : "Customer order pages"}
            >
              {data.orders.offset > 0 && (
                <a
                  href={href(
                    "order_offset",
                    Math.max(0, data.orders.offset - data.orders.limit),
                  )}
                >
                  {ar ? "السابق" : "Previous"}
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
                    {ar ? "التالي" : "Next"}
                  </a>
                )}
            </nav>
          </section>
        </>
      )}
    </MerchantShell>
  );
}

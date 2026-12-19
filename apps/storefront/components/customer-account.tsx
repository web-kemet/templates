import { CustomerRecovery } from "./customer-recovery";
import {
  currentCustomer,
  customerAddresses,
  customerAddressCountries,
  customerOrders,
  customerToken,
  type CustomerAddress,
} from "../lib/customer";
import {
  customerAuth,
  customerLogout,
  updateProfile,
  manageCustomerAddress,
} from "../lib/customer-actions";
import { money } from "../lib/commerce";
import { Submit } from "./furni-interactions";
type Locale = "ar" | "en";
function LocaleField({ locale }: { locale: Locale }) {
  return <input type="hidden" name="locale" value={locale} />;
}
function AddressForm({
  locale,
  address,
  countries,
}: {
  locale: Locale;
  address?: CustomerAddress;
  countries: { iso_2: string; display_name: string }[];
}) {
  const ar = locale === "ar";
  return (
    <form
      action={manageCustomerAddress}
      className="f-address f-customer-address-form"
    >
      <LocaleField locale={locale} />
      <input
        type="hidden"
        name="operation"
        value={address ? "update" : "create"}
      />
      <input type="hidden" name="address" value={address?.id || ""} />
      <label className="f-full">
        {ar ? "اسم العنوان (اختياري)" : "Address label (optional)"}
        <input
          name="address_name"
          defaultValue={address?.address_name || ""}
          maxLength={100}
        />
      </label>
      {[
        ["first_name", "First name", "الاسم الأول", "given-name"],
        ["last_name", "Last name", "اسم العائلة", "family-name"],
        ["address_1", "Street address", "عنوان الشارع", "address-line1"],
        [
          "address_2",
          "Apartment / unit (optional)",
          "الشقة (اختياري)",
          "address-line2",
        ],
        ["city", "City", "المدينة", "address-level2"],
        ["postal_code", "Postal code", "الرمز البريدي", "postal-code"],
        ["phone", "Phone (optional)", "الهاتف (اختياري)", "tel"],
      ].map(([name, en, arabic, complete]) => (
        <label
          key={name}
          className={name.startsWith("address_") ? "f-full" : ""}
        >
          {ar ? arabic : en}
          <input
            name={name}
            defaultValue={address?.[name as keyof CustomerAddress] || ""}
            autoComplete={complete}
            required={!["address_2", "phone"].includes(name)}
            maxLength={
              name === "phone"
                ? 40
                : name === "postal_code"
                  ? 30
                  : ["first_name", "last_name", "city"].includes(name)
                    ? 100
                    : 200
            }
            type={name === "phone" ? "tel" : "text"}
          />
        </label>
      ))}
      <label className="f-full">
        {ar ? "الدولة" : "Country"}
        <select
          name="country_code"
          autoComplete="country"
          required
          defaultValue={
            address?.country_code ||
            (countries.length === 1 ? countries[0].iso_2 : "")
          }
        >
          <option value="" disabled>
            {ar ? "اختر دولة" : "Choose a country"}
          </option>
          {countries.map((c) => (
            <option key={c.iso_2} value={c.iso_2}>
              {c.display_name}
            </option>
          ))}
        </select>
      </label>
      <p className="f-full">
        {ar
          ? "الدول حسب سوق المتجر الحالي. حفظ العنوان لا يضمن توفر الشحن."
          : "Countries follow the store’s current market. Saving an address does not guarantee shipping availability."}
      </p>
      <Submit className="f-btn f-full">
        {address
          ? ar
            ? "حفظ العنوان"
            : "Save address"
          : ar
            ? "إضافة عنوان"
            : "Add address"}
      </Submit>
    </form>
  );
}
function statusLabel(status: string, ar: boolean) {
  const map: Record<string, [string, string]> = {
    pending: ["Pending", "قيد الانتظار"],
    completed: ["Completed", "مكتمل"],
    canceled: ["Canceled", "ملغى"],
    archived: ["Archived", "مؤرشف"],
    not_paid: ["Not paid", "غير مدفوع"],
    captured: ["Paid", "مدفوع"],
    authorized: ["Authorized", "مفوّض"],
    refunded: ["Refunded", "مسترد"],
    partially_refunded: ["Partially refunded", "مسترد جزئيًا"],
    not_fulfilled: ["Not fulfilled", "لم يُجهّز"],
    fulfilled: ["Fulfilled", "مجهّز"],
    partially_fulfilled: ["Partially fulfilled", "مجهّز جزئيًا"],
    shipped: ["Shipped", "شُحن"],
    delivered: ["Delivered", "تم التوصيل"],
  };
  return map[status]?.[ar ? 1 : 0] || (ar ? "حالة أخرى" : "Other status");
}
export async function CustomerAccount({
  locale,
  query,
}: {
  locale: Locale;
  query: Record<string, string | undefined>;
}) {
  const ar = locale === "ar";
  let customer;
  try {
    customer = await currentCustomer();
  } catch {
    return (
      <section className="f-section">
        <div className="f-container">
          <p role="alert">
            {ar
              ? "تعذّر الاتصال بخدمة الحساب. أعد المحاولة لاحقًا."
              : "The account service is unavailable. Please try again later."}
          </p>
        </div>
      </section>
    );
  }
  const register = query.view === "register";
  return (
    <section className="f-section">
      <div className="f-container f-account">
        {query.notice === "cart" && (
          <p role="alert" className="f-message">
            {ar
              ? "تم تسجيل الدخول، لكن تعذّر ربط السلة بحسابك. راجع سلّتك قبل المتابعة."
              : "You are signed in, but the cart could not be linked to your account. Review your cart before continuing."}
          </p>
        )}
        {query.error && (
          <p role="alert" className="f-message">
            {query.error === "auth"
              ? ar
                ? "تعذّر تسجيل الدخول أو إكمال الحساب. تحقّق من التفاصيل. إذا انقطع التسجيل، أعد إنشاء الحساب بالبريد وكلمة المرور نفسيهما. إذا استمر الخطأ فتواصل مع المتجر."
                : "Could not sign in or finish account setup. Check your details. If a previous sign-up was interrupted, retry Create an account with the same email and password. If it still fails, contact the store."
              : ar
                ? "لم يتم حفظ التغيير. تحقّق من التفاصيل وأعد المحاولة."
                : "Your change could not be saved. Check the details and try again."}
          </p>
        )}
        {query.saved && (
          <p role="status" className="f-message">
            {query.saved === "signout"
              ? ar
                ? "تم تسجيل الخروج."
                : "You have signed out."
              : query.saved === "signin"
                ? ar
                  ? "تم تسجيل الدخول."
                  : "You are signed in."
                : ar
                  ? "حُفظت التغييرات."
                  : "Your changes have been saved."}
          </p>
        )}
        {!customer ? (
          <div className="f-account-auth f-panel">
            <h2>
              {register
                ? ar
                  ? "إنشاء حساب"
                  : "Create an account"
                : ar
                  ? "أهلًا بعودتك"
                  : "Welcome back"}
            </h2>
            <form action={customerAuth} className="f-address">
              <LocaleField locale={locale} />
              <input
                type="hidden"
                name="operation"
                value={register ? "register" : "login"}
              />
              {register &&
                [
                  ["first_name", "First name", "الاسم الأول", "given-name"],
                  ["last_name", "Last name", "اسم العائلة", "family-name"],
                ].map(([name, en, arabic, complete]) => (
                  <label key={name}>
                    {ar ? arabic : en}
                    <input
                      name={name}
                      autoComplete={complete}
                      required
                      maxLength={100}
                    />
                  </label>
                ))}
              <label className="f-full">
                {ar ? "البريد الإلكتروني" : "Email address"}
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  dir="ltr"
                />
              </label>
              <label className="f-full">
                {ar ? "كلمة المرور" : "Password"}
                <input
                  type="password"
                  name="password"
                  autoComplete={register ? "new-password" : "current-password"}
                  required
                  minLength={register ? 12 : 1}
                  maxLength={128}
                  aria-describedby={register ? "f-password-help" : undefined}
                  dir="ltr"
                />
              </label>
              {register && (
                <p id="f-password-help" className="f-full">
                  {ar
                    ? "استخدم ١٢ حرفًا على الأقل."
                    : "Use at least 12 characters."}
                </p>
              )}
              <Submit className="f-btn f-full">
                {register
                  ? ar
                    ? "إنشاء الحساب"
                    : "Create account"
                  : ar
                    ? "تسجيل الدخول"
                    : "Sign in"}
              </Submit>
            </form>
            <p className="f-auth-switch">
              <a
                href={`/${locale}/account?view=${register ? "login" : "register"}`}
              >
                {register
                  ? ar
                    ? "لديك حساب؟ سجّل الدخول"
                    : "Already have an account? Sign in"
                  : ar
                    ? "ليس لديك حساب؟ أنشئ حسابًا"
                    : "New here? Create an account"}
              </a>
            </p>
            <p>
              <a href={`/${locale}/account/forgot-password`}>
                {ar ? "نسيت كلمة المرور؟" : "Forgot your password?"}
              </a>
            </p>
            <p className="f-account-note">
              {ar
                ? "استعادة كلمة المرور والتحقّق بالبريد غير مفعّلين حتى ربط خدمة الرسائل. يمكنك متابعة التسوّق كضيف."
                : "Password recovery and verification require configured email delivery. Guest shopping remains available."}
            </p>
            <a href={`/${locale}/shop`}>
              {ar ? "متابعة التسوّق" : "Continue shopping"}
            </a>
          </div>
        ) : (
          <AccountDetails customer={customer} locale={locale} page={query.p} />
        )}
      </div>
    </section>
  );
}
async function AccountDetails({
  customer,
  locale,
  page,
}: {
  customer: NonNullable<Awaited<ReturnType<typeof currentCustomer>>>;
  locale: Locale;
  page?: string;
}) {
  const ar = locale === "ar";
  const token = (await customerToken())!;
  let addresses: CustomerAddress[] = [];
  let countries: Awaited<ReturnType<typeof customerAddressCountries>> = [];
  let countriesError = false;
  try {
    countries = await customerAddressCountries();
  } catch {
    countriesError = true;
  }
  let addressError = false,
    ordersError = false;
  const parsed = Number(page);
  const currentPage =
    Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, 10000) : 1;
  let result: Awaited<ReturnType<typeof customerOrders>> = {
    orders: [],
    count: 0,
  };
  try {
    addresses = await customerAddresses(token);
  } catch {
    addressError = true;
  }
  try {
    result = await customerOrders(token, currentPage);
  } catch {
    ordersError = true;
  }
  return (
    <>
      <a href={`/${locale}/account/security`}>
        {ar ? "تغيير كلمة المرور" : "Change password"}
      </a>
      <div className="f-account-heading">
        <div>
          <h2>
            {ar ? "مرحبًا،" : "Hello,"} {customer.first_name || customer.email}
          </h2>
          <p>
            <bdi dir="ltr">{customer.email}</bdi>
          </p>
        </div>
        <form action={customerLogout}>
          <LocaleField locale={locale} />
          <Submit className="f-btn f-outline-dark">
            {ar ? "تسجيل الخروج" : "Sign out"}
          </Submit>
        </form>
      </div>
      <p className="f-account-note">
        {ar
          ? "تسجيل الخروج يمسح سلّة هذا المتصفّح لحماية بياناتك."
          : "Signing out clears this browser’s cart to protect your details."}
      </p>
      <nav
        className="f-account-nav"
        aria-label={ar ? "أقسام الحساب" : "Account sections"}
      >
        <a href="#profile">{ar ? "الملف الشخصي" : "Profile"}</a>
        <a href="#orders">{ar ? "الطلبات" : "Orders"}</a>
        <a href="#addresses">{ar ? "العناوين" : "Addresses"}</a>
      </nav>
      <div className="f-account-columns">
        <section id="profile" className="f-panel">
          <h2>{ar ? "الملف الشخصي" : "Profile"}</h2>
          <form action={updateProfile} className="f-address">
            <LocaleField locale={locale} />
            {[
              ["first_name", "First name", "الاسم الأول"],
              ["last_name", "Last name", "اسم العائلة"],
              ["phone", "Phone", "الهاتف"],
            ].map(([name, en, arabic]) => (
              <label key={name}>
                {ar ? arabic : en}
                <input
                  name={name}
                  type={name === "phone" ? "tel" : "text"}
                  required={name !== "phone"}
                  maxLength={name === "phone" ? 40 : 100}
                  defaultValue={customer[name as keyof typeof customer] || ""}
                  autoComplete={
                    name === "first_name"
                      ? "given-name"
                      : name === "last_name"
                        ? "family-name"
                        : "tel"
                  }
                />
              </label>
            ))}
            <p className="f-full">
              {ar
                ? "استخدم رابط إعادة تعيين كلمة المرور أدناه لتغييرها. تغيير البريد غير متاح."
                : "Use the password reset link below to change your password. Email changes are not available."}
            </p>
            <Submit className="f-btn f-full">
              {ar ? "حفظ الملف الشخصي" : "Save profile"}
            </Submit>
          </form>
        </section>
        <section className="f-panel">
          <h2>{ar ? "أمان الحساب" : "Account security"}</h2>
          <a href={`/${locale}/account/forgot-password`}>
            {ar ? "إعادة تعيين كلمة المرور" : "Reset password"}
          </a>
          <CustomerRecovery
            locale={locale}
            mode="verify-request"
            enabled={process.env.CUSTOMER_AUTH_EMAIL_ENABLED === "true"}
          />
        </section>
        <section id="orders" className="f-panel">
          <h2>{ar ? "طلباتي" : "My orders"}</h2>
          {ordersError ? (
            <p role="alert">
              {ar ? "تعذّر تحميل الطلبات." : "Orders could not be loaded."}
            </p>
          ) : result.orders.length ? (
            <>
              <div
                className="f-table-scroll"
                role="region"
                aria-label={ar ? "سجل الطلبات" : "Order history"}
                tabIndex={0}
              >
                <table className="f-order-table f-account-orders">
                  <thead>
                    <tr>
                      {(ar
                        ? [
                            "الطلب",
                            "التاريخ",
                            "الحالة",
                            "الدفع",
                            "التجهيز",
                            "الإجمالي",
                          ]
                        : [
                            "Order",
                            "Date",
                            "Status",
                            "Payment",
                            "Fulfillment",
                            "Total",
                          ]
                      ).map((t) => (
                        <th key={t}>{t}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.orders.map((order) => (
                      <tr key={order.id}>
                        <td>
                          <a href={`/${locale}/account/orders/${order.id}`}>
                            #{order.display_id}
                          </a>
                        </td>
                        <td>
                          {new Intl.DateTimeFormat(locale, {
                            dateStyle: "medium",
                            timeZone: "UTC",
                          }).format(new Date(order.created_at))}
                        </td>
                        <td>{statusLabel(order.status, ar)}</td>
                        <td>{statusLabel(order.payment_status, ar)}</td>
                        <td>{statusLabel(order.fulfillment_status, ar)}</td>
                        <td>
                          {money(order.total, order.currency_code, locale)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p>{ar ? "لا توجد طلبات لعرضها." : "No orders to display."}</p>
          )}
          {!ordersError && result.count > 10 && (
            <nav
              className="f-account-pages"
              aria-label={ar ? "صفحات الطلبات" : "Order pages"}
            >
              {currentPage > 1 && (
                <a href={`/${locale}/account?p=${currentPage - 1}#orders`}>
                  {ar ? "السابق" : "Previous"}
                </a>
              )}
              {currentPage * 10 < result.count && (
                <a href={`/${locale}/account?p=${currentPage + 1}#orders`}>
                  {ar ? "التالي" : "Next"}
                </a>
              )}
            </nav>
          )}
        </section>
      </div>
      <section id="addresses" className="f-account-addresses">
        <h2>{ar ? "العناوين المحفوظة" : "Saved addresses"}</h2>
        {addressError ? (
          <p role="alert">
            {ar ? "تعذّر تحميل العناوين." : "Addresses could not be loaded."}
          </p>
        ) : (
          <>
            <div className="f-saved-address-grid">
              {addresses.map((address) => (
                <article key={address.id} className="f-panel f-saved-address">
                  <h3>{address.address_name || (ar ? "عنوان" : "Address")}</h3>
                  <address>
                    {address.first_name} {address.last_name}
                    <br />
                    {address.address_1}
                    {address.address_2 && (
                      <>
                        <br />
                        {address.address_2}
                      </>
                    )}
                    <br />
                    {address.city} · <bdi>{address.postal_code}</bdi>
                    <br />
                    {address.country_code === "sa"
                      ? ar
                        ? "السعودية"
                        : "Saudi Arabia"
                      : address.country_code.toUpperCase()}
                  </address>
                  <details>
                    <summary>{ar ? "تعديل العنوان" : "Edit address"}</summary>
                    {countries.some((c) => c.iso_2 === address.country_code) ? (
                      <AddressForm
                        address={address}
                        locale={locale}
                        countries={countries}
                      />
                    ) : (
                      <p>
                        {ar
                          ? "الدولة غير متاحة في السوق الحالي أو تعذّر تحميل الدول. يمكنك إزالة العنوان."
                          : "This country is outside the current market, or countries could not be loaded. You can still remove the address."}
                      </p>
                    )}
                  </details>
                  <details>
                    <summary>{ar ? "إزالة العنوان" : "Remove address"}</summary>
                    <p>
                      {ar
                        ? "هل تريد حذف هذا العنوان المحفوظ؟"
                        : "Remove this saved address?"}
                    </p>
                    <form action={manageCustomerAddress}>
                      <LocaleField locale={locale} />
                      <input type="hidden" name="operation" value="delete" />
                      <input type="hidden" name="address" value={address.id} />
                      <Submit className="f-btn f-outline-dark">
                        {ar ? "تأكيد الإزالة" : "Confirm removal"}
                      </Submit>
                    </form>
                  </details>
                </article>
              ))}
            </div>
            {!addresses.length && (
              <p>
                {ar ? "لا توجد عناوين محفوظة بعد." : "No saved addresses yet."}
              </p>
            )}
            {countriesError || !countries.length ? (
              <p role="alert">
                {ar
                  ? "تعذّر تحميل الدول. لا يمكن إضافة عناوين الآن؛ أعد المحاولة لاحقاً."
                  : "Address countries are unavailable. Adding addresses is paused; retry later."}
              </p>
            ) : (
              <details className="f-panel f-add-address">
                <summary>
                  {ar ? "إضافة عنوان جديد" : "Add a new address"}
                </summary>
                <AddressForm locale={locale} countries={countries} />
              </details>
            )}
          </>
        )}
      </section>
    </>
  );
}

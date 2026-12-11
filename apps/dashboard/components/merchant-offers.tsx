import { MerchantShell } from "./merchant-shell";
import { MerchantSubmit } from "./merchant-submit";
import { admin, requireMerchant } from "../lib/medusa-admin";
import { simpleOffer, type Offer } from "../lib/promotion-validation";
import { saveOffer } from "../lib/promotion-actions";
export async function MerchantOffers({
  locale,
  query,
}: {
  locale: "ar" | "en";
  query: Record<string, string | undefined>;
}) {
  await requireMerchant(locale);
  const ar = locale === "ar";
  const raw = Number(query.p || 1);
  const page = Number.isSafeInteger(raw) && raw > 0 ? Math.min(raw, 10000) : 1;
  const { promotions, count } = await admin<{
    promotions: Offer[];
    count: number;
  }>(`/promotions?limit=20&offset=${(page - 1) * 20}`);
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
  const confirm = (
    <label className="m-check">
      <input name="confirm" type="checkbox" value="yes" required />
      {ar ? "أؤكّد هذا التغيير" : "I confirm this change"}
    </label>
  );
  const labels = {
    draft: ar ? "مسودة" : "Draft",
    active: ar ? "نشط" : "Active",
    inactive: ar ? "غير نشط" : "Inactive",
  };
  return (
    <MerchantShell locale={locale} active="discounts">
      <header className="m-page-heading">
        <p className="m-eyebrow">Medusa</p>
        <h1>{ar ? "الخصومات والعروض" : "Discounts & offers"}</h1>
      </header>
      {query.error && (
        <p className="m-notice" role="alert">
          {ar
            ? "تعذّر حفظ العرض. أعد التحميل وتحقّق من الرمز الفريد والنسبة والتأكيد. عطّل العرض قبل تعديله."
            : "Offer could not be saved. Reload and check the unique code, percentage and confirmation. Deactivate an offer before editing."}
        </p>
      )}
      {query.saved && (
        <p className="m-notice" role="status">
          {ar ? "حُفظ العرض في Medusa." : "Offer saved in Medusa."}
        </p>
      )}
      <section className="m-panel">
        <h2>{ar ? "نطاق هذه الأدوات" : "Supported offers"}</h2>
        <p>
          {ar
            ? "عروض نسبة مئوية على الطلب بالكامل، برمز أو تلقائية. لا مواعيد أو حدود استخدام أو حد أدنى للشراء أو استهداف منتجات هنا بعد. العروض التلقائية قد تتراكم مع عروض أخرى وفق محرك Medusa. راجع السلة قبل التفعيل للعملاء."
            : "Order-wide percentage offers, code-based or automatic. Scheduling, usage limits, minimum spend and product targeting are not available here yet. Automatic offers can combine with other offers according to Medusa. Review cart behavior before activating for customers."}
        </p>
      </section>
      <section className="m-panel">
        <h2>{ar ? "إنشاء عرض كمسودة" : "Create a draft offer"}</h2>
        <form action={saveOffer} className="m-action-form" id="offer-create">
          {fields()}
          <input name="operation" value="create" type="hidden" />
          <div className="m-form-grid">
            <label>
              {ar ? "الرمز / المعرّف" : "Code / identifier"}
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
              {ar ? "النسبة المئوية" : "Percentage"}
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
              {ar ? "نوع التطبيق" : "Application"}
              <select name="mode">
                <option value="code">
                  {ar ? "رمز يدخله العميل" : "Customer enters a code"}
                </option>
                <option value="automatic">
                  {ar ? "تلقائي دون رمز" : "Automatic, no code entry"}
                </option>
              </select>
            </label>
          </div>
          <p className="m-help">
            {ar
              ? "يُحوّل الرمز إلى أحرف كبيرة. المعرّف مطلوب أيضًا للعروض التلقائية. المسودة لا تخصم حتى التفعيل."
              : "Codes are normalized to uppercase. Automatic offers also require an identifier. Drafts do not discount until activated."}
          </p>
          {confirm}
          <MerchantSubmit>{ar ? "إنشاء مسودة" : "Create draft"}</MerchantSubmit>
        </form>
      </section>
      <section className="m-panel">
        <h2>
          {ar ? "العروض الحالية" : "Existing offers"} ({count})
        </h2>
        <div className="m-variant-list">
          {promotions.map((p) => (
            <details className="m-variant" key={p.id} data-offer={p.id}>
              <summary>
                <bdi>{p.code}</bdi> ·{" "}
                {labels[p.status as keyof typeof labels] || p.status} ·{" "}
                {p.is_automatic
                  ? ar
                    ? "تلقائي"
                    : "Automatic"
                  : ar
                    ? "رمز"
                    : "Code"}
              </summary>
              <p>
                {ar ? "القيمة" : "Value"}: {p.application_method?.value}{" "}
                {p.application_method?.type === "percentage"
                  ? "%"
                  : p.application_method?.currency_code}{" "}
                · {ar ? "الاستخدامات" : "Uses"}: {p.used || 0}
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
                      {ar ? "الرمز / المعرّف" : "Code / identifier"}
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
                      {ar ? "النسبة المئوية" : "Percentage"}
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
                    {p.status !== "active" ? (
                      <>
                        {confirm}
                        <MerchantSubmit>
                          {ar ? "حفظ العرض" : "Save offer"}
                        </MerchantSubmit>
                      </>
                    ) : (
                      <p className="m-help">
                        {ar
                          ? "عطّل العرض قبل تعديل الرمز أو النسبة."
                          : "Deactivate before editing the code or percentage."}
                      </p>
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
                      {ar
                        ? "اكتب الرمز لتأكيد تغيير الحالة"
                        : "Type the code to confirm the status change"}{" "}
                      <bdi>{p.code}</bdi>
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
                        ? ar
                          ? "تعطيل العرض"
                          : "Deactivate offer"
                        : ar
                          ? "تفعيل العرض"
                          : "Activate offer"}
                    </MerchantSubmit>
                  </form>
                </>
              ) : (
                <p>
                  {ar
                    ? "هذا العرض متقدّم أو مشروط. العرض للقراءة فقط للحفاظ على قواعده الحالية."
                    : "This offer uses advanced or conditional settings. Read-only here to preserve its existing rules."}
                </p>
              )}
            </details>
          ))}
        </div>
        {!promotions.length && (
          <p>{ar ? "لا توجد عروض بعد." : "No offers yet."}</p>
        )}
        <nav
          className="m-pagination"
          aria-label={ar ? "صفحات العروض" : "Offer pages"}
        >
          {page > 1 && (
            <a href={`?p=${page - 1}`}>{ar ? "السابق" : "Previous"}</a>
          )}
          <span>{page}</span>
          {page * 20 < count && (
            <a href={`?p=${page + 1}`}>{ar ? "التالي" : "Next"}</a>
          )}
        </nav>
      </section>
    </MerchantShell>
  );
}

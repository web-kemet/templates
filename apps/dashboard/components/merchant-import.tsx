import Link from "next/link";
import { uploadProducts, importCommand } from "../lib/import-actions";
import { MerchantSubmit } from "./merchant-submit";
export type ImportJob = {
  id: string;
  state: string;
  preview_hash: string;
  created_at: string;
  expires_at: string;
  setup: { location_name?: string; currencies?: string[] };
  product_count: number;
  rows: (Record<string, unknown> & {
    line: number;
    handle: string;
    sku: string;
    errors: string[];
  })[];
  items: {
    handle: string;
    state: string;
    product_id?: string;
    code?: string;
  }[];
};
export function MerchantImport({
  locale,
  job,
  jobs,
  error,
  unavailable = false,
}: {
  locale: "en" | "ar";
  job?: ImportJob;
  jobs: { id: string; state: string; created_at: string }[];
  error?: string;
  unavailable?: boolean;
}) {
  const ar = locale === "ar",
    t = (en: string, a: string) => (ar ? a : en);
  const issue = (code: string) => {
    const labels: Record<string, [string, string]> = {
      unsafe_text: [
        "Use plain text without control characters or formula prefixes",
        "استخدم نصاً بسيطاً دون محارف تحكم أو بادئات صيغ",
      ],
      invalid_handle: [
        "Use a lowercase handle with letters, numbers and hyphens (max 100)",
        "استخدم handle بأحرف لاتينية صغيرة وأرقام وواصلات (١٠٠ كحد أقصى)",
      ],
      titles_required_max_200: [
        "Provide a Turkish title OR both English and Arabic titles (max 200 each)",
        "أدخل عنواناً تركياً أو عنوانين بالإنجليزية والعربية (٢٠٠ محرف لكل منها)",
      ],
      description_max_4000: [
        "Description exceeds 4,000 characters",
        "الوصف يتجاوز ٤٠٠٠ محرف",
      ],
      option_required_max_80_100: [
        "Provide option name/value (max 80/100 characters)",
        "أدخل اسم الخيار وقيمته (٨٠ / ١٠٠ محرف كحد أقصى)",
      ],
      invalid_sku: [
        "SKU: English/Turkish letters, numbers, underscores or hyphens (max 100)",
        "SKU: أحرف إنجليزية أو تركية وأرقام وشرطات (١٠٠ كحد أقصى)",
      ],
      invalid_price_currency: [
        "Use a supported currency and decimal price from 0 to 1,000,000 with valid currency precision",
        "استخدم عملة مدعومة وسعراً عشرياً من ٠ إلى ١٠٠٠٠٠٠ بدقة العملة الصحيحة",
      ],
      invalid_stock_0_to_1000000: [
        "Initial stock must be a whole number from 0 to 1,000,000",
        "المخزون الأولي عدد صحيح من ٠ إلى ١٠٠٠٠٠٠",
      ],
      invalid_collection_id: ["Invalid collection ID", "معرّف مجموعة غير صالح"],
      invalid_category_ids: [
        "Use up to 10 distinct category IDs separated by |",
        "استخدم حتى ١٠ معرّفات تصنيف مختلفة تفصلها |",
      ],
      duplicate_sku: ["Duplicate SKU in this file", "SKU مكرر في الملف"],
      inconsistent_product_fields: [
        "Repeat the same product-level fields for every variant",
        "كرّر بيانات المنتج نفسها لكل متغير",
      ],
      duplicate_option_value: [
        "Option value is repeated for this product",
        "قيمة الخيار مكررة لهذا المنتج",
      ],
      max_20_variants_per_product: [
        "Maximum 20 variants per product",
        "الحد ٢٠ متغيراً للمنتج",
      ],
      handle_already_exists: [
        "Handle already exists; existing products cannot be updated here",
        "handle موجود؛ لا يمكن تحديث منتجات موجودة هنا",
      ],
      sku_already_exists: [
        "SKU already exists in the catalog/inventory",
        "SKU موجود في الكتالوج أو المخزون",
      ],
      currency_not_enabled: [
        "Enable this currency in store settings first",
        "فعّل هذه العملة في إعدادات المتجر أولاً",
      ],
      collection_not_found: [
        "Collection ID not found",
        "معرّف المجموعة غير موجود",
      ],
      category_not_found: ["Category ID not found", "معرّف التصنيف غير موجود"],
    };
    const label = labels[code];
    return label ? t(...label) + ` (${code})` : code;
  };
  const state = (s: string) =>
    ({
      preview: t("Ready for confirmation", "جاهز للتأكيد"),
      invalid: t("Invalid — not imported", "غير صالح — لم يُستورد"),
      queued: t("Queued", "في قائمة الانتظار"),
      running: t(
        "Processing / in-flight result may be uncertain",
        "قيد المعالجة / قد تكون النتيجة غير مؤكدة",
      ),
      complete: t("Complete — drafts only", "مكتمل — مسودات فقط"),
      review: t(
        "Partial or uncertain — review required; do not blindly retry",
        "جزئي أو غير مؤكد — يلزم المراجعة؛ لا تُعد المحاولة دون فحص",
      ),
      canceled: t(
        "Stopped — an in-flight item may still finish",
        "أُوقف — قد يكتمل عنصر قيد التنفيذ",
      ),
      expired: t("Preview expired", "انتهت صلاحية المعاينة"),
      pending: t("Pending", "قيد الانتظار"),
      created: t(
        "Draft and initial stock created",
        "أُنشئت المسودة والمخزون الأولي",
      ),
      rejected: t("Not started / rejected", "لم يبدأ / مرفوض"),
    })[s] || s;
  return (
    <>
      <div className="m-page-heading">
        <h1>{t("Bulk product upload", "رفع المنتجات بالجملة")}</h1>
        <Link href={`/${locale}/products`}>
          {t("Back to products", "العودة للمنتجات")}
        </Link>
      </div>
      <section className="m-panel m-content">
        <h2>
          {t("1. Download and fill the template", "١. تنزيل النموذج وتعبئته")}
        </h2>
        <p>
          <a href="/api/merchant/product-imports/download?reference=1">
            {t(
              "Download enabled currencies, shipping point and category/collection reference IDs (CSV; first 250 each)",
              "تنزيل العملات المفعلة ونقطة الشحن ومعرّفات التصنيفات والمجموعات (CSV؛ أول ٢٥٠ لكل نوع)",
            )}
          </a>
        </p>
        <p>
          {t(
            "Create-only: existing handles/SKUs are rejected. Every new product stays a draft with tracked stock and no backorders. Nothing is published or overwritten. One row per variant, grouped by handle; repeat identical product fields. One price/currency per variant. Up to 200 rows, 50 products, 20 variants/product and 256 KiB.",
            "إنشاء فقط: تُرفض معرّفات المنتجات ووحدات SKU الموجودة. تبقى المنتجات مسودات مع تتبع المخزون ودون طلب مؤجل. لا نشر ولا استبدال. صف لكل متغير، مجمّع حسب handle مع تكرار بيانات المنتج نفسها. سعر وعملة واحدة لكل متغير. الحد ٢٠٠ صف و٥٠ منتجاً و٢٠ متغيراً للمنتج و٢٥٦ كيلوبايت.",
          )}
        </p>
        <p>
          <a href="/api/merchant/product-imports/download?template=xlsx">
            {t("Download XLSX template", "تنزيل نموذج XLSX")}
          </a>
          {" · "}
          <a href="/api/merchant/product-imports/download?template=csv">
            {t("Download UTF-8 CSV template", "تنزيل نموذج CSV بترميز UTF-8")}
          </a>
        </p>
        <p>
          {t(
            "Use recognized English/Turkish headers in any order and one worksheet with any name. Turkish-only titles/descriptions stay Turkish; they are not automatically translated into English or Arabic. Use enabled lowercase currency codes and decimal prices (not minor units). Stock is an absolute INITIAL quantity at the store's single linked shipping point, never an adjustment to existing stock. Use existing category IDs separated by | and an optional collection ID; leave both blank if unused.",
            "استخدم عناوين أعمدة إنجليزية أو تركية معروفة بأي ترتيب وورقة واحدة بأي اسم. تبقى النصوص التركية تركية ولا تُترجم تلقائياً إلى الإنجليزية أو العربية. استخدم رموز العملات المفعّلة بأحرف صغيرة والأسعار العشرية. كمية المخزون أولية مطلقة في نقطة الشحن الوحيدة وليست تعديلاً لمخزون موجود. استخدم معرّفات تصنيفات موجودة تفصلها | ومعرّف مجموعة اختياري، أو اتركهما فارغين.",
          )}
        </p>
        <p>
          {t(
            "Plain values only: no formulas, macros, hyperlinks, embedded media, external workbook links or remote image downloads. CSV uses commas or semicolons and UTF-8; quote fields containing commas/newlines. Maximum 10 uploads per day, including rejected files. Previews expire in 24 hours.",
            "قيم بسيطة فقط: دون صيغ أو ماكرو أو روابط أو وسائط مضمنة أو مصنفات خارجية أو تنزيل صور. CSV بفواصل وترميز UTF-8؛ ضع الحقول التي تتضمن فاصلة أو سطراً جديداً بين علامتي اقتباس. الحد ١٠ عمليات رفع يومياً بما فيها المرفوضة. تنتهي المعاينة بعد ٢٤ ساعة.",
          )}
        </p>
      </section>
      <section className="m-panel m-content">
        <h2>{t("Turkish item lists", "قوائم المنتجات التركية")}</h2>
        <p>
          <a href="/api/merchant/product-imports/download?template=tr-xlsx">
            Türkçe XLSX şablonu
          </a>
          {" · "}
          <a href="/api/merchant/product-imports/download?template=tr-csv">
            Türkçe CSV şablonu
          </a>
        </p>
        <p>
          {t(
            "Recognized headers include Ürün Adı, Açıklama, Stok Kodu / Ürün Kodu, Para Birimi, Fiyat and Stok Miktarı / Adet. Column order and the single worksheet's name may vary. Unknown or duplicate/ambiguous columns are rejected, not guessed. Prices may use 7,50 or 1.234,50; CSV with decimal commas should use semicolons or quoted values. Ambiguous text prices such as 1.234 are rejected—use 1234 or 1234,00. Currency is required: TL/₺ explicitly means TRY, which must be enabled; Turkish text does not select a currency.",
            "من العناوين المعروفة: Ürün Adı وAçıklama وStok Kodu / Ürün Kodu وPara Birimi وFiyat وStok Miktarı / Adet. يمكن تغيير ترتيب الأعمدة واسم الورقة الوحيدة. تُرفض الأعمدة المجهولة أو المتكررة دون تخمين. تُقبل أسعار مثل 7,50 أو 1.234,50؛ استخدم فاصلة منقوطة أو اقتباسات في CSV. تُرفض القيمة النصية الملتبسة 1.234؛ استخدم 1234 أو 1234,00. العملة مطلوبة: TL/₺ تعني TRY ويجب تفعيلها؛ لا تختار اللغة العملة تلقائياً.",
          )}
        </p>
        <p>
          {t(
            "If no handle is supplied, a stable technical handle is derived from the SKU and shown in preview; titles are never used to merge products. If option columns are absent, one Seçenek / Standart variant is created. To group variants, provide the same handle plus distinct option values. Turkish SKU letters are preserved. Turkish text is stored in title_tr/description_tr; English/Arabic translations remain blank until you supply them. Review the source text and supply storefront translations in the product editor before using the dashboard Publish action. This does not add a Turkish storefront or dashboard locale.",
            "عند غياب handle يُشتق معرّف تقني ثابت من SKU ويظهر في المعاينة؛ لا تُدمج المنتجات حسب العنوان. عند غياب الخيارات يُنشأ متغير Seçenek / Standart واحد. لتجميع المتغيرات أدخل handle نفسه وقيماً مختلفة للخيار. تُحفظ أحرف SKU التركية والنصوص في title_tr/description_tr دون ملء الترجمات تلقائياً. راجع النص وأضف ترجمات المتجر في محرر المنتج قبل النشر من لوحة التحكم. لا يضيف ذلك واجهة متجر أو لوحة باللغة التركية.",
          )}
        </p>
      </section>
      {(error || unavailable) && (
        <p className="m-notice" role="alert">
          {t(
            "Could not complete the request. Check file limits, store currencies/shipping setup and row errors. A preview may have expired, the catalog may have changed, or another job may be active. Refresh before any follow-up; never automatically retry an uncertain import.",
            "تعذّر إكمال الطلب. راجع حدود الملف والعملات وإعداد الشحن وأخطاء الصفوف. قد تكون المعاينة منتهية أو تغير الكتالوج أو توجد مهمة نشطة. حدّث الصفحة قبل المتابعة؛ لا تُعد عملية غير مؤكدة تلقائياً.",
          )}
        </p>
      )}
      <section className="m-panel m-content">
        <h2>
          {t(
            "2. Upload for validation — no products created",
            "٢. الرفع للتحقق — دون إنشاء منتجات",
          )}
        </h2>
        <form action={uploadProducts}>
          <input type="hidden" name="locale" value={locale} />
          <label>
            {t("Spreadsheet (.xlsx or .csv)", "جدول البيانات (.xlsx أو .csv)")}
            <input type="file" name="file" accept=".xlsx,.csv" required />
          </label>
          <MerchantSubmit>
            {t("Validate and preview", "التحقق والمعاينة")}
          </MerchantSubmit>
        </form>
      </section>
      {job && (
        <section className="m-panel m-content">
          <h2>
            {t("3. Review preview and results", "٣. مراجعة المعاينة والنتائج")}
          </h2>
          <p>
            <bdi dir="ltr">{job.id}</bdi>
            {" — "}
            <strong>{state(job.state)}</strong>
          </p>
          <p>
            {t("Products / variant rows:", "المنتجات / صفوف المتغيرات:")}{" "}
            {job.product_count} / {job.rows.length}
            {" · "}
            {t("Shipping point:", "نقطة الشحن:")}{" "}
            {job.setup.location_name || "—"}
          </p>
          <p>
            {t("Preview expires (UTC):", "انتهاء المعاينة (UTC):")}{" "}
            <bdi dir="ltr">{new Date(job.expires_at).toISOString()}</bdi>
          </p>
          <p>
            {t(
              "Updates: 0 · Rows with errors:",
              "التحديثات: ٠ · الصفوف ذات الأخطاء:",
            )}{" "}
            {job.rows.filter((r) => r.errors.length).length}
            {" · "}
            {t("Drafts completed:", "المسودات المكتملة:")}{" "}
            {job.items.filter((i) => i.state === "created").length}
          </p>
          <p>
            <Link href={`/${locale}/products/import?id=${job.id}`}>
              {t("Refresh status", "تحديث الحالة")}
            </Link>
            {" · "}
            <a href={`/api/merchant/product-imports/download?id=${job.id}`}>
              {t(
                "Download validation / result CSV",
                "تنزيل نتائج التحقق / الاستيراد CSV",
              )}
            </a>
          </p>
          <div
            style={{ overflowX: "auto" }}
            tabIndex={0}
            role="region"
            aria-label={t("Preview rows", "صفوف المعاينة")}
          >
            <table>
              <caption>
                {t(
                  "Review every field; error codes are also included in the download.",
                  "راجع كل حقل؛ رموز الأخطاء مدرجة أيضاً في الملف القابل للتنزيل.",
                )}
              </caption>
              <thead>
                <tr>
                  {[
                    "line",
                    "handle",
                    "title_tr",
                    "description_tr",
                    "title_en",
                    "title_ar",
                    "description_en",
                    "description_ar",
                    "option_name",
                    "option_value",
                    "sku",
                    "currency_code",
                    "price",
                    "stock_quantity",
                    "category_ids",
                    "collection_id",
                    "errors",
                  ].map((k) => (
                    <th key={k} scope="col">
                      <bdi dir="ltr">{k}</bdi>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {job.rows.map((r) => (
                  <tr key={r.line}>
                    {[
                      "line",
                      "handle",
                      "title_tr",
                      "description_tr",
                      "title_en",
                      "title_ar",
                      "description_en",
                      "description_ar",
                      "option_name",
                      "option_value",
                      "sku",
                      "currency_code",
                      "price",
                      "stock_quantity",
                      "category_ids",
                      "collection_id",
                      "errors",
                    ].map((k) => (
                      <td
                        key={k}
                        style={{
                          maxWidth: 240,
                          minWidth: 100,
                          overflowWrap: "anywhere",
                          whiteSpace: "pre-wrap",
                        }}
                      >
                        {Array.isArray(r[k])
                          ? (r[k] as string[]).map(issue).join(" · ")
                          : String(r[k] ?? "")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {job.state === "preview" && (
            <form action={importCommand}>
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="id" value={job.id} />
              <input type="hidden" name="operation" value="confirm" />
              <input
                type="hidden"
                name="preview_hash"
                value={job.preview_hash}
              />
              <label>
                <input type="checkbox" name="confirm" required />
                {t(
                  "I reviewed all rows, prices and INITIAL stock at this shipping point. Create these new drafts only.",
                  "راجعت جميع الصفوف والأسعار والمخزون الأولي في نقطة الشحن. إنشاء هذه المسودات الجديدة فقط.",
                )}
              </label>
              <MerchantSubmit>
                {t(
                  "Confirm and queue import",
                  "تأكيد وإضافة الاستيراد لقائمة الانتظار",
                )}
              </MerchantSubmit>
            </form>
          )}
          {["preview", "invalid", "queued", "running"].includes(job.state) && (
            <form action={importCommand}>
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="id" value={job.id} />
              <input type="hidden" name="operation" value="cancel" />
              <p>
                {t(
                  "Stop skips unstarted products. It does not delete created drafts or roll back an in-flight operation.",
                  "الإيقاف يتجاوز المنتجات التي لم تبدأ. لا يحذف مسودات أُنشئت ولا يتراجع عن عملية قيد التنفيذ.",
                )}
              </p>
              <MerchantSubmit>
                {t("Stop unstarted items", "إيقاف العناصر التي لم تبدأ")}
              </MerchantSubmit>
            </form>
          )}
          <ul>
            {job.items.map((i) => (
              <li key={i.handle}>
                <bdi>{i.handle}</bdi>
                {" — "}
                {state(i.state)}
                {i.code && (
                  <>
                    {" "}
                    · <bdi dir="ltr">{i.code}</bdi>
                  </>
                )}
                {i.product_id && (
                  <>
                    {" "}
                    ·{" "}
                    <Link href={`/${locale}/products/${i.product_id}`}>
                      {t("Review draft", "مراجعة المسودة")}
                    </Link>
                  </>
                )}
              </li>
            ))}
          </ul>
          <p>
            {t(
              "The worker handles up to five products per minute. Products are independent, not one atomic workbook transaction. If a product is partial/uncertain or remains in-flight after a restart, inspect its native records before any new upload. Created drafts must be reviewed and published separately.",
              "يعالج العامل حتى خمسة منتجات في الدقيقة. المنتجات مستقلة وليست معاملة ذرية للمصنف كله. إن كان منتج جزئياً أو غير مؤكد أو بقي قيد التنفيذ بعد إعادة التشغيل، افحص سجلاته قبل أي رفع جديد. تُراجع المسودات وتُنشر بشكل منفصل.",
            )}
          </p>
        </section>
      )}
      <section className="m-panel m-content">
        <h2>{t("Recent uploads", "عمليات الرفع الأخيرة")}</h2>
        <ul>
          {jobs.map((j) => (
            <li key={j.id}>
              <Link href={`/${locale}/products/import?id=${j.id}`}>
                <bdi dir="ltr">{j.id}</bdi>
              </Link>
              {" — "}
              {state(j.state)}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

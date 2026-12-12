import { MerchantSubmit } from "./merchant-submit";
import { admin, requireMerchant } from "../lib/medusa-admin";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
type Setup = {
  revision: string;
  profile_id: string | null;
  currency: string | null;
  profiles: { id: string; name: string }[];
  checks: { code: string; pass: boolean }[];
  variant_checks: {
    id: string;
    title: string;
    base_price: boolean;
    stock_available: boolean;
    inventory_mode: string;
    available_quantity: number | null;
  }[];
};
async function assign(form: FormData) {
  "use server";
  const locale = form.get("locale") === "ar" ? "ar" : "en";
  await requireMerchant(locale);
  const id = String(form.get("id"));
  if (!/^prod_[a-zA-Z0-9]+$/.test(id)) throw new Error("Invalid product");
  let success = false;
  try {
    await admin(`/products/${id}/commerce-setup`, {
      profile_id: form.get("profile_id"),
      _revision: form.get("_revision"),
      confirm: form.get("confirm") === "on",
    });
    success = true;
  } catch {}
  revalidatePath(`/${locale}/products/${id}`);
  redirect(`/${locale}/products/${id}?setup=${success ? "saved" : "error"}`);
}
export async function ProductCommerceSetup({
  id,
  locale,
  notice,
}: {
  id: string;
  locale: string;
  notice?: string;
}) {
  const ar = locale === "ar";
  let data: Setup;
  try {
    data = await admin<Setup>(`/products/${id}/commerce-setup`);
  } catch {
    return (
      <section className="m-panel m-shipping">
        <p role="alert">
          {ar
            ? "تعذّر فحص إعداد المنتج. أعد تحميل الصفحة."
            : "Product setup check unavailable. Reload to retry."}
        </p>
      </section>
    );
  }
  const labels: Record<string, string[]> = {
    market: ["Default market configured", "السوق الافتراضي معدّ"],
    published: ["Published", "منشور"],
    content: ["Title and description", "العنوان والوصف"],
    image: ["Product image", "صورة المنتج"],
    channel: ["Default sales channel", "قناة البيع الافتراضية"],
    variants: ["Variants exist", "خيارات المنتج"],
    purchasable_variant: [
      "A variant has a base price and available stock",
      "خيار بسعر أساسي ومخزون متاح",
    ],
    shipping_profile: ["Shipping profile assigned", "ملف الشحن معيّن"],
    delivery_options: [
      "Shipping option configured (address not checked)",
      "خيار شحن معدّ (لم يُفحص العنوان)",
    ],
  };
  return (
    <section className="m-panel m-shipping">
      <h2>{ar ? "إعداد البيع والشحن" : "Sales & shipping setup"}</h2>
      <p className="m-help">
        {ar
          ? "فحص إرشادي فقط. الأهلية الفعلية تعتمد على العملة والضرائب والعنوان والسلة. المخزون غير المتتبّع والطلب المسبق لا يثبتان وجود مخزون فعلي."
          : "Advisory only. Actual eligibility depends on currency, taxes, address and cart. Untracked inventory and backorders do not confirm physical stock."}
      </p>
      {notice && (
        <p role="status">
          {notice === "saved"
            ? ar
              ? "تم حفظ ملف الشحن."
              : "Shipping profile saved."
            : ar
              ? "تعذّر الحفظ. أعد التحميل وحاول مجدداً."
              : "Could not save. Reload and try again."}
        </p>
      )}
      <ul>
        {data.checks.map((c) => (
          <li key={c.code}>
            {c.pass ? (ar ? "مكتمل" : "Pass") : ar ? "يحتاج مراجعة" : "Review"}{" "}
            — {labels[c.code]?.[ar ? 1 : 0] || c.code}
          </li>
        ))}
      </ul>
      <p>
        {ar ? "العملة الافتراضية:" : "Default currency:"}{" "}
        {data.currency?.toUpperCase() || "—"}
      </p>
      <ul>
        {data.variant_checks.map((v) => (
          <li key={v.id}>
            {v.title}: {ar ? "السعر" : "Price"} {v.base_price ? "✓" : "—"} ·{" "}
            {ar
              ? {
                  tracked: "متتبّع",
                  untracked: "غير متتبّع",
                  backorder: "طلب مسبق",
                }[v.inventory_mode] || v.inventory_mode
              : v.inventory_mode}{" "}
            · {v.available_quantity ?? "—"}
          </li>
        ))}
      </ul>
      <form action={assign}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="_revision" value={data.revision} />
        <label>
          {ar ? "ملف الشحن" : "Shipping profile"}
          <select
            name="profile_id"
            defaultValue={data.profile_id || ""}
            required
          >
            <option value="" disabled>
              {ar ? "اختر ملفاً" : "Choose a profile"}
            </option>
            {data.profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="m-check">
          <input type="checkbox" name="confirm" required />
          {ar
            ? "أؤكد تغيير ملف شحن هذا المنتج فقط."
            : "I confirm changing the shipping profile of this product only."}
        </label>
        <MerchantSubmit>
          {ar ? "حفظ ملف الشحن" : "Save shipping profile"}
        </MerchantSubmit>
      </form>
    </section>
  );
}

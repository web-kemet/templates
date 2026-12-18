import { merchantLocale } from "@bubbles/locale/merchant";
import { message } from "@bubbles/locale/merchant-messages";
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
  const locale = merchantLocale(form.get("locale"));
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
        <p role="alert">{message(locale, "m0555")}</p>
      </section>
    );
  }
  const labels: Record<string, string[]> = {
    market: [
      message("en", "m0902"),
      message("ar", "m0902"),
      message("tr", "m0902"),
    ],
    published: [
      message("en", "m0013"),
      message("ar", "m0013"),
      message("tr", "m0013"),
    ],
    content: [
      message("en", "m0903"),
      message("ar", "m0903"),
      message("tr", "m0903"),
    ],
    image: [
      message("en", "m0904"),
      message("ar", "m0904"),
      message("tr", "m0904"),
    ],
    channel: [
      message("en", "m0905"),
      message("ar", "m0905"),
      message("tr", "m0905"),
    ],
    variants: [
      message("en", "m0906"),
      message("ar", "m0906"),
      message("tr", "m0906"),
    ],
    purchasable_variant: [
      message("en", "m0907"),
      message("ar", "m0907"),
      message("tr", "m0907"),
    ],
    shipping_profile: [
      message("en", "m0908"),
      message("ar", "m0908"),
      message("tr", "m0908"),
    ],
    delivery_options: [
      message("en", "m0909"),
      message("ar", "m0909"),
      message("tr", "m0909"),
    ],
  };
  return (
    <section className="m-panel m-shipping">
      <h2>{message(locale, "m0556")}</h2>
      <p className="m-help">{message(locale, "m0557")}</p>
      {notice && (
        <p role="status">
          {notice === "saved"
            ? message(locale, "m0558")
            : message(locale, "m0559")}
        </p>
      )}
      <ul>
        {data.checks.map((c) => (
          <li key={c.code}>
            {c.pass ? message(locale, "m0560") : message(locale, "m0561")} —{" "}
            {labels[c.code]?.[locale === "tr" ? 2 : ar ? 1 : 0] || c.code}
          </li>
        ))}
      </ul>
      <p>
        {message(locale, "m0562")} {data.currency?.toUpperCase() || "—"}
      </p>
      <ul>
        {data.variant_checks.map((v) => (
          <li key={v.id}>
            {v.title}: {message(locale, "m0466")} {v.base_price ? "✓" : "—"} ·{" "}
            {{
              tracked: message(locale, "tracked"),
              untracked: message(locale, "untracked"),
              backorder: message(locale, "backorder"),
            }[v.inventory_mode] || v.inventory_mode}{" "}
            · {v.available_quantity ?? "—"}
          </li>
        ))}
      </ul>
      <form action={assign}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="_revision" value={data.revision} />
        <label>
          {message(locale, "m0445")}
          <select
            name="profile_id"
            defaultValue={data.profile_id || ""}
            required
          >
            <option value="" disabled>
              {message(locale, "m0563")}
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
          {message(locale, "m0564")}
        </label>
        <MerchantSubmit>{message(locale, "m0565")}</MerchantSubmit>
      </form>
    </section>
  );
}

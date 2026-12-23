"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { merchantCookieOptions } from "./merchant-cookie";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  admin,
  defaultCurrency,
  getProduct,
  requireMerchant,
  type AdminProduct,
} from "./medusa-admin";
import {
  productInput,
  initialPrice,
  needsStorefrontTranslations,
  skuInput,
} from "./merchant-validation";
function localeOf(form: FormData) {
  return merchantLocale(form.get("locale"));
}
export async function merchantLogout(form: FormData) {
  const locale = localeOf(form);
  (await cookies()).set("bubbles-merchant", "", {
    ...(await merchantCookieOptions()),
    maxAge: 0,
  });
  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/login?signedout=1`);
}
export async function createProduct(form: FormData) {
  const locale = localeOf(form);
  await requireMerchant(locale);
  let id = "";
  try {
    const currency = await defaultCurrency(form);
    const data = productInput(form),
      price = initialPrice(form, currency);
    const sku = skuInput(form);
    const [{ stores }, { shipping_profiles }] = await Promise.all([
      admin<{ stores: { default_sales_channel_id?: string }[] }>("/stores"),
      admin<{ shipping_profiles: { id: string; type: string }[] }>(
        "/shipping-profiles?limit=100",
      ),
    ]);
    const channel = stores[0]?.default_sales_channel_id,
      profile = shipping_profiles.find((p) => p.type === "default");
    if (!channel || !profile) throw new Error("Store setup incomplete");
    let imageUrl: string | undefined;
    const image = form.get("image");
    if (image instanceof File && image.size) {
      if (image.size > 5 * 1024 * 1024) throw new Error("Image exceeds 5 MB");
      const { files } = await admin<{ files: { url: string }[] }>(
        "/product-media",
        {
          content: Buffer.from(await image.arrayBuffer()).toString("base64"),
        },
      );
      imageUrl = files[0]?.url;
      if (!imageUrl || !/^https?:\/\//.test(imageUrl))
        throw new Error("Upload failed");
    }
    const { product } = await admin<{ product: AdminProduct }>("/products", {
      ...(imageUrl ? { thumbnail: imageUrl, images: [{ url: imageUrl }] } : {}),
      ...data,
      status: "draft",
      shipping_profile_id: profile.id,
      sales_channels: [{ id: channel }],
      options: [{ title: "Size / الحجم", values: ["Default"] }],
      variants: [
        {
          title: "Default",
          sku,
          manage_inventory: true,
          allow_backorder: false,
          options: { "Size / الحجم": "Default" },
          prices: [{ currency_code: currency, amount: price }],
        },
      ],
    });
    id = product.id;
  } catch {}
  revalidatePath(`/${locale}`, "layout");
  redirect(
    id
      ? `/${locale}/products/${id}?saved=created`
      : `/${locale}/products/new?error=create`,
  );
}
export async function updateProduct(form: FormData) {
  const locale = localeOf(form);
  await requireMerchant(locale);
  const id = String(form.get("product") || "");
  let failed = false;
  try {
    const previous = await getProduct(id),
      data = productInput(form);
    await admin(`/products/${previous.id}`, {
      ...data,
      metadata: { ...previous.metadata, ...data.metadata },
    });
  } catch {
    failed = true;
  }
  revalidatePath(`/${locale}`, "layout");
  redirect(
    `/${locale}/products${/^prod_[a-zA-Z0-9]+$/.test(id) ? `/${id}` : ""}?${failed ? "error=update" : "saved=updated"}`,
  );
}
export async function productStatus(form: FormData) {
  const locale = localeOf(form);
  await requireMerchant(locale);
  const id = String(form.get("product") || "");
  let failed = false;
  try {
    const previous = await getProduct(id);
    const status = String(form.get("status"));
    if (
      !["draft", "published"].includes(status) ||
      form.get("confirm") !== "yes"
    )
      throw new Error("Confirm change");
    if (
      status === "published" &&
      needsStorefrontTranslations(previous.metadata)
    )
      throw Error("Storefront translations required");
    await admin(`/products/${previous.id}`, { status });
  } catch {
    failed = true;
  }
  revalidatePath(`/${locale}`, "layout");
  redirect(
    `/${locale}/products${/^prod_[a-zA-Z0-9]+$/.test(id) ? `/${id}` : ""}?${failed ? "error=status" : "saved=status"}`,
  );
}
export async function deleteProduct(form: FormData) {
  const locale = localeOf(form);
  await requireMerchant(locale);
  const id = String(form.get("product") || "");
  let failed = false;
  try {
    const previous = await getProduct(id);
    if (String(form.get("confirm_handle")) !== previous.handle)
      throw new Error("Confirm handle");
    await admin(`/products/${previous.id}`, undefined, "DELETE");
  } catch {
    failed = true;
  }
  revalidatePath(`/${locale}`, "layout");
  redirect(
    failed
      ? `/${locale}/products${/^prod_[a-zA-Z0-9]+$/.test(id) ? `/${id}` : ""}?error=delete`
      : `/${locale}/products?saved=deleted`,
  );
}

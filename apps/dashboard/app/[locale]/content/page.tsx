import { MerchantResourceRecovery } from "../../../components/merchant-resource-recovery";
// Keep native same-origin form posts without leaking page URLs externally.
export const metadata = { referrer: "same-origin" as const };
import { message } from "@bubbles/locale/merchant-messages";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../lib/medusa-admin";
import { MerchantShell } from "../../../components/merchant-shell";
import { renderContentPreview } from "../../../lib/content-preview-actions";
import { MerchantContent } from "../../../components/merchant-content";
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  let content: { draft: Record<string, string>; revision: string } | undefined;
  try {
    content = await admin("/storefront-content");
    if (!content?.draft || typeof content.revision !== "string")
      content = undefined;
  } catch {}
  if (!content)
    return (
      <MerchantShell locale={locale} active="content">
        <h1>{message(locale, "m0393")}</h1>
        <MerchantResourceRecovery locale={locale} href={`/${locale}/content`} />
      </MerchantShell>
    );
  const { draft, revision } = content;
  let assets: { id: string; url: string; alt_en: string; alt_ar: string }[] =
    [];
  let choicesUnavailable = false;
  try {
    const result = await admin<{ assets: typeof assets }>("/media-library");
    if (!Array.isArray(result.assets)) throw Error();
    assets = result.assets;
  } catch {
    choicesUnavailable = true;
  }
  const products: { handle: string; title: string }[] = [];
  try {
    for (let offset = 0; offset < 1000; offset += 100) {
      const result = await admin<{ products: typeof products; count: number }>(
        `/products?status[]=published&limit=100&offset=${offset}&fields=handle,title`,
      );
      if (
        !Array.isArray(result.products) ||
        !Number.isSafeInteger(result.count) ||
        result.count < 0
      )
        throw Error();
      products.push(...result.products);
      if (
        !result.products.length ||
        offset + result.products.length >= result.count
      )
        break;
      if (offset === 900) choicesUnavailable = true;
    }
  } catch {
    choicesUnavailable = true;
  }
  return (
    <MerchantShell locale={locale} active="content">
      <h1>{message(locale, "m0393")}</h1>
      {choicesUnavailable && (
        <p className="m-notice" role="status" data-content-choices-unavailable>
          {locale === "ar"
            ? "بعض خيارات المنتجات أو الصور غير متاحة. تبقى الاختيارات المحفوظة كما هي. أعد التحميل لتحديث الخيارات."
            : locale === "tr"
              ? "Bazı ürün veya görsel seçenekleri kullanılamıyor. Kayıtlı seçimler korunur. Seçenekleri yenilemek için sayfayı tekrar yükleyin."
              : "Some product or image choices are unavailable. Saved selections are kept. Reload to refresh the choices."}
        </p>
      )}
      <MerchantContent
        previewAction={renderContentPreview}
        initial={{ ...draft, _revision: revision }}
        locale={locale}
        products={products}
        assets={assets}
      />
    </MerchantShell>
  );
}

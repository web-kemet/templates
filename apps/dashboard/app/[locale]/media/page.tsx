import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { admin, requireMerchant } from "../../../lib/medusa-admin";
import { MerchantShell } from "../../../components/merchant-shell";
import { LibraryForm } from "../../../components/library-form";
type Asset = {
  id: string;
  url: string;
  alt_en: string;
  alt_ar: string;
  width: number;
  height: number;
  bytes: number;
};
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const ar = locale === "ar";
  const { assets, revision } = await admin<{
    assets: Asset[];
    revision: string;
  }>("/media-library");
  return (
    <MerchantShell locale={locale} active="media">
      <h1>{ar ? "مكتبة الصور" : "Media library"}</h1>
      <section className="m-panel">
        <h2>{ar ? "إضافة صورة" : "Add image"}</h2>
        <p>
          {ar
            ? "صور JPEG أو PNG أو WebP ثابتة، حتى 5 ميجابايت و20 مليون بكسل. يُعاد ترميزها إلى WebP وإزالة بياناتها الوصفية. حتى 100 صورة؛ الملفات عامة."
            : "Static JPEG, PNG or WebP, up to 5 MB and 20 megapixels. Images are re-encoded to WebP with metadata removed. Up to 100 library images; files are public."}
        </p>
        <LibraryForm revision={revision} locale={locale} />
      </section>
      <p>
        {ar
          ? "انسخ رابط الصورة إلى حقول الشعار أو المحتوى. لا يوجد حذف ملفات لتجنّب كسر الصور المستخدمة."
          : "Copy an image URL into branding or content fields. File deletion is intentionally unavailable to avoid breaking references."}
      </p>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,300px),1fr))",
          gap: 24,
        }}
      >
        {assets.map((asset) => (
          <section className="m-panel" key={asset.id}>
            <img
              src={asset.url}
              alt={ar ? asset.alt_ar : asset.alt_en}
              style={{ width: "100%", height: 180, objectFit: "contain" }}
            />
            <p>
              {asset.width} × {asset.height} · {Math.ceil(asset.bytes / 1024)}{" "}
              KB
            </p>
            <label>
              {ar ? "رابط الصورة" : "Image URL"}
              <input readOnly value={asset.url} style={{ width: "100%" }} />
            </label>
            <LibraryForm revision={revision} locale={locale} asset={asset} />
          </section>
        ))}
      </div>
      {!assets.length && (
        <p>{ar ? "لم تُضف صور بعد." : "No library images yet."}</p>
      )}
    </MerchantShell>
  );
}

import { MerchantResourceRecovery } from "../../../components/merchant-resource-recovery";
// Keep native same-origin form posts without leaking page URLs externally.
export const metadata = { referrer: "same-origin" as const };
import { message } from "@bubbles/locale/merchant-messages";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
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
  let library: { assets: Asset[]; revision: string } | undefined;
  try {
    library = await admin("/media-library");
    if (!Array.isArray(library?.assets) || typeof library.revision !== "string")
      library = undefined;
  } catch {}
  if (!library)
    return (
      <MerchantShell locale={locale} active="media">
        <h1>{message(locale, "m0392")}</h1>
        <MerchantResourceRecovery locale={locale} href={`/${locale}/media`} />
      </MerchantShell>
    );
  const { assets, revision } = library;
  return (
    <MerchantShell locale={locale} active="media">
      <h1>{message(locale, "m0392")}</h1>
      <section className="m-panel">
        <h2>{message(locale, "m0598")}</h2>
        <p>{message(locale, "m0599")}</p>
        <LibraryForm revision={revision} locale={locale} />
      </section>
      <p>{message(locale, "m0600")}</p>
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
              {message(locale, "m0601")}
              <input readOnly value={asset.url} style={{ width: "100%" }} />
            </label>
            <LibraryForm revision={revision} locale={locale} asset={asset} />
          </section>
        ))}
      </div>
      {!assets.length && <p>{message(locale, "m0602")}</p>}
    </MerchantShell>
  );
}

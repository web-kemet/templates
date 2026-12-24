import { message } from "@bubbles/locale/merchant-messages";
export function MerchantCatalogExport({
  locale,
}: {
  locale: "en" | "ar" | "tr";
}) {
  return (
    <section
      className="m-panel m-content"
      aria-labelledby="catalog-export-heading"
    >
      <h2 id="catalog-export-heading">
        {message(locale, "catalogExportTitle")}
      </h2>
      <details>
        <summary>{message(locale, "catalogExportDetails")}</summary>
        <p>{message(locale, "catalogExportHelp")}</p>
      </details>
      <p>
        <a className="m-button" href="/api/merchant/products/export">
          {message(locale, "catalogExportDownload")}
        </a>
      </p>
      <p>{message(locale, "catalogExportWarning")}</p>
    </section>
  );
}

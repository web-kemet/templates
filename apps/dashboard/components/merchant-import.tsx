import { message } from "@bubbles/locale/merchant-messages";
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
  locale: "en" | "ar" | "tr";
  job?: ImportJob;
  jobs: { id: string; state: string; created_at: string }[];
  error?: string;
  unavailable?: boolean;
}) {
  const ar = locale === "ar";
  const issue = (code: string) => {
    const labels: Record<string, [string, string, string]> = {
      unsafe_text: [
        message("en", "m0883"),
        message("ar", "m0883"),
        message("tr", "m0883"),
      ],
      invalid_handle: [
        message("en", "m0884"),
        message("ar", "m0884"),
        message("tr", "m0884"),
      ],
      titles_required_max_200: [
        message("en", "m0885"),
        message("ar", "m0885"),
        message("tr", "m0885"),
      ],
      description_max_4000: [
        message("en", "m0886"),
        message("ar", "m0886"),
        message("tr", "m0886"),
      ],
      option_required_max_80_100: [
        message("en", "m0887"),
        message("ar", "m0887"),
        message("tr", "m0887"),
      ],
      invalid_sku: [
        message("en", "m0888"),
        message("ar", "m0888"),
        message("tr", "m0888"),
      ],
      invalid_price_currency: [
        message("en", "m0889"),
        message("ar", "m0889"),
        message("tr", "m0889"),
      ],
      invalid_stock_0_to_1000000: [
        message("en", "m0890"),
        message("ar", "m0890"),
        message("tr", "m0890"),
      ],
      invalid_collection_id: [
        message("en", "m0891"),
        message("ar", "m0891"),
        message("tr", "m0891"),
      ],
      invalid_category_ids: [
        message("en", "m0892"),
        message("ar", "m0892"),
        message("tr", "m0892"),
      ],
      duplicate_sku: [
        message("en", "m0893"),
        message("ar", "m0893"),
        message("tr", "m0893"),
      ],
      inconsistent_product_fields: [
        message("en", "m0894"),
        message("ar", "m0894"),
        message("tr", "m0894"),
      ],
      duplicate_option_value: [
        message("en", "m0895"),
        message("ar", "m0895"),
        message("tr", "m0895"),
      ],
      max_20_variants_per_product: [
        message("en", "m0896"),
        message("ar", "m0896"),
        message("tr", "m0896"),
      ],
      handle_already_exists: [
        message("en", "m0897"),
        message("ar", "m0897"),
        message("tr", "m0897"),
      ],
      sku_already_exists: [
        message("en", "m0898"),
        message("ar", "m0898"),
        message("tr", "m0898"),
      ],
      currency_not_enabled: [
        message("en", "m0899"),
        message("ar", "m0899"),
        message("tr", "m0899"),
      ],
      collection_not_found: [
        message("en", "m0900"),
        message("ar", "m0900"),
        message("tr", "m0900"),
      ],
      category_not_found: [
        message("en", "m0901"),
        message("ar", "m0901"),
        message("tr", "m0901"),
      ],
    };
    const label = labels[code];
    return label
      ? label[locale === "tr" ? 2 : ar ? 1 : 0] + ` (${code})`
      : code;
  };
  const state = (s: string) =>
    ({
      preview: message(locale, "m0223"),
      invalid: message(locale, "m0224"),
      queued: message(locale, "m0225"),
      running: message(locale, "m0226"),
      complete: message(locale, "m0227"),
      review: message(locale, "m0228"),
      canceled: message(locale, "m0229"),
      expired: message(locale, "m0230"),
      pending: message(locale, "m0231"),
      created: message(locale, "m0232"),
      rejected: message(locale, "m0233"),
    })[s] || s;
  return (
    <>
      <div className="m-page-heading">
        <h1>{message(locale, "m0234")}</h1>
        <Link href={`/${locale}/products`}>{message(locale, "m0235")}</Link>
      </div>
      <section className="m-panel m-content">
        <h2>{message(locale, "m0236")}</h2>
        <p>
          <a href="/api/merchant/product-imports/download?reference=1">
            {message(locale, "m0237")}
          </a>
        </p>
        <p>{message(locale, "m0238")}</p>
        <p>
          <a href="/api/merchant/product-imports/download?template=xlsx">
            {message(locale, "m0239")}
          </a>
          {" · "}
          <a href="/api/merchant/product-imports/download?template=csv">
            {message(locale, "m0240")}
          </a>
        </p>
        <p>{message(locale, "importTemplateHelp")}</p>
        <p>{message(locale, "m0241")}</p>
        <p>{message(locale, "m0242")}</p>
      </section>
      <section className="m-panel m-content">
        <h2>{message(locale, "m0243")}</h2>
        <p>
          <a href="/api/merchant/product-imports/download?template=tr-xlsx">
            Türkçe XLSX şablonu
          </a>
          {" · "}
          <a href="/api/merchant/product-imports/download?template=tr-csv">
            Türkçe CSV şablonu
          </a>
        </p>
        <p>{message(locale, "m0244")}</p>
        <p>{message(locale, "m0245")}</p>
      </section>
      {(error || unavailable) && (
        <p className="m-notice" role="alert">
          {message(locale, "m0246")}
        </p>
      )}
      <section className="m-panel m-content">
        <h2>{message(locale, "m0247")}</h2>
        <form action={uploadProducts}>
          <input type="hidden" name="locale" value={locale} />
          <label>
            {message(locale, "m0248")}
            <input type="file" name="file" accept=".xlsx,.csv" required />
          </label>
          <MerchantSubmit>{message(locale, "m0249")}</MerchantSubmit>
        </form>
      </section>
      {job && (
        <section className="m-panel m-content">
          <h2>{message(locale, "m0250")}</h2>
          <p>
            <bdi dir="ltr">{job.id}</bdi>
            {" — "}
            <strong>{state(job.state)}</strong>
          </p>
          <p>
            {message(locale, "m0251")} {job.product_count} / {job.rows.length}
            {" · "}
            {message(locale, "m0252")} {job.setup.location_name || "—"}
          </p>
          <p>
            {message(locale, "m0253")}{" "}
            <bdi dir="ltr">{new Date(job.expires_at).toISOString()}</bdi>
          </p>
          <p>
            {message(locale, "m0254")}{" "}
            {job.rows.filter((r) => r.errors.length).length}
            {" · "}
            {message(locale, "m0255")}{" "}
            {job.items.filter((i) => i.state === "created").length}
          </p>
          <p>
            <Link href={`/${locale}/products/import?id=${job.id}`}>
              {message(locale, "m0256")}
            </Link>
            {" · "}
            <a href={`/api/merchant/product-imports/download?id=${job.id}`}>
              {message(locale, "m0257")}
            </a>
          </p>
          <div
            style={{ overflowX: "auto" }}
            tabIndex={0}
            role="region"
            aria-label={message(locale, "m0258")}
          >
            <table>
              <caption>{message(locale, "m0259")}</caption>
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
                {message(locale, "m0260")}
              </label>
              <MerchantSubmit>{message(locale, "m0261")}</MerchantSubmit>
            </form>
          )}
          {["preview", "invalid", "queued", "running"].includes(job.state) && (
            <form action={importCommand}>
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="id" value={job.id} />
              <input type="hidden" name="operation" value="cancel" />
              <p>{message(locale, "m0262")}</p>
              <MerchantSubmit>{message(locale, "m0263")}</MerchantSubmit>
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
                      {message(locale, "m0264")}
                    </Link>
                  </>
                )}
              </li>
            ))}
          </ul>
          <p>{message(locale, "m0265")}</p>
        </section>
      )}
      <section className="m-panel m-content">
        <h2>{message(locale, "m0266")}</h2>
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

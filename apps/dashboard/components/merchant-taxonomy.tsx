import { message } from "@bubbles/locale/merchant-messages";
import type { Locale } from "@bubbles/locale/merchant";
import { saveTaxonomy } from "../lib/taxonomy-actions";
import { admin } from "../lib/medusa-admin";
import type { TaxonomyRecord, TaxonomyState } from "../lib/taxonomy-types";
import { MerchantSubmit } from "./merchant-submit";
function Confirmation({ locale }: { locale: Locale }) {
  return (
    <label className="m-confirm">
      <input type="checkbox" name="confirm" value="yes" required />
      {message(locale, "taxonomyConfirm")}
    </label>
  );
}
function Hidden({
  state,
  kind,
  row,
}: {
  state: TaxonomyState;
  kind: "category" | "collection";
  row?: TaxonomyRecord;
}) {
  return (
    <>
      <input name="kind" type="hidden" value={kind} />
      <input name="revision" type="hidden" value={state.revision} />
      {row && <input name="id" type="hidden" value={row.id} />}
    </>
  );
}
export function TaxonomyNotice({
  locale,
  result,
}: {
  locale: Locale;
  result?: string;
}) {
  return result ? (
    <p role={result === "saved" ? "status" : "alert"}>
      {message(locale, result === "saved" ? "taxonomySaved" : "taxonomyError")}
    </p>
  ) : null;
}
function Editor({
  locale,
  state,
  kind,
  row,
}: {
  locale: Locale;
  state: TaxonomyState;
  kind: "collection" | "category";
  row?: TaxonomyRecord;
}) {
  return (
    <form action={saveTaxonomy} className="m-taxonomy-form">
      <input name="locale" type="hidden" value={locale} />
      <input name="operation" type="hidden" value={row ? "update" : "create"} />
      <Hidden state={state} kind={kind} row={row} />
      <div className="m-form-grid">
        <label>
          {message(locale, "taxonomyName")}
          <input
            name="name"
            defaultValue={row?.name}
            required
            maxLength={200}
            dir="auto"
          />
        </label>
        <label>
          {message(locale, "taxonomyHandle")}
          <input
            name="handle"
            defaultValue={row?.handle}
            required
            maxLength={100}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            dir="ltr"
          />
        </label>
        {kind === "category" && (
          <>
            <label>
              {message(locale, "taxonomyDescription")}
              <textarea
                name="description"
                defaultValue={row?.description || ""}
                maxLength={2000}
                dir="auto"
              />
            </label>
            <label>
              {message(locale, "taxonomyParent")}
              <select
                name="parent_category_id"
                defaultValue={row?.parent_category_id || ""}
              >
                <option value="">{message(locale, "taxonomyRoot")}</option>
                {state.categories
                  .filter((c) => c.id !== row?.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — {c.handle}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              {message(locale, "taxonomyRank")}
              <input
                name="rank"
                type="number"
                min={0}
                max={10000}
                step={1}
                defaultValue={row?.rank || 0}
                required
              />
            </label>
            <label>
              <input
                name="is_active"
                type="checkbox"
                defaultChecked={row?.is_active || false}
              />
              {message(locale, "taxonomyActive")}
            </label>
            <label>
              <input
                name="is_internal"
                type="checkbox"
                defaultChecked={row?.is_internal || false}
              />
              {message(locale, "taxonomyInternal")}
            </label>
          </>
        )}
      </div>
      <Confirmation locale={locale} />
      <MerchantSubmit>
        {message(
          locale,
          row
            ? "taxonomySave"
            : kind === "collection"
              ? "taxonomyCreateCollection"
              : "taxonomyCreateCategory",
        )}
      </MerchantSubmit>
    </form>
  );
}
export function MerchantTaxonomy({
  locale,
  state,
  kind,
  page,
  result,
}: {
  locale: Locale;
  state?: TaxonomyState;
  kind: "collection" | "category";
  page: number;
  result?: string;
}) {
  const rows = state
    ? kind === "collection"
      ? state.collections
      : state.categories
    : [];
  return (
    <>
      <h1>{message(locale, "taxonomyTitle")}</h1>
      <p>{message(locale, "taxonomyIntro")}</p>
      <TaxonomyNotice locale={locale} result={result} />
      <nav
        className="m-pagination"
        aria-label={message(locale, "taxonomyTitle")}
      >
        {(["collection", "category"] as const).map((k) => (
          <a
            key={k}
            href={`/${locale}/taxonomy?kind=${k}`}
            aria-current={kind === k ? "page" : undefined}
          >
            {message(
              locale,
              k === "collection" ? "taxonomyCollections" : "taxonomyCategories",
            )}
          </a>
        ))}
      </nav>
      {!state ? (
        <p role="alert">{message(locale, "taxonomyUnavailable")}</p>
      ) : (
        <>
          <section className="m-panel">
            <h2>
              {message(
                locale,
                kind === "collection"
                  ? "taxonomyCreateCollection"
                  : "taxonomyCreateCategory",
              )}
            </h2>
            <Editor locale={locale} state={state} kind={kind} />
          </section>
          {rows.slice((page - 1) * 25, page * 25).map((row) => (
            <section key={row.id} className="m-panel m-taxonomy-record">
              <h2>
                <bdi>{row.name}</bdi>
              </h2>
              <p>
                <bdi>{row.handle}</bdi> · <bdi>{row.id}</bdi>
              </p>
              <p>
                {message(locale, "taxonomyReferences")}:{" "}
                {new Intl.NumberFormat(locale).format(row.product_count)}
                {kind === "category" && (
                  <>
                    {" "}
                    · {message(locale, "taxonomyChildren")}: {row.child_count}
                  </>
                )}
              </p>
              <details>
                <summary>{message(locale, "taxonomyEdit")}</summary>
                <Editor locale={locale} state={state} kind={kind} row={row} />
              </details>
              <details>
                <summary>{message(locale, "taxonomyDelete")}</summary>
                <p>{message(locale, "taxonomyDeleteHint")}</p>
                <form action={saveTaxonomy}>
                  <input name="locale" type="hidden" value={locale} />
                  <input name="operation" type="hidden" value="delete" />
                  <Hidden state={state} kind={kind} row={row} />
                  <label>
                    {message(locale, "taxonomyConfirmHandle")}
                    <input
                      name="confirm_handle"
                      required
                      maxLength={100}
                      dir="ltr"
                    />
                  </label>
                  <Confirmation locale={locale} />
                  <MerchantSubmit className="m-button m-danger-button">
                    {message(locale, "taxonomyDelete")}
                  </MerchantSubmit>
                </form>
              </details>
            </section>
          ))}
          {!rows.slice((page - 1) * 25, page * 25).length && (
            <p>{message(locale, "taxonomyEmpty")}</p>
          )}
          <nav
            className="m-pagination"
            aria-label={message(locale, "taxonomyPages")}
          >
            {page > 1 && (
              <a href={`/${locale}/taxonomy?kind=${kind}&page=${page - 1}`}>
                {message(locale, "m0154")}
              </a>
            )}
            <span>
              {message(locale, "taxonomyPage")}{" "}
              {new Intl.NumberFormat(locale).format(page)}
            </span>
            {page * 25 < rows.length && (
              <a href={`/${locale}/taxonomy?kind=${kind}&page=${page + 1}`}>
                {message(locale, "m0155")}
              </a>
            )}
          </nav>
        </>
      )}
    </>
  );
}
export async function ProductTaxonomy({
  locale,
  id,
  result,
}: {
  locale: Locale;
  id: string;
  result?: string;
}) {
  let state: TaxonomyState | undefined;
  try {
    state = await admin(`/merchant-taxonomy/product/${id}`);
  } catch {}
  return (
    <section className="m-panel" id="product-taxonomy">
      <h2>{message(locale, "taxonomyAssignment")}</h2>
      <TaxonomyNotice locale={locale} result={result} />
      <p>{message(locale, "taxonomyAssignmentHint")}</p>
      <p>
        <a href={`/${locale}/taxonomy`}>{message(locale, "taxonomyManage")}</a>
      </p>
      {!state?.product ? (
        <p role="alert">{message(locale, "taxonomyUnavailable")}</p>
      ) : (
        <form action={saveTaxonomy}>
          <input name="locale" type="hidden" value={locale} />
          <input name="kind" type="hidden" value="product" />
          <input name="operation" type="hidden" value="assign" />
          <input name="id" type="hidden" value={id} />
          <input name="revision" type="hidden" value={state.product.revision} />
          <label>
            {message(locale, "taxonomyCollections")}
            <select
              name="collection_id"
              defaultValue={state.product.collection_id || ""}
            >
              <option value="">{message(locale, "taxonomyNone")}</option>
              {state.collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="m-taxonomy-options">
            <legend>{message(locale, "taxonomyCategories")}</legend>
            {state.categories.map((c) => (
              <label key={c.id}>
                <input
                  type="checkbox"
                  name="category_ids"
                  value={c.id}
                  defaultChecked={state!.product!.category_ids.includes(c.id)}
                />
                <bdi>{c.name}</bdi> — <bdi>{c.handle}</bdi>
                {c.parent_category_id && (
                  <>
                    {" "}
                    ·{" "}
                    <bdi>
                      {
                        state!.categories.find(
                          (p) => p.id === c.parent_category_id,
                        )?.name
                      }
                    </bdi>
                  </>
                )}
              </label>
            ))}
          </fieldset>
          <Confirmation locale={locale} />
          <MerchantSubmit>
            {message(locale, "taxonomyAssignSave")}
          </MerchantSubmit>
        </form>
      )}
    </section>
  );
}

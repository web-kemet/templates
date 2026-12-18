import { message } from "@bubbles/locale/merchant-messages";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../../../lib/medusa-admin";
import { saveCustomer } from "../../../../../lib/customer-editor-actions";
import { MerchantShell } from "../../../../../components/merchant-shell";
export const dynamic = "force-dynamic";
// Keep same-origin form Origin usable without sending customer URLs externally.
export const metadata = { referrer: "same-origin" as const };
type Row = { id: string; can_edit: boolean; [key: string]: unknown };
type Data = {
  revision: string;
  address_limit: number;
  customer: Row;
  addresses: Row[];
  countries: string[];
};
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ result?: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !/^cus_[A-Za-z0-9]{1,100}$/.test(id)) notFound();
  await requireMerchant(locale);
  const fieldLabels = [
      message(locale, "customerEditorField0"),
      message(locale, "customerEditorField1"),
      message(locale, "customerEditorField2"),
      message(locale, "customerEditorField3"),
      message(locale, "customerEditorField4"),
      message(locale, "customerEditorField5"),
      message(locale, "customerEditorField6"),
      message(locale, "customerEditorField7"),
      message(locale, "customerEditorField8"),
      message(locale, "customerEditorField9"),
      message(locale, "customerEditorField10"),
    ],
    query = await searchParams;
  let data: Data | undefined;
  try {
    data = await admin(`/merchant-customers/${id}/edit`);
  } catch {}
  const labels: Record<string, string> = Object.fromEntries(
    [
      "first_name",
      "last_name",
      "company_name",
      "phone",
      "address_name",
      "address_1",
      "address_2",
      "city",
      "province",
      "postal_code",
      "country_code",
    ].map((key, i) => [key, fieldLabels[i]]),
  );
  labels.company = fieldLabels[2];
  function form(operation: string, row?: Row) {
    const profile = operation === "profile",
      deleting = operation === "address_delete";
    return (
      <form action={saveCustomer}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="operation" value={operation} />
        <input type="hidden" name="revision" value={data!.revision} />
        {row && !profile && (
          <input type="hidden" name="address_id" value={row.id} />
        )}
        {deleting ? (
          <label>
            {message(locale, "customerEditorDeleteConfirm")}{" "}
            <code>{row!.id}</code>
            <input required name="confirm_address_id" autoComplete="off" />
          </label>
        ) : (
          (profile
            ? ["first_name", "last_name", "company_name", "phone"]
            : [
                "address_name",
                "first_name",
                "last_name",
                "company",
                "address_1",
                "address_2",
                "city",
                "province",
                "postal_code",
                "country_code",
                "phone",
              ]
          ).map((field) => (
            <label key={field}>
              {labels[field]}
              {field === "country_code" ? (
                <select
                  name={field}
                  required
                  defaultValue={String(row?.[field] || "")}
                >
                  <option value="">—</option>
                  {data!.countries.map((code) => (
                    <option key={code} value={code}>
                      {code.toUpperCase()}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  name={field}
                  defaultValue={String(row?.[field] || "")}
                  maxLength={
                    field === "phone"
                      ? 80
                      : field === "postal_code"
                        ? 40
                        : field === "address_name"
                          ? 100
                          : field === "address_1" || field === "address_2"
                            ? 300
                            : 200
                  }
                  required={
                    !profile &&
                    ["first_name", "address_1", "city"].includes(field)
                  }
                />
              )}
            </label>
          ))
        )}
        <label>
          <input name="confirm" type="checkbox" value="yes" required />
          {message(locale, "customerEditorConfirm")}
        </label>
        <button type="submit">
          {deleting
            ? message(locale, "customerEditorRemove")
            : message(locale, "customerEditorSave")}
        </button>
      </form>
    );
  }
  return (
    <MerchantShell locale={locale} active="customers">
      <h1>{message(locale, "customerEditorTitle")}</h1>
      <a href={`/${locale}/customers/${id}`}>
        {message(locale, "customerEditorBack")}
      </a>
      <p>{message(locale, "customerEditorNote")}</p>
      {query.result && (
        <p role="status">
          {query.result === "saved"
            ? message(locale, "customerEditorSaved")
            : message(locale, "customerEditorError")}
        </p>
      )}
      {!data ? (
        <p role="alert">{message(locale, "customerEditorUnavailable")}</p>
      ) : (
        <>
          <section className="m-panel">
            <h2>{message(locale, "customerEditorProfile")}</h2>
            {data.customer.can_edit ? (
              form("profile", data.customer)
            ) : (
              <p>{message(locale, "customerEditorUnavailable")}</p>
            )}
          </section>
          {data.addresses.map((row) => (
            <section className="m-panel" key={row.id}>
              <h2>{message(locale, "customerEditorEdit")}</h2>
              <code>{row.id}</code>
              {row.can_edit ? (
                form("address_update", row)
              ) : (
                <p>{message(locale, "customerEditorUnavailable")}</p>
              )}
              <details>
                <summary>{message(locale, "customerEditorRemove")}</summary>
                {form("address_delete", row)}
              </details>
            </section>
          ))}
          {data.addresses.length < data.address_limit && (
            <section className="m-panel">
              <h2>{message(locale, "customerEditorCreate")}</h2>
              {form("address_create")}
            </section>
          )}
        </>
      )}
    </MerchantShell>
  );
}

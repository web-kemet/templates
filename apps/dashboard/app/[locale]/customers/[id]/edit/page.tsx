import { message } from "@bubbles/locale/merchant-messages";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../../../lib/medusa-admin";
import type {
  CustomerEditData,
  CustomerEditRow,
  CustomerOperation,
} from "../../../../../lib/customer-form-state";
import {
  CustomerEditorForm,
  CustomerEditorForms,
} from "../../../../../components/customer-editor-form";
import { MerchantResourceRecovery } from "../../../../../components/merchant-resource-recovery";
import { MerchantShell } from "../../../../../components/merchant-shell";
export const dynamic = "force-dynamic";
// Keep same-origin form Origin usable without sending customer URLs externally.
export const metadata = { referrer: "same-origin" as const };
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
  const query = await searchParams;
  let data: CustomerEditData | undefined;
  try {
    data = await admin(`/merchant-customers/${id}/edit`);
  } catch {}
  const editorLocale = locale;
  function form(operation: CustomerOperation, row?: CustomerEditRow) {
    return (
      <CustomerEditorForm
        key={`${operation}-${row?.id || "new"}-${data!.revision}`}
        locale={editorLocale}
        id={id}
        operation={operation}
        row={row}
        revision={data!.revision}
        countries={data!.countries}
      />
    );
  }
  return (
    <MerchantShell locale={locale} active="customers">
      <h1>{message(locale, "customerEditorTitle")}</h1>
      <a href={`/${locale}/customers/${id}`}>
        {message(locale, "customerEditorBack")}
      </a>
      <p>{message(locale, "customerEditorNote")}</p>
      {!data ? (
        <MerchantResourceRecovery
          locale={locale}
          href={`/${locale}/customers/${id}/edit`}
        />
      ) : (
        <CustomerEditorForms
          key={data.revision}
          locale={locale}
          saved={query.result === "saved"}
        >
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
              {form("address_delete", row)}
            </section>
          ))}
          {data.addresses.length < data.address_limit && (
            <section className="m-panel">
              <h2>{message(locale, "customerEditorCreate")}</h2>
              {form("address_create")}
            </section>
          )}
        </CustomerEditorForms>
      )}
    </MerchantShell>
  );
}

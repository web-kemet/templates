"use client";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { message } from "@bubbles/locale/merchant-messages";
import { countryName } from "@bubbles/locale/merchant";
import { saveCustomer } from "../lib/customer-editor-actions";
import {
  customerProfileLimits,
  customerAddressLimits,
  type CustomerOperation,
  type CustomerEditRow,
  type CustomerSaveState,
} from "../lib/customer-form-state";

type Locale = "en" | "ar" | "tr";
export function CustomerEditorForms({
  locale,
  saved,
  children,
}: {
  locale: Locale;
  saved: boolean;
  children: ReactNode;
}) {
  const [changed, setChanged] = useState(false);
  return (
    <div onChange={() => setChanged(true)}>
      {saved && !changed && (
        <p role="status" data-customer-saved>
          {message(locale, "customerEditorSaved")}
        </p>
      )}
      {children}
    </div>
  );
}
export function CustomerEditorForm({
  locale,
  id,
  operation,
  revision,
  countries,
  row,
}: {
  locale: Locale;
  id: string;
  operation: CustomerOperation;
  revision: string;
  countries: string[];
  row?: CustomerEditRow;
}) {
  const profile = operation === "profile",
    deleting = operation === "address_delete";
  const limits: Record<string, number> = profile
    ? customerProfileLimits
    : deleting
      ? { confirm_address_id: 107 }
      : customerAddressLimits;
  const initial: Record<string, string> = { id, operation, revision };
  for (const field of Object.keys(limits))
    initial[field] =
      field === "confirm_address_id" ? "" : String(row?.[field] || "");
  if (row && !profile) initial.address_id = row.id;
  const [state, action, pending] = useActionState(saveCustomer, {
    values: initial,
    fields: [],
    attempt: 0,
  } as CustomerSaveState);
  const notice = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.notice) notice.current?.focus();
  }, [state]);
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  const labelKeys = [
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
  ];
  const labels: Record<string, string> = Object.fromEntries(
    labelKeys.map((key, i) => [
      key,
      message(
        locale,
        `customerEditorField${i}` as Parameters<typeof message>[1],
      ),
    ]),
  );
  labels.company = labels.company_name;
  labels.confirm = message(locale, "customerEditorConfirm");
  labels.confirm_address_id = message(locale, "customerEditorDeleteConfirm");
  const prefix = `customer-${operation}-${row?.id || "new"}`;
  const fieldId = (field: string) => `${prefix}-${field}`;
  const visibleErrors = state.fields.filter(
    (field) => field in limits || field === "confirm",
  );
  const form = (
    <form action={action} aria-busy={pending} data-customer-form={operation}>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="operation" value={operation} />
      <input type="hidden" name="revision" value={state.values.revision} />
      {row && !profile && (
        <input type="hidden" name="address_id" value={row.id} />
      )}
      {state.notice && (
        <div
          ref={notice}
          tabIndex={-1}
          role="alert"
          data-customer-notice={state.notice}
        >
          <p>
            {state.notice === "unconfirmed"
              ? t(
                  "The change could not be confirmed. Your text is kept below. Check saved customer details in a new tab before retrying; the change may already have been saved. Do not create the same address again without checking.",
                  "تعذر تأكيد التغيير. النص محفوظ أدناه. راجع بيانات العميل المحفوظة في علامة تبويب جديدة قبل المحاولة؛ ربما حُفظ التغيير بالفعل. لا تنشئ العنوان نفسه مجددًا قبل التحقق.",
                  "Değişiklik doğrulanamadı. Metniniz aşağıda korunmuştur. Yeniden denemeden önce kayıtlı müşteri bilgilerini yeni sekmede kontrol edin; değişiklik zaten kaydedilmiş olabilir. Kontrol etmeden aynı adresi tekrar oluşturmayın.",
                )
              : state.notice === "conflict"
                ? t(
                    "Customer details changed elsewhere. Your text is kept below. Copy your work before reloading; check saved details before retrying.",
                    "تغيرت بيانات العميل في مكان آخر. النص محفوظ أدناه. انسخ عملك قبل إعادة التحميل وراجع البيانات المحفوظة قبل المحاولة.",
                    "Müşteri bilgileri başka bir yerde değişti. Metniniz aşağıda korunmuştur. Yenilemeden önce çalışmanızı kopyalayın; yeniden denemeden önce kayıtlı bilgileri kontrol edin.",
                  )
                : message(locale, "customerEditorError")}
          </p>
          {visibleErrors.length > 0 && (
            <ul>
              {visibleErrors.map((field) => (
                <li key={field}>
                  <a
                    href={`#${fieldId(field)}`}
                    style={{
                      display: "inline-flex",
                      minHeight: 44,
                      alignItems: "center",
                    }}
                  >
                    {labels[field]}
                  </a>
                </li>
              ))}
            </ul>
          )}
          <a
            href={`/${locale}/customers/${id}/edit`}
            target="_blank"
            rel="noreferrer"
          >
            {t(
              "Check saved customer details (new tab)",
              "مراجعة بيانات العميل المحفوظة (علامة تبويب جديدة)",
              "Kayıtlı müşteri bilgilerini kontrol et (yeni sekme)",
            )}
          </a>
        </div>
      )}
      <fieldset
        disabled={pending}
        className="m-product-fields"
        aria-label={
          profile
            ? message(locale, "customerEditorProfile")
            : deleting
              ? message(locale, "customerEditorRemove")
              : message(locale, "customerEditorEdit")
        }
        key={state.attempt}
      >
        {Object.entries(limits).map(([field, max]) => (
          <label key={field} htmlFor={fieldId(field)}>
            {labels[field]} {deleting && <code>{row!.id}</code>}
            {field === "country_code" ? (
              <select
                id={fieldId(field)}
                name={field}
                required
                defaultValue={state.values[field]}
                aria-invalid={state.fields.includes(field) || undefined}
              >
                <option value="">—</option>
                {Array.from(
                  new Set([
                    ...countries,
                    ...(state.values[field] &&
                    !countries.includes(state.values[field])
                      ? [state.values[field]]
                      : []),
                  ]),
                ).map((code) => (
                  <option key={code} value={code}>
                    {countryName(locale, code)}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id={fieldId(field)}
                name={field}
                defaultValue={state.values[field]}
                maxLength={max}
                autoComplete={deleting ? "off" : undefined}
                type={field === "phone" ? "tel" : "text"}
                required={
                  deleting ||
                  (!profile &&
                    ["first_name", "address_1", "city"].includes(field))
                }
                aria-invalid={state.fields.includes(field) || undefined}
              />
            )}
          </label>
        ))}
        <label htmlFor={fieldId("confirm")}>
          <input
            id={fieldId("confirm")}
            name="confirm"
            type="checkbox"
            value="yes"
            required
            aria-invalid={state.fields.includes("confirm") || undefined}
          />
          {message(locale, "customerEditorConfirm")}
        </label>
        <button type="submit" disabled={pending}>
          {pending
            ? t("Saving…", "جارٍ الحفظ…", "Kaydediliyor…")
            : deleting
              ? message(locale, "customerEditorRemove")
              : message(locale, "customerEditorSave")}
        </button>
      </fieldset>
    </form>
  );
  return deleting ? (
    <details open={Boolean(state.notice)}>
      <summary>{message(locale, "customerEditorRemove")}</summary>
      {form}
    </details>
  ) : (
    form
  );
}

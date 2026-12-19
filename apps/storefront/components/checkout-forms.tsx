"use client";
import { startHostedPayment } from "../lib/payment-actions";
import {
  createContext,
  useContext,
  useMemo,
  useActionState,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  saveCheckoutAddress,
  applySavedCheckoutAddress,
  type SavedAddressState,
  saveCheckoutShipping,
} from "../lib/checkout-actions";
import {
  addressFields,
  addressError,
  type AddressValues,
  type AddressField,
} from "../lib/checkout-validation";
import type { CheckoutCountry, ShippingQuote } from "../lib/checkout";
import { money } from "../lib/money";
const CheckoutFormsContext = createContext({
  dirty: false,
  setDirty: (_dirty: boolean) => {},
});
export function useCheckoutDirty() {
  return useContext(CheckoutFormsContext).dirty;
}
export function CheckoutFormsProvider({ children }: { children: ReactNode }) {
  const [dirty, setDirty] = useState(false);
  const value = useMemo(() => ({ dirty, setDirty }), [dirty]);
  return (
    <CheckoutFormsContext.Provider value={value}>
      {children}
    </CheckoutFormsContext.Provider>
  );
}
export function SavedCheckoutAddressForm({
  locale,
  addresses,
}: {
  locale: "en" | "ar";
  addresses: { id: string; label: string }[];
}) {
  const ar = locale === "ar";
  const [state, action, pending] = useActionState<SavedAddressState, FormData>(
    applySavedCheckoutAddress,
    {},
  );
  const { setDirty } = useContext(CheckoutFormsContext);
  useEffect(() => {
    if (state.notice === "saved") setDirty(false);
  }, [state, setDirty]);
  return (
    <form
      action={action}
      className="f-panel f-address"
      data-saved-checkout-address
      aria-busy={pending}
      onChange={() => setDirty(true)}
    >
      <input type="hidden" name="locale" value={locale} />
      <label className="f-full">
        {ar ? "عنوان محفوظ" : "Saved address"}
        <select name="saved_address" required defaultValue="">
          <option value="" disabled>
            {ar ? "اختر عنواناً" : "Choose an address"}
          </option>
          {addresses.map((a) => (
            <option value={a.id} key={a.id}>
              {a.label}
            </option>
          ))}
        </select>
      </label>
      <label className="f-full">
        <input type="checkbox" name="confirm" value="yes" required />
        {ar
          ? "استبدال عنوان التوصيل والفوترة المدخل بهذا العنوان. يلزم تأكيد الشحن من جديد."
          : "Replace the entered delivery and billing address. Delivery must be confirmed again."}
      </label>
      <button className="f-btn f-full" disabled={pending}>
        {ar
          ? "استخدام العنوان وحساب الضريبة"
          : "Use saved address & calculate tax"}
      </button>
      {state.notice && (
        <p
          className="f-full"
          role={state.notice === "saved" ? "status" : "alert"}
        >
          {state.notice === "saved"
            ? ar
              ? "تم تطبيق العنوان. راجع التفاصيل وأكّد التوصيل."
              : "Address applied. Review the details and confirm delivery."
            : state.notice === "tax"
              ? ar
                ? "تم حفظ العنوان لكن تعذّر حساب الضريبة. أعد المحاولة قبل المتابعة."
                : "Address saved, but tax calculation failed. Retry before continuing."
              : ar
                ? "تعذّر تطبيق العنوان. ربما تغيّر أو لم يعد متاحاً لهذا السوق أو لهذه السلّة. حدّث الصفحة أو أدخل العنوان يدوياً."
                : "Address could not be applied. It may have changed or be unavailable for this market or cart. Reload or enter an address manually."}
        </p>
      )}
    </form>
  );
}
export function CheckoutAddressForm({
  locale,
  initial,
  countries,
}: {
  locale: "ar" | "en";
  initial: Partial<AddressValues>;
  countries: CheckoutCountry[];
}) {
  const ar = locale === "ar";
  const [state, action, pending] = useActionState(saveCheckoutAddress, {
    values: initial,
    errors: {},
  });
  const [values, setValues] = useState<Partial<AddressValues>>(state.values);
  const savedValues = useRef<Partial<AddressValues>>(initial);
  const ref = useRef<HTMLFormElement>(null);
  const { setDirty } = useContext(CheckoutFormsContext);
  useEffect(() => {
    if (
      addressFields.every(
        (field) =>
          (values[field] || "").trim() === (initial[field] || "").trim(),
      )
    )
      setDirty(false);
  }, [values, initial, setDirty]);
  useEffect(() => {
    if (state.notice === "saved") {
      savedValues.current = state.values;
      setValues(state.values);
      setDirty(false);
    }
  }, [state, setDirty]);

  useEffect(() => {
    if (state.notice && state.notice !== "saved")
      ref.current
        ?.querySelector<HTMLInputElement>('[aria-invalid="true"]')
        ?.focus();
  }, [state]);
  const update = (name: AddressField, value: string) => {
    const next = { ...values, [name]: value };
    setValues(next);
    setDirty(
      addressFields.some(
        (field) =>
          (next[field] || "").trim() !==
          (savedValues.current[field] || "").trim(),
      ),
    );
  };
  return (
    <form
      action={action}
      ref={ref}
      className="f-panel f-address"
      noValidate
      aria-busy={pending}
    >
      <input type="hidden" name="locale" value={locale} />
      <p className="f-full">
        {ar
          ? "يُستخدم عنوان التوصيل نفسه للفوترة. يمكنك الشراء دون إنشاء حساب."
          : "Your delivery address is also used for billing. An account is not required."}
      </p>
      {state.notice && (
        <p
          className="f-full f-checkout-notice"
          role={state.notice === "saved" ? "status" : "alert"}
        >
          {state.notice === "saved"
            ? ar
              ? "حُفظ العنوان وأُعيد حساب الضريبة. أكّد طريقة التوصيل أدناه."
              : "Address saved and tax recalculated. Confirm your delivery method below."
            : state.notice === "invalid"
              ? ar
                ? "تحقّق من الحقول المحدّدة؛ لم يُحفظ هذا العنوان."
                : "Check the marked fields; this address has not been saved."
              : state.notice === "tax"
                ? ar
                  ? "حُفظ العنوان لكن تعذّر حساب الضريبة. أعد المحاولة قبل المتابعة."
                  : "Address saved, but tax calculation failed. Retry before continuing."
                : state.notice === "empty"
                  ? ar
                    ? "سلّتك فارغة أو انتهت صلاحيتها. عُد إلى السلّة."
                    : "Your cart is empty or unavailable. Return to your cart."
                  : ar
                    ? "تعذّر حفظ العنوان. احتفظنا بالبيانات؛ أعد المحاولة."
                    : "Could not save your address. Your entries are preserved; please retry."}
        </p>
      )}
      <label className="f-full">
        {ar ? "الدولة" : "Country"}
        <select
          name="country_code"
          autoComplete="country"
          value={values.country_code || ""}
          onChange={(e) => update("country_code", e.target.value)}
          required
          aria-invalid={!!state.errors.country_code}
          aria-describedby={
            state.errors.country_code ? "checkout-country-error" : undefined
          }
        >
          <option value="">{ar ? "اختر الدولة" : "Choose country"}</option>
          {countries.map((c) => (
            <option key={c.iso_2} value={c.iso_2}>
              {ar && c.iso_2 === "sa" ? "السعودية" : c.display_name}
            </option>
          ))}
        </select>
        {state.errors.country_code && (
          <small id="checkout-country-error">
            {addressError(state.errors.country_code, ar)}
          </small>
        )}
      </label>
      {(
        [
          ["first_name", "First name", "الاسم الأول", "given-name"],
          ["last_name", "Last name", "اسم العائلة", "family-name"],
          ["address_1", "Street address", "عنوان الشارع", "address-line1"],
          [
            "address_2",
            "Apartment / additional address (optional)",
            "الشقة / عنوان إضافي (اختياري)",
            "address-line2",
          ],
          ["city", "City", "المدينة", "address-level2"],
          ["postal_code", "Postal code", "الرمز البريدي", "postal-code"],
          ["phone", "Phone (optional)", "الهاتف (اختياري)", "tel"],
          ["email", "Email address", "البريد الإلكتروني", "email"],
        ] as const
      ).map(([name, en, arabic, auto]) => (
        <label
          key={name}
          className={
            ["address_1", "address_2", "email"].includes(name) ? "f-full" : ""
          }
        >
          {ar ? arabic : en}
          <input
            name={name}
            type={
              name === "email" ? "email" : name === "phone" ? "tel" : "text"
            }
            dir={
              ["email", "phone", "postal_code"].includes(name)
                ? "ltr"
                : undefined
            }
            value={values[name] || ""}
            onChange={(e) => update(name, e.target.value)}
            required={name !== "phone" && name !== "address_2"}
            autoComplete={auto}
            maxLength={name === "email" ? 254 : name === "phone" ? 40 : 200}
            aria-invalid={!!state.errors[name]}
            aria-describedby={
              state.errors[name] ? `checkout-${name}-error` : undefined
            }
          />
          {state.errors[name] && (
            <small id={`checkout-${name}-error`}>
              {addressError(state.errors[name]!, ar)}
            </small>
          )}
        </label>
      ))}
      <button
        className="f-btn f-full"
        type="submit"
        disabled={pending || !countries.length}
      >
        {pending
          ? ar
            ? "جارٍ الحفظ…"
            : "Saving…"
          : ar
            ? "حفظ العنوان وحساب الضريبة"
            : "Save address & calculate tax"}
      </button>
    </form>
  );
}
export function CheckoutShippingForm({
  locale,
  options,
  revision,
  selected,
  confirmed,
  currency,
}: {
  locale: "ar" | "en";
  options: ShippingQuote[];
  revision: string;
  selected?: string;
  confirmed: boolean;
  currency: string;
}) {
  const ar = locale === "ar";
  const [choice, setChoice] = useState(selected || "");
  const { dirty } = useContext(CheckoutFormsContext);
  const [state, action, pending] = useActionState(saveCheckoutShipping, {});
  return (
    <form action={action} className="f-delivery-form" aria-busy={pending}>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="revision" value={revision} />
      {state.notice && (
        <p role={state.notice === "saved" ? "status" : "alert"}>
          {state.notice === "saved"
            ? ar
              ? "أُكّد التوصيل وأُعيد حساب الإجمالي."
              : "Delivery confirmed and totals recalculated."
            : state.notice === "stale"
              ? ar
                ? "تغيّرت السلّة أو العنوان. حدّث الصفحة وأكّد التوصيل مجدداً."
                : "Your cart or address changed. Reload and confirm delivery again."
              : state.notice === "invalid"
                ? ar
                  ? "طريقة التوصيل لم تعد متاحة. حدّث الصفحة واختر غيرها."
                  : "That delivery method is no longer available. Reload and choose again."
                : ar
                  ? "تعذّر تأكيد التوصيل أو حساب الضريبة. راجع الإجمالي وأعد المحاولة."
                  : "Could not confirm delivery or calculate tax. Review totals and retry."}
        </p>
      )}
      <p className="f-help">
        {ar
          ? "تظهر أي ضريبة مطبّقة على التوصيل ضمن الإجمالي."
          : "Any applicable delivery tax is reflected in your totals."}
      </p>
      <fieldset>
        <legend>{ar ? "اختر طريقة التوصيل" : "Choose delivery method"}</legend>
        {options.map((o) => (
          <label key={o.id} className="f-delivery-option">
            <input
              type="radio"
              name="option"
              value={o.id}
              checked={choice === o.id}
              onChange={() => setChoice(o.id)}
              required
            />
            <span>{o.name}</span>
            <strong>{money(o.amount, currency, locale)}</strong>
          </label>
        ))}
      </fieldset>
      {dirty && (
        <p role="status">
          {ar
            ? "احفظ تغييرات العنوان قبل تأكيد التوصيل."
            : "Save your address changes before confirming delivery."}
        </p>
      )}
      <p className="f-help">
        {confirmed
          ? ar
            ? "طريقة التوصيل الحالية مؤكّدة لهذه السلّة والعنوان."
            : "The current delivery method is confirmed for this cart and address."
          : ar
            ? "أكّد التوصيل؛ قد يكون مبلغ الشحن المعروض مؤقّتاً حتى التأكيد."
            : "Confirm delivery; any shipping amount already shown is provisional until confirmed."}
      </p>
      <button
        type="submit"
        className="f-btn f-outline-dark"
        disabled={pending || dirty}
      >
        {pending
          ? ar
            ? "جارٍ الحساب…"
            : "Calculating…"
          : ar
            ? "تأكيد التوصيل"
            : "Confirm delivery"}
      </button>
    </form>
  );
}

export function CheckoutPaymentForm({
  locale,
  revision,
  priceRevision,
  enabled,
  confirmed,
}: {
  locale: "ar" | "en";
  revision: string;
  priceRevision: string;
  enabled: boolean;
  confirmed: boolean;
}) {
  const ar = locale === "ar";
  const { dirty } = useContext(CheckoutFormsContext);
  const [state, action, pending] = useActionState(startHostedPayment, {});
  return (
    <form action={action}>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="revision" value={revision} />
      <input type="hidden" name="price_revision" value={priceRevision} />
      <p>
        {!enabled
          ? ar
            ? "لم تُفعّل بوابة الدفع بعد. لا تُدخل بيانات بطاقتك؛ لن يتم إنشاء طلب أو خصم مبلغ."
            : "Payment is not enabled yet. Do not enter card details; no order will be placed and no money charged."
          : ar
            ? "المتابعة إلى صفحة NOWPayments المستضافة. العودة إلى المتجر لا تعني تأكيد الدفع أو الطلب."
            : "Continue to NOWPayments hosted checkout. Returning to the store does not confirm payment or an order."}
      </p>
      {state.notice === "delivery" && (
        <p role="alert">
          {ar
            ? "راجع الأسعار والضرائب والتوصيل بعد تحديث السلّة، ثم أكّد التوصيل مجدداً عند الحاجة. لم تُنشأ فاتورة جديدة."
            : "Review the refreshed prices, taxes and delivery, then reconfirm delivery if needed. No new invoice was created."}
        </p>
      )}
      {state.notice && (
        <p role="alert">
          {ar
            ? "تعذّر بدء الدفع. راجع العنوان والتوصيل أو تواصل معنا قبل إعادة المحاولة. لا تفترض أن الفاتورة السابقة أُلغيت."
            : "Payment could not be started. Check delivery or contact us before retrying. Do not assume an earlier invoice was canceled."}
        </p>
      )}
      <button
        className="f-btn"
        disabled={!enabled || !confirmed || dirty || pending}
      >
        {!enabled
          ? ar
            ? "إتمام الطلب — غير متاح"
            : "Place order — unavailable"
          : pending
            ? ar
              ? "جارٍ التحقق…"
              : "Checking…"
            : ar
              ? "المتابعة إلى الدفع"
              : "Continue to payment"}
      </button>
    </form>
  );
}

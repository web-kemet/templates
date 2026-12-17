"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import "moyasar-payment-form/dist/moyasar.css";
import { startNativeMoyasar } from "../lib/native-moyasar-actions";
import type { MoyasarFormSession } from "../lib/native-moyasar-policy";
import { NativePaymentFinish } from "./native-stripe-checkout";
import { useCheckoutDirty } from "./checkout-forms";
function Form({
  session,
  locale,
}: {
  session: MoyasarFormSession;
  locale: "en" | "ar";
}) {
  const host = useRef<HTMLDivElement>(null),
    dirty = useCheckoutDirty();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let canceled = false;
    const target = host.current;
    import("moyasar-payment-form")
      .then(({ default: Moyasar }) => {
        if (canceled || !target) return;
        target.replaceChildren();
        Moyasar.init({
          element: target,
          language: locale,
          publishable_api_key: session.publishable_api_key,
          amount: session.amount,
          currency: session.currency,
          description: session.description,
          callback_url: session.callback_url,
          methods: session.methods,
          metadata: session.metadata,
          given_id: session.payment_id,
          use_payment_intent: true,
          payment_intent: {
            id: session.intent_id,
            client_secret: session.client_secret,
          },
          credit_card: { manual: session.manual },
          on_failure: () => {
            if (!canceled) setFailed(true);
          },
        });
      })
      .catch(() => {
        if (!canceled) setFailed(true);
      });
    return () => {
      canceled = true;
      target?.replaceChildren();
    };
  }, [session, locale]);
  return (
    <>
      <fieldset disabled={dirty}>
        <legend>
          {locale === "ar"
            ? "نموذج Moyasar التجريبي"
            : "Moyasar test payment form"}
        </legend>
        <div ref={host} className="mysr-form" />
      </fieldset>
      {dirty && (
        <p role="alert">
          {locale === "ar"
            ? "راجع التوصيل والأسعار قبل الدفع."
            : "Review saved delivery and prices before payment."}
        </p>
      )}
      {failed && (
        <p role="alert">
          {locale === "ar"
            ? "تعذر تأكيد الدفع. تحقق من الطلب قبل بدء دفعة أخرى."
            : "Payment could not be confirmed. Verify the order before starting another payment."}
        </p>
      )}
      <NativePaymentFinish locale={locale} gateway="moyasar" />
    </>
  );
}
export function NativeMoyasarCheckout({
  locale,
  revision,
  priceRevision,
  confirmed,
}: {
  locale: "en" | "ar";
  revision: string;
  priceRevision: string;
  confirmed: boolean;
}) {
  const [state, action, pending] = useActionState(startNativeMoyasar, {}),
    dirty = useCheckoutDirty(),
    ar = locale === "ar";
  return (
    <section
      aria-label={ar ? "الدفع التجريبي عبر Moyasar" : "Moyasar test checkout"}
    >
      <h4>Moyasar — {ar ? "اختبار فقط" : "test mode only"}</h4>
      <p>
        {ar
          ? "يستخدم هذا المسار إعداد Moyasar التجريبي للنشر وليس مسودة حساب التاجر. لا تستخدم بيانات بطاقة حقيقية. إعداد المحافظ واعتماد الحساب متطلبات منفصلة."
          : "This uses deployment test credentials, not saved merchant drafts. Never use a real card. Wallet/domain and account approval remain separate requirements."}
      </p>
      {state.status === "ready" && state.session ? (
        <Form session={state.session} locale={locale} />
      ) : (
        <form action={action}>
          <input type="hidden" name="revision" value={revision} />
          <input type="hidden" name="price_revision" value={priceRevision} />
          {state.status && (
            <p role="alert">
              {ar
                ? "الدفع غير متاح أو يتطلب مراجعة. راجع الأسعار والتوصيل وإعداد البوابة."
                : "Checkout is unavailable or needs review. Check prices, delivery and gateway configuration."}
            </p>
          )}
          <button className="f-btn" disabled={!confirmed || dirty || pending}>
            {ar ? "اختيار Moyasar التجريبي" : "Choose Moyasar test checkout"}
          </button>
        </form>
      )}
    </section>
  );
}

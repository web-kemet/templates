import { MerchantResourceRecovery } from "../components/merchant-resource-recovery";
import { OrderMutationForm } from "../components/order-mutation-form";
import { message } from "@bubbles/locale/merchant-messages";
import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { admin, requireMerchant } from "../lib/medusa-admin";
import { MerchantSubmit } from "./merchant-submit";
type NativeOrder = {
  id: string;
  display_id: number;
  amount: string;
  currency_code: string;
  provider_id: string;
  status: string;
  shipped: boolean;
  revision: string;
  refund: null | { id: string; kind: string; state: string; outcome: string };
};
export async function OrderRefundControls({
  locale,
}: {
  locale: "en" | "ar" | "tr";
}) {
  let data: { orders: NativeOrder[] } | undefined;
  try {
    data = await admin("/merchant-order-refunds");
  } catch {}
  async function execute(form: FormData) {
    "use server";
    await requireMerchant(locale);
    let result = "refund_reload";
    try {
      const id = String(form.get("order_id") || "");
      if (!/^order_[A-Za-z0-9]+$/.test(id)) throw Error();
      const response = await admin<{ state: string }>(
        `/merchant-order-operations/${id}/refund`,
        {
          kind: form.get("kind"),
          command_id: form.get("command_id"),
          revision: form.get("revision"),
          confirmation: form.get("confirmation"),
          password: form.get("password"),
          mfa_code: form.get("mfa_code") || "",
        },
      );
      result =
        response.state === "canceled" || response.state === "refunded"
          ? "refund_finished"
          : "refund_pending";
    } catch {}
    redirect(`/${locale}/orders?result=${result}`);
  }
  async function reconcile(form: FormData) {
    "use server";
    await requireMerchant(locale);
    let result = "refund_reload";
    try {
      const id = String(form.get("refund_id") || "");
      if (!/^mrf_[a-f0-9]{64}$/.test(id)) throw Error();
      const response = await admin<{ state: string }>(
        `/merchant-order-refunds/${id}/reconcile`,
        {
          confirmation: form.get("confirmation"),
          password: form.get("password"),
          mfa_code: form.get("mfa_code") || "",
        },
      );
      result =
        response.state === "canceled" || response.state === "refunded"
          ? "refund_finished"
          : "refund_pending";
    } catch {}
    redirect(`/${locale}/orders?result=${result}`);
  }
  const stepup = (
    <>
      <label className="block">
        {message(locale, "m0512")}{" "}
        <input
          type="password"
          name="password"
          required
          autoComplete="current-password"
          maxLength={128}
        />
      </label>
      <label className="block">
        {message(locale, "m0513")}{" "}
        <input
          name="mfa_code"
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="[0-9]{6,8}"
          maxLength={8}
        />
      </label>
    </>
  );
  const label = (state: string) =>
    ({
      refunded: message(locale, "m0514"),
      canceled: message(locale, "m0515"),
      refund_pending: message(locale, "m0516"),
      review_required: message(locale, "m0517"),
    })[state] || message(locale, "m0518");
  return (
    <section className="space-y-4" aria-label={message(locale, "m0519")}>
      <h2 className="text-xl font-semibold">{message(locale, "m0520")}</h2>
      <p>{message(locale, "m0521")}</p>
      <p>{message(locale, "m0522")}</p>
      {!data ? (
        <MerchantResourceRecovery locale={locale} href={`/${locale}/orders`} />
      ) : data.orders.length === 0 ? (
        <p>{message(locale, "m0524")}</p>
      ) : (
        data.orders.map((order) => (
          <article key={order.id} className="space-y-3 rounded-xl border p-5">
            <h3 className="font-semibold">
              #{order.display_id} · {order.amount}{" "}
              {order.currency_code.toUpperCase()} ·{" "}
              {order.provider_id.replace(/^pp_/, "")}
            </h3>
            {order.refund ? (
              <>
                <p role="status">{label(order.refund.state)}</p>
                {order.refund.outcome === "unknown_do_not_resubmit" && (
                  <p>{message(locale, "m0525")}</p>
                )}
                {!["canceled", "refunded"].includes(order.refund.state) && (
                  <OrderMutationForm
                    locale={locale}
                    action={reconcile}
                    className="space-y-3"
                  >
                    <input
                      type="hidden"
                      name="refund_id"
                      value={order.refund.id}
                    />
                    {stepup}
                    <label className="block">
                      <input
                        type="checkbox"
                        name="confirmation"
                        required
                        value="read_original_provider_only"
                      />{" "}
                      {message(locale, "m0526")}
                    </label>
                    <MerchantSubmit>{message(locale, "m0527")}</MerchantSubmit>
                  </OrderMutationForm>
                )}
              </>
            ) : order.status === "pending" ? (
              <OrderMutationForm
                locale={locale}
                action={execute}
                className="space-y-3"
              >
                <input type="hidden" name="order_id" value={order.id} />
                <input type="hidden" name="revision" value={order.revision} />
                <input
                  type="hidden"
                  name="command_id"
                  value={randomBytes(16).toString("hex")}
                />
                <input
                  type="hidden"
                  name="kind"
                  value={order.shipped ? "refund" : "cancel"}
                />
                {stepup}
                <label className="block">
                  <input
                    type="checkbox"
                    name="confirmation"
                    required
                    value="confirm_full_refund_original_account"
                  />{" "}
                  {message(locale, "m0528")}
                </label>
                <MerchantSubmit>
                  {order.shipped
                    ? message(locale, "m0529")
                    : message(locale, "m0530")}
                </MerchantSubmit>
              </OrderMutationForm>
            ) : (
              <p>{message(locale, "m0531")}</p>
            )}
          </article>
        ))
      )}
    </section>
  );
}

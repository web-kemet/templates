import { OrderOutcomeNotice } from "../../../components/order-outcome-notice";
import { MerchantResourceRecovery } from "../../../components/merchant-resource-recovery";
export const metadata = { referrer: "same-origin" as const };
import { OrderMutationForm } from "../../../components/order-mutation-form";
import { EmailDeliveryMonitor } from "../../../components/email-delivery-monitor";
import { message } from "@bubbles/locale/merchant-messages";
import { OrderEmailStatus } from "../../../components/order-email-status";
import { randomBytes } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../lib/medusa-admin";
import { MerchantShell } from "../../../components/merchant-shell";
import { OrderRefundControls } from "../../../components/order-refund-controls";
import { MerchantSubmit } from "../../../components/merchant-submit";
type Order = {
  order_id: string;
  display_id: number;
  currency_code: string;
  revision: string;
  lifecycle_state: string;
  operations: { id: string; kind: string; state: string }[];
};
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ result?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const ar = locale === "ar";
  const result = (await searchParams).result;
  let data: { orders: Order[]; execution_enabled: boolean } | undefined;
  try {
    data = await admin("/merchant-order-operations");
  } catch {}
  async function request(form: FormData) {
    "use server";
    await requireMerchant(locale);
    const id = String(form.get("order_id") || "");
    let ok = false;
    try {
      if (!/^order_[A-Za-z0-9]+$/.test(id)) throw Error();
      await admin(`/merchant-order-operations/${id}`, {
        command_id: form.get("command_id"),
        revision: form.get("revision"),
        kind: form.get("kind"),
        confirmation: form.get("confirmation"),
        password: form.get("password"),
        mfa_code: form.get("mfa_code") || "",
      });
      ok = true;
    } catch {}
    redirect(`/${locale}/orders?result=${ok ? "requested" : "reload"}`);
  }
  async function dispatch(form: FormData) {
    "use server";
    await requireMerchant(locale);
    const id = String(form.get("order_id") || "");
    let ok = false;
    try {
      if (!/^order_[A-Za-z0-9]+$/.test(id)) throw Error();
      await admin(`/merchant-order-operations/${id}/dispatch`, {
        command_id: form.get("command_id"),
        revision: form.get("revision"),
        confirmation: form.get("confirmation"),
        password: form.get("password"),
        mfa_code: form.get("mfa_code") || "",
      });
      ok = true;
    } catch {}
    redirect(`/${locale}/orders?result=${ok ? "shipped" : "reload"}`);
  }
  const kindLabel = (kind: string) =>
    ({
      fulfill: message(locale, "m0603"),
      cancel: message(locale, "m0604"),
      refund: message(locale, "m0605"),
    })[kind] || kind;
  return (
    <MerchantShell locale={locale} active="orders">
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold">{message(locale, "m0606")}</h1>
        <a href={`/${locale}/orders/lifecycle`}>
          {message(locale, "deliveryTitle")}
        </a>
        <a href={`/${locale}/orders/shipments`}>
          {message(locale, "partialTitle")}
        </a>
        <a href={`/${locale}/orders/reviews`}>
          {message(locale, "reviewTitle")}
        </a>
        <a href={`/${locale}/orders/returns`}>
          {message(locale, "returnTitle")}
        </a>
        <a href={`/${locale}/orders/invoices`}>
          {locale === "ar"
            ? "مستندات الطلبات السعودية"
            : locale === "tr"
              ? "Suudi Arabistan sipariş belgeleri"
              : "Saudi order documents"}
        </a>
        <OrderRefundControls locale={locale} />
        <OrderEmailStatus locale={locale} />
        <EmailDeliveryMonitor locale={locale} />
        <h2 className="text-xl font-semibold">{message(locale, "m0607")}</h2>
        <p role="note">{message(locale, "m0608")}</p>
        <p>{message(locale, "m0609")}</p>
        {result && (
          <OrderOutcomeNotice
            key={randomBytes(8).toString("hex")}
            locale={locale}
            confirmed={["refund_finished", "shipped", "requested"].includes(
              result,
            )}
            href={`/${locale}/orders`}
          >
            {result === "refund_finished"
              ? message(locale, "m0610")
              : result === "refund_pending"
                ? message(locale, "m0611")
                : result === "refund_reload"
                  ? message(locale, "m0612")
                  : result === "shipped"
                    ? message(locale, "m0613")
                    : result === "requested"
                      ? message(locale, "m0614")
                      : message(locale, "m0615")}
          </OrderOutcomeNotice>
        )}
        {!data ? (
          <MerchantResourceRecovery
            locale={locale}
            href={`/${locale}/orders`}
          />
        ) : data.orders.length === 0 ? (
          <p>{message(locale, "m0617")}</p>
        ) : (
          data.orders.map((order) => (
            <section
              key={order.order_id}
              className="rounded-xl border p-5 space-y-3"
            >
              <h2 className="font-semibold">
                #{order.display_id} · {order.currency_code.toUpperCase()}
              </h2>
              <p>
                {message(locale, "m0618")} ·{" "}
                {order.lifecycle_state === "partially_shipped"
                  ? message(locale, "partialState")
                  : order.lifecycle_state === "delivered"
                    ? message(locale, "deliveryState")
                    : order.lifecycle_state === "shipped"
                      ? message(locale, "m0619")
                      : order.lifecycle_state === "review_required"
                        ? message(locale, "m0620")
                        : message(locale, "m0621")}
              </p>
              <ul>
                {order.operations.map((op) => (
                  <li key={op.id}>
                    {kindLabel(op.kind)} —{" "}
                    {message(
                      locale,
                      op.state === "withdrawn"
                        ? "reviewWithdrawn"
                        : op.state === "escalated"
                          ? "reviewEscalated"
                          : "m0622",
                    )}
                  </li>
                ))}
              </ul>
              {data.execution_enabled &&
                !["shipped", "delivered", "partially_shipped"].includes(
                  order.lifecycle_state,
                ) &&
                !order.operations.some(
                  (op) =>
                    op.state !== "withdrawn" &&
                    (op.kind === "cancel" || op.kind === "refund"),
                ) && (
                  <OrderMutationForm
                    locale={locale}
                    action={dispatch}
                    className="space-y-3 rounded-lg border p-4"
                  >
                    <h3 className="font-semibold">
                      {message(locale, "m0623")}
                    </h3>
                    <p>{message(locale, "m0624")}</p>
                    <input
                      type="hidden"
                      name="order_id"
                      value={order.order_id}
                    />
                    <input
                      type="hidden"
                      name="revision"
                      value={order.revision}
                    />
                    <input
                      type="hidden"
                      name="command_id"
                      value={randomBytes(16).toString("hex")}
                    />
                    <label className="block">
                      {message(locale, "m0512")}{" "}
                      <input
                        name="password"
                        type="password"
                        required
                        autoComplete="current-password"
                        maxLength={128}
                      />
                    </label>
                    <label className="block">
                      {message(locale, "m0513")}{" "}
                      <input
                        name="mfa_code"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        pattern="[0-9]{6,8}"
                        maxLength={8}
                      />
                    </label>
                    <label className="block">
                      <input
                        type="checkbox"
                        required
                        name="confirmation"
                        value="confirm_full_order_manually_shipped"
                      />{" "}
                      {message(locale, "m0625")}
                    </label>
                    <MerchantSubmit className="m-primary">
                      {message(locale, "m0626")}
                    </MerchantSubmit>
                  </OrderMutationForm>
                )}
              <OrderMutationForm
                locale={locale}
                action={request}
                className="space-y-3"
              >
                <input type="hidden" name="order_id" value={order.order_id} />
                <input type="hidden" name="revision" value={order.revision} />
                <input
                  type="hidden"
                  name="command_id"
                  value={randomBytes(16).toString("hex")}
                />
                <label className="block">
                  {message(locale, "m0627")}{" "}
                  <select name="kind" required>
                    {["fulfill", "cancel", "refund"]
                      .filter(
                        (kind) =>
                          !order.operations.some(
                            (op) =>
                              op.kind === kind && op.state !== "withdrawn",
                          ),
                      )
                      .map((kind) => (
                        <option key={kind} value={kind}>
                          {kindLabel(kind)}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="block">
                  {message(locale, "m0512")}{" "}
                  <input
                    name="password"
                    type="password"
                    required
                    autoComplete="current-password"
                    maxLength={128}
                  />
                </label>
                <label className="block">
                  {message(locale, "m0513")}{" "}
                  <input
                    name="mfa_code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6,8}"
                    maxLength={8}
                  />
                </label>
                <label className="block">
                  <input
                    type="checkbox"
                    required
                    name="confirmation"
                    value="request_review_only_no_execution"
                  />{" "}
                  {message(locale, "m0628")}
                </label>
                <MerchantSubmit className="m-primary">
                  {message(locale, "m0629")}
                </MerchantSubmit>
              </OrderMutationForm>
            </section>
          ))
        )}
      </div>
    </MerchantShell>
  );
}

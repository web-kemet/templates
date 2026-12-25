import { OrderOutcomeNotice } from "../../../../components/order-outcome-notice";
import { MerchantResourceRecovery } from "../../../../components/merchant-resource-recovery";
import { OrderMutationForm } from "../../../../components/order-mutation-form";
import { notFound, redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { isLocale } from "@bubbles/locale/merchant";
import { message } from "@bubbles/locale/merchant-messages";
import { admin, requireMerchant } from "../../../../lib/medusa-admin";
import { MerchantShell } from "../../../../components/merchant-shell";
import { MerchantSubmit } from "../../../../components/merchant-submit";
export const dynamic = "force-dynamic";
export const metadata = { referrer: "same-origin" as const };
type Order = {
  id: string;
  display_id: number;
  currency_code: string;
  revision: string | null;
  delivered_at: string | null;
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
  let data: { orders: Order[]; limit: number } | undefined;
  try {
    data = await admin("/merchant-order-deliveries");
  } catch {}
  const { result } = await searchParams;
  async function deliver(form: FormData) {
    "use server";
    await requireMerchant(locale);
    let ok = false;
    try {
      const id = String(form.get("order_id"));
      if (!/^order_[A-Za-z0-9]+$/.test(id)) throw Error();
      await admin(`/merchant-order-operations/${id}/deliver`, {
        command_id: form.get("command_id"),
        revision: form.get("revision"),
        confirmation: form.get("confirmation"),
        password: form.get("password"),
        mfa_code: form.get("mfa_code") || "",
      });
      ok = true;
    } catch {}
    redirect(
      `/${locale}/orders/lifecycle?result=${ok ? "delivered" : "reload"}`,
    );
  }
  return (
    <MerchantShell locale={locale} active="orders">
      <h1>{message(locale, "deliveryTitle")}</h1>
      <a href={`/${locale}/orders`}>{message(locale, "deliveryBack")}</a>
      <p>{message(locale, "deliveryScope")}</p>
      {result && (
        <OrderOutcomeNotice
          key={randomBytes(8).toString("hex")}
          locale={locale}
          confirmed={result === "delivered"}
          href={`/${locale}/orders/lifecycle`}
        >
          {message(
            locale,
            result === "delivered" ? "deliverySaved" : "deliveryError",
          )}
        </OrderOutcomeNotice>
      )}
      {!data ? (
        <MerchantResourceRecovery
          locale={locale}
          href={`/${locale}/orders/lifecycle`}
        />
      ) : (
        <>
          <p>{message(locale, "deliveryLimit")}</p>
          {data.orders.length === 0 && (
            <p>{message(locale, "deliveryEmpty")}</p>
          )}
          {data.orders.map((order) => (
            <section className="m-panel" key={order.id}>
              <h2>
                #{order.display_id} · {order.currency_code.toUpperCase()}
              </h2>
              {order.delivered_at ? (
                <p>
                  {message(locale, "deliveryRecorded")}{" "}
                  <time dateTime={order.delivered_at}>
                    {new Date(order.delivered_at).toISOString()}
                  </time>
                </p>
              ) : (
                <OrderMutationForm
                  locale={locale}
                  action={deliver}
                  className="space-y-3"
                >
                  <input type="hidden" name="order_id" value={order.id} />
                  <input
                    type="hidden"
                    name="revision"
                    value={order.revision || ""}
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
                      autoComplete="current-password"
                      required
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
                      name="confirmation"
                      value="confirm_full_order_received_by_customer"
                      required
                    />
                    {message(locale, "deliveryConfirm")}
                  </label>
                  <MerchantSubmit>
                    {message(locale, "deliverySubmit")}
                  </MerchantSubmit>
                </OrderMutationForm>
              )}
            </section>
          ))}
        </>
      )}
    </MerchantShell>
  );
}

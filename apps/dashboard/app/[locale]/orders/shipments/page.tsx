import {
  selectedShipmentItems,
  orderFormText,
} from "../../../../lib/order-form-values";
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
type Line = {
  id: string;
  title: string;
  quantity: string;
  shipped_quantity: string;
};
type Order = {
  id: string;
  display_id: number;
  currency_code: string;
  revision: string | null;
  lines: Line[];
  shipments: {
    id: string;
    created_at: string;
    selection: { line_item_id: string; quantity: number }[];
  }[];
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
  let data: { orders: Order[] } | undefined;
  try {
    data = await admin("/merchant-partial-dispatches");
  } catch {}
  const { result } = await searchParams;
  async function ship(form: FormData) {
    "use server";
    await requireMerchant(locale);
    let ok = false;
    try {
      const id = orderFormText(form, "order_id", 106);
      if (!/^order_[A-Za-z0-9]+$/.test(id)) throw Error();
      const items = selectedShipmentItems(form);
      await admin(`/merchant-order-operations/${id}/dispatch-items`, {
        command_id: form.get("command_id"),
        revision: form.get("revision"),
        items,
        confirmation: form.get("confirmation"),
        password: form.get("password"),
        mfa_code: form.get("mfa_code") || "",
      });
      ok = true;
    } catch {}
    redirect(`/${locale}/orders/shipments?result=${ok ? "shipped" : "reload"}`);
  }
  return (
    <MerchantShell locale={locale} active="orders">
      <h1>{message(locale, "partialTitle")}</h1>
      <a href={`/${locale}/orders`}>{message(locale, "deliveryBack")}</a>
      <p>{message(locale, "partialScope")}</p>
      <p>{message(locale, "partialBounds")}</p>
      {result && (
        <OrderOutcomeNotice
          key={randomBytes(8).toString("hex")}
          locale={locale}
          confirmed={result === "shipped"}
          href={`/${locale}/orders/shipments`}
        >
          {message(
            locale,
            result === "shipped" ? "partialSaved" : "partialError",
          )}
        </OrderOutcomeNotice>
      )}
      {!data ? (
        <MerchantResourceRecovery
          locale={locale}
          href={`/${locale}/orders/shipments`}
        />
      ) : (
        <>
          {data.orders.length === 0 && <p>{message(locale, "partialEmpty")}</p>}
          {data.orders.map((order) => (
            <section className="m-panel" key={order.id}>
              <h2>
                #{order.display_id} · {order.currency_code.toUpperCase()}
              </h2>
              {order.revision ? (
                <OrderMutationForm
                  locale={locale}
                  action={ship}
                  className="space-y-3"
                >
                  <input type="hidden" name="order_id" value={order.id} />
                  <input type="hidden" name="revision" value={order.revision} />
                  <input
                    type="hidden"
                    name="command_id"
                    value={randomBytes(16).toString("hex")}
                  />
                  {order.lines.map((line) => (
                    <div key={line.id}>
                      <bdi>{line.title}</bdi>
                      <p>
                        {message(locale, "partialOrdered")}: {line.quantity} ·{" "}
                        {message(locale, "partialAlreadyShipped")}:{" "}
                        {line.shipped_quantity}
                      </p>
                      <input
                        type="hidden"
                        name="line_item_id"
                        value={line.id}
                      />
                      <label>
                        {message(locale, "partialQuantity")}{" "}
                        <bdi>{line.title}</bdi>{" "}
                        <input
                          type="number"
                          inputMode="numeric"
                          name="quantity"
                          min={0}
                          max={
                            Number(line.quantity) -
                            Number(line.shipped_quantity)
                          }
                          step={1}
                          defaultValue={0}
                          required
                        />
                      </label>
                    </div>
                  ))}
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
                      value="confirm_selected_items_manually_shipped"
                      required
                    />
                    {message(locale, "partialConfirm")}
                  </label>
                  <MerchantSubmit>
                    {message(locale, "partialSubmit")}
                  </MerchantSubmit>
                </OrderMutationForm>
              ) : (
                <p>
                  {message(
                    locale,
                    order.lines.every(
                      (l) => Number(l.quantity) === Number(l.shipped_quantity),
                    )
                      ? "partialFullyShipped"
                      : "partialBlocked",
                  )}
                </p>
              )}
              <h3>{message(locale, "partialHistory")}</h3>
              {order.shipments.length === 0 ? (
                <p>{message(locale, "partialNoHistory")}</p>
              ) : (
                <ul>
                  {order.shipments.map((shipment) => (
                    <li key={shipment.id}>
                      <time dateTime={shipment.created_at}>
                        {new Date(shipment.created_at).toISOString()}
                      </time>
                      <ul>
                        {shipment.selection.map((item) => (
                          <li key={item.line_item_id}>
                            <bdi>
                              {order.lines.find(
                                (l) => l.id === item.line_item_id,
                              )?.title || item.line_item_id}
                            </bdi>{" "}
                            · {item.quantity}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </>
      )}
    </MerchantShell>
  );
}

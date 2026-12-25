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
type Review = {
  id: string;
  kind: string;
  state: string;
  revision: string;
  created_at: string;
  decisions?: {
    id: string;
    decision: string;
    reason: string;
    created_at: string;
  }[];
};
type Order = {
  id: string;
  display_id: number;
  currency_code: string;
  financial_command_present: boolean;
  reviews: Review[];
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
    data = await admin("/merchant-order-reviews");
  } catch {}
  const { result } = await searchParams;
  const reasons: Record<string, string> = {
    request_withdrawn: message(locale, "reviewReasonWithdraw"),
    duplicate_request: message(locale, "reviewReasonDuplicate"),
    provider_followup: message(locale, "reviewReasonProvider"),
    logistics_followup: message(locale, "reviewReasonLogistics"),
  };
  const kind = (k: string) =>
    ({
      fulfill: message(locale, "m0603"),
      cancel: message(locale, "m0604"),
      refund: message(locale, "m0605"),
    })[k] || k;
  const state = (s: string) =>
    message(
      locale,
      s === "withdrawn"
        ? "reviewWithdrawn"
        : s === "escalated"
          ? "reviewEscalated"
          : "reviewOpen",
    );
  async function decide(form: FormData) {
    "use server";
    await requireMerchant(locale);
    let ok = false;
    try {
      const id = String(form.get("operation_id"));
      if (!/^moor_[a-f0-9]{32}$/.test(id)) throw Error();
      const reason = String(form.get("reason"));
      if (
        ![
          "request_withdrawn",
          "duplicate_request",
          "provider_followup",
          "logistics_followup",
        ].includes(reason)
      )
        throw Error();
      await admin(`/merchant-order-reviews/${id}/decision`, {
        command_id: form.get("command_id"),
        revision: form.get("revision"),
        decision: ["request_withdrawn", "duplicate_request"].includes(reason)
          ? "withdraw"
          : "escalate",
        reason,
        confirmation: form.get("confirmation"),
        password: form.get("password"),
        mfa_code: form.get("mfa_code") || "",
      });
      ok = true;
    } catch {}
    redirect(`/${locale}/orders/reviews?result=${ok ? "recorded" : "reload"}`);
  }
  return (
    <MerchantShell locale={locale} active="orders">
      <h1>{message(locale, "reviewTitle")}</h1>
      <a href={`/${locale}/orders`}>{message(locale, "deliveryBack")}</a>
      <p>{message(locale, "reviewScope")}</p>
      <p>{message(locale, "reviewLimits")}</p>
      {result && (
        <OrderOutcomeNotice
          key={randomBytes(8).toString("hex")}
          locale={locale}
          confirmed={result === "recorded"}
          href={`/${locale}/orders/reviews`}
        >
          {message(
            locale,
            result === "recorded" ? "reviewSaved" : "reviewError",
          )}
        </OrderOutcomeNotice>
      )}
      {!data ? (
        <MerchantResourceRecovery
          locale={locale}
          href={`/${locale}/orders/reviews`}
        />
      ) : (
        <>
          {data.orders.length === 0 && <p>{message(locale, "reviewEmpty")}</p>}
          {data.orders.map((order) => (
            <section key={order.id} className="m-panel">
              <h2>
                #{order.display_id} · {order.currency_code.toUpperCase()}
              </h2>
              {order.financial_command_present && (
                <p role="note">{message(locale, "reviewFinancialBlock")}</p>
              )}
              {order.reviews.map((review) => (
                <article key={review.id} className="m-review-record">
                  <h3>
                    {kind(review.kind)} — {state(review.state)}
                  </h3>
                  <p>
                    {message(locale, "reviewRequested")}{" "}
                    <time dateTime={review.created_at}>
                      {new Date(review.created_at).toISOString()}
                    </time>
                  </p>
                  {review.decisions?.length ? (
                    <ul>
                      {review.decisions.map((event) => (
                        <li key={event.id}>
                          {state(
                            event.decision === "withdraw"
                              ? "withdrawn"
                              : "escalated",
                          )}{" "}
                          · {reasons[event.reason] || event.reason} ·{" "}
                          <time dateTime={event.created_at}>
                            {new Date(event.created_at).toISOString()}
                          </time>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>{message(locale, "reviewNoDecisions")}</p>
                  )}
                  {review.state !== "withdrawn" &&
                    !(
                      review.state === "escalated" &&
                      order.financial_command_present
                    ) && (
                      <OrderMutationForm
                        locale={locale}
                        action={decide}
                        className="space-y-3"
                      >
                        <input
                          type="hidden"
                          name="operation_id"
                          value={review.id}
                        />
                        <input
                          type="hidden"
                          name="revision"
                          value={review.revision}
                        />
                        <input
                          type="hidden"
                          name="command_id"
                          value={randomBytes(16).toString("hex")}
                        />
                        <label className="block">
                          {message(locale, "reviewDecision")}{" "}
                          <select name="reason" required>
                            {!order.financial_command_present &&
                              ["request_withdrawn", "duplicate_request"].map(
                                (reason) => (
                                  <option key={reason} value={reason}>
                                    {reasons[reason]}
                                  </option>
                                ),
                              )}
                            {review.state !== "escalated" &&
                              ["provider_followup", "logistics_followup"].map(
                                (reason) => (
                                  <option key={reason} value={reason}>
                                    {reasons[reason]}
                                  </option>
                                ),
                              )}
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
                            name="confirmation"
                            type="checkbox"
                            value="record_review_decision_no_execution"
                            required
                          />
                          {message(locale, "reviewConfirm")}
                        </label>
                        <MerchantSubmit>
                          {message(locale, "reviewSubmit")}
                        </MerchantSubmit>
                      </OrderMutationForm>
                    )}
                </article>
              ))}
            </section>
          ))}
        </>
      )}
    </MerchantShell>
  );
}

import { message } from "@bubbles/locale/merchant-messages";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../../lib/medusa-admin";
import { MerchantShell } from "../../../../components/merchant-shell";

import { recoverPaymentInvoice } from "../../../../lib/payment-actions";
import { MerchantSubmit } from "../../../../components/merchant-submit";

type Activity = {
  recovery_available: boolean;
  merchant_recovery?: boolean;
  count: number;
  notifications_truncated: boolean;
  observations_truncated: boolean;
  attempts: {
    id: string;
    revision: string;
    recovered_at: string | null;
    provider: string;
    reference: string;
    amount_minor: string;
    currency: string;
    pay_currency: string;
    state: string;
    created_at: string;
  }[];
  notifications: {
    id: string;
    attempt_id: string;
    payment_status: string;
    state: string;
    attempts: number;
    last_code: string | null;
    next_attempt_at: string | null;
    created_at: string;
  }[];
  observations: {
    id: string;
    notification_id: string;
    payment_status: string;
    verified_at: string;
    settlement_decision: string | null;
    settlement_reason: string | null;
  }[];
};
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string; notice?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const query = await searchParams;
  const requested = query.page;
  const page =
    requested && /^[0-9]{1,4}$/.test(requested)
      ? Math.min(5001, Math.max(1, Number(requested)))
      : 1;
  let data: Activity | undefined;
  try {
    data = await admin<Activity>(`/payment-activity?offset=${(page - 1) * 20}`);
  } catch {}
  const state = (value: string) =>
    ({
      creating: message(locale, "m0630"),
      ready: message(locale, "m0631"),
      needs_review: message(locale, "m0632"),
      pending: message(locale, "m0633"),
      verified: message(locale, "m0634"),
    })[value] || message(locale, "m0518");
  const status = (value: string) =>
    ({
      waiting: message(locale, "m0635"),
      confirming: message(locale, "m0636"),
      confirmed: message(locale, "m0637"),
      sending: message(locale, "m0638"),
      partially_paid: message(locale, "m0639"),
      finished: message(locale, "m0640"),
      failed: message(locale, "m0641"),
      refunded: message(locale, "m0183"),
      expired: message(locale, "m0642"),
    })[value] || message(locale, "m0643");
  const code = (value: string | null) =>
    ({
      fetching: message(locale, "m0644"),
      binding_verified: message(locale, "m0645"),
      retry_limit: message(locale, "m0646"),
      account_mismatch: message(locale, "m0647"),
      binding_mismatch: message(locale, "m0648"),
      provider_temporarily_unavailable: message(locale, "m0649"),
      reconciliation_failed: message(locale, "m0650"),
    })[value || ""] || message(locale, "m0651");
  const settlementLabel = (value: string | null) =>
    ({
      pending: message(locale, "m0652"),
      candidate: message(locale, "m0653"),
      blocked: message(locale, "m0654"),
      needs_review: message(locale, "m0655"),
    })[value || ""] || message(locale, "m0656");
  const settlementReason = (value: string | null) =>
    ({
      payment_refunded: message(locale, "m0657"),
      payment_failed: message(locale, "m0658"),
      payment_expired: message(locale, "m0659"),
      partial_payment: message(locale, "m0660"),
      awaiting_finished: message(locale, "m0661"),
      unsupported_status: message(locale, "m0662"),
      invalid_or_missing_amount: message(locale, "m0663"),
      underpayment: message(locale, "m0664"),
      overpayment: message(locale, "m0665"),
      exact_amount_finished: message(locale, "m0666"),
    })[value || ""] || message(locale, "m0667");
  const date = (value: string) => {
    const d = new Date(value);
    return Number.isFinite(d.getTime())
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "UTC",
        }).format(d)
      : "—";
  };
  return (
    <MerchantShell locale={locale} active="payments">
      <div className="m-page-heading">
        <div>
          <h1>{message(locale, "m0668")}</h1>
          <p>{message(locale, "m0669")}</p>
        </div>
        <Link href={`/${locale}/payments`}>{message(locale, "m0670")}</Link>
      </div>
      <section className="m-panel">
        <h2>{message(locale, "m0671")}</h2>
        <p>{message(locale, "m0672")}</p>
      </section>
      {query.notice && (
        <p role="status">
          {query.notice === "recovered"
            ? message(locale, "m0673")
            : message(locale, "m0674")}
        </p>
      )}
      {!data ? (
        <p role="alert">{message(locale, "m0675")}</p>
      ) : (
        <>
          {(data.notifications_truncated || data.observations_truncated) && (
            <p role="status">{message(locale, "m0676")}</p>
          )}
          {!data.attempts.length && (
            <section className="m-panel">
              <p>{message(locale, "m0677")}</p>
            </section>
          )}
          {data.attempts.map((attempt) => (
            <section className="m-panel" key={attempt.id}>
              <h2 dir="ltr">NOWPayments</h2>
              <p>
                <strong>{state(attempt.state)}</strong>
                {" · "}
                {date(attempt.created_at)}
              </p>
              <p>
                {message(locale, "m0678")}:{" "}
                <code dir="ltr" style={{ overflowWrap: "anywhere" }}>
                  {attempt.reference}
                </code>
              </p>
              <p>
                {message(locale, "m0679")}:{" "}
                <bdi>
                  {attempt.amount_minor} {attempt.currency.toUpperCase()}
                </bdi>
                {" · "}
                {message(locale, "m0680")}: <bdi>{attempt.pay_currency}</bdi>
              </p>
              {attempt.recovered_at && (
                <p>
                  {message(locale, "m0681")}: {date(attempt.recovered_at)}
                </p>
              )}
              {(["creating", "needs_review"].includes(attempt.state) ||
                (data.merchant_recovery && attempt.state === "ready")) && (
                <details>
                  <summary>{message(locale, "m0682")}</summary>
                  <p>{message(locale, "m0683")}</p>
                  {!data.recovery_available ? (
                    <p>{message(locale, "m0684")}</p>
                  ) : (
                    <form action={recoverPaymentInvoice}>
                      {data.merchant_recovery && (
                        <>
                          <input
                            type="hidden"
                            name="merchant_recovery"
                            value="yes"
                          />
                          <label>
                            {message(locale, "m0491")}
                            <input
                              name="password"
                              type="password"
                              autoComplete="current-password"
                              required
                              maxLength={128}
                            />
                          </label>
                          <label>
                            {message(locale, "m0492")}
                            <input
                              name="mfa_code"
                              type="password"
                              autoComplete="one-time-code"
                              pattern="[0-9]{6,8}"
                              maxLength={8}
                            />
                          </label>
                        </>
                      )}
                      <input type="hidden" name="locale" value={locale} />
                      <input
                        type="hidden"
                        name="attempt_id"
                        value={attempt.id}
                      />
                      <input
                        type="hidden"
                        name="revision"
                        value={attempt.revision}
                      />
                      <label>
                        {message(locale, "m0685")}
                        <input
                          name="payment_id"
                          type="text"
                          inputMode="numeric"
                          pattern="[1-9][0-9]{0,39}"
                          maxLength={40}
                          required
                          dir="ltr"
                        />
                      </label>
                      <label className="m-check">
                        <input type="checkbox" name="confirm" required />
                        {message(locale, "m0686")}
                      </label>
                      <MerchantSubmit>
                        {message(locale, "m0687")}
                      </MerchantSubmit>
                    </form>
                  )}
                </details>
              )}
              {!data.notifications.some((n) => n.attempt_id === attempt.id) ? (
                <p>{message(locale, "m0688")}</p>
              ) : (
                <div
                  className="m-table-scroll"
                  tabIndex={0}
                  role="region"
                  aria-label={message(locale, "m0689")}
                >
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">{message(locale, "m0690")}</th>
                        <th scope="col">{message(locale, "m0691")}</th>
                        <th scope="col">{message(locale, "m0692")}</th>
                        <th scope="col">{message(locale, "m0693")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.notifications
                        .filter((n) => n.attempt_id === attempt.id)
                        .map((n) => {
                          const observation = data.observations.find(
                            (o) => o.notification_id === n.id,
                          );
                          return (
                            <tr key={n.id}>
                              <td>{date(n.created_at)}</td>
                              <td>{status(n.payment_status)}</td>
                              <td>
                                {state(n.state)}
                                <br />
                                {code(n.last_code)}
                                <br />
                                {message(locale, "m0694")}: {n.attempts}
                                {n.next_attempt_at && (
                                  <>
                                    <br />
                                    {message(locale, "m0695")}:{" "}
                                    {date(n.next_attempt_at)}
                                  </>
                                )}
                              </td>
                              <td>
                                {observation ? (
                                  <>
                                    {status(observation.payment_status)}
                                    <br />
                                    {date(observation.verified_at)}
                                    <br />
                                    <strong>
                                      {settlementLabel(
                                        observation.settlement_decision,
                                      )}
                                    </strong>
                                    <br />
                                    {settlementReason(
                                      observation.settlement_reason,
                                    )}
                                  </>
                                ) : (
                                  message(locale, "m0696")
                                )}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
          <nav className="m-pagination" aria-label={message(locale, "m0697")}>
            {page > 1 && (
              <Link href={`?page=${page - 1}`}>{message(locale, "m0154")}</Link>
            )}
            {page * 20 < data.count && page < 5001 && (
              <Link href={`?page=${page + 1}`}>{message(locale, "m0155")}</Link>
            )}
          </nav>
        </>
      )}
    </MerchantShell>
  );
}

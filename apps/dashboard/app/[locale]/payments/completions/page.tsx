import { message } from "@bubbles/locale/merchant-messages";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../../lib/medusa-admin";
import { MerchantShell } from "../../../../components/merchant-shell";
type Diagnostics = {
  enabled: boolean;
  has_more: boolean;
  completions: {
    id: string;
    cart_id: string;
    session_id: string;
    state: string;
    order_recorded: boolean;
    barrier_occupied: boolean;
    deleted: boolean;
    created_at: string;
    updated_at: string;
  }[];
};
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ cart_id?: string; page?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const query = await searchParams;
  const cart = typeof query.cart_id === "string" ? query.cart_id.trim() : "";
  const valid = !cart || /^cart_[A-Za-z0-9]+$/.test(cart);
  const page =
    typeof query.page === "string" && /^[1-9][0-9]{0,3}$/.test(query.page)
      ? Math.min(5001, Number(query.page))
      : 1;
  let data: Diagnostics | undefined;
  if (valid)
    try {
      data = await admin<Diagnostics>(
        `/checkout-completions?offset=${(page - 1) * 20}${cart ? `&cart_id=${encodeURIComponent(cart)}` : ""}`,
      );
    } catch {}
  const href = (p: number) =>
    `/${locale}/payments/completions?page=${p}${cart ? `&cart_id=${encodeURIComponent(cart)}` : ""}`;
  const state = (s: string) =>
    ({
      completing: message(locale, "m0698"),
      finished: message(locale, "m0699"),
      needs_review: message(locale, "m0700"),
    })[s] || message(locale, "m0518");
  return (
    <MerchantShell locale={locale} active="payments">
      <div className="space-y-6">
        <div>
          <Link href={`/${locale}/payments`}>{message(locale, "m0701")}</Link>
          <h1 className="mt-3 text-2xl font-semibold">
            {message(locale, "m0702")}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {message(locale, "m0703")}
          </p>
        </div>
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            {message(locale, "m0704")}
            <input
              className="mt-1 block rounded-lg border p-2"
              name="cart_id"
              defaultValue={valid ? cart : ""}
              maxLength={100}
              dir="ltr"
            />
          </label>
          <button className="rounded-lg border px-4 py-2">
            {message(locale, "m0705")}
          </button>
        </form>
        {!valid ? (
          <p role="alert">{message(locale, "m0706")}</p>
        ) : !data ? (
          <p role="alert">{message(locale, "m0707")}</p>
        ) : !data.enabled ? (
          <p>{message(locale, "m0708")}</p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr>
                    {[
                      message(locale, "m0709"),
                      message(locale, "m0710"),
                      message(locale, "m0711"),
                      message(locale, "m0712"),
                    ].map((h) => (
                      <th className="p-3 text-start" key={h}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.completions.map((row) => (
                    <tr key={row.id} className="border-t">
                      <td className="p-3">
                        <div dir="ltr" className="break-all font-mono text-xs">
                          {row.cart_id}
                          <br />
                          {row.id}
                          <br />
                          {row.session_id}
                        </div>
                      </td>
                      <td className="p-3">
                        {state(row.state)}
                        {row.deleted && <p>{message(locale, "m0713")}</p>}
                      </td>
                      <td className="p-3">
                        <p>
                          {row.barrier_occupied
                            ? message(locale, "m0714")
                            : message(locale, "m0715")}
                        </p>
                        <p>
                          {row.order_recorded
                            ? message(locale, "m0716")
                            : message(locale, "m0717")}
                        </p>
                      </td>
                      <td className="p-3" dir="ltr">
                        {row.updated_at}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data.completions.length && (
                <p className="p-4">{message(locale, "m0718")}</p>
              )}
            </div>
            <nav className="flex gap-4">
              {page > 1 && (
                <Link href={href(page - 1)}>{message(locale, "m0154")}</Link>
              )}
              {data.has_more && page < 5001 && (
                <Link href={href(page + 1)}>{message(locale, "m0155")}</Link>
              )}
            </nav>
          </>
        )}
        <section className="rounded-xl border p-4">
          <h2 className="font-semibold">{message(locale, "m0719")}</h2>
          <ol className="mt-2 list-inside list-decimal space-y-2 text-sm">
            <li>{message(locale, "m0720")}</li>
            <li>{message(locale, "m0721")}</li>
            <li>{message(locale, "m0722")}</li>
          </ol>
        </section>
      </div>
    </MerchantShell>
  );
}

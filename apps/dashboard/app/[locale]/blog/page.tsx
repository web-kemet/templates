import {
  MerchantListFeedback,
  MerchantListRange,
} from "../../../components/merchant-list-feedback";
// Keep native form Origin without disclosing article URLs to external origins.
export const metadata = { referrer: "same-origin" as const };
import { message } from "@bubbles/locale/merchant-messages";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../lib/medusa-admin";
import { MerchantShell } from "../../../components/merchant-shell";
import { createBlog } from "../../../lib/blog-actions";
import { MerchantSubmit } from "../../../components/merchant-submit";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string; error?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const ar = locale === "ar",
    query = await searchParams;
  const rawPage = Number(query.page || 1);
  const page =
    Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(5000, rawPage) : 1;
  const base = `/${locale}/blog`;
  let result:
    | {
        posts: {
          id: string;
          draft: Record<string, string>;
          published: unknown;
          published_at: string | null;
        }[];
        count: number;
      }
    | undefined;
  try {
    result = await admin(`/blog-posts?offset=${(page - 1) * 20}`);
    if (
      !result ||
      !Array.isArray(result.posts) ||
      !Number.isSafeInteger(result.count) ||
      result.count < 0
    )
      result = undefined;
  } catch {}
  return (
    <MerchantShell locale={locale} active="blog">
      <div className="m-page-heading">
        <h1>{message(locale, "m0389")}</h1>
        {result && (
          <form action={createBlog}>
            <input type="hidden" name="locale" value={locale} />
            <MerchantSubmit>{message(locale, "m0569")}</MerchantSubmit>
          </form>
        )}
      </div>
      {query.error && <p role="alert">{message(locale, "m0570")}</p>}
      {!result ? (
        <MerchantListFeedback
          locale={locale}
          resource="articles"
          kind="error"
          href={page > 1 ? `${base}?page=${page}` : base}
        />
      ) : (
        <section className="m-panel">
          <p>{message(locale, "m0572")}</p>
          <MerchantListRange
            locale={locale}
            count={result.count}
            offset={(page - 1) * 20}
            size={result.posts.length}
          />
          {!result.posts.length ? (
            <MerchantListFeedback
              locale={locale}
              resource="articles"
              kind={page > 1 ? "page" : "empty"}
              href={base}
            />
          ) : (
            <ul>
              {result.posts.map((p) => (
                <li key={p.id}>
                  <a href={`/${locale}/blog/${p.id}`}>
                    {p.draft[`title_${locale}`] ||
                      p.draft.title_en ||
                      p.draft.title_ar ||
                      message(locale, "m0050")}
                  </a>{" "}
                  —{" "}
                  {p.published
                    ? message(locale, "m0013")
                    : message(locale, "m0014")}
                </li>
              ))}
            </ul>
          )}
          <nav className="m-pagination" aria-label={message(locale, "m0574")}>
            {page > 1 && result.posts.length > 0 && (
              <a href={`?page=${page - 1}`}>{message(locale, "m0154")}</a>
            )}
            {page * 20 < result.count && (
              <a href={`?page=${page + 1}`}>{message(locale, "m0155")}</a>
            )}
          </nav>
        </section>
      )}
    </MerchantShell>
  );
}

import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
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
  const page = Math.max(1, Math.min(5000, Math.trunc(Number(query.page) || 1)));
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
  } catch {}
  return (
    <MerchantShell locale={locale} active="blog">
      <div className="m-page-heading">
        <h1>{ar ? "المجلّة والمقالات" : "Journal & articles"}</h1>
        <form action={createBlog}>
          <input type="hidden" name="locale" value={locale} />
          <MerchantSubmit>{ar ? "مسودة جديدة" : "New draft"}</MerchantSubmit>
        </form>
      </div>
      {query.error && (
        <p role="alert">
          {ar ? "تعذّر إنشاء المسودة." : "Could not create draft."}
        </p>
      )}
      {!result ? (
        <p role="alert">
          {ar
            ? "تعذّر تحميل المقالات. تحقق من تطبيق ترحيل قاعدة البيانات."
            : "Articles unavailable. Ensure the blog database migration is applied."}
        </p>
      ) : (
        <section className="m-panel">
          <p>
            {ar
              ? "لا تُعرض المسودات في المتجر."
              : "Drafts are never shown in the storefront."}
          </p>
          {!result.posts.length ? (
            <p>
              {ar
                ? "لا توجد مقالات بعد. ابدأ بمسودة."
                : "No articles yet. Start with a draft."}
            </p>
          ) : (
            <ul>
              {result.posts.map((p) => (
                <li key={p.id}>
                  <a href={`/${locale}/blog/${p.id}`}>
                    {p.draft[`title_${locale}`] ||
                      p.draft.title_en ||
                      p.draft.title_ar ||
                      (ar ? "مسودة دون عنوان" : "Untitled draft")}
                  </a>{" "}
                  —{" "}
                  {p.published
                    ? ar
                      ? "منشور"
                      : "Published"
                    : ar
                      ? "مسودة"
                      : "Draft"}
                </li>
              ))}
            </ul>
          )}
          <nav
            className="m-pagination"
            aria-label={ar ? "صفحات المقالات" : "Article pages"}
          >
            {page > 1 && (
              <a href={`?page=${page - 1}`}>{ar ? "السابق" : "Previous"}</a>
            )}
            {page * 20 < result.count && (
              <a href={`?page=${page + 1}`}>{ar ? "التالي" : "Next"}</a>
            )}
          </nav>
        </section>
      )}
    </MerchantShell>
  );
}

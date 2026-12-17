import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import {
  admin,
  requireMerchant,
  AdminError,
} from "../../../../lib/medusa-admin";
import { MerchantShell } from "../../../../components/merchant-shell";
import { MerchantBlogEditor } from "../../../../components/merchant-blog-editor";
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !/^post_[a-zA-Z0-9]+$/.test(id)) notFound();
  await requireMerchant(locale);
  let post:
    | {
        draft: Record<string, string>;
        revision: string;
        published: Record<string, string> | null;
      }
    | undefined;
  try {
    post = (
      await admin<{
        post: {
          draft: Record<string, string>;
          revision: string;
          published: Record<string, string> | null;
        };
      }>(`/blog-posts?id=${id}`)
    ).post;
  } catch (e) {
    if (e instanceof AdminError && e.status === 404) notFound();
  }
  return (
    <MerchantShell locale={locale} active="blog">
      <a href={`/${locale}/blog`}>
        {locale === "ar" ? "العودة للمقالات" : "Back to articles"}
      </a>
      <h1>{locale === "ar" ? "تحرير المقال" : "Edit article"}</h1>
      {post ? (
        <MerchantBlogEditor
          id={id}
          locale={locale}
          initial={{
            values: post.draft,
            savedValues: post.draft,
            revision: post.revision,
            publishedSlug: post.published?.slug || null,
          }}
        />
      ) : (
        <p role="alert">
          {locale === "ar"
            ? "تعذّر تحميل المقال."
            : "Article unavailable. Reload to retry."}
        </p>
      )}
    </MerchantShell>
  );
}

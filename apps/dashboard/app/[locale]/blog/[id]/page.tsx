// Keep native form Origin without disclosing article URLs to external origins.
export const metadata = { referrer: "same-origin" as const };
import { message } from "@bubbles/locale/merchant-messages";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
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
      <a href={`/${locale}/blog`}>{message(locale, "m0566")}</a>
      <h1>{message(locale, "m0567")}</h1>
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
        <div role="alert" className="m-notice">
          <p>{message(locale, "m0568")}</p>
          <a className="m-button" href={`/${locale}/blog/${id}`}>
            {locale === "ar"
              ? "إعادة المحاولة"
              : locale === "tr"
                ? "Yeniden dene"
                : "Try again"}
          </a>
        </div>
      )}
    </MerchantShell>
  );
}

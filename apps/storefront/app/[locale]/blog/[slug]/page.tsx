import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { blogPost } from "../../../../lib/blog";
import { FurniStorefront } from "../../../../components/furni-storefront";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const post = await blogPost(slug);
  if (!post) return {};
  return {
    title: post[`title_${locale}`],
    description:
      post[`seo_${locale}`] || post[`excerpt_${locale}`] || undefined,
    openGraph: {
      type: "article",
      title: post[`title_${locale}`],
      description: post[`excerpt_${locale}`] || undefined,
      ...(post.cover.startsWith("https://")
        ? { images: [{ url: post.cover, alt: post[`alt_${locale}`] }] }
        : {}),
    },
  };
}
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale) || !(await blogPost(slug))) notFound();
  return <FurniStorefront locale={locale} page="article" query={{ slug }} />;
}

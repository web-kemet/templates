import "server-only";
import { cache } from "react";
import { store, CommerceError } from "./commerce";
export type BlogPost = {
  id: string;
  slug: string;
  title_en: string;
  title_ar: string;
  excerpt_en: string;
  excerpt_ar: string;
  body_en?: string;
  body_ar?: string;
  cover: string;
  alt_en: string;
  alt_ar: string;
  author_en: string;
  author_ar: string;
  seo_en: string;
  seo_ar: string;
  published_at: string;
};
export const blogPost = cache(async (slug: string) => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  try {
    return (
      await store<{ post: BlogPost }>(`/blog-posts/${encodeURIComponent(slug)}`)
    ).post;
  } catch (e) {
    if (e instanceof CommerceError && e.status === 404) return null;
    throw e;
  }
});
export async function blogPosts(offset = 0, limit = 12) {
  return store<{ posts: BlogPost[]; count: number }>(
    `/blog-posts?offset=${offset}&limit=${limit}`,
  );
}

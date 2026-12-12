import type { MedusaContainer } from "@medusajs/framework/types";
import { MedusaError, Modules } from "@medusajs/framework/utils";
import BlogModuleService from "../modules/blog/service";
import { brandRevision } from "./brand-settings";
export const blogDefaults = {
  slug: "",
  title_en: "",
  title_ar: "",
  excerpt_en: "",
  excerpt_ar: "",
  body_en: "",
  body_ar: "",
  cover: "",
  alt_en: "",
  alt_ar: "",
  author_en: "",
  author_ar: "",
  seo_en: "",
  seo_ar: "",
};
export type BlogDraft = typeof blogDefaults;
function invalid(message: string): never {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, message);
}
export function validateBlogDraft(
  input: unknown,
  publishing = false,
): BlogDraft {
  if (!input || typeof input !== "object" || Array.isArray(input))
    invalid("Article fields required");
  const source = input as Record<string, unknown>;
  const draft = { ...blogDefaults };
  for (const key of Object.keys(draft) as (keyof BlogDraft)[]) {
    const value = source[key];
    if (value !== undefined && typeof value !== "string")
      invalid("Article fields must be text");
    const text = ((value as string | undefined) || "")
      .replace(/\r\n/g, "\n")
      .trim();
    const max = key.startsWith("body_")
      ? 40000
      : key.startsWith("excerpt_")
        ? 500
        : key === "cover"
          ? 2000
          : key.startsWith("alt_")
            ? 300
            : key.startsWith("seo_")
              ? 320
              : 160;
    if (text.length > max || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text))
      invalid(`Invalid field: ${key}`);
    draft[key] = text;
  }
  if (draft.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(draft.slug))
    invalid("Use an ASCII lowercase slug with hyphens");
  if (draft.cover) {
    let safe =
      /^\/(?:media|bubbles)\/[a-zA-Z0-9_./%~-]+$/.test(draft.cover) &&
      !draft.cover.includes("..") &&
      !draft.cover.includes("%");
    try {
      const url = new URL(draft.cover);
      safe =
        url.protocol === "https:" &&
        !url.username &&
        !url.password &&
        !url.hash;
    } catch {}
    if (!safe) invalid("Use a media-library path or HTTPS cover URL");
  }
  if (publishing) {
    if (
      !draft.slug ||
      !draft.title_en ||
      !draft.title_ar ||
      !draft.body_en ||
      !draft.body_ar
    )
      invalid(
        "Publishing requires a slug, both titles and both article bodies",
      );
    if (draft.cover && (!draft.alt_en || !draft.alt_ar))
      invalid("Both cover image descriptions are required");
  }
  return draft;
}
export function blogService(scope: MedusaContainer) {
  return scope.resolve<BlogModuleService>("blog");
}
export function adminPost(post: {
  id: string;
  draft: Record<string, unknown>;
  published?: Record<string, unknown> | null;
  slug?: string | null;
  published_at?: Date | string | null;
  updated_at?: Date | string;
}) {
  const draft = validateBlogDraft(post.draft);
  return {
    id: post.id,
    draft,
    published: post.published ? validateBlogDraft(post.published) : null,
    published_at: post.published_at,
    revision: brandRevision({
      id: post.id,
      draft: post.draft,
      published: post.published,
      updated_at: post.updated_at,
    }),
  };
}
export async function saveBlog(
  scope: MedusaContainer,
  body: Record<string, unknown>,
) {
  if (
    !body ||
    !["create", "save", "publish", "unpublish"].includes(String(body.operation))
  )
    invalid("Unknown article operation");
  const service = blogService(scope);
  if (body.operation === "create")
    return adminPost(
      await service.createBlogPosts({ draft: validateBlogDraft(body.draft) }),
    );
  if (typeof body.id !== "string" || !/^post_[a-zA-Z0-9]+$/.test(body.id))
    invalid("Invalid article ID");
  return scope
    .resolve(Modules.LOCKING)
    .execute(`blog-post:${body.id}`, async () => {
      const current = await service.retrieveBlogPost(body.id as string);
      if (adminPost(current).revision !== body._revision)
        throw new MedusaError(
          MedusaError.Types.CONFLICT,
          "Article changed. Reload before saving.",
        );
      if (body.operation === "unpublish") {
        if (body.confirm !== true)
          invalid("Confirm removing this article from the public site");
        return adminPost(
          await service.updateBlogPosts({
            id: current.id,
            published: null,
            slug: null,
            published_at: null,
          }),
        );
      }
      const draft = validateBlogDraft(body.draft, body.operation === "publish");
      if (body.operation === "publish") {
        if (body.confirm !== true)
          invalid("Explicit publication confirmation is required");
        const existing = await service.listBlogPosts(
          { slug: draft.slug },
          { take: 2 },
        );
        if (existing.some((p) => p.id !== current.id))
          throw new MedusaError(
            MedusaError.Types.CONFLICT,
            "Published slug is already in use",
          );
        return adminPost(
          await service.updateBlogPosts({
            id: current.id,
            draft,
            published: draft,
            slug: draft.slug,
            published_at: current.published_at || new Date(),
          }),
        );
      }
      return adminPost(
        await service.updateBlogPosts({ id: current.id, draft }),
      );
    });
}
// Only published snapshots are ever projected into store responses. No arbitrary metadata.
export function publicPost(
  post: {
    id: string;
    published?: Record<string, unknown> | null;
    published_at?: Date | string | null;
  },
  summary = false,
) {
  if (!post.published || !post.published_at) return null;
  const p = validateBlogDraft(post.published, true);
  const { body_en, body_ar, ...fields } = p;
  return {
    id: post.id,
    ...fields,
    published_at: post.published_at,
    ...(summary ? {} : { body_en, body_ar }),
  };
}

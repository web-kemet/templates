import type { MedusaContainer } from "@medusajs/framework/types";
import {
  MedusaError,
  ContainerRegistrationKeys,
} from "@medusajs/framework/utils";
import { randomUUID } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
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
  if (
    Object.keys(source).some(
      (key) => !Object.prototype.hasOwnProperty.call(blogDefaults, key),
    )
  )
    invalid("Unknown article field");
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
/** PostgreSQL is the revision authority, including multiple tabs/processes of the one merchant.
 * No network call, shared-lock lease or cross-module workflow is required for an article write.
 */
export async function saveBlog(scope: MedusaContainer, raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    invalid("Article command required");
  const body = raw as Record<string, unknown>;
  const operation = body.operation;
  if (
    typeof operation !== "string" ||
    !["create", "save", "publish", "unpublish"].includes(operation)
  )
    invalid("Unknown article operation");
  const allowed =
    operation === "create"
      ? ["operation", "draft"]
      : operation === "unpublish"
        ? ["operation", "id", "_revision", "confirm"]
        : ["operation", "id", "_revision", "confirm", "draft"];
  if (Object.keys(body).some((k) => !allowed.includes(k)))
    invalid("Unknown article command field");
  const draft =
    operation === "unpublish"
      ? null
      : validateBlogDraft(body.draft, operation === "publish");
  if (
    operation !== "create" &&
    (typeof body.id !== "string" ||
      !/^post_[a-zA-Z0-9]+$/.test(body.id) ||
      typeof body._revision !== "string" ||
      !/^[a-f0-9]{64}$/.test(body._revision))
  )
    invalid("Article identity and revision required");
  if (
    (operation === "publish" || operation === "unpublish") &&
    body.confirm !== true
  )
    invalid("Explicit publication confirmation is required");
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  try {
    return await db.transaction(async (trx) => {
      if (operation === "create") {
        const [post] = await trx("blog_post")
          .insert({
            id: "post_" + randomUUID().replace(/-/g, ""),
            draft: JSON.stringify(draft),
          })
          .returning("*");
        return adminPost(post);
      }
      const current = await trx("blog_post")
        .where({ id: body.id as string })
        .whereNull("deleted_at")
        .forUpdate()
        .first();
      if (!current)
        throw new MedusaError(
          MedusaError.Types.NOT_FOUND,
          "Article unavailable",
        );
      if (adminPost(current).revision !== body._revision)
        throw new MedusaError(
          MedusaError.Types.CONFLICT,
          "Article changed. Copy your edits, then reload.",
        );
      const update: Record<string, unknown> = {
        updated_at: trx.raw("clock_timestamp()"),
      };
      if (operation === "unpublish")
        Object.assign(update, {
          published: null,
          slug: null,
          published_at: null,
        });
      else {
        update.draft = JSON.stringify(draft);
        if (operation === "publish")
          Object.assign(update, {
            published: JSON.stringify(draft),
            slug: draft!.slug,
            published_at: current.published_at || trx.raw("clock_timestamp()"),
          });
      }
      const [post] = await trx("blog_post")
        .where({ id: current.id })
        .update(update)
        .returning("*");
      return adminPost(post);
    });
  } catch (error) {
    if ((error as { code?: string })?.code === "23505")
      throw new MedusaError(
        MedusaError.Types.CONFLICT,
        "Published slug is already in use",
      );
    throw error;
  }
}
export function blogPagination(query: Record<string, unknown>, maximum = 12) {
  const integer = (
    value: unknown,
    fallback: number,
    min: number,
    max: number,
  ) => {
    if (value === undefined) return fallback;
    if (
      typeof value !== "string" ||
      !/^(0|[1-9][0-9]{0,5})$/.test(value) ||
      Number(value) < min ||
      Number(value) > max
    )
      invalid("Invalid article pagination");
    return Number(value);
  };
  return {
    offset: integer(query.offset, 0, 0, 100000),
    limit: integer(query.limit, maximum, 1, maximum),
  };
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

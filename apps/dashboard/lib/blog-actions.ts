"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { admin, requireMerchant, AdminError } from "./medusa-admin";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
export type BlogState = {
  values: Record<string, string>;
  savedValues: Record<string, string>;
  revision: string;
  publishedSlug: string | null;
  notice?:
    | "saved"
    | "published"
    | "unpublished"
    | "error"
    | "conflict"
    | "invalid";
};
export async function createBlog(form: FormData) {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  let id = "";
  try {
    const { post } = await admin<{ post: { id: string } }>("/blog-posts", {
      operation: "create",
      draft: {},
    });
    id = post.id;
  } catch {}
  if (!id) redirect(`/${locale}/blog?error=create`);
  revalidatePath(`/${locale}/blog`);
  redirect(`/${locale}/blog/${id}`);
}
export async function saveBlog(
  previous: BlogState,
  form: FormData,
): Promise<BlogState> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const values = Object.fromEntries(
    [...form.entries()].filter(
      ([key, value]) =>
        typeof value === "string" &&
        /^(?:slug|cover|(?:title|excerpt|author|seo|body|alt)_(?:en|ar))$/.test(
          key,
        ),
    ),
  ) as Record<string, string>;
  const operation = String(form.get("operation"));
  try {
    const { post } = await admin<{
      post: {
        draft: Record<string, string>;
        revision: string;
        published: Record<string, string> | null;
      };
    }>("/blog-posts", {
      id: form.get("id"),
      operation,
      _revision: previous.revision,
      confirm: form.get("confirm") === "on",
      ...(operation === "unpublish" ? {} : { draft: values }),
    });
    revalidatePath(`/${locale}/blog`);
    return {
      values: operation === "unpublish" ? values : post.draft,
      savedValues: post.draft,
      revision: post.revision,
      publishedSlug: post.published?.slug || null,
      notice:
        operation === "publish"
          ? "published"
          : operation === "unpublish"
            ? "unpublished"
            : "saved",
    };
  } catch (error) {
    return {
      ...previous,
      values,
      notice:
        error instanceof AdminError && error.status === 409
          ? "conflict"
          : error instanceof AdminError && error.status === 400
            ? "invalid"
            : "error",
    };
  }
}

"use server";
import { blogFormValues } from "./blog-form-state";
import { merchantLocale } from "@bubbles/locale/merchant";

import { admin, requireMerchant, AdminError } from "./medusa-admin";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
export type BlogState = {
  values: Record<string, string>;
  savedValues: Record<string, string>;
  fields?: string[];
  revision: string;
  publishedSlug: string | null;
  notice?:
    | "saved"
    | "published"
    | "unpublished"
    | "error"
    | "conflict"
    | "invalid"
    | "unconfirmed";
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
  const { values, fields } = blogFormValues(form);
  const operation = String(form.get("operation"));
  if (
    form.getAll("operation").length !== 1 ||
    !["save", "publish", "unpublish"].includes(operation) ||
    fields.length
  )
    return { ...previous, values, fields, notice: "invalid" };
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
      fields: [],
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
      fields: [],
      notice:
        error instanceof AdminError && error.status === 409
          ? "conflict"
          : error instanceof AdminError && error.status === 400
            ? "invalid"
            : error instanceof AdminError &&
                [401, 403, 404, 422].includes(error.status)
              ? "error"
              : "unconfirmed",
    };
  }
}

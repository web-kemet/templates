"use server";
import { admin, requireMerchant } from "./medusa-admin";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
export type BlogState = {
  values: Record<string, string>;
  revision: string;
  notice?: "saved" | "published" | "unpublished" | "error";
};
export async function createBlog(form: FormData) {
  const locale = form.get("locale") === "ar" ? "ar" : "en";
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
  const locale = form.get("locale") === "ar" ? "ar" : "en";
  await requireMerchant(locale);
  const values = Object.fromEntries(
    [...form.entries()].filter(
      ([k, v]) =>
        typeof v === "string" &&
        !k.startsWith("_") &&
        !["locale", "id", "operation", "confirm"].includes(k),
    ),
  ) as Record<string, string>;
  const operation = String(form.get("operation"));
  try {
    const { post } = await admin<{
      post: { draft: Record<string, string>; revision: string };
    }>("/blog-posts", {
      id: form.get("id"),
      operation,
      _revision: previous.revision,
      confirm: form.get("confirm") === "on",
      draft: values,
    });
    revalidatePath(`/${locale}/blog`);
    return {
      values: post.draft,
      revision: post.revision,
      notice:
        operation === "publish"
          ? "published"
          : operation === "unpublish"
            ? "unpublished"
            : "saved",
    };
  } catch {
    return { ...previous, values, notice: "error" };
  }
}

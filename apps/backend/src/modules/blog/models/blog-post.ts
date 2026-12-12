import { model } from "@medusajs/framework/utils";
export const BlogPost = model.define("blog_post", {
  id: model.id({ prefix: "post" }).primaryKey(),
  draft: model.json(),
  published: model.json().nullable(),
  slug: model.text().unique().nullable(),
  published_at: model.dateTime().nullable(),
});

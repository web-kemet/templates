import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { blogService, publicPost } from "../../../../lib/blog-posts";
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (
    typeof req.params.slug !== "string" ||
    req.params.slug.length > 160 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(req.params.slug)
  )
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Article unavailable");
  const [post] = await blogService(req.scope).listBlogPosts(
    { slug: req.params.slug, published_at: { $ne: null } },
    { take: 1 },
  );
  const article = post ? publicPost(post) : null;
  if (!article)
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Article unavailable");
  res.json({ post: article });
}

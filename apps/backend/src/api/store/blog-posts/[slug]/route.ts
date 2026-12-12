import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { blogService, publicPost } from "../../../../lib/blog-posts";
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const [post] = await blogService(req.scope).listBlogPosts(
    { slug: req.params.slug, published_at: { $ne: null } },
    { take: 1 },
  );
  const article = post ? publicPost(post) : null;
  if (!article)
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Article unavailable");
  res.json({ post: article });
}

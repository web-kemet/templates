import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  blogService,
  publicPost,
  blogPagination,
} from "../../../lib/blog-posts";
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store");
  const { offset, limit } = blogPagination(req.query);
  const [posts, count] = await blogService(req.scope).listAndCountBlogPosts(
    { published_at: { $ne: null } },
    { take: limit, skip: offset, order: { published_at: "DESC", id: "DESC" } },
  );
  res.json({
    posts: posts.map((p) => publicPost(p, true)).filter(Boolean),
    count,
    offset,
    limit,
  });
}

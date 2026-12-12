import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { blogService, publicPost } from "../../../lib/blog-posts";
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const offset = Math.max(
    0,
    Math.min(100000, Math.trunc(Number(req.query.offset) || 0)),
  );
  const limit = Math.max(
    1,
    Math.min(12, Math.trunc(Number(req.query.limit) || 12)),
  );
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

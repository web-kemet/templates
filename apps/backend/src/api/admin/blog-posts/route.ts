import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { adminPost, blogService, saveBlog } from "../../../lib/blog-posts";
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const id = typeof req.query.id === "string" ? req.query.id : undefined;
  const service = blogService(req.scope);
  if (id) {
    res.json({ post: adminPost(await service.retrieveBlogPost(id)) });
    return;
  }
  const offset = Math.max(
    0,
    Math.min(100000, Math.trunc(Number(req.query.offset) || 0)),
  );
  const [posts, count] = await service.listAndCountBlogPosts(
    {},
    { take: 20, skip: offset, order: { updated_at: "DESC", id: "DESC" } },
  );
  res.json({ posts: posts.map(adminPost), count, offset, limit: 20 });
}
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.json({
    post: await saveBlog(req.scope, req.body as Record<string, unknown>),
  });
}

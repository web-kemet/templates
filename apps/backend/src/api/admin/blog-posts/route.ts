import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  adminPost,
  blogService,
  saveBlog,
  blogPagination,
} from "../../../lib/blog-posts";
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  const id = typeof req.query.id === "string" ? req.query.id : undefined;
  const service = blogService(req.scope);
  if (id) {
    res.json({ post: adminPost(await service.retrieveBlogPost(id)) });
    return;
  }
  const { offset } = blogPagination(req.query, 20);
  const [posts, count] = await service.listAndCountBlogPosts(
    {},
    { take: 20, skip: offset, order: { updated_at: "DESC", id: "DESC" } },
  );
  res.json({ posts: posts.map(adminPost), count, offset, limit: 20 });
}
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  res.json({
    post: await saveBlog(req.scope, req.body as Record<string, unknown>),
  });
}

import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtemp, rm, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer } from "node:net";
import EmbeddedPostgres from "embedded-postgres";
const require = createRequire(
  new URL("../apps/backend/package.json", import.meta.url),
);
const { knex } = require("@medusajs/framework/mikro-orm/knex");
const {
  saveBlog,
  validateBlogDraft,
  publicPost,
  blogPagination,
} = require("./.medusa/server/src/lib/blog-posts.js");
const {
  Migration20261212095334: Migration,
} = require("./.medusa/server/src/modules/blog/migrations/Migration20261212095334.js");
test("article validation and pagination reject unsafe or malformed input", () => {
  for (const input of [
    { title_en: 3 },
    { slug: "UPPER" },
    { cover: "javascript:alert(1)" },
    { cover: "//evil.test/a" },
    { cover: "/media/../a" },
    { title_en: "a".repeat(161) },
    { isPublished: true },
  ])
    assert.throws(() => validateBlogDraft(input));
  assert.throws(() => validateBlogDraft({ slug: "valid" }, true));
  assert.equal(
    validateBlogDraft({ body_en: " <script>test</script>\r\ntext " }).body_en,
    "<script>test</script>\ntext",
  );
  for (const offset of ["NaN", "Infinity", "-1", "1.2", "100001", ["1"]])
    assert.throws(() => blogPagination({ offset }));
  assert.deepEqual(blogPagination({}), { offset: 0, limit: 12 });
});
test(
  "actual migration: draft isolation, stale tabs, slug races and unpublish on PostgreSQL",
  { timeout: 90000 },
  async () => {
    await mkdir(".local", { recursive: true });
    const dir = await mkdtemp(resolve(".local/blog-test-"));
    const server = createServer();
    await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
    const port = server.address().port;
    await new Promise((ok) => server.close(ok));
    const pg = new EmbeddedPostgres({
      databaseDir: resolve(dir, "data"),
      user: "blog_test",
      password: "synthetic_test_only",
      port,
      persistent: false,
      initdbFlags: ["--locale=C", "--lc-messages=C", "--encoding=UTF8"],
      postgresFlags: ["-h", "127.0.0.1"],
      onLog() {},
      onError() {},
    });
    let db,
      started = false;
    try {
      await pg.initialise();
      await pg.start();
      started = true;
      db = knex({
        client: "pg",
        connection: {
          host: "127.0.0.1",
          port,
          user: "blog_test",
          password: "synthetic_test_only",
          database: "postgres",
        },
        pool: { min: 0, max: 5 },
      });
      const migration = new Migration();
      await migration.up();
      for (const sql of migration.getQueries()) await db.raw(sql);
      const scope = { resolve: () => db };
      const draft = {
        slug: "article-one",
        title_en: "English",
        title_ar: "عربي",
        body_en: "<script>alert(1)</script>\n\nBody",
        body_ar: "مقال",
      };
      let post = await saveBlog(scope, { operation: "create", draft });
      assert.equal(
        publicPost(await db("blog_post").where({ id: post.id }).first()),
        null,
      );
      const publish = (p) =>
        saveBlog(scope, {
          id: p.id,
          _revision: p.revision,
          operation: "publish",
          confirm: true,
          draft: p.draft,
        });
      post = await publish(post);
      assert.equal(post.published.title_en, "English");
      const stale = post;
      post = await saveBlog(scope, {
        id: post.id,
        _revision: post.revision,
        operation: "save",
        draft: { ...draft, title_en: "Edited" },
      });
      let row = await db("blog_post").where({ id: post.id }).first();
      assert.equal(publicPost(row).title_en, "English");
      assert.equal(publicPost(row, true).body_en, undefined);
      await assert.rejects(() => publish(stale));
      const results = await Promise.allSettled(
        [1, 2].map((i) =>
          saveBlog(scope, {
            id: post.id,
            _revision: post.revision,
            operation: "save",
            draft: { ...post.draft, title_en: "Tab " + i },
          }),
        ),
      );
      assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
      post = results.find((r) => r.status === "fulfilled").value;
      post = await publish({
        ...post,
        draft: { ...post.draft, slug: "new-url" },
      });
      assert.equal(
        (await db("blog_post").where({ slug: "article-one" })).length,
        0,
      );
      const others = await Promise.all(
        ["first", "second"].map((slug) =>
          saveBlog(scope, { operation: "create", draft: { ...draft, slug } }),
        ),
      );
      const race = await Promise.allSettled(
        others.map((p) =>
          publish({ ...p, draft: { ...p.draft, slug: "same-url" } }),
        ),
      );
      assert.equal(race.filter((r) => r.status === "fulfilled").length, 1);
      assert.equal(race.filter((r) => r.status === "rejected").length, 1);
      post = await saveBlog(scope, {
        id: post.id,
        _revision: post.revision,
        operation: "unpublish",
        confirm: true,
      });
      row = await db("blog_post").where({ id: post.id }).first();
      assert.equal(publicPost(row), null);
      assert.equal(row.slug, null);
      assert.equal(post.draft.slug, "new-url");
      await db.destroy();
      db = knex({
        client: "pg",
        connection: {
          host: "127.0.0.1",
          port,
          user: "blog_test",
          password: "synthetic_test_only",
          database: "postgres",
        },
      });
      assert.equal(
        (await db("blog_post").where({ id: post.id }).first()).draft.slug,
        "new-url",
      );
    } finally {
      if (db) await db.destroy();
      if (started) await pg.stop();
      await rm(dir, { recursive: true, force: true });
    }
  },
);

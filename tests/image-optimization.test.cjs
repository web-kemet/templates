const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("apps/backend/package.json"));
const sharp = req("sharp");
const { optimizeImage } = req("./.medusa/server/src/lib/optimize-image.js");

test("resize landscape/portrait, preserve small dimensions, strip metadata and emit WebP", async () => {
  for (const [w, h, ew, eh] of [
    [3000, 1500, 2000, 1000],
    [1500, 3000, 1000, 2000],
    [80, 60, 80, 60],
  ]) {
    const input = await sharp({
      create: { width: w, height: h, channels: 3, background: "red" },
    })
      .jpeg()
      .withMetadata()
      .toBuffer();
    const result = await optimizeImage(input.toString("base64"));
    const info = await sharp(result.data).metadata();
    assert.equal(info.format, "webp");
    assert.equal(info.width, ew);
    assert.equal(info.height, eh);
    assert.equal(info.exif, undefined);
    assert.equal(info.icc, undefined);
  }
});
test("reject malformed, unsupported, oversize bytes and pixel bombs", async () => {
  for (const input of [
    undefined,
    "",
    "not-base64",
    Buffer.from("garbage").toString("base64"),
    Buffer.alloc(5 * 1024 * 1024 + 1).toString("base64"),
    Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>',
    ).toString("base64"),
  ])
    await assert.rejects(optimizeImage(input));
  const huge = await sharp({
    create: { width: 5000, height: 4100, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  await assert.rejects(optimizeImage(huge.toString("base64")));
});
test("product endpoint stores only transformed bytes with generated names", async () => {
  const { POST } = req("./.medusa/server/src/api/admin/product-media/route.js");
  const input = await sharp({
    create: { width: 40, height: 50, channels: 3, background: "blue" },
  })
    .png()
    .toBuffer();
  let stored;
  await POST(
    {
      body: { content: input.toString("base64"), filename: "../../evil.svg" },
      scope: {
        resolve() {
          return {
            async createFiles(files) {
              stored = files;
              return [
                { id: "file_1", url: "https://example.com/static/test.webp" },
              ];
            },
          };
        },
      },
    },
    {
      json(result) {
        assert.equal(result.files[0].id, "file_1");
      },
    },
  );
  assert.match(stored[0].filename, /^product-[a-f0-9-]+\.webp$/);
  assert.equal(stored[0].access, "public");
  assert.equal(
    (await sharp(Buffer.from(stored[0].content, "base64")).metadata()).format,
    "webp",
  );
});
test("auto-orients before resizing", async () => {
  const input = await sharp({
    create: { width: 3000, height: 1500, channels: 3, background: "green" },
  })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();
  const result = await optimizeImage(input.toString("base64"));
  assert.equal(result.info.width, 1000);
  assert.equal(result.info.height, 2000);
});
test("rejects animated GIF and animated WebP", async () => {
  const gif = Buffer.from(
    "R0lGODlhAQABAIAAAAAAAP///yH5BAAAAAAALAAAAAABAAEAAAIBRAA7",
    "base64",
  );
  await assert.rejects(optimizeImage(gif.toString("base64")));
  const a = await sharp({
    create: { width: 10, height: 10, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  const b = await sharp({
    create: { width: 10, height: 10, channels: 3, background: "blue" },
  })
    .png()
    .toBuffer();
  const frames = await sharp([a, b], { join: { animated: true } })
    .webp({ loop: 0, delay: [100, 100] })
    .toBuffer();
  assert.equal((await sharp(frames).metadata()).pages, 2);
  await assert.rejects(optimizeImage(frames.toString("base64")));
});
test("native local provider persists bytes across service recreation and deletes correctly", async () => {
  const { mkdtemp, rm, access } = require("node:fs/promises");
  const { tmpdir } = require("node:os");
  const FileLocal = req("@medusajs/medusa/file-local").default.services[0];
  const dir = await mkdtemp(resolve(tmpdir(), "dukkanova-media-"));
  const options = {
    upload_dir: dir,
    private_upload_dir: resolve(dir, "../unused-private"),
    backend_url: "https://api.example.test/static",
  };
  const input = await sharp({
    create: { width: 10, height: 10, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  const result = await optimizeImage(input.toString("base64"));
  try {
    const first = new FileLocal({}, options);
    const file = await first.upload({
      filename: "test.webp",
      mimeType: "image/webp",
      content: result.data.toString("base64"),
      access: "public",
    });
    assert.match(file.url, /^https:\/\/api\.example\.test\/static\//);
    const second = new FileLocal({}, options);
    await access(resolve(dir, file.key));
    assert.equal(
      (await sharp(resolve(dir, file.key)).metadata()).format,
      "webp",
    );
    await second.delete({ fileKey: file.key });
    await assert.rejects(access(resolve(dir, file.key)));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

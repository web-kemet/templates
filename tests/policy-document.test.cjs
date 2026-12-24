const test = require("node:test"),
  assert = require("node:assert/strict");
const { createRequire } = require("node:module"),
  { resolve } = require("node:path");
const req = createRequire(resolve("apps/backend/package.json"));
const root = "./.medusa/server/src/";
const { extractPolicy } = req(root + "lib/policy-document/service.js");
const { checkedDocx } = req(root + "lib/policy-document/docx.js");
const { canonicalZip } = req(root + "lib/zip-records.js");
const { docx, pdf } = require("../scripts/fixtures/policy-documents.cjs");
test("isolated workers extract actual UTF-8 TXT, DOCX Unicode and text PDF", async () => {
  assert.equal(
    (
      await extractPolicy(
        Buffer.from("\uFEFFPrivacy صابون Çilek\r\nLine two"),
        "txt",
      )
    ).text,
    "Privacy صابون Çilek\nLine two",
  );
  const JSZip = createRequire(req.resolve("mammoth"))("jszip");
  const zip = await JSZip.loadAsync(
    docx("Terms صابون Çilek\nSecond paragraph <script>plain only</script>"),
  );
  const compressed = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
  });
  const text = (await extractPolicy(compressed, "docx")).text;
  assert.match(text, /Terms صابون Çilek/);
  assert.match(text, /<script>plain only<\/script>/);
  assert.match(
    (await extractPolicy(pdf(), "pdf")).text,
    /Privacy policy from PDF/,
  );
});
test("no-text, over-page, output limits and malformed/invalid UTF-8 fail without partial output", async () => {
  await assert.rejects(extractPolicy(pdf(""), "pdf"), /no_text/);
  await assert.rejects(extractPolicy(pdf("Page", 21), "pdf"), /page_limits/);
  await assert.rejects(
    extractPolicy(docx("x".repeat(20001)), "docx"),
    /text_limits/,
  );
  await assert.rejects(
    extractPolicy(Buffer.from([0xff, 0xfe]), "txt"),
    /invalid_document/,
  );
  await assert.rejects(
    extractPolicy(Buffer.from("not a Word file"), "docx"),
    /invalid_document/,
  );
  await assert.rejects(
    extractPolicy(Buffer.alloc(2 * 1024 * 1024 + 1), "pdf"),
    /file_limits/,
  );
  await assert.rejects(
    extractPolicy(Buffer.from("legacy"), "doc"),
    /file_limits/,
  );
});
test("DOCX archive preflight rejects ambiguous paths, macros, active content, entities and expansion metadata", () => {
  for (const entry of [
    { name: "word/vbaProject.bin", data: Buffer.from("x") },
    { name: "../word/document.xml", data: Buffer.from("x") },
    {
      name: "word/extra.xml",
      data: Buffer.from('<!DOCTYPE root [<!ENTITY x "example">]><root/>'),
    },
    { name: "word/altChunk1.xml", data: Buffer.from("<root/>") },
    { name: "word/extra.xml", data: Buffer.from("<w:object/>") },
    { name: "word/document.xml", data: Buffer.from("<root/>") },
  ])
    assert.throws(() => checkedDocx(docx("Policy", { entries: [entry] })));
  const b = docx();
  const pos = b.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  b.writeUInt32LE(9 * 1024 * 1024, pos + 24);
  assert.throws(() => checkedDocx(b));
  assert.throws(() =>
    checkedDocx(
      docx("Policy", {
        entries: [
          { name: "word/utf16.xml", data: Buffer.from("<root/>", "utf16le") },
        ],
      }),
    ),
  );
  const corrupt = docx();
  corrupt[50] ^= 1;
  assert.throws(() => checkedDocx(corrupt));
  assert.throws(() =>
    checkedDocx(
      canonicalZip([
        { name: "[Content_Types].xml", data: Buffer.from("<Types/>") },
      ]),
    ),
  );
});
test("concurrent work is rejected, authenticated endpoint gates and sanitized errors", async () => {
  const pending = extractPolicy(
    Buffer.from("Concurrent private policy"),
    "txt",
  );
  await assert.rejects(extractPolicy(Buffer.from("second"), "txt"), /busy/);
  await pending;
  const { POST } = req(root + "api/admin/policy-documents/extract/route.js");
  for (const actor of [
    undefined,
    { actor_type: "customer", actor_id: "cus_one" },
    { actor_type: "api-key", actor_id: "key_one" },
  ]) {
    let status = 200;
    await POST(
      { auth_context: actor, body: {} },
      {
        setHeader() {},
        status(v) {
          status = v;
          return this;
        },
        json() {},
      },
    );
    assert.equal(status, 403);
  }
  let status = 200,
    body;
  const response = {
    setHeader() {},
    status(v) {
      status = v;
      return this;
    },
    json(v) {
      body = v;
    },
  };
  await POST(
    {
      auth_context: { actor_type: "user", actor_id: "user_one" },
      body: { format: "doc", content: "bGVnYWN5" },
    },
    response,
  );
  assert.equal(status, 400);
  assert.equal(body.code, "invalid_document");
  await POST(
    {
      auth_context: { actor_type: "user", actor_id: "user_one" },
      body: { format: "txt", content: "%%%" },
    },
    response,
  );
  assert.equal(status, 400);
});

test("valid authenticated extraction is private and the per-process request budget rejects excess work", async () => {
  const { POST } = req(root + "api/admin/policy-documents/extract/route.js");
  let status = 200,
    body;
  const headers = {};
  await POST(
    {
      auth_context: { actor_type: "user", actor_id: "user_one" },
      body: {
        format: "txt",
        content: Buffer.from("Reviewed private text").toString("base64"),
      },
    },
    {
      setHeader(k, v) {
        headers[k] = v;
      },
      status(v) {
        status = v;
        return this;
      },
      json(v) {
        body = v;
      },
    },
  );
  assert.equal(status, 200);
  assert.deepEqual(body, { text: "Reviewed private text" });
  assert.equal(headers["Cache-Control"], "private, no-store");
  await assert.rejects(
    extractPolicy(Buffer.from("over budget"), "txt"),
    /busy/,
  );
});

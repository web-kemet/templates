// Functional compatibility of maintained dependency patches. No exploit/attack fixtures.
const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire, Module } = require("node:module");
const {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  rm,
  copyFile,
} = require("node:fs/promises");
const { readFileSync } = require("node:fs");
const { resolve, join, dirname } = require("node:path");
const { tmpdir } = require("node:os");
const { Readable } = require("node:stream");
const { pathToFileURL } = require("node:url");
const root = resolve(__dirname, "..");
const backend = createRequire(join(root, "apps/backend/package.json"));
const medusa = createRequire(backend.resolve("@medusajs/medusa/package.json"));
const bundler = createRequire(medusa.resolve("@medusajs/bundler"));
const nft = createRequire(bundler.resolve("@vercel/nft/package.json"));
const npg = createRequire(nft.resolve("@mapbox/node-pre-gyp/package.json"));
const schedule = medusa("node-schedule");
const tar = npg("tar");
function command(fn, gyp, args = []) {
  return new Promise((ok, fail) => {
    const timeout = setTimeout(
      () => fail(Error("Patched command callback timed out")),
      5000,
    );
    let count = 0;
    fn(gyp, args, (error) => {
      count++;
      clearTimeout(timeout);
      if (count !== 1) throw Error("Callback called more than once");
      if (error) fail(error);
      else ok();
    });
  });
}
function patchedInstall(fetcher, s3) {
  const path = npg.resolve("./lib/install.js");
  const m = new Module(path, module);
  m.filename = path;
  m.paths = Module._nodeModulePaths(dirname(path));
  const original = m.require.bind(m);
  m.require = (id) =>
    id === "node-fetch"
      ? fetcher
      : id === "./util/s3_setup.js" && s3
        ? s3
        : original(id);
  m._compile(readFileSync(path, "utf8"), path);
  return m.exports;
}
function fixture(dir, host) {
  return {
    package_json: {
      name: "local-native-fixture",
      version: "1.0.0",
      main: "index.js",
      binary: {
        module_name: "fixture",
        module_path: join(dir, "native"),
        host,
        remote_path: "",
        package_name: "fixture.tgz",
      },
    },
    opts: {
      target_arch: process.arch === "arm64" ? "x64" : "arm64",
      "fallback-to-build": false,
    },
    todo: [],
  };
}
test(
  "patched archive package/file install/testpackage retain nested bytes and completion/error callbacks",
  { timeout: 20000 },
  async () => {
    const dir = await mkdtemp(join(root, ".local/dependency-archive-"));
    const oldCwd = process.cwd();
    try {
      process.chdir(dir);
      const gyp = fixture(dir, pathToFileURL(join(dir, "mirror/")).href);
      await mkdir(join(dir, "native/sub"), { recursive: true });
      await mkdir(join(dir, "mirror"));
      await writeFile(
        join(dir, "native/fixture.node"),
        "synthetic cross-architecture payload",
      );
      await writeFile(
        join(dir, "native/sub/data.bin"),
        Buffer.from([0, 255, 1, 2]),
      );
      await writeFile(
        join(dir, "native/.private"),
        "excluded by existing package filter",
      );
      await command(npg("./lib/package.js"), gyp);
      const packed = join(dir, "build/stage/fixture.tgz");
      assert.ok((await readFile(packed)).length > 0);
      await copyFile(packed, join(dir, "mirror/fixture.tgz"));
      await rm(join(dir, "native"), { recursive: true });
      await command(npg("./lib/install.js"), gyp);
      assert.equal(
        await readFile(join(dir, "native/fixture.node"), "utf8"),
        "synthetic cross-architecture payload",
      );
      assert.deepEqual(
        await readFile(join(dir, "native/sub/data.bin")),
        Buffer.from([0, 255, 1, 2]),
      );
      await assert.rejects(() => readFile(join(dir, "native/.private")));
      // Cross-architecture fixture intentionally exercises packaging, not dlopen/native admission.
      await rm(join(dir, "native"), { recursive: true });
      await command(npg("./lib/testpackage.js"), gyp);
      assert.deepEqual(
        await readFile(join(dir, "native/sub/data.bin")),
        Buffer.from([0, 255, 1, 2]),
      );
      await rm(join(dir, "native"), { recursive: true });
      await writeFile(join(dir, "mirror/fixture.tgz"), "not an archive");
      await assert.rejects(() => command(npg("./lib/install.js"), gyp));
    } finally {
      process.chdir(oldCwd);
      await rm(dir, { recursive: true, force: true });
    }
  },
);
test(
  "patched downloaded and authenticated extraction wait for archive writes; stream errors reject",
  { timeout: 20000 },
  async () => {
    const dir = await mkdtemp(join(root, ".local/dependency-stream-"));
    const oldAccess = process.env.AWS_ACCESS_KEY_ID,
      oldSecret = process.env.AWS_SECRET_ACCESS_KEY;
    try {
      await mkdir(join(dir, "source/native"), { recursive: true });
      const bytes = Buffer.alloc(2 * 1024 * 1024, 17);
      await writeFile(join(dir, "source/native/fixture.node"), bytes);
      const archive = join(dir, "fixture.tgz");
      await tar.create(
        { cwd: join(dir, "source"), file: archive, gzip: true },
        ["native"],
      );
      const content = await readFile(archive);
      const gyp = fixture(dir, "https://example.invalid/");
      let requests = 0;
      await command(
        patchedInstall(async () => {
          requests++;
          return {
            ok: true,
            body: Readable.from([
              content.subarray(0, 13),
              content.subarray(13),
            ]),
          };
        }),
        gyp,
      );
      assert.equal(requests, 1);
      assert.deepEqual(await readFile(join(dir, "native/fixture.node")), bytes);
      await rm(join(dir, "native"), { recursive: true });
      await assert.rejects(() =>
        command(
          patchedInstall(async () => ({
            ok: true,
            body: Readable.from(
              (async function* () {
                throw Error("synthetic source error");
              })(),
            ),
          })),
          gyp,
        ),
      );
      await rm(join(dir, "native"), { recursive: true, force: true });
      process.env.AWS_ACCESS_KEY_ID = "synthetic";
      process.env.AWS_SECRET_ACCESS_KEY = "synthetic";
      const s3 = {
        detect: () => ({ prefix: "", bucket: "synthetic" }),
        get_s3: () => ({
          getObject(_opts, callback) {
            callback(null, { Body: content });
          },
        }),
      };
      await command(
        patchedInstall(async () => ({ ok: false, status: 403 }), s3),
        gyp,
      );
      assert.deepEqual(await readFile(join(dir, "native/fixture.node")), bytes);
    } finally {
      if (oldAccess === undefined) delete process.env.AWS_ACCESS_KEY_ID;
      else process.env.AWS_ACCESS_KEY_ID = oldAccess;
      if (oldSecret === undefined) delete process.env.AWS_SECRET_ACCESS_KEY;
      else process.env.AWS_SECRET_ACCESS_KEY = oldSecret;
      await rm(dir, { recursive: true, force: true });
    }
  },
);
test("native binary discovery tracing still follows actual installed optional modules", async () => {
  const { nodeFileTrace } = bundler("@vercel/nft");
  const entry = backend.resolve("sharp");
  const result = await nodeFileTrace([entry], {
    base: root,
    processCwd: join(root, "apps/backend"),
  });
  assert.ok(result.fileList.size > 5);
  assert.ok(
    [...result.fileList].some((path) => path.endsWith(".node")),
    "trace includes a native sharp binary",
  );
});
test("patched scheduler preserves cron UTC/timezone/start-end/recurrence and rejects invalid rules", () => {
  const jobs = [];
  try {
    for (const [rule, next] of [
      ["* * * * *", "00:01"],
      ["*/5 * * * *", "00:05"],
      ["*/10 * * * *", "00:10"],
    ]) {
      const job = schedule.scheduleJob(
        `production-rule-${next}`,
        { rule, start: new Date("2030-01-01T00:00:00Z"), tz: "UTC" },
        () => {},
      );
      jobs.push(job);
      assert.ok(job);
      assert.equal(
        job.nextInvocation().toISOString(),
        `2030-01-01T${next}:00.000Z`,
      );
    }
    const utc = schedule.scheduleJob(
      "compat-utc",
      { rule: "0 9 * * *", start: new Date("2030-01-01T00:00:00Z"), tz: "UTC" },
      () => {},
    );
    jobs.push(utc);
    assert.ok(utc);
    assert.equal(
      utc.nextInvocation().toISOString(),
      "2030-01-01T09:00:00.000Z",
    );
    const istanbul = schedule.scheduleJob(
      "compat-tr",
      {
        rule: "0 9 * * *",
        start: new Date("2030-01-01T00:00:00Z"),
        tz: "Europe/Istanbul",
      },
      () => {},
    );
    jobs.push(istanbul);
    assert.ok(istanbul);
    assert.equal(
      istanbul.nextInvocation().toISOString(),
      "2030-01-01T06:00:00.000Z",
    );
    assert.equal(
      schedule.scheduleJob("invalid-cron", "not a cron rule", () => {}),
      null,
    );
    assert.equal(
      schedule.scheduleJob(
        "past-end",
        {
          rule: "0 9 * * *",
          start: new Date("2030-01-01T00:00:00Z"),
          end: new Date("2030-01-01T01:00:00Z"),
          tz: "UTC",
        },
        () => {},
      ),
      null,
    );
    const rule = new schedule.RecurrenceRule();
    rule.tz = "UTC";
    rule.hour = 12;
    rule.minute = 30;
    assert.equal(
      rule.nextInvocationDate(new Date("2030-01-01T00:00:00Z")).toISOString(),
      "2030-01-01T12:30:00.000Z",
    );
    assert.equal(
      utc.reschedule({
        rule: "0 10 * * *",
        start: new Date("2030-01-01T00:00:00Z"),
        tz: "UTC",
      }),
      true,
    );
    assert.equal(
      utc.nextInvocation().toISOString(),
      "2030-01-01T10:00:00.000Z",
    );
  } finally {
    for (const job of jobs) if (job) job.cancel();
  }
});
test(
  "patched scheduler fires a one-off exactly once and cancels another",
  { timeout: 10000 },
  async () => {
    let calls = 0;
    const canceled = schedule.scheduleJob(
      "compat-cancel",
      new Date(Date.now() + 1000),
      () => {
        throw Error("Canceled job fired");
      },
    );
    try {
      assert.equal(canceled.cancel(), true);
      await new Promise((ok, fail) => {
        const timeout = setTimeout(
          () => fail(Error("Scheduler did not fire")),
          5000,
        );
        const j = schedule.scheduleJob(
          "compat-once",
          new Date(Date.now() + 200),
          () => {
            calls++;
            clearTimeout(timeout);
            ok();
          },
        );
        assert.ok(j);
      });
      assert.equal(calls, 1);
      assert.equal(schedule.scheduledJobs["compat-once"], undefined);
      assert.equal(schedule.scheduledJobs["compat-cancel"], undefined);
    } finally {
      canceled.cancel();
    }
  },
);

test("frozen Docker installation receives maintained patch files before dependency installation", () => {
  const docker = readFileSync(join(root, "Dockerfile"), "utf8");
  assert.ok(docker.indexOf("COPY patches ./patches") >= 0);
  assert.ok(
    docker.indexOf("COPY patches ./patches") <
      docker.indexOf("RUN pnpm install --frozen-lockfile"),
  );
});

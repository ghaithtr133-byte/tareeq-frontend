/* eslint-disable @typescript-eslint/no-require-imports -- isolated TypeScript loader. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const ts = require("typescript");

function load(relativePath, overrides = {}) {
  const filename = path.resolve(__dirname, "..", relativePath);
  const compiled = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS }, fileName: filename,
  }).outputText;
  const instance = new Module(filename, module);
  instance.filename = filename;
  instance.paths = Module._nodeModulePaths(path.dirname(filename));
  const originalRequire = instance.require.bind(instance);
  instance.require = (name) => name in overrides ? overrides[name] : originalRequire(name);
  instance._compile(compiled, filename);
  return instance.exports;
}

const { getFeaturedFirstPage } = load("lib/featured-first-pagination.ts");

function list(records, params) {
  const excluded = new Set((params.excludeIds ?? "").split(",").filter(Boolean));
  const filtered = records.filter((record) => !excluded.has(record.id) && (params.featured === undefined || String(record.featured) === params.featured));
  const page = params.page ?? 1, limit = params.limit ?? 4;
  return Promise.resolve({ items: filtered.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: filtered.length, totalPages: Math.ceil(filtered.length / limit) } });
}

test("featured-first creates one deduplicated virtual sequence across page boundaries", async () => {
  const records = ["n1", "f1", "n2", "f2", "n3", "f3", "n4", "f4", "n5", "f5", "n6", "f6", "n7"].map((id) => ({ id, featured: id.startsWith("f") }));
  const first = await getFeaturedFirstPage({ page: 1, limit: 4 }, (params) => list(records, params));
  const second = await getFeaturedFirstPage({ page: 2, limit: 4 }, (params) => list(records, params));
  const third = await getFeaturedFirstPage({ page: 3, limit: 4 }, (params) => list(records, params));
  assert.deepEqual(first.items.map((item) => item.id), ["f1", "f2", "f3", "f4"]);
  assert.deepEqual(second.items.map((item) => item.id), ["f5", "n1", "n2", "n3"]);
  assert.deepEqual(third.items.map((item) => item.id), ["n4", "n5", "n6", "f6"]);
  assert.equal(first.pagination.total, 13);
  assert.equal(second.pagination.totalPages, 4);
  assert.equal(new Set([...first.items, ...second.items, ...third.items].map((item) => item.id)).size, 12);
});

test("featured promotion relies on the documented Backend default while the remaining request preserves sorting", async () => {
  const calls = [];
  const records = [{ id: "f1", featured: true }, { id: "n1", featured: false }];
  await getFeaturedFirstPage({ page: 1, limit: 2, search: "query", sort: "newest" }, (params) => { calls.push(params); return list(records, params); });
  assert.deepEqual(calls[0], { page: 1, limit: 5, search: "query", featured: "true" });
  assert.equal(calls[1].sort, "newest");
  assert.equal(calls[1].excludeIds, "f1");
});

test("an explicit featured filter retains the Backend sequence without a redundant promotion request", async () => {
  const calls = [];
  const records = [{ id: "n1", featured: false }, { id: "n2", featured: false }];
  const result = await getFeaturedFirstPage({ page: 1, limit: 2, featured: "false" }, (params) => { calls.push(params); return list(records, params); });
  assert.deepEqual(result.items.map((item) => item.id), ["n1", "n2"]);
  assert.equal(calls.length, 1);
  calls.length = 0;
  await getFeaturedFirstPage({ page: 1, limit: 2, featured: "true" }, (params) => { calls.push(params); return list([{ id: "f1", featured: true }], params); });
  assert.equal(calls.length, 1);
});

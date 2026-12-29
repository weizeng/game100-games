import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import worker from "./game100-download.mjs";

test("App catalog and downloads use the same public origin", async (t) => {
  const origin = "https://game100.dfdf.in";
  const upstream = "https://raw.githubusercontent.com/weizeng/game100-games/main";
  const archive = await readFile(new URL("../../airhockey.zip", import.meta.url));
  const game = { id: "airhockey", name: "气垫球", version: 17, size: archive.length, url: upstream + "/airhockey.zip" };
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    calls.push([url, options.method, options.headers?.get("Range"), options.headers?.get("If-Range")]);
    if (url === upstream + "/manifest.json") {
      return Response.json({ updated: "2026-12-28", featured: [game.id], games: [game] });
    }
    if (url !== upstream + "/airhockey.zip?v=17") return new Response(null, { status: 404 });
    const range = options.headers?.get("Range");
    const headers = new Headers({ "Accept-Ranges": "bytes", ETag: '"archive"' });
    if (range === "bytes=9999999-") {
      headers.set("Content-Range", "bytes */" + archive.length);
      return new Response(null, { status: 416, headers });
    }
    const bytes = range === "bytes=2-5" ? archive.subarray(2, 6) : archive;
    headers.set("Content-Length", bytes.length);
    if (range) headers.set("Content-Range", "bytes 2-5/" + archive.length);
    return new Response(options.method === "HEAD" ? null : bytes, { status: range ? 206 : 200, headers });
  });

  const manifest = await worker.fetch(new Request(origin + "/manifest.json?cb=3"));
  assert.equal(manifest.status, 200);
  const catalog = await manifest.json();
  const zip = origin + "/game-packs/airhockey.zip?v=17";
  assert.deepEqual(catalog, { updated: "2026-12-28", featured: [game.id], games: [{ ...game, url: zip }] });
  const file = await worker.fetch(new Request(zip));
  assert.equal(file.status, 200);
  assert.equal(file.headers.get("Content-Type"), "application/zip");
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), archive);
  const partial = await worker.fetch(new Request(zip, { headers: { Range: "bytes=2-5", "If-Range": '"archive"' } }));
  assert.equal(partial.status, 206);
  assert.equal(partial.headers.get("Content-Range"), "bytes 2-5/" + archive.length);
  assert.deepEqual(Buffer.from(await partial.arrayBuffer()), archive.subarray(2, 6));
  assert.deepEqual(calls.at(-1).slice(1), ["GET", "bytes=2-5", '"archive"']);
  const head = await worker.fetch(new Request(zip, { method: "HEAD" }));
  assert.equal(await head.text(), "");
  assert.equal(head.headers.get("Content-Length"), String(archive.length));
  const impossible = await worker.fetch(new Request(zip, { headers: { Range: "bytes=9999999-" } }));
  assert.equal(impossible.status, 416);
  assert.equal(impossible.headers.get("Content-Range"), "bytes */" + archive.length);
  assert.equal((await worker.fetch(new Request(origin + "/game-packs/missing.zip?v=17"))).status, 404);
  assert.equal((await worker.fetch(new Request(origin + "/game-packs/airhockey.zip?v=bad"))).status, 400);
  const web = await (await worker.fetch(new Request(origin + "/catalog.json"))).json();
  assert.equal(web.games[0].url, undefined);
  assert.equal(web.games[0].name, game.name);
});

const publicOrigin = "https://game100.dfdf.in";
const updateSource = "https://raw.githubusercontent.com/weizeng/game100-games/main/app.json";
const releaseSource = "https://github.com/weizeng/game100-games/releases/download";
const apkPathPattern = /^\/game100-direct-(\d+(?:\.\d+){1,3})\.apk$/;

const rawSource = "https://raw.githubusercontent.com/weizeng/game100-games/main";
const gamePathPattern = /^\/games\/([a-z0-9][a-z0-9-]{0,63})\/?$/;

async function servePublicFile(request, sourcePath, contentType, ttl) {
  const source = await fetch(rawSource + sourcePath, { method: request.method });
  if (source.status === 404) return new Response("Game not found.", { status: 404 });
  if (!source.ok) return unavailable();

  return new Response(source.body, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": `public, max-age=${ttl}`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

const feedbackEndpoint = "https://whhwkfqrrqukfwqzqpif.supabase.co/rest/v1/feedbacks";
const feedbackAnonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndoaHdrZnFycnF1a2Z3cXpxcGlmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI4MDEzMTksImV4cCI6MjEwODM3NzMxOX0.75rBJzVj_lzIVPdDa3xP6wKlesRDIFWm3w_l3t0pPV0";

const feedbackCategories = new Map([
  ["pin_recommend", "[我要置顶]"],
  ["love_more", "[好玩求升级/变体]"],
  ["not_fun", "[游戏不好玩]"],
  ["crash_black", ""],
  ["stuck", ""],
  ["visual", ""],
  ["ugly_visual", "[画面丑陋]"],
  ["rough_character", "[角色不精细]"],
  ["bad_audio", "[音效不好]"],
  ["controls", "[操作不顺手]"],
  ["hard_to_find", ""],
  ["other", ""],
]);
const feedbackTagOnly = new Set(["not_fun", "ugly_visual", "rough_character", "bad_audio"]);

let gameRewriter;

async function serveGame(request, gameId) {
  const response = await servePublicFile(request, "/games/" + gameId + "/index.html", "text/html; charset=utf-8", 300);
  if (!response.ok || request.method === "HEAD") return response;

  gameRewriter ??= new HTMLRewriter().on("head", {
    element(head) {
      head.prepend('<script src="/assets/game-tools.js" defer></script>', { html: true });
    },
  });
  return gameRewriter.transform(response);
}

function feedbackResponse(status) {
  return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
}

async function readFeedback(request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 10000) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  try { return JSON.parse(text + decoder.decode()); } catch { return null; }
}

function postFeedback(gameId, category, message) {
  return fetch(feedbackEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: feedbackAnonKey,
      Authorization: "Bearer " + feedbackAnonKey,
      Prefer: "return=minimal",
    },
    body: JSON.stringify({ game_id: gameId, category, message, app_version: "web", device_info: "Web", status: "open" }),
    signal: AbortSignal.timeout(10000),
  });
}

async function submitFeedback(request) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return feedbackResponse(403);
  if (request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") return feedbackResponse(415);

  const input = await readFeedback(request);
  if (!input || typeof input.gameId !== "string" ||
      !/^[a-z0-9][a-z0-9-]{0,63}$/.test(input.gameId) ||
      !feedbackCategories.has(input.category) ||
      typeof input.message !== "string" || input.message.length > 1000) {
    return feedbackResponse(400);
  }

  const { gameId, category } = input;
  const message = input.message.trim();
  const tag = feedbackCategories.get(category);
  const taggedMessage = [tag, message].filter(Boolean).join(" ");
  if (feedbackTagOnly.has(category)) {
    const result = await postFeedback(gameId, "other", taggedMessage);
    return feedbackResponse(result.ok ? 204 : 502);
  }

  const first = await postFeedback(gameId, category, message);
  if (first.ok) return feedbackResponse(204);
  if (tag && [400, 401, 403].includes(first.status)) {
    const fallback = await postFeedback(gameId, "other", taggedMessage);
    if (fallback.ok) return feedbackResponse(204);
  }
  return feedbackResponse(502);
}

async function serveCatalog(request) {
  const source = await fetch(rawSource + "/manifest.json");
  if (!source.ok) return unavailable();

  const catalog = await source.json();
  const games = catalog.games.map(({ id, name, category, icon, color, desc }) =>
    ({ id, name, category, icon, color, desc }));
  return new Response(
    request.method === "HEAD" ? null : JSON.stringify({ featured: catalog.featured, games }),
    { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=120" } },
  );
}

function unavailable() {
  return new Response("Game100 download is temporarily unavailable.", {
    status: 502,
    headers: { "Cache-Control": "no-store" },
  });
}

async function serveUpdate(request, path) {
  const source = await fetch(updateSource, { cache: "no-cache" });
  if (!source.ok) return unavailable();

  const update = await source.json();
  const apkPath = `/game100-direct-${update.versionName}.apk`;
  if (!Number.isInteger(update.versionCode) || update.versionCode < 1 ||
      !apkPathPattern.test(apkPath)) return unavailable();

  const apkUrl = publicOrigin + apkPath;
  const originalUrl = `${releaseSource}/v${update.versionName}${apkPath}`;
  if (update.apkUrl !== originalUrl && update.apkUrl !== apkUrl) return unavailable();

  if (path === "/download") {
    return new Response(null, {
      status: 302,
      headers: { Location: apkUrl, "Cache-Control": "no-store" },
    });
  }

  return new Response(
    request.method === "HEAD" ? null : JSON.stringify({ ...update, apkUrl }),
    { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-cache" } },
  );
}

async function serveApk(request, path, version) {
  const requestHeaders = new Headers();
  for (const header of ["Range", "If-Range"]) {
    const value = request.headers.get(header);
    if (value) requestHeaders.set(header, value);
  }
  const source = await fetch(`${releaseSource}/v${version}${path}`, {
    method: request.method,
    headers: requestHeaders,
    redirect: "follow",
  });
  if (source.status === 404) return new Response("Release not found.", { status: 404 });
  if (source.status === 416) {
    const contentRange = source.headers.get("Content-Range");
    return new Response(null, { status: 416, headers: contentRange ? { "Content-Range": contentRange } : {} });
  }
  if (!source.ok) return unavailable();

  const headers = new Headers({
    "Content-Type": "application/vnd.android.package-archive",
    "Content-Disposition": `attachment; filename="${path.slice(1)}"`,
    "Cache-Control": "public, max-age=3600",
  });
  for (const header of ["Accept-Ranges", "Content-Range", "Content-Length", "ETag", "Last-Modified"]) {
    const value = source.headers.get(header);
    if (value) headers.set(header, value);
  }
  return new Response(source.body, { status: source.status, headers });
}

export default {
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === "/api/feedback" && request.method === "POST") {
      try { return await submitFeedback(request); } catch { return feedbackResponse(502); }
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed.", { status: 405, headers: { Allow: "GET, HEAD" } });
    }

    try {
      if (path === "/") return await servePublicFile(request, "/web/index.html", "text/html; charset=utf-8", 120);
      if (path === "/assets/garden-night.webp") return await servePublicFile(request, "/web/assets/garden-night.webp", "image/webp", 86400);
      if (path === "/assets/game-tools.js") return await servePublicFile(request, "/web/assets/game-tools.js", "text/javascript; charset=utf-8", 300);
      if (path === "/assets/game-visuals.css") return await servePublicFile(request, "/web/assets/game-visuals.css", "text/css; charset=utf-8", 300);
      if (path === "/catalog.json") return await serveCatalog(request);
      if (path === "/download" || path === "/app.json") return await serveUpdate(request, path);
      const game = gamePathPattern.exec(path);
      if (game) return await serveGame(request, game[1]);
      const match = apkPathPattern.exec(path);
      if (match) return await serveApk(request, path, match[1]);
      return new Response("Not found.", { status: 404 });
    } catch {
      return unavailable();
    }
  },
};

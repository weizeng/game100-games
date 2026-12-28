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
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed.", { status: 405, headers: { Allow: "GET, HEAD" } });
    }

    const path = new URL(request.url).pathname;
    try {
      if (path === "/") return await servePublicFile(request, "/web/index.html", "text/html; charset=utf-8", 120);
      if (path === "/assets/garden-night.webp") return await servePublicFile(request, "/web/assets/garden-night.webp", "image/webp", 86400);
      if (path === "/catalog.json") return await serveCatalog(request);
      if (path === "/download" || path === "/app.json") return await serveUpdate(request, path);
      const game = gamePathPattern.exec(path);
      if (game) return await servePublicFile(request, `/games/${game[1]}/index.html`, "text/html; charset=utf-8", 300);
      const match = apkPathPattern.exec(path);
      if (match) return await serveApk(request, path, match[1]);
      return new Response("Not found.", { status: 404 });
    } catch {
      return unavailable();
    }
  },
};

// Lanzador y servidor local de escritorio para Riff (Node.js puro, sin dependencias externas).
// Ejecución normal: node server.mjs --open
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { exec } from "node:child_process";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const TABS_DIR = path.join(ROOT, "mis-tabs");
const SF_CACHE_DIR = path.join(ROOT, ".riff-cache", "soundfonts");
const PORT = Number(process.env.PORT || 4173);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};
const VALID_TAB_EXT = /\.(gp|gp3|gp4|gp5|gpx|gp7|xml|musicxml|mxl|txt|tab)$/i;
const VALID_SF_FILE = /^[\w.-]+_FluidR3_GM_sf2_file\.js$/;

function ensureDirs() {
  fs.mkdirSync(TABS_DIR, { recursive: true });
  fs.mkdirSync(SF_CACHE_DIR, { recursive: true });
  const readme = path.join(TABS_DIR, "LEEME.txt");
  if (!fs.existsSync(readme)) {
    fs.writeFileSync(readme,
      "Carpeta de tabs locales de Riff\n" +
      "===============================\n" +
      "Coloca aquí tus archivos de Guitar Pro (.gp, .gp3, .gp4, .gp5, .gpx),\n" +
      "MusicXML (.musicxml, .xml) o tabs de texto (.txt).\n" +
      "Riff los detecta y los reproduce con banda completa automáticamente.\n", "utf8");
  }
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(body);
}

function listTabs() {
  if (!fs.existsSync(TABS_DIR)) return [];
  return fs.readdirSync(TABS_DIR, { withFileTypes: true })
    .filter(d => d.isFile() && VALID_TAB_EXT.test(d.name) && d.name !== "LEEME.txt")
    .map(d => {
      const full = path.join(TABS_DIR, d.name);
      const st = fs.statSync(full);
      return { name: d.name, size: st.size, mtime: st.mtimeMs, ext: path.extname(d.name).toLowerCase() };
    })
    .sort((a, b) => b.mtime - a.mtime);
}

function htmlToPlainText(html) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : "";
  // Preserva bloques de <pre>, saltos de línea y limpia etiquetas/scripts
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, "\n")
    .replace(/<style[\s\S]*?<\/style>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|tr|h[1-6]|pre|section)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { title, text: cleaned };
}

async function handleApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/health") {
    return sendJson(res, 200, { ok: true, desktop: true, tabsDir: TABS_DIR, count: listTabs().length });
  }

  if (req.method === "GET" && url.pathname === "/api/local-tabs") {
    return sendJson(res, 200, { ok: true, files: listTabs() });
  }

  if (req.method === "GET" && url.pathname.startsWith("/api/local-tabs/")) {
    const rawName = decodeURIComponent(url.pathname.slice("/api/local-tabs/".length));
    const safeName = path.basename(rawName);
    if (!safeName || !VALID_TAB_EXT.test(safeName) || safeName === "LEEME.txt") {
      return sendJson(res, 400, { ok: false, error: "Nombre de archivo inválido" });
    }
    const target = path.join(TABS_DIR, safeName);
    if (!fs.existsSync(target)) return sendJson(res, 404, { ok: false, error: "No encontrado" });
    res.writeHead(200, { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" });
    return fs.createReadStream(target).pipe(res);
  }

  if (req.method === "POST" && url.pathname === "/api/local-tabs") {
    const rawName = url.searchParams.get("name") || "";
    const safeName = path.basename(rawName).replace(/[<>:"/\\|?*]/g, "_");
    if (!safeName || !VALID_TAB_EXT.test(safeName) || safeName === "LEEME.txt") {
      return sendJson(res, 400, { ok: false, error: "Extensión o nombre no válido" });
    }
    const chunks = [];
    let total = 0;
    for await (const ch of req) {
      total += ch.length;
      if (total > 12e6) return sendJson(res, 413, { ok: false, error: "Archivo mayor a 12 MB" });
      chunks.push(ch);
    }
    fs.writeFileSync(path.join(TABS_DIR, safeName), Buffer.concat(chunks));
    return sendJson(res, 200, { ok: true, name: safeName });
  }

  if (req.method === "GET" && url.pathname.startsWith("/api/sf/")) {
    const file = path.basename(decodeURIComponent(url.pathname.slice("/api/sf/".length)));
    if (!VALID_SF_FILE.test(file)) return sendJson(res, 400, { ok: false, error: "Archivo SoundFont inválido" });
    const cached = path.join(SF_CACHE_DIR, file);
    if (fs.existsSync(cached)) {
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=31536000" });
      return fs.createReadStream(cached).pipe(res);
    }
    const remote = `https://surikov.github.io/webaudiofontdata/sound/${file}`;
    try {
      const r = await fetch(remote, { signal: AbortSignal.timeout(12000) });
      if (!r.ok) return sendJson(res, 502, { ok: false, error: `HTTP ${r.status}` });
      const text = await r.text();
      fs.writeFileSync(cached, text, "utf8");
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=31536000" });
      return res.end(text);
    } catch (e) {
      return sendJson(res, 502, { ok: false, error: "No pude descargar el instrumento" });
    }
  }

  if (req.method === "GET" && url.pathname === "/api/fetch-page") {
    const rawUrl = url.searchParams.get("url") || "";
    let parsed;
    try { parsed = new URL(rawUrl); } catch (e) { return sendJson(res, 400, { ok: false, error: "URL inválida" }); }
    if (!/^https?:$/.test(parsed.protocol)) return sendJson(res, 400, { ok: false, error: "Solo http/https" });
    try {
      const r = await fetch(parsed.href, {
        headers: { "Accept": "text/html,text/plain,*/*", "User-Agent": "RiffGuitarDesktop/5.0" },
        signal: AbortSignal.timeout(8000),
      });
      if (r.status === 401 || r.status === 403 || r.status === 429) {
        return sendJson(res, 200, { ok: false, blocked: true, status: r.status });
      }
      if (!r.ok) return sendJson(res, 200, { ok: false, error: `HTTP ${r.status}` });
      const raw = (await r.text()).slice(0, 1024 * 1024);
      if (/captcha|cf-turnstile|verify you are human|just a moment/i.test(raw)) {
        return sendJson(res, 200, { ok: false, blocked: true, status: 403 });
      }
      const ct = r.headers.get("content-type") || "";
      const out = ct.includes("html") ? htmlToPlainText(raw) : { title: "", text: raw };
      return sendJson(res, 200, { ok: true, title: out.title, text: out.text });
    } catch (e) {
      return sendJson(res, 200, { ok: false, error: "Tiempo de espera agotado o sitio inalcanzable" });
    }
  }

  return sendJson(res, 404, { ok: false, error: "Endpoint no encontrado" });
}

function openDesktopWindow(url) {
  if (process.platform === "win32") {
    // Intenta abrir en ventana limpia sin barras (Edge/Chrome --app), con fallback al navegador predeterminado
    exec(`start "" msedge --app="${url}"`, err => {
      if (err) exec(`start "" chrome --app="${url}"`, err2 => { if (err2) exec(`start "" "${url}"`); });
    });
  } else if (process.platform === "darwin") {
    exec(`open "${url}"`);
  } else {
    exec(`xdg-open "${url}"`);
  }
}

ensureDirs();
const srv = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);
    if (url.pathname.startsWith("/api/")) return await handleApi(req, res, url);

    const rel = decodeURIComponent(url.pathname === "/" ? "index.html" : url.pathname.slice(1));
    const full = path.resolve(ROOT, rel);
    if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      res.writeHead(404);
      return res.end("Not found");
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(full)] || "application/octet-stream", "Cache-Control": "no-cache" });
    fs.createReadStream(full).pipe(res);
  } catch (e) {
    res.writeHead(500);
    res.end("Internal error");
  }
});

function listenOn(port) {
  srv.listen(port, "127.0.0.1", () => {
    const url = `http://127.0.0.1:${srv.address().port}`;
    console.log(`Riff Desktop activo en ${url}`);
    console.log(`Carpeta de tabs locales: ${TABS_DIR}`);
    if (process.argv.includes("--open")) openDesktopWindow(url);
  });
}

srv.on("error", err => {
  if (err.code === "EADDRINUSE" && portFallback) { portFallback = false; listenOn(0); }
  else { console.error(err); process.exit(1); }
});
let portFallback = true;
listenOn(PORT);

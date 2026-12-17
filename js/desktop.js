// Detección de modo escritorio local (server.mjs / Abrir-Riff.bat).
// En web estática (GitHub Pages / Netlify) detecta limpiamente que no hay servidor local y usa rutas públicas.
let desktopInfo = null;
let probePromise = null;

export function probeDesktop() {
  if (probePromise) return probePromise;
  probePromise = (async () => {
    if (typeof location === "undefined" || !/^https?:/.test(location.protocol)) {
      desktopInfo = { ok: false, desktop: false };
      return desktopInfo;
    }
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 900) : null;
    try {
      const r = await fetch("/api/health", { cache: "no-store", ...(ctrl ? { signal: ctrl.signal } : {}) });
      if (!r.ok) throw new Error("not ok");
      const j = await r.json();
      desktopInfo = j && j.desktop ? j : { ok: false, desktop: false };
    } catch (e) {
      desktopInfo = { ok: false, desktop: false };
    } finally {
      if (timer) clearTimeout(timer);
    }
    window.dispatchEvent(new CustomEvent("riff:desktop-state", { detail: desktopInfo }));
    return desktopInfo;
  })();
  return probePromise;
}

export const isDesktop = () => !!desktopInfo?.desktop;
export const desktopMeta = () => desktopInfo || { ok: false, desktop: false };

export async function soundfontUrl(file) {
  await probeDesktop();
  if (isDesktop()) return `/api/sf/${encodeURIComponent(file)}`;
  return `https://surikov.github.io/webaudiofontdata/sound/${file}`;
}

export async function listLocalTabs() {
  await probeDesktop();
  if (!isDesktop()) return [];
  const r = await fetch("/api/local-tabs", { cache: "no-store" });
  if (!r.ok) return [];
  const j = await r.json();
  return Array.isArray(j.files) ? j.files : [];
}

export async function fetchLocalTabBytes(name) {
  await probeDesktop();
  if (!isDesktop()) return null;
  const r = await fetch(`/api/local-tabs/${encodeURIComponent(name)}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`No pude leer ${name}`);
  return new Uint8Array(await r.arrayBuffer());
}

export async function saveLocalTab(name, bytes) {
  await probeDesktop();
  if (!isDesktop()) return false;
  const r = await fetch(`/api/local-tabs?name=${encodeURIComponent(name)}`, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: bytes,
  });
  return r.ok;
}

export async function fetchPublicPage(url) {
  await probeDesktop();
  if (!isDesktop()) return { ok: false, desktopRequired: true };
  const r = await fetch(`/api/fetch-page?url=${encodeURIComponent(url)}`, { cache: "no-store" });
  return r.json();
}

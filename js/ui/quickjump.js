// Paleta de búsqueda rápida (Ctrl+K o /): salta al instante a cualquier canción, riff, acorde, rasgueo o herramienta.
import { data, tabs, esc, $ } from "../store.js";
import { CHORDS } from "../chords.js";
import * as A from "../audio.js";
import { builtinTabs, tabForSong } from "../tabs/biblioteca.js";
import { allPatterns } from "../views/rasgueo.js";

let overlay = null;
const goTo = (view, opts = {}) => window.dispatchEvent(new CustomEvent("riff:go", { detail: { view, opts } }));

const TOOLS = [
  { kind: "Herramienta", title: "Hoy · Rutina diaria", sub: "Tu práctica guiada de hoy", keys: "hoy rutina inicio", go: () => goTo("hoy") },
  { kind: "Herramienta", title: "Cambios de acordes", sub: "Reto de 1 minuto con dedo ancla", keys: "cambios acordes par", go: () => goTo("practicar", { tab: "cambios" }) },
  { kind: "Herramienta", title: "Secuencias de canciones", sub: "Progresiones con capo y banda", keys: "secuencias progresiones banda capo", go: () => goTo("practicar", { tab: "secuencia" }) },
  { kind: "Herramienta", title: "Entrenador de rasgueo", sub: "14 patrones y detección de tiempo", keys: "rasgueo ritmo patron", go: () => goTo("practicar", { tab: "rasgueo" }) },
  { kind: "Herramienta", title: "Tabs y riffs", sub: "Riffs integrados, Guitar Pro y texto", keys: "tabs tablaturas riffs guitar pro", go: () => goTo("practicar", { tab: "tabs" }) },
  { kind: "Herramienta", title: "Mástil · Notas", sub: "Ubicar notas por el diapasón", keys: "mastil diapason notas", go: () => goTo("practicar", { tab: "mastil" }) },
  { kind: "Herramienta", title: "Entrenador de oído", sub: "Acordes, intervalos y progresiones", keys: "oido intervalos progresiones", go: () => goTo("practicar", { tab: "oido" }) },
  { kind: "Herramienta", title: "Metrónomo", sub: "Subdivisiones, tap tempo y progresivo", keys: "metronomo tempo bpm", go: () => goTo("practicar", { tab: "metro" }) },
  { kind: "Herramienta", title: "Jam · Improvisación", sub: "Banda virtual y escalas en vivo", keys: "jam improvisar escalas", go: () => goTo("practicar", { tab: "jam" }) },
  { kind: "Herramienta", title: "Afinador cromático", sub: "Estándar, Eb, Drop D y más", keys: "afinador afinar cuerdas", go: () => goTo("afinador") },
  { kind: "Herramienta", title: "Biblioteca de acordes y escalas", sub: "60 acordes y escáner cuerda por cuerda", keys: "acordes escalas limpieza escaner", go: () => goTo("acordes") },
  { kind: "Herramienta", title: "Progreso y repertorio", sub: "Metas, rachas, grabaciones y respaldo", keys: "progreso repertorio metas respaldo", go: () => goTo("progreso") },
];

function buildIndex() {
  const items = [...TOOLS];
  for (const t of [...tabs, ...builtinTabs()]) {
    items.push({
      kind: t.ejercicio ? "Ejercicio" : "Tab",
      title: t.titulo,
      sub: [t.artista, t.tempo ? `${t.tempo} BPM` : null].filter(Boolean).join(" · "),
      keys: `${t.titulo} ${t.artista || ""}`,
      go: () => goTo("practicar", { tab: "tabs", tabId: t.id }),
    });
  }
  const seqs = data.secuencias || [];
  for (const s of data.canciones || []) {
    const mine = seqs.filter(q => q.cancion === s.id);
    const preferred = mine.find(q => q.nombre.includes("canción completa")) || mine[0];
    const tb = tabForSong(s.titulo);
    items.push({
      kind: "Canción",
      title: s.titulo,
      sub: [s.artista, s.bpmMeta ? `${s.bpmMeta} BPM` : null, s.capo > 0 ? `capo ${s.capo}` : null].filter(Boolean).join(" · "),
      keys: `${s.titulo} ${s.artista || ""}`,
      tabId: tb?.id || null,
      go: () => preferred
        ? goTo("practicar", { tab: "secuencia", seq: preferred.id })
        : tb
          ? goTo("practicar", { tab: "tabs", tabId: tb.id })
          : goTo("progreso", { focus: "repertorio" }),
    });
  }
  for (const name of Object.keys(CHORDS)) {
    const c = CHORDS[name];
    items.push({
      kind: "Acorde",
      title: name,
      sub: `${c.g} · ${[...c.f].join(" ")}`,
      keys: `${name} ${c.g}`,
      chord: name,
      go: () => goTo("acordes", { chord: name }),
    });
  }
  for (const p of allPatterns()) {
    items.push({
      kind: "Rasgueo",
      title: p.nombre,
      sub: `${p.bpm} BPM`,
      keys: `${p.nombre} rasgueo`,
      go: () => goTo("practicar", { tab: "rasgueo", pattern: p.id }),
    });
  }
  return items;
}

export function closeQuickJump() {
  if (!overlay) return;
  overlay.remove();
  overlay = null;
}

export function openQuickJump() {
  if (overlay) { closeQuickJump(); return; }
  const index = buildIndex();
  overlay = document.createElement("div");
  overlay.className = "qj-overlay";
  overlay.innerHTML = `
    <div class="qj-box screen" role="dialog" aria-modal="true" aria-label="Búsqueda rápida">
      <div class="qj-top">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
        <input type="search" id="qjInput" placeholder="Buscar canción, riff, acorde, rasgueo o herramienta…" autocomplete="off" spellcheck="false">
        <button class="icon-btn sm" id="qjClose" aria-label="Cerrar">✕</button>
      </div>
      <ul class="qj-list" id="qjList"></ul>
      <div class="qj-foot note"><span><kbd>↑</kbd> <kbd>↓</kbd> navegar</span><span><kbd>Enter</kbd> abrir</span><span><kbd>Esc</kbd> cerrar</span></div>
    </div>`;
  document.body.appendChild(overlay);

  const inp = $("#qjInput", overlay), list = $("#qjList", overlay);
  let cur = 0, visible = [];

  const score = (it, q) => {
    const t = it.title.toLowerCase(), k = it.keys.toLowerCase();
    if (t === q) return 100;
    if (t.startsWith(q)) return 60;
    if (t.includes(q)) return 35;
    if (k.includes(q)) return 15;
    return 0;
  };

  const paint = () => {
    const q = inp.value.trim().toLowerCase();
    visible = q
      ? index.map(it => ({ it, sc: score(it, q) })).filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 24).map(x => x.it)
      : [...TOOLS.slice(0, 8), ...index.filter(x => x.kind === "Tab").slice(0, 4)];
    if (cur >= visible.length) cur = 0;
    list.innerHTML = visible.length
      ? visible.map((it, i) => `
        <li class="qj-row ${i === cur ? "on" : ""}" data-idx="${i}">
          <button class="qj-item" type="button" data-go="${i}">
            <span class="qj-kind">${esc(it.kind)}</span>
            <span class="qj-main"><b>${esc(it.title)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ""}</span>
          </button>
          ${it.chord ? `<button class="btn small qj-act" type="button" data-hear="${esc(it.chord)}" title="Escuchar ${esc(it.chord)}">🔊</button>` : ""}
          ${it.tabId ? `<button class="btn small qj-act" type="button" data-tab="${esc(it.tabId)}">Tab</button>` : ""}
        </li>`).join("")
      : `<li class="note" style="padding:14px;text-align:center">Sin resultados para "${esc(inp.value)}".</li>`;
    list.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { const it = visible[+b.dataset.go]; closeQuickJump(); it?.go(); });
    list.querySelectorAll("[data-hear]").forEach(b => b.onclick = e => { e.stopPropagation(); const c = CHORDS[b.dataset.hear]; if (c) A.strum(c.f, 0, { vol: .3 }); });
    list.querySelectorAll("[data-tab]").forEach(b => b.onclick = e => { e.stopPropagation(); const id = b.dataset.tab; closeQuickJump(); goTo("practicar", { tab: "tabs", tabId: id }); });
  };

  const move = d => {
    if (!visible.length) return;
    cur = (cur + d + visible.length) % visible.length;
    list.querySelectorAll(".qj-row").forEach((r, i) => r.classList.toggle("on", i === cur));
    list.children[cur]?.scrollIntoView({ block: "nearest" });
  };

  inp.oninput = () => { cur = 0; paint(); };
  inp.onkeydown = e => {
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Enter" && visible[cur]) { e.preventDefault(); const it = visible[cur]; closeQuickJump(); it.go(); }
    else if (e.key === "Escape") { e.preventDefault(); closeQuickJump(); }
  };
  overlay.onclick = e => { if (e.target === overlay) closeQuickJump(); };
  $("#qjClose", overlay).onclick = closeQuickJump;
  paint();
  setTimeout(() => inp.focus(), 10);
}

import { data, esc, toast, $ } from "../store.js";
import { CHORDS, GROUPS, diagram, fretboard, NOTES, NOTES_ES, STD, STRING_NAMES, SCALES_ALL, identifyChord } from "../chords.js";
import * as A from "../audio.js";
import { openChordEditor } from "../ui/chordeditor.js";
import { openChordScan } from "../ui/chordscan.js";
import { openMastery } from "../ui/mastery.js";
import { GROUP as OWN } from "../customchords.js";

let root, group = "Mayores", sel = "C", scaleKey = 9, scaleType = "pm", scaleMode = "notes", search = "";
let cfFrets = [-1, 0, 2, 2, 1, 0]; // Am por defecto en el identificador de acordes
const goTo = (view, opts) => window.dispatchEvent(new CustomEvent("riff:go", { detail: { view, opts } }));
const SC = SCALES_ALL;

export function mount(el) { root = el; render(); window.addEventListener("riff:chords", () => { if (!Object.keys(CHORDS).some(n => CHORDS[n].g === group)) group = "Mayores"; render(); }); }

function render() {
  const cleanMap = data.acordesLimpios || {};
  const allNames = Object.keys(CHORDS);
  const q = search.trim().toLowerCase();
  const names = q ? allNames.filter(n => n.toLowerCase().includes(q)) : allNames.filter(n => CHORDS[n].g === group);
  if (!q && !names.includes(sel)) sel = names[0];
  const c = CHORDS[sel];
  const r = (scaleKey - 4 + 12) % 12;
  const cleanCount = allNames.filter(n => cleanMap[n]).length;
  const chordCard = n => diagram(n, { button: true }).replace('class="chord"', `class="chord${cleanMap[n] ? " clean" : ""}" aria-pressed="${n === sel}" title="${cleanMap[n] ? "Verificado limpio ✓" : "Toca para escuchar"}"`);
  root.innerHTML = `
  <div class="cols">
  <div class="col">
  <div class="panel">
    <div class="row between"><div class="label">Biblioteca de acordes</div><div class="row" style="gap:8px"><span class="chip ${cleanCount ? "good" : ""}">${cleanCount}/${allNames.length} limpios</span><button class="btn small" id="aNew">＋ Crear acorde</button></div></div>
    <input type="search" id="aSearch" placeholder="Buscar acorde (ej. D/F#, Bm, Cadd9)…" value="${esc(search)}" aria-label="Buscar acorde">
    <div class="seg wrap" role="tablist" aria-label="Tipo de acorde" ${q ? "hidden" : ""}>
      ${GROUPS.map(g => `<button role="tab" aria-selected="${g === group}" data-g="${g}">${g === "Séptimas y sus" ? "7ª y sus" : g === "Power chords" ? "Power" : g === OWN ? "Tuyos" : g}</button>`).join("")}
    </div>
    <div class="lib" id="aLib">${names.length ? names.map(chordCard).join("") : `<p class="note">No encontré "${esc(search)}".</p>`}</div>
  </div>
  </div>
  <div class="col">
  <div class="panel sticky-d">
    <div class="row" style="align-items:flex-start;gap:16px">
      ${diagram(sel, { large: true })}
      <div class="stack" style="flex:1;min-width:160px">
        <div class="row between"><span class="note">Cuerdas de 6ª a 1ª · ○ aire · ✕ no tocar</span>${cleanMap[sel] ? `<span class="chip good">Limpio ✓</span>` : ""}</div>
        <div class="num muted">${esc([...c.f].join(" "))}</div>${c.custom ? `<button class="btn small ghost" id="aEdit" style="align-self:flex-start">Editar o borrar</button>` : ""}
        <div class="row">
          <button class="btn primary small" id="aStrum">▶ Rasgueo</button>
          <button class="btn small" id="aArp">Nota por nota</button>
        </div>
        <button class="btn small" id="aScan">✓ Revisar cuerda por cuerda</button>
        <button class="btn small ghost" id="aPair">Practicar cambios con este</button>
      </div>
    </div>
    ${tips(sel)}
  </div>
  </div>
  </div>
  <div class="panel">
    <div class="row between" style="gap:8px"><div class="label">Escalas en el diapasón (haz clic en cualquier nota para escucharla)</div>
      <div class="row" style="gap:6px">
        <button class="btn small" id="aMastery" title="Abrir Sistema CAGED, Tríadas Hendrix y Círculo de Quintas">🎸 CAGED & Quintas</button>
        <div class="seg" role="radiogroup" aria-label="Etiquetas del diapasón" style="flex:0 0 auto">
          <button role="radio" data-smode="notes" aria-checked="${scaleMode === "notes"}">Notas</button>
          <button role="radio" data-smode="intervals" aria-checked="${scaleMode === "intervals"}">Intervalos</button>
        </div>
      </div>
    </div>
    <div class="grid2">
      <label for="sKey">Tono<select id="sKey">${NOTES.map((n, i) => `<option value="${i}" ${i === scaleKey ? "selected" : ""}>${n} · ${NOTES_ES[i]}</option>`).join("")}</select></label>
      <label for="sType">Escala<select id="sType">${Object.entries(SC).map(([k, v]) => `<option value="${k}" ${k === scaleType ? "selected" : ""}>${v.n}</option>`).join("")}</select></label>
    </div>
    <div class="fret-wrap" id="aScaleFret">${fretboard({ root: scaleKey, intervals: SC[scaleType].iv, from: 0, to: 15, mode: scaleMode })}</div>
    <p class="note">${SC[scaleType].tip} La tónica de ${NOTES[scaleKey]} cae en el traste ${r} de la 6ª cuerda${r < 5 ? ` y en el ${r + 12}` : ""}.</p>
    <button class="btn small" id="sPlay" style="align-self:flex-start">▶ Escuchar la escala</button>
  </div>
  <div class="panel" id="cfPanel">
    <div class="row between"><div class="label">¿Qué acorde es este? · Identificador interactivo</div>
      <div class="row" style="gap:6px">
        <button class="btn small" id="cfMic" title="Rasguea un acorde real cerca del micrófono">🎤 Escuchar mi guitarra</button>
        <button class="btn small" id="cfPlay">▶ Sonar</button>
        <button class="btn small ghost" id="cfClear">Limpiar</button>
      </div>
    </div>
    <p class="note">Haz clic en los trastes para armar cualquier pisada y descubrir el nombre del acorde, o usa el micrófono para identificar lo que tocas.</p>
    <div class="cf-grid" id="cfBoard"></div>
    <div class="cf-res" id="cfRes"></div>
  </div>`;
  const bindCards = scope => scope.querySelectorAll("[data-chord]").forEach(b => b.onclick = () => { sel = b.dataset.chord; group = CHORDS[sel].g; render(); A.strum(CHORDS[sel].f, 0, { vol: .28 }); });
  bindCards(root);
  root.querySelectorAll("[data-g]").forEach(b => b.onclick = () => { group = b.dataset.g; render(); });
  $("#aSearch", root).oninput = e => {
    search = e.target.value;
    const qq = search.trim().toLowerCase();
    const list = qq ? allNames.filter(n => n.toLowerCase().includes(qq)) : allNames.filter(n => CHORDS[n].g === group);
    root.querySelector("[role=tablist]").hidden = !!qq;
    const lib = $("#aLib", root);
    lib.innerHTML = list.length ? list.map(chordCard).join("") : `<p class="note">No encontré "${esc(search)}".</p>`;
    bindCards(lib);
  };
  const done = nm => { if (nm && CHORDS[nm]) { sel = nm; group = CHORDS[nm].g; } render(); };
  $("#aNew", root).onclick = () => openChordEditor({ onDone: done });
  $("#aEdit", root)?.addEventListener("click", () => openChordEditor({ name: sel, onDone: done }));
  $("#aScan", root).onclick = () => openChordScan(sel, { onDone: () => render() });
  $("#aStrum", root).onclick = () => A.strum(c.f, 0, { vol: .3 });
  $("#aArp", root).onclick = () => A.strum(c.f, 0, { gap: .35, vol: .3, dur: 1.6 });
  $("#aPair", root).onclick = () => goTo("practicar", { tab: "cambios", pair: [sel, partner(sel)] });
  $("#sKey", root).onchange = e => { scaleKey = +e.target.value; render(); };
  $("#sType", root).onchange = e => { scaleType = e.target.value; render(); };
  $("#aMastery", root).onclick = () => openMastery("caged");
  root.querySelectorAll("[data-smode]").forEach(b => b.onclick = () => { scaleMode = b.dataset.smode; render(); });
  // Diapasón tocable al clic
  $("#aScaleFret", root).onclick = e => {
    const g = e.target.closest(".fb-note[data-midi]"); if (!g) return;
    A.pluck(+g.dataset.midi, 0, .42, 1.4, { tone: "limpia" });
    g.classList.add("pop"); setTimeout(() => g.classList.remove("pop"), 260);
  };
  $("#sPlay", root).onclick = () => {
    const a = A.ctx(), base = 40 + r, t0 = a.currentTime + .05, iv = SC[scaleType].iv;
    const notes = [...iv.map(i => base + i), base + 12, ...iv.slice().reverse().map(i => base + i)];
    notes.forEach((m, k) => A.pluck(m + 12, t0 + k * .26, .35, .9, { tone: "limpia" }));
  };
  renderChordFinder();
}
function renderChordFinder() {
  const board = $("#cfBoard", root), resBox = $("#cfRes", root);
  if (!board || !resBox) return;
  const rows = [];
  for (let s = 5; s >= 0; s--) {
    const curF = cfFrets[s];
    rows.push(`<div class="cf-row"><span class="cf-str">${STRING_NAMES[s]}</span>` +
      [0, 1, 2, 3, 4, 5].map(f => `<button type="button" class="cf-cell ${f === 0 ? "open" : ""} ${curF === f ? "on" : ""}" data-cfs="${s}" data-cff="${f}">${f === 0 ? (curF === 0 ? "○" : "0") : (curF === f ? NOTES[(STD[s] + f) % 12] : f)}</button>`).join("") +
      `</div>`);
  }
  board.innerHTML = rows.join("");
  board.querySelectorAll("[data-cfs]").forEach(b => b.onclick = () => {
    const s = +b.dataset.cfs, f = +b.dataset.cff;
    cfFrets[s] = cfFrets[s] === f ? -1 : f;
    if (cfFrets[s] >= 0) A.pluck(STD[s] + cfFrets[s], 0, .38, 1.2, { tone: "acustica" });
    renderChordFinder();
  });
  const midis = cfFrets.map((f, s) => f >= 0 ? STD[s] + f : null).filter(x => x != null);
  const found = identifyChord(midis);
  if (!midis.length) resBox.innerHTML = `<span class="note">Haz clic en al menos 2 cuerdas para identificar el acorde.</span>`;
  else if (!found.length) resBox.innerHTML = `<span class="note">Notas: <b>${midis.map(m => NOTES[m % 12]).join(" · ")}</b> (agrega otra nota para formar un acorde).</span>`;
  else resBox.innerHTML = `<div class="row" style="gap:10px;flex-wrap:wrap;align-items:baseline">
    <b class="cf-main">${esc(found[0].name)}</b><span class="chip acc">${esc(found[0].quality)}</span>
    <span class="note">Notas: ${found[0].notes.join(" · ")}</span>
    ${found.length > 1 ? `<span class="note">· También: ${found.slice(1).map(x => esc(x.name)).join(", ")}</span>` : ""}
  </div>`;

  $("#cfPlay", root).onclick = () => {
    const a = A.ctx(); if (!a) return;
    const t0 = a.currentTime + .03;
    midis.forEach((m, k) => A.pluck(m, t0 + k * .026, .34, 1.8, { tone: "acustica" }));
  };
  $("#cfClear", root).onclick = () => { cfFrets = [-1, -1, -1, -1, -1, -1]; renderChordFinder(); };
  $("#cfMic", root).onclick = async () => {
    const btn = $("#cfMic", root);
    if (!(await A.micOn())) { toast(A.mic.error || "Sin micrófono"); return; }
    btn.disabled = true; btn.textContent = "Escuchando…";
    const acc = new Array(12).fill(0); let n = 0;
    await new Promise(r => {
      const iv = setInterval(() => {
        const fr = A.chroma();
        if (fr.on) { for (let i = 0; i < 12; i++) acc[i] += fr.chroma[i]; n++; }
      }, 60);
      setTimeout(() => { clearInterval(iv); r(); }, 1800);
    });
    btn.disabled = false; btn.textContent = "🎤 Escuchar mi guitarra";
    if (!n) { toast("No escuché sonido claro: rasguea más cerca del micrófono"); return; }
    const avg = A.norm(acc);
    let bestName = "", bestSim = 0;
    for (const [nm, ch] of Object.entries(CHORDS)) {
      const v = new Array(12).fill(0);
      [...ch.f].forEach((c, i) => { if (c !== "x") { const m = STD[i] + +c; v[m % 12] += 1; v[(m + 7) % 12] += .25; } });
      const sim = A.cosSim(avg, A.norm(v));
      if (sim > bestSim) { bestSim = sim; bestName = nm; }
    }
    if (bestName && bestSim > .65) {
      resBox.innerHTML = `<div class="row" style="gap:10px;align-items:baseline"><b class="cf-main">${esc(bestName)}</b><span class="chip good">Detectado por micrófono (${Math.round(bestSim * 100)}%)</span></div>`;
      toast(`Detecté: ${bestName}`);
    } else toast("No pude identificar un acorde claro; rasguea todas las cuerdas limpias");
  };
}
function partner(n) {
  const map = { "C": "G", "G": "C", "D": "A", "E": "Am", "A": "D", "Am": "E", "Em": "G", "Dm": "Am", "F (mini)": "C", "F": "C", "Bm": "G", "E5": "A5", "A5": "E5", "G5": "A5", "D5": "A5" };
  return map[n] || (n === "C" ? "G" : "C");
}
function tips(n) {
  const t = {
    "F": "Apoya la cejilla con el costado del índice, no con la yema, y acerca el dedo al traste. Si suenan apagadas las cuerdas 2 y 3, gira un poco el índice hacia afuera.",
    "Bm": "Empieza con la versión parcial (sin la 5ª cuerda en cejilla) y ve completándola.",
    "F (mini)": "El índice pisa las dos primeras cuerdas a la vez. Es el paso previo a la F completa.",
    "G": "Muchos guitarristas de rock usan 3-2-0-0-3-3 con el anular y meñique: suena más lleno y facilita el cambio a C y D.",
    "E5": "Toca solo las tres cuerdas graves y apaga el resto con la palma o el índice.",
    "A5": "Apaga la 6ª cuerda con la punta del índice para que no suene.",
  }[n];
  return t ? `<p class="note"><b>Consejo:</b> ${t}</p>` : "";
}
export function onShow(opts = {}) {
  if (opts.chord && CHORDS[opts.chord]) {
    sel = opts.chord;
    group = CHORDS[sel].g;
    search = "";
    render();
  }
}

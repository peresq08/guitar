// Compositor Visual de Tabs y Riffs (estilo Guitar Pro en cuadrícula):
// Crea riffs nota a nota en 6 cuerdas con técnicas (h, p, /, b, ~, P.M., x), escucha con batería
// y 5 tonos de ampli, genera ideas al azar, copia como ASCII o guarda directo en Mis Tabs.
import { data, save, tabs, saveTabs, toast, esc, $ } from "../store.js";
import * as A from "../audio.js";
import { parseTextTab } from "../tabs/texto.js";
import { attachTextTabBacking } from "../tabs/banda.js";
import { sheet, close as closeSheet } from "./calib.js";

const STR_NAMES = ["e", "B", "G", "D", "A", "E"];
const STR_MIDI = [64, 59, 55, 50, 45, 40]; // 1ª a 6ª cuerda

const CM = {
  title: "Mi Riff",
  bpm: 108,
  tone: "crunch",
  drums: true,
  steps: 16,
  grid: Array.from({ length: 6 }, () => new Array(16).fill(null)), // { f: number|'x', fx: string }
  sel: { s: 5, col: 0 },
  play: false,
  timer: null,
  curCol: -1,
  nextT: 0,
  ui: null,
};

// Semilla inicial musical (pequeño riff en Mi menor)
(function seedInitial() {
  const init = [
    [5, 0, 0, ""], [5, 2, 3, ""], [5, 4, 5, ""], [5, 6, 3, ""],
    [4, 8, 5, "h"], [4, 9, 7, ""], [3, 10, 5, ""], [3, 12, 7, "~"],
  ];
  init.forEach(([s, col, f, fx]) => { CM.grid[s][col] = { f, fx }; });
})();

function resizeSteps(n) {
  CM.steps = n;
  CM.grid = CM.grid.map(row => {
    const next = new Array(n).fill(null);
    for (let i = 0; i < Math.min(row.length, n); i++) next[i] = row[i];
    return next;
  });
  if (CM.sel.col >= n) CM.sel.col = n - 1;
}

function stopPlay() {
  CM.play = false; CM.curCol = -1;
  if (CM.timer) { clearInterval(CM.timer); CM.timer = null; }
  paintPlayhead();
  const pb = CM.ui && $("#cmPlay", CM.ui);
  if (pb) pb.textContent = "▶ Escuchar";
}

function startPlay() {
  const a = A.ctx(); if (!a) return;
  window.dispatchEvent(new Event("riff:stop-audio"));
  CM.play = true; CM.curCol = 0; CM.nextT = a.currentTime + .06;
  A.setDelayBpm(CM.bpm);
  const pb = CM.ui && $("#cmPlay", CM.ui);
  if (pb) pb.textContent = "■ Detener";
  const dt = 60 / CM.bpm / 2; // corcheas
  CM.timer = setInterval(() => {
    if (!CM.play) return;
    while (CM.nextT < a.currentTime + .12) {
      const col = CM.curCol;
      if (CM.drums) {
        const beat = Math.floor((col % 8) / 2), sub = col % 2;
        if (sub === 0 && (beat === 0 || beat === 2)) A.kick(CM.nextT, .72);
        if (sub === 0 && (beat === 1 || beat === 3)) A.snare(CM.nextT, .66);
        A.hat(CM.nextT, sub === 0 ? .48 : .3);
      }
      for (let s = 0; s < 6; s++) {
        const cell = CM.grid[s][col];
        if (!cell) continue;
        if (cell.f === "x") { A.chuck(CM.nextT, .35); continue; }
        const midi = STR_MIDI[s] + cell.f;
        const fx = cell.fx || "";
        A.pluck(midi, CM.nextT, .36, fx.includes("m") ? .22 : dt * 2.1, {
          tone: CM.tone,
          pm: fx.includes("m"),
          bend: fx.includes("b") ? 2 : 0,
          vib: fx.includes("~"),
          delay: CM.tone === "chorus" || CM.tone === "limpia" ? .2 : 0,
        });
      }
      const cShow = col, delayMs = Math.max(0, (CM.nextT - a.currentTime) * 1000);
      setTimeout(() => CM.play && paintPlayhead(cShow), delayMs);
      CM.nextT += dt;
      CM.curCol = (CM.curCol + 1) % CM.steps;
    }
  }, 25);
}

function paintPlayhead(col = -1) {
  if (!CM.ui) return;
  CM.ui.querySelectorAll(".cm-cell.play").forEach(x => x.classList.remove("play"));
  if (col >= 0) CM.ui.querySelectorAll(`.cm-cell[data-col="${col}"]`).forEach(x => x.classList.add("play"));
}

function cellLabel(cell) {
  if (!cell) return "–";
  return `${cell.f}${cell.fx && cell.fx !== "m" ? cell.fx : ""}`;
}

export function gridToAscii() {
  const colsPerBar = 8;
  const lines = STR_NAMES.map((nm, s) => {
    let line = nm + "|";
    for (let c = 0; c < CM.steps; c++) {
      if (c > 0 && c % colsPerBar === 0) line += "|";
      const cell = CM.grid[s][c];
      let tok = cell ? `${cell.f}${cell.fx && cell.fx !== "m" ? cell.fx : ""}` : "-";
      if (tok.length === 1) line += "-" + tok + "--";
      else if (tok.length === 2) line += "-" + tok + "-";
      else line += tok.slice(0, 3) + "-";
    }
    return line + "|";
  });
  return `Tempo: ${CM.bpm} BPM\n[Riff principal]\n${lines.join("\n")}`;
}

function generateIdea(style) {
  stopPlay();
  CM.grid = Array.from({ length: 6 }, () => new Array(CM.steps).fill(null));
  const put = (s, c, f, fx = "") => { if (c < CM.steps) CM.grid[s][c] = { f, fx }; };
  if (style === "metal") {
    CM.tone = "metal"; CM.bpm = 136;
    for (let bar = 0; bar < CM.steps; bar += 8) {
      put(5, bar, 0, "m"); put(5, bar + 1, 0, "m"); put(5, bar + 2, 3, ""); put(4, bar + 2, 5, "");
      put(5, bar + 3, 0, "m"); put(5, bar + 4, 5, ""); put(4, bar + 4, 7, "");
      put(5, bar + 5, 0, "m"); put(5, bar + 6, 6, ""); put(5, bar + 7, 5, "~");
    }
  } else if (style === "blues") {
    CM.tone = "limpia"; CM.bpm = 92;
    const seq = [[5, 0, 5], [4, 2, 5], [4, 3, 7], [3, 4, 5], [3, 6, 7, "b"], [2, 8, 5], [2, 10, 7, "~"], [3, 12, 7], [3, 14, 5, "~"]];
    seq.forEach(([s, c, f, fx]) => put(s, c, f, fx || ""));
  } else if (style === "arpegio") {
    CM.tone = "chorus"; CM.bpm = 84;
    const seq = [[5, 0, 0], [3, 1, 2], [2, 2, 0], [1, 3, 0], [0, 4, 0], [1, 5, 0], [2, 6, 0], [3, 7, 2],
      [4, 8, 3], [3, 9, 2], [2, 10, 0], [1, 11, 1], [0, 12, 0], [1, 13, 1], [2, 14, 0], [3, 15, 2]];
    seq.forEach(([s, c, f]) => put(s, c, f));
  } else {
    CM.tone = "crunch"; CM.bpm = 112;
    const pool = [[5, 0], [5, 3], [4, 0], [4, 2], [3, 0], [3, 2], [2, 0], [2, 2], [2, 4]];
    for (let c = 0; c < CM.steps; c += (c % 4 === 3 ? 1 : 2)) {
      const [s, f] = pool[Math.floor(Math.random() * pool.length)];
      put(s, c, f, c === CM.steps - 2 ? "~" : "");
    }
  }
  paintComposer();
  toast(`Idea generada (${style}) · pulsa ▶ Escuchar`);
}

function saveToTabs() {
  stopPlay();
  const ascii = gridToAscii();
  const title = (CM.title || "Mi Riff").trim() || "Mi Riff";
  const parsed = parseTextTab(ascii, { titulo: title, artista: "Compuesto en Riff" });
  if (!parsed.tab || !parsed.tab.ev.length) { toast("Agrega al menos una nota antes de guardar"); return; }
  const tab = Object.assign(parsed.tab, {
    id: "user-comp-" + Date.now(),
    titulo: title,
    artista: "Compuesto en Riff",
    tempo: CM.bpm,
    tone: CM.tone,
    fuente: "texto",
  });
  attachTextTabBacking(tab);
  tabs.unshift(tab);
  saveTabs();
  data.ajustes.tabId = tab.id;
  save();
  closeSheet();
  window.dispatchEvent(new CustomEvent("riff:go", { detail: { view: "practicar", opts: { tab: "tabs", tabId: tab.id } } }));
  toast(`Guardada en Mis Tabs: ${title} ✓`);
}

function paintComposer() {
  if (!CM.ui) return;
  $("#cmTitle", CM.ui).value = CM.title;
  $("#cmBpm", CM.ui).value = String(CM.bpm);
  $("#cmTone", CM.ui).value = CM.tone;
  $("#cmSteps", CM.ui).value = String(CM.steps);
  const gridEl = $("#cmGrid", CM.ui);
  gridEl.style.setProperty("--cols", String(CM.steps));
  let html = "";
  for (let s = 0; s < 6; s++) {
    html += `<div class="cm-row"><span class="cm-str">${STR_NAMES[s]}</span>`;
    for (let c = 0; c < CM.steps; c++) {
      const cell = CM.grid[s][c], isSel = CM.sel.s === s && CM.sel.col === c;
      const barEnd = c > 0 && c % 8 === 0;
      html += `<button type="button" class="cm-cell ${cell ? "has" : ""} ${isSel ? "sel" : ""} ${barEnd ? "bar" : ""} ${cell?.fx?.includes("m") ? "pm" : ""}" data-s="${s}" data-col="${c}">${esc(cellLabel(cell))}</button>`;
    }
    html += `</div>`;
  }
  gridEl.innerHTML = html;
  gridEl.querySelectorAll(".cm-cell").forEach(b => b.onclick = () => {
    CM.sel = { s: +b.dataset.s, col: +b.dataset.col };
    const cell = CM.grid[CM.sel.s][CM.sel.col];
    if (cell && cell.f !== "x") A.pluck(STR_MIDI[CM.sel.s] + cell.f, 0, .36, .9, { tone: CM.tone });
    paintComposer();
  });
  const cur = CM.grid[CM.sel.s][CM.sel.col];
  $("#cmSelInfo", CM.ui).textContent = `Cuerda ${CM.sel.s + 1} (${STR_NAMES[CM.sel.s]}) · paso ${CM.sel.col + 1}${cur ? ` · traste ${cur.f}${cur.fx ? " (" + cur.fx + ")" : ""}` : " (vacío)"}`;
}

export function openComposer() {
  const { body } = sheet("Compositor de Tabs & Riffs", () => { stopPlay(); CM.ui = null; });
  body.closest(".sheet").classList.add("wide");
  CM.ui = body;

  body.innerHTML = `
    <div class="row between" style="gap:8px;flex-wrap:wrap">
      <input type="text" id="cmTitle" value="${esc(CM.title)}" placeholder="Nombre de tu riff" aria-label="Nombre del riff" style="flex:1 1 160px;min-height:38px;padding:6px 10px">
      <label class="field" style="flex-direction:row;align-items:center;gap:6px">BPM <input type="number" id="cmBpm" min="50" max="200" value="${CM.bpm}" style="width:72px;min-height:38px;padding:4px 8px"></label>
      <select id="cmTone" aria-label="Tono" style="min-height:38px;padding:4px 8px">${A.AMP_PRESETS.map(p => `<option value="${p.id}" ${CM.tone === p.id ? "selected" : ""}>${esc(p.label)}</option>`).join("")}</select>
      <select id="cmSteps" aria-label="Duración" style="min-height:38px;padding:4px 8px"><option value="16" ${CM.steps === 16 ? "selected" : ""}>2 compases (16)</option><option value="32" ${CM.steps === 32 ? "selected" : ""}>4 compases (32)</option></select>
      <label class="chip-toggle"><input type="checkbox" id="cmDrums" ${CM.drums ? "checked" : ""}> Batería</label>
    </div>
    <div class="cm-wrap"><div class="cm-grid" id="cmGrid"></div></div>
    <div class="cm-pad">
      <span class="note" id="cmSelInfo"></span>
      <div class="row" style="gap:5px;flex-wrap:wrap">
        ${[0, 1, 2, 3, 5, 7, 8, 9, 10, 12, 14, 15].map(f => `<button class="btn small cm-key" data-fret="${f}">${f}</button>`).join("")}
        <button class="btn small cm-key" data-fret="x" title="Nota muerta">×</button>
        <button class="btn small ghost" id="cmDelCell">Borrar nota</button>
      </div>
      <div class="row" style="gap:5px;flex-wrap:wrap">
        <span class="note">Técnica:</span>
        ${[["", "Normal"], ["h", "h (hammer)"], ["/", "/ (slide)"], ["b", "b (bend)"], ["~", "~ (vibrato)"], ["m", "P.M."]].map(([k, l]) => `<button class="btn small" data-fx="${k}">${l}</button>`).join("")}
      </div>
    </div>
    <div class="row between" style="gap:8px;flex-wrap:wrap">
      <div class="row" style="gap:6px;flex-wrap:wrap">
        <button class="btn primary" id="cmPlay">▶ Escuchar</button>
        <button class="btn small" data-gen="rock">🎲 Riff Rock</button>
        <button class="btn small" data-gen="metal">🎲 Metal</button>
        <button class="btn small" data-gen="blues">🎲 Blues</button>
        <button class="btn small" data-gen="arpegio">🎲 Arpegio</button>
        <button class="btn small ghost" id="cmClear">Limpiar</button>
      </div>
      <div class="row" style="gap:6px">
        <button class="btn small" id="cmCopy">📋 Copiar ASCII</button>
        <button class="btn primary" id="cmSave">💾 Guardar y Practicar</button>
      </div>
    </div>`;

  const setFret = val => {
    const { s, col } = CM.sel;
    const prev = CM.grid[s][col];
    CM.grid[s][col] = { f: val, fx: prev?.fx || "" };
    if (val !== "x") A.pluck(STR_MIDI[s] + val, 0, .38, .95, { tone: CM.tone });
    CM.sel.col = Math.min(CM.steps - 1, col + 1);
    paintComposer();
  };

  $("#cmTitle", body).oninput = e => { CM.title = e.target.value; };
  $("#cmBpm", body).onchange = e => { CM.bpm = Math.max(50, Math.min(200, +e.target.value || 108)); e.target.value = CM.bpm; if (CM.play) { stopPlay(); startPlay(); } };
  $("#cmTone", body).onchange = e => { CM.tone = e.target.value; };
  $("#cmSteps", body).onchange = e => { stopPlay(); resizeSteps(+e.target.value); paintComposer(); };
  $("#cmDrums", body).onchange = e => { CM.drums = e.target.checked; };
  $("#cmPlay", body).onclick = () => CM.play ? stopPlay() : startPlay();
  $("#cmDelCell", body).onclick = () => { CM.grid[CM.sel.s][CM.sel.col] = null; paintComposer(); };
  $("#cmClear", body).onclick = () => { stopPlay(); CM.grid = Array.from({ length: 6 }, () => new Array(CM.steps).fill(null)); paintComposer(); };
  $("#cmCopy", body).onclick = () => {
    navigator.clipboard?.writeText(gridToAscii()).then(() => toast("Tab ASCII copiada al portapapeles ✓")).catch(() => toast("No pude copiar al portapapeles"));
  };
  $("#cmSave", body).onclick = saveToTabs;
  body.querySelectorAll("[data-fret]").forEach(b => b.onclick = () => setFret(b.dataset.fret === "x" ? "x" : +b.dataset.fret));
  body.querySelectorAll("[data-fx]").forEach(b => b.onclick = () => {
    const cell = CM.grid[CM.sel.s][CM.sel.col];
    if (!cell) { toast("Primero pon un traste en esta casilla"); return; }
    cell.fx = b.dataset.fx;
    paintComposer();
  });
  body.querySelectorAll("[data-gen]").forEach(b => b.onclick = () => generateIdea(b.dataset.gen));

  paintComposer();
}

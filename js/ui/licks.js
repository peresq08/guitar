// Biblioteca de 30 Licks Legendarios Transponibles a los 12 tonos:
// Hendrix, B.B. King, SRV, Gilmour, Slash, Metallica, Funk y Rock en Español.
// Reproduce con banda, visualiza en tab + diapasón de 15 trastes y envía a Tabs con Rampa en 1 clic.
import { data, save, tabs, saveTabs, toast, esc, $ } from "../store.js";
import { NOTES, NOTES_ES } from "../chords.js";
import * as A from "../audio.js";
import { parseTextTab } from "../tabs/texto.js";
import { attachTextTabBacking } from "../tabs/banda.js";
import { sheet, close as closeSheet } from "./calib.js";

const STR_NAMES = ["e", "B", "G", "D", "A", "E"];
const STR_MIDI = [64, 59, 55, 50, 45, 40]; // cuerda 0 (e) .. 5 (E)

// Cada lick está definido en tonalidad base A (key=9) o E (key=4) con notas: [cuerda 0..5, traste, paso 0..15, fx]
export const LICKS = [
  // HENDRIX (4)
  { id: "lk-hen-1", style: "hendrix", name: "Double-Stop Little Wing", artist: "Estilo Hendrix", baseKey: 9, bpm: 76, tone: "limpia", notes: [[2,5,0,""],[1,5,0,""],[2,5,2,"h"],[2,7,3,""],[1,5,3,""],[2,5,6,""],[1,5,6,""],[3,7,9,"~"]] },
  { id: "lk-hen-2", style: "hendrix", name: "Adorno CAGED en 4ª/6ª", artist: "Estilo Hendrix", baseKey: 9, bpm: 84, tone: "limpia", notes: [[3,7,0,""],[2,5,0,""],[3,7,2,""],[2,7,2,""],[3,7,5,""],[2,5,5,""],[4,7,8,"h"],[4,9,10,"~"]] },
  { id: "lk-hen-3", style: "hendrix", name: "Voodoo Blues Bend", artist: "Estilo Hendrix", baseKey: 9, bpm: 96, tone: "crunch", notes: [[2,7,0,"b"],[1,5,2,""],[0,5,4,""],[1,8,6,""],[1,5,8,""],[2,7,10,"b"],[2,5,12,""],[3,7,14,"~"]] },
  { id: "lk-hen-4", style: "hendrix", name: "Octavas Soul-Rock", artist: "Estilo Hendrix", baseKey: 9, bpm: 92, tone: "chorus", notes: [[4,7,0,""],[2,9,0,""],[4,5,3,""],[2,7,3,""],[4,7,6,"/"],[2,9,6,"/"],[4,10,9,""],[2,12,9,"~"]] },
  // B.B. KING (4)
  { id: "lk-bb-1", style: "blues", name: "La Caja de B.B. (Clásico)", artist: "Estilo B.B. King", baseKey: 9, bpm: 82, tone: "limpia", notes: [[1,10,0,""],[0,10,2,"b"],[0,10,5,""],[1,10,8,"~"],[2,9,11,""],[1,10,13,"~"]] },
  { id: "lk-bb-2", style: "blues", name: "Stinger Agudo + Vibrato", artist: "Estilo B.B. King", baseKey: 9, bpm: 78, tone: "limpia", notes: [[0,12,0,"b"],[0,10,3,""],[1,10,6,"~"],[1,13,9,"b"],[0,10,12,"~"]] },
  { id: "lk-bb-3", style: "blues", name: "Pregunta Menor → Mayor", artist: "Estilo B.B. King", baseKey: 9, bpm: 86, tone: "limpia", notes: [[2,9,0,""],[1,8,2,""],[1,10,4,""],[1,10,7,"b"],[1,8,10,""],[2,9,12,"~"]] },
  { id: "lk-bb-4", style: "blues", name: "Resolución Turnaround Blues", artist: "Estilo B.B. King", baseKey: 9, bpm: 88, tone: "limpia", notes: [[2,8,0,""],[1,8,2,""],[2,7,4,""],[1,7,6,""],[2,6,8,""],[1,6,10,""],[2,5,12,""],[3,7,14,"~"]] },
  // SRV (4)
  { id: "lk-srv-1", style: "srv", name: "Texas Shuffle Rake", artist: "Estilo SRV", baseKey: 9, bpm: 112, tone: "crunch", notes: [[2,7,0,"b"],[1,5,2,""],[0,5,3,""],[1,8,5,""],[1,5,7,""],[2,8,9,""],[2,7,10,""],[2,5,12,""],[3,7,14,"~"]] },
  { id: "lk-srv-2", style: "srv", name: "Doble Bend Texano", artist: "Estilo SRV", baseKey: 9, bpm: 104, tone: "crunch", notes: [[2,7,0,"b"],[1,5,2,""],[2,7,4,"b"],[1,5,6,""],[1,8,8,"b"],[0,5,11,""],[1,8,13,"~"]] },
  { id: "lk-srv-3", style: "srv", name: "Bajada con Blue Note", artist: "Estilo SRV", baseKey: 9, bpm: 108, tone: "crunch", notes: [[0,8,0,""],[0,5,2,""],[1,8,4,""],[1,5,6,""],[2,8,8,""],[2,7,9,""],[2,5,11,""],[3,7,13,"~"]] },
  { id: "lk-srv-4", style: "srv", name: "Pride Shuffle Riff", artist: "Estilo SRV", baseKey: 9, bpm: 118, tone: "crunch", notes: [[5,5,0,""],[4,7,2,""],[4,5,4,""],[3,7,6,""],[3,5,8,""],[4,7,10,""],[5,8,12,""],[5,5,14,"~"]] },
  // GILMOUR (4)
  { id: "lk-gil-1", style: "gilmour", name: "Bend Largo Melódico", artist: "Estilo Gilmour", baseKey: 9, bpm: 68, tone: "crunch", notes: [[2,7,0,"b"],[2,7,4,"~"],[2,5,7,""],[3,7,10,"~"],[2,5,13,"~"]] },
  { id: "lk-gil-2", style: "gilmour", name: "Arpegio Espacial con Delay", artist: "Estilo Gilmour", baseKey: 9, bpm: 72, tone: "chorus", notes: [[3,7,0,""],[2,5,2,""],[1,5,4,""],[0,8,6,"~"],[1,8,10,""],[1,5,13,"~"]] },
  { id: "lk-gil-3", style: "gilmour", name: "Subida de Tono y Medio", artist: "Estilo Gilmour", baseKey: 9, bpm: 66, tone: "crunch", notes: [[1,8,0,"b"],[1,8,4,"~"],[1,5,8,""],[2,7,11,""],[2,5,13,"~"]] },
  { id: "lk-gil-4", style: "gilmour", name: "Eco Pentatónico Agudo", artist: "Estilo Gilmour", baseKey: 9, bpm: 74, tone: "crunch", notes: [[0,10,0,"b"],[0,8,3,""],[1,10,6,"~"],[0,8,10,""],[0,5,13,"~"]] },
  // SLASH / ROCK (4)
  { id: "lk-sl-1", style: "rock", name: "Salto Melódico Rock 80s", artist: "Estilo Slash", baseKey: 9, bpm: 118, tone: "crunch", notes: [[3,7,0,""],[1,8,2,""],[2,7,4,""],[2,5,6,""],[0,8,8,""],[2,7,10,""],[0,7,12,""],[2,7,14,"~"]] },
  { id: "lk-sl-2", style: "rock", name: "Escalada Pentatónica Rápida", artist: "Estilo Slash", baseKey: 9, bpm: 124, tone: "crunch", notes: [[3,5,0,""],[3,7,2,""],[2,5,4,""],[2,7,6,""],[1,5,8,""],[1,8,10,""],[0,5,12,""],[0,8,14,"b"]] },
  { id: "lk-sl-3", style: "rock", name: "Slide de Caja 1 a Caja 2", artist: "Estilo Rock Clásico", baseKey: 9, bpm: 112, tone: "crunch", notes: [[3,5,0,""],[3,7,2,""],[2,5,4,""],[2,7,6,"/"],[2,9,8,""],[1,8,10,""],[1,10,12,"~"]] },
  { id: "lk-sl-4", style: "rock", name: "Repetición de Bend Rockero", artist: "Estilo AC/DC / Rock", baseKey: 9, bpm: 126, tone: "crunch", notes: [[2,7,0,"b"],[1,5,2,""],[2,7,4,"b"],[1,5,6,""],[2,7,8,"b"],[1,5,10,""],[1,8,12,"b"],[0,5,14,"~"]] },
  // METALLICA / METAL (4)
  { id: "lk-mt-1", style: "metal", name: "Galope Thrash Palm-Mute", artist: "Estilo Metallica", baseKey: 9, bpm: 146, tone: "metal", notes: [[5,5,0,"m"],[5,5,1,"m"],[5,5,2,"m"],[4,7,4,""],[5,5,6,"m"],[5,5,7,"m"],[4,8,9,""],[4,7,12,"~"]] },
  { id: "lk-mt-2", style: "metal", name: "Secuencia Cromática Pesada", artist: "Estilo Metal", baseKey: 9, bpm: 138, tone: "metal", notes: [[5,5,0,"m"],[5,8,2,""],[5,7,4,""],[5,6,6,""],[5,5,8,"m"],[4,7,10,""],[4,6,12,""],[4,5,14,"~"]] },
  { id: "lk-mt-3", style: "metal", name: "Pedal Neoclásico Menor", artist: "Estilo Metal Melódico", baseKey: 9, bpm: 128, tone: "metal", notes: [[0,12,0,""],[0,8,2,""],[0,12,4,""],[0,7,6,""],[0,12,8,""],[0,5,10,""],[0,8,12,""],[0,5,14,"~"]] },
  { id: "lk-mt-4", style: "metal", name: "Tríada Arpegiada Agresiva", artist: "Estilo Metal", baseKey: 9, bpm: 120, tone: "metal", notes: [[2,5,0,""],[1,5,2,""],[0,5,4,""],[0,8,6,""],[0,5,8,""],[1,5,10,""],[2,5,12,""],[3,7,14,"~"]] },
  // FUNK (3)
  { id: "lk-fk-1", style: "funk", name: "Triad Skank 16vos", artist: "Estilo Nile Rodgers", baseKey: 9, bpm: 108, tone: "limpia", notes: [[0,5,0,""],[1,5,0,""],[2,5,0,""],[0,5,3,""],[1,5,3,""],[2,7,6,""],[1,7,6,""],[0,5,9,""],[1,5,9,""]] },
  { id: "lk-fk-2", style: "funk", name: "Slide de 9ª Funky", artist: "Estilo Funk / Frusciante", baseKey: 9, bpm: 102, tone: "limpia", notes: [[2,4,0,"/"],[1,4,0,"/"],[2,5,2,""],[1,5,2,""],[2,5,6,""],[1,7,6,""],[2,5,10,""],[1,5,10,""]] },
  { id: "lk-fk-3", style: "funk", name: "Línea Single-Note Sincopada", artist: "Estilo Funk", baseKey: 9, bpm: 106, tone: "limpia", notes: [[4,7,0,""],[3,5,2,""],[3,7,3,""],[2,5,6,""],[3,7,9,""],[3,5,11,""],[4,7,13,"~"]] },
  // ROCK EN ESPAÑOL (3)
  { id: "lk-es-1", style: "espanol", name: "Arpegio Chorus 80s", artist: "Estilo Soda Stereo", baseKey: 9, bpm: 110, tone: "chorus", notes: [[4,0,0,""],[3,7,2,""],[2,5,4,""],[1,5,6,""],[0,8,8,""],[1,5,10,""],[2,5,12,""],[3,7,14,"~"]] },
  { id: "lk-es-2", style: "espanol", name: "Melodía Menor con Slide", artist: "Estilo Caifanes / Héroes", baseKey: 9, bpm: 116, tone: "limpia", notes: [[2,5,0,""],[2,7,2,"/"],[2,9,4,""],[1,8,6,""],[1,10,8,""],[1,8,10,""],[2,9,12,"~"]] },
  { id: "lk-es-3", style: "espanol", name: "Punteo Latino Cantable", artist: "Estilo Rock Latino", baseKey: 9, bpm: 98, tone: "acustica", notes: [[1,5,0,""],[1,6,2,""],[1,5,4,""],[2,7,6,""],[2,5,8,""],[2,4,10,""],[2,5,12,"~"]] },
];

const STYLE_LABELS = {
  todas: "Todos (30)",
  hendrix: "Hendrix",
  blues: "B.B. King / Blues",
  srv: "SRV Texas",
  gilmour: "Gilmour",
  rock: "Slash / Rock",
  metal: "Metallica / Metal",
  funk: "Funk",
  espanol: "Rock en Español",
};

export function transposeLick(lick, targetKey) {
  let diff = (targetKey - lick.baseKey + 12) % 12;
  const minF = Math.min(...lick.notes.map(n => n[1]));
  const maxF = Math.max(...lick.notes.map(n => n[1]));
  if (maxF + diff > 17 && minF + diff - 12 >= 0) diff -= 12;
  if (minF + diff < 0) diff += 12;
  return lick.notes.map(([s, f, step, fx]) => [s, Math.max(0, f + diff), step, fx]);
}

export function lickToAscii(lick, targetKey) {
  const notes = transposeLick(lick, targetKey);
  const grid = Array.from({ length: 6 }, () => new Array(16).fill(null));
  notes.forEach(([s, f, step, fx]) => { if (step < 16) grid[s][step] = { f, fx }; });
  const lines = STR_NAMES.map((nm, s) => {
    let ln = nm + "|";
    for (let c = 0; c < 16; c++) {
      if (c === 8) ln += "|";
      const cell = grid[s][c];
      let tok = cell ? `${cell.f}${cell.fx && cell.fx !== "m" ? cell.fx : ""}` : "-";
      if (tok.length === 1) ln += "-" + tok + "--";
      else if (tok.length === 2) ln += "-" + tok + "-";
      else ln += tok.slice(0, 3) + "-";
    }
    return ln + "|";
  });
  return `Tempo: ${lick.bpm} BPM\n[${lick.name} en ${NOTES[targetKey]}]\n${lines.join("\n")}`;
}

function playLick(lick, targetKey) {
  const a = A.ctx(); if (!a) return;
  A.setDelayBpm(lick.bpm);
  const notes = transposeLick(lick, targetKey);
  const dt = 60 / lick.bpm / 2;
  const t0 = a.currentTime + .05;
  // Batería ligera de 2 compases
  for (let step = 0; step < 16; step++) {
    const wt = t0 + step * dt, beat = Math.floor((step % 8) / 2), sub = step % 2;
    if (sub === 0 && (beat === 0 || beat === 2)) A.kick(wt, .65);
    if (sub === 0 && (beat === 1 || beat === 3)) A.snare(wt, .6);
    A.hat(wt, sub === 0 ? .42 : .26);
  }
  notes.forEach(([s, f, step, fx]) => {
    const midi = STR_MIDI[s] + f;
    A.pluck(midi, t0 + step * dt, .38, fx.includes("m") ? .2 : dt * 2.2, {
      tone: lick.tone,
      pm: fx.includes("m"),
      bend: fx.includes("b") ? 2 : 0,
      vib: fx.includes("~"),
      delay: lick.tone === "chorus" || lick.tone === "crunch" || lick.tone === "limpia" ? .24 : 0,
    });
  });
}

let lkStyle = "todas", lkKey = 9;

export function openLicks() {
  const { body } = sheet("Biblioteca de 30 Licks Legendarios", () => {});
  body.closest(".sheet").classList.add("wide");

  const render = () => {
    const list = lkStyle === "todas" ? LICKS : LICKS.filter(x => x.style === lkStyle);
    body.innerHTML = `
      <div class="row between" style="gap:8px;flex-wrap:wrap">
        <div class="brw-quick" id="lkCats">${Object.entries(STYLE_LABELS).map(([k, l]) => `<button type="button" data-lks="${k}" aria-checked="${lkStyle === k}">${esc(l)}</button>`).join("")}</div>
        <select id="lkKey" aria-label="Transponer todos los licks a tonalidad" style="min-height:38px;padding:6px 10px">
          ${NOTES.map((n, i) => `<option value="${i}" ${i === lkKey ? "selected" : ""}>Tono: ${n} (${NOTES_ES[i]})</option>`).join("")}
        </select>
      </div>
      <div class="lk-list">${list.map(lk => {
        const ascii = lickToAscii(lk, lkKey).split("\n").slice(2).join("\n");
        return `<div class="lk-card">
          <div class="row between" style="gap:8px">
            <div><b>${esc(lk.name)}</b> <span class="chip">${esc(lk.artist)}</span> <span class="brw-bpm">${lk.bpm} BPM · ${NOTES[lkKey]}</span></div>
            <div class="row" style="gap:6px;flex-wrap:nowrap">
              <button class="btn small" data-lkplay="${lk.id}">▶ Escuchar</button>
              <button class="btn small primary" data-lkgo="${lk.id}">Practicar con Rampa</button>
            </div>
          </div>
          <pre class="lk-ascii">${esc(ascii)}</pre>
        </div>`;
      }).join("")}</div>
      <div class="row sheet-foot"><button class="btn primary" data-close>Cerrar</button></div>`;

    body.querySelectorAll("[data-lks]").forEach(b => b.onclick = () => { lkStyle = b.dataset.lks; render(); });
    $("#lkKey", body).onchange = e => { lkKey = +e.target.value; render(); };
    body.querySelectorAll("[data-lkplay]").forEach(b => b.onclick = () => {
      const lk = LICKS.find(x => x.id === b.dataset.lkplay); if (lk) playLick(lk, lkKey);
    });
    body.querySelectorAll("[data-lkgo]").forEach(b => b.onclick = () => {
      const lk = LICKS.find(x => x.id === b.dataset.lkgo); if (!lk) return;
      const ascii = lickToAscii(lk, lkKey);
      const parsed = parseTextTab(ascii, { titulo: `${lk.name} (${NOTES[lkKey]})`, artista: lk.artist });
      if (!parsed.tab) { toast("No pude abrir el lick en Tabs"); return; }
      const id = `lick-${lk.id}-${NOTES[lkKey]}`;
      const existing = tabs.findIndex(x => x.id === id);
      const tabObj = Object.assign(parsed.tab, { id, titulo: `${lk.name} (${NOTES[lkKey]})`, artista: lk.artist, tempo: lk.bpm, tone: lk.tone, fuente: "texto" });
      attachTextTabBacking(tabObj);
      if (existing >= 0) tabs[existing] = tabObj; else tabs.unshift(tabObj);
      saveTabs(); data.ajustes.tabId = id; save();
      closeSheet();
      window.dispatchEvent(new CustomEvent("riff:go", { detail: { view: "practicar", opts: { tab: "tabs", tabId: id, tabMode: "tempo" } } }));
      toast(`Lick abierto en Tabs (${NOTES[lkKey]}) · usa Rampa para acelerarlo`);
    });
  };
  render();
}

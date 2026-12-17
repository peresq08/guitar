import { data, save, bestFor, toast, esc, practiceStart, practiceEnd, $ } from "../store.js";
import { CHORDS, diagram, fretboard, NOTES, SCALES_ALL } from "../chords.js";
import * as A from "../audio.js";
import { mountCambios, applyCambiosOpts, refreshCambios } from "./cambios.js";
import { mountSecuencias, showSecuencia } from "./secuencias.js";
import { mountRasgueo, showRasgueo } from "./rasgueo.js";
import { mountTabs, showTab, stopTabs } from "./tabs.js";
import { mountMastil, stopMastil } from "./mastil.js";
import { mountOido, stopOido } from "./oido.js";
import { openSlowdowner } from "../ui/slowdowner.js";
import { openMastery } from "../ui/mastery.js";
import { openLooper } from "../ui/looper.js";

let root, tab = "cambios";
const sub = {};

export function mount(el) {
  root = el;
  el.innerHTML = `
  <div class="seg subtabs" role="tablist" aria-label="Herramientas">
    <button role="tab" data-sub="cambios">Cambios</button>
    <button role="tab" data-sub="secuencia">Secuencias</button>
    <button role="tab" data-sub="rasgueo">Rasgueo</button>
    <button role="tab" data-sub="tabs">Tabs</button>
    <button role="tab" data-sub="mastil">Mástil</button>
    <button role="tab" data-sub="oido">Oído</button>
    <button role="tab" data-sub="metro">Metrónomo</button>
    <button role="tab" data-sub="jam">Jam</button>
  </div>
  <div id="p-cambios" class="stack" style="gap:16px"></div>
  <div id="p-secuencia" class="stack" style="gap:16px" hidden></div>
  <div id="p-rasgueo" class="stack" style="gap:16px" hidden></div>
  <div id="p-tabs" class="stack" style="gap:16px" hidden></div>
  <div id="p-mastil" class="stack" style="gap:16px" hidden></div>
  <div id="p-oido" class="stack" style="gap:16px" hidden></div>
  <div id="p-metro" class="stack" style="gap:16px" hidden></div>
  <div id="p-jam" class="stack" style="gap:16px" hidden></div>`;
  el.querySelectorAll("[data-sub]").forEach(b => b.onclick = () => setSub(b.dataset.sub));
  mountCambios($("#p-cambios", el)); mountSecuencias($("#p-secuencia", el)); mountRasgueo($("#p-rasgueo", el)); mountTabs($("#p-tabs", el)); mountMastil($("#p-mastil", el)); mountOido($("#p-oido", el)); mountMetro($("#p-metro", el)); mountJam($("#p-jam", el));
  setSub("cambios");
}
function setSub(t) {
  if (tab === "tabs" && t !== "tabs") stopTabs();
  if (tab === "mastil" && t !== "mastil") stopMastil();
  if (tab === "oido" && t !== "oido") stopOido();
  tab = t;
  root.querySelectorAll("[data-sub]").forEach(b => b.setAttribute("aria-selected", b.dataset.sub === t));
  ["cambios", "secuencia", "rasgueo", "tabs", "mastil", "oido", "metro", "jam"].forEach(k => $("#p-" + k, root).hidden = k !== t);
}
export function onShow(opts = {}) {
  if (opts.tab) setSub(opts.tab);
  applyCambiosOpts(opts);
  if (opts.seq) showSecuencia(opts.seq);
  if (opts.pattern) showRasgueo(opts.pattern);
  if (opts.tabId) showTab(opts.tabId, opts);
  if (opts.jamProg && Array.isArray(opts.jamProg) && opts.jamProg.length >= 2) loadExternalJamProg(opts.jamProg, opts.jamTitle);
}
export function refresh() { refreshCambios(); }
// Qué estás practicando, para nombrar las grabaciones
const SUBNAME = { cambios: "Cambios", secuencia: "Secuencias", rasgueo: "Rasgueo", tabs: "Tabs", mastil: "Mástil", oido: "Oído", metro: "Metrónomo", jam: "Jam" };
export function recLabel() {
  const p = root && $("#p-" + tab, root); if (!p) return "Práctica";
  if (tab === "secuencia") {
    const t = $("#sqTitle", p)?.textContent?.trim();
    return "Secuencias" + (t ? " · " + t : "");
  }
  const sels = [...p.querySelectorAll(".deck-top select, .screen select")].filter(s => s.offsetParent !== null && s.selectedOptions[0]).slice(0, 2).map(s => s.selectedOptions[0].textContent.trim());
  const what = tab === "cambios" ? sels.join(" ↔ ") : tab === "metro" ? `${$("#mBpm", p)?.textContent || ""} BPM` : sels.join(" · ");
  return SUBNAME[tab] + (what ? " · " + what : "");
}
export const stopOthers = () => { stopMetro(); stopJam(); };
window.addEventListener("riff:stop-audio", () => { stopMetro(); stopJam(); });

/* =================== METRÓNOMO · RHYTHM LAB =================== */
const M = { bpm: 80, run: false, beat: 0, sub: 0, bars: 0, next: 0, timer: null, meter: 4, subdiv: 1, taps: [], gap: "0", backbeat: false, mic: false, beatTimes: [], errs: [] };
let mel;
function mountMetro(el) {
  mel = el;
  el.innerHTML = `
  <div class="cols">
  <div class="col">
  <div class="panel screen">
    <div class="row between" style="align-items:flex-end">
      <div><div class="label" id="mMeterLbl">Tempo · 4/4</div><div class="big"><span id="mBpm">80</span><span style="font-size:1.1rem;color:var(--muted)"> BPM</span></div></div>
      <button class="btn small" id="mTap">Tap</button>
    </div>
    <div class="beats" id="mBeats"></div>
    <div class="jam-cr-banner listen" id="mGapBanner" hidden>🔇 Compás en silencio: ¡mantén el pulso interno!</div>
    <input type="range" id="mRange" min="30" max="250" value="80" aria-label="Tempo" style="width:100%;accent-color:var(--accent)">
    <div class="row" style="justify-content:center">
      <button class="btn" data-d="-5">−5</button><button class="btn" data-d="-1">−1</button><button class="btn" data-d="1">+1</button><button class="btn" data-d="5">+5</button>
    </div>
    <div class="grid2">
      <label for="mMeter">Compás<select id="mMeter"><option value="4">4/4</option><option value="3">3/4</option><option value="2">2/4</option><option value="6">6/8</option></select></label>
      <label for="mSub">Subdivisión<select id="mSub"><option value="1">Negras</option><option value="2">Corcheas</option><option value="3">Tresillos</option><option value="4">Semicorcheas</option></select></label>
    </div>
    <button class="btn primary block" id="mStart" data-primary>Iniciar</button>
  </div>
  </div>
  <div class="col">
  <div class="panel">
    <div class="label">Rhythm Lab · Reloj interno y Groove</div>
    <div class="grid2">
      <label for="mGap">Metrónomo silencioso (Gap Click)
        <select id="mGap">
          <option value="0">Apagado (suena siempre)</option>
          <option value="3-1">3 compases suena · 1 silencio</option>
          <option value="2-2">2 compases suena · 2 silencio</option>
          <option value="1-1">1 compás suena · 1 silencio</option>
        </select>
      </label>
      <div class="stack" style="justify-content:center;gap:6px">
        <label class="switch" title="Clic solo en los tiempos 2 y 4 (como el hi-hat de funk, blues y jazz)"><input type="checkbox" id="mBackbeat"> Backbeat (solo en 2 y 4)</label>
        <label class="switch" title="Mide en milisegundos si tus ataques caen adelantados o atrasados"><input type="checkbox" id="mMicCheck"> Medir micro-timing (mic)</label>
      </div>
    </div>
    <canvas id="mTimingCv" class="tuner-trace" width="420" height="62" aria-label="Histograma de micro-timing"></canvas>
    <p class="note" id="mTimingInfo">Activa <b>Medir micro-timing</b> para ver si atacas en el bolsillo (±18 ms), adelantado o atrasado.</p>
  </div>
  <div class="panel">
    <label class="switch"><input type="checkbox" id="mProg"> Modo progresivo: sube el tempo solo</label>
    <div class="grid2" id="mProgCfg">
      <label for="pIni">Empieza en (BPM)<input type="number" id="pIni" value="70" min="30" max="250"></label>
      <label for="pMeta">Meta (BPM)<input type="number" id="pMeta" value="110" min="30" max="250"></label>
      <label for="pPaso">Sube de a (BPM)<input type="number" id="pPaso" value="4" min="1" max="20"></label>
      <label for="pComp">Cada (compases)<input type="number" id="pComp" value="8" min="1" max="64"></label>
    </div>
    <p class="note" id="mProgInfo"></p>
    <p class="note">Si fallas en un tempo, bájale 5 BPM y vuelve a subir. Tocar limpio importa más que tocar rápido.</p>
  </div>
  </div>
  </div>`;
  el.querySelectorAll("[data-d]").forEach(b => b.onclick = () => setBpm(M.bpm + +b.dataset.d));
  $("#mRange", el).oninput = e => setBpm(+e.target.value);
  $("#mMeter", el).onchange = e => { M.meter = +e.target.value; beatsUI(); };
  $("#mSub", el).onchange = e => M.subdiv = +e.target.value;
  $("#mGap", el).onchange = e => { M.gap = e.target.value; };
  $("#mBackbeat", el).onchange = e => { M.backbeat = e.target.checked; };
  $("#mMicCheck", el).onchange = e => { M.mic = e.target.checked; };
  $("#mTap", el).onclick = tapTempo;
  $("#mStart", el).onclick = toggleMetro;
  ["mProg", "pIni", "pMeta", "pPaso", "pComp"].forEach(id => $("#" + id, el).addEventListener("input", progInfo));
  beatsUI(); progInfo(); drawMetroTiming();
}
function drawMetroTiming() {
  const cv = mel && $("#mTimingCv", mel); if (!cv) return;
  const g = cv.getContext("2d"), w = cv.width, h = cv.height, mid = w / 2;
  g.clearRect(0, 0, w, h);
  const pocketW = (18 / 80) * (w / 2);
  g.fillStyle = "rgba(65,209,132,.18)"; g.fillRect(mid - pocketW, 0, pocketW * 2, h);
  g.strokeStyle = "rgba(255,255,255,.22)"; g.beginPath(); g.moveTo(mid, 0); g.lineTo(mid, h); g.stroke();
  g.font = "600 9px JetBrains Mono,monospace"; g.fillStyle = "rgba(255,255,255,.45)";
  g.textAlign = "left"; g.fillText("−80ms (antes)", 6, 12);
  g.textAlign = "center"; g.fillStyle = "#41d184"; g.fillText("BOLSILLO", mid, 12);
  g.textAlign = "right"; g.fillStyle = "rgba(255,255,255,.45)"; g.fillText("+80ms (tarde)", w - 6, 12);
  M.errs.slice(-24).forEach((ms, i, arr) => {
    const x = mid + (Math.max(-80, Math.min(80, ms)) / 80) * (w * .46);
    const col = Math.abs(ms) <= 18 ? "#41d184" : Math.abs(ms) <= 38 ? "#f2a33a" : "#ff6a4a";
    g.globalAlpha = .35 + .65 * ((i + 1) / arr.length);
    g.fillStyle = col; g.beginPath(); g.arc(x, 22 + (i % 5) * 7, 3.6, 0, Math.PI * 2); g.fill();
  });
  g.globalAlpha = 1;
}
function isGapSilent(bar) {
  if (!M.gap || M.gap === "0") return false;
  const [on, off] = M.gap.split("-").map(Number);
  return (bar % (on + off)) >= on;
}
function setBpm(v) { M.bpm = Math.min(250, Math.max(30, Math.round(v))); $("#mBpm", mel).textContent = M.bpm; $("#mRange", mel).value = M.bpm; }
function beatsUI() {
  $("#mMeterLbl", mel).textContent = "Tempo · " + (M.meter === 6 ? "6/8" : M.meter + "/4");
  $("#mBeats", mel).innerHTML = Array.from({ length: M.meter }, (_, i) => `<i class="${i === 0 ? "acc" : ""}"></i>`).join("");
}
function tapTempo() {
  A.ctx(); const t = performance.now(); M.taps = M.taps.filter(x => t - x < 2500); M.taps.push(t);
  if (M.taps.length >= 3) { const d = (M.taps[M.taps.length - 1] - M.taps[0]) / (M.taps.length - 1); setBpm(60000 / d); }
  A.beep(1200, .03);
}
const pcfg = () => ({ ini: +$("#pIni", mel).value || 70, meta: +$("#pMeta", mel).value || 110, paso: +$("#pPaso", mel).value || 4, comp: +$("#pComp", mel).value || 8 });
function progInfo() {
  const on = $("#mProg", mel).checked; $("#mProgCfg", mel).style.opacity = on ? 1 : .5;
  const c = pcfg(), info = $("#mProgInfo", mel);
  if (!on) { info.textContent = ""; return; }
  info.textContent = M.run ? (M.bpm >= c.meta ? "Meta alcanzada. ¡Sostenla!" : `Sube a ${Math.min(c.meta, M.bpm + c.paso)} BPM en ${c.comp - (M.bars % c.comp)} compases`) : `De ${c.ini} a ${c.meta} BPM, +${c.paso} cada ${c.comp} compases`;
}
function schedule() {
  const a = A.ctx();
  while (M.next < a.currentTime + .12) {
    const first = M.sub === 0, acc = M.beat === 0 && first, silent = isGapSilent(M.bars);
    const backOk = !M.backbeat || M.meter !== 4 || M.beat === 1 || M.beat === 3;
    if (!silent && backOk) {
      if (first) A.click(M.backbeat ? true : acc, M.next);
      else A.beep(800, .025, M.next, .15);
    }
    if (first) {
      M.beatTimes.push(M.next); if (M.beatTimes.length > 32) M.beatTimes.shift();
      const b = M.beat, isSil = silent, delay = Math.max(0, (M.next - a.currentTime) * 1000);
      setTimeout(() => {
        if (!M.run) return;
        mel.querySelectorAll("#mBeats i").forEach((el, k) => el.classList.toggle("on", k === b));
        const gb = $("#mGapBanner", mel); if (gb) gb.hidden = !isSil;
      }, delay);
    }
    const beatLen = M.meter === 6 ? 60 / M.bpm / 2 : 60 / M.bpm, subs = M.meter === 6 ? 1 : M.subdiv;
    M.next += beatLen / subs; M.sub = (M.sub + 1) % subs;
    if (M.sub === 0) {
      M.beat = (M.beat + 1) % M.meter;
      if (M.beat === 0) { M.bars++; if ($("#mProg", mel).checked) { const c = pcfg(); if (M.bars % c.comp === 0 && M.bpm < c.meta) setBpm(Math.min(c.meta, M.bpm + c.paso)); } progInfo(); }
    }
  }
}
async function toggleMetro() {
  const a = A.ctx(); if (!a) return;
  if (M.run) {
    practiceEnd("metro", "metronomo"); M.run = false; clearInterval(M.timer); A.stopOnsets(); A.keepAwake(false);
    $("#mStart", mel).textContent = "Iniciar"; $("#mGapBanner", mel).hidden = true;
    mel.querySelectorAll("#mBeats i").forEach(e => e.classList.remove("on")); progInfo(); return;
  }
  if ($("#mProg", mel).checked) setBpm(pcfg().ini);
  stopJam(); window.dispatchEvent(new Event("riff:stop-seq")); window.dispatchEvent(new Event("riff:stop-rasgueo")); window.dispatchEvent(new Event("riff:stop-cambios"));
  Object.assign(M, { run: true, beat: 0, sub: 0, bars: 0, next: a.currentTime + .06, beatTimes: [], errs: [] });
  if (M.mic && (await A.micOn())) {
    const lat = data.ajustes.latenciaMic ?? .05;
    A.startOnsets(ot => {
      if (!M.run || !M.beatTimes.length) return;
      const oc = ot - lat;
      let best = 99;
      for (const bt of M.beatTimes) { const d = oc - bt; if (Math.abs(d) < Math.abs(best)) best = d; }
      if (Math.abs(best) <= .12) {
        M.errs.push(Math.round(best * 1000)); if (M.errs.length > 30) M.errs.shift();
        drawMetroTiming();
        const avg = Math.round(M.errs.reduce((s, x) => s + x, 0) / M.errs.length);
        const pk = Math.round(M.errs.filter(x => Math.abs(x) <= 18).length / M.errs.length * 100);
        $("#mTimingInfo", mel).innerHTML = `En el bolsillo (±18 ms): <b>${pk}%</b> · Promedio: <b>${avg >= 0 ? "+" : ""}${avg} ms</b>`;
      }
    });
  }
  drawMetroTiming();
  M.timer = setInterval(schedule, 25); A.keepAwake(true); practiceStart("metro"); $("#mStart", mel).textContent = "Detener"; progInfo();
}
function stopMetro() { if (M.run) toggleMetro(); }

/* =================== JAM =================== */
const STYLES = [
  { id: "rock", name: "Rock en Mi menor", key: 4, bpm: 100, prog: ["Em", "D", "C", "D"], drums: "rock", bassPat: "eighths", scale: "pm", tone: "crunch", keys: false },
  { id: "balada", name: "Balada ochentera", key: 4, bpm: 76, prog: ["G", "D", "Em", "C"], drums: "ballad", bassPat: "half", scale: "pm", tone: "chorus", keys: true, note: "Está en Sol mayor; la pentatónica de Mi menor encaja perfecto." },
  { id: "blues", name: "Blues en La", key: 9, bpm: 92, prog: ["A7", "D7", "A7", "A7", "D7", "D7", "A7", "A7", "E7", "D7", "A7", "E7"], drums: "shuffle", bassPat: "boogie", scale: "blues", swing: true, tone: "limpia", keys: false },
  { id: "hard", name: "Hard rock en La", key: 9, bpm: 118, prog: ["A5", "C5", "D5", "A5"], drums: "rock", bassPat: "eighths", scale: "pm", tone: "metal", keys: false },
  { id: "galope", name: "Galope metalero", key: 4, bpm: 150, prog: ["E5", "E5", "C5", "D5"], drums: "gallop", bassPat: "gallop", scale: "pm", tone: "metal", keys: false },
  { id: "pop80", name: "Pop ochentero en Re", key: 2, bpm: 120, prog: ["D", "A", "Bm", "G"], drums: "rock", bassPat: "eighths", scale: "pM", tone: "chorus", keys: true, note: "Pentatónica mayor de Re: suena luminosa, como los solos limpios con chorus de los 80." },
  { id: "country", name: "Country en Sol", key: 7, bpm: 110, prog: ["G", "G", "C", "D"], drums: "rock", bassPat: "half", scale: "pM", tone: "acustica", keys: false, note: "Pentatónica mayor de Sol, la base de los solos de country." },
  { id: "esp", name: "Rock en español en La menor", key: 9, bpm: 112, prog: ["Am", "F", "C", "G"], drums: "rock", bassPat: "eighths", scale: "pm", tone: "limpia", keys: false },
  { id: "balmenor", name: "Balada en La menor", key: 9, bpm: 72, prog: ["Am", "G", "F (mini)", "E"], drums: "ballad", bassPat: "half", scale: "menor", tone: "chorus", keys: true, note: "Escala menor natural de La; sobre el E, el Sol# del acorde le da tensión." },
  { id: "littlewing", name: "Soul-Rock (Estilo Little Wing)", key: 4, bpm: 72, prog: ["Em", "G", "Am", "Em", "Bm", "Am", "C", "G", "F (mini)", "C", "D"], drums: "ballad", bassPat: "half", scale: "pm", tone: "chorus", keys: true, note: "Progresión estilo Hendrix: usa dobles cuerdas y tríadas sobre cada cambio de acorde." },
  { id: "watchtower", name: "Épico Menor (Estilo Watchtower)", key: 9, bpm: 114, prog: ["Am", "G", "F (mini)", "G"], drums: "rock", bassPat: "eighths", scale: "menor", tone: "crunch", keys: false, note: "Cadencia épica en La menor: mezcla pentatónica menor con notas de la escala menor natural." },
  { id: "voodoo", name: "Blues-Rock Mixolidio (Estilo Hendrix)", key: 4, bpm: 98, prog: ["E7", "E7", "G", "A"], drums: "rock", bassPat: "eighths", scale: "mixolidia", tone: "crunch", keys: false, note: "Combina blues en Mi con la 3ª mayor (Sol#) de la escala Mixolidia para el sonido clásico de Hendrix." },
];
const DRUMS = {
  rock:    { k: "x.......x.x.....", s: "....x.......x...", h: "x.x.x.x.x.x.x.x." },
  ballad:  { k: "x.........x.....", s: "........x.......", h: "x...x...x...x..." },
  shuffle: { k: "x.......x.......", s: "....x.......x...", h: "x.x.x.x.x.x.x.x." },
  gallop:  { k: "x.xxx.xxx.xxx.xx", s: "....x.......x...", h: "x...x...x...x..." },
};
const BASS = { eighths: "x.x.x.x.x.x.x.x.", half: "x.......x.......", boogie: "x.x.x.x.x.x.x.x.", gallop: "x.xxx.xxx.xxx.xx" };
const BOOGIE = [0, 0, 7, 7, 9, 9, 10, 9];
const SCALES = SCALES_ALL;
// Cajas de la pentatónica: trastes relativos a la tónica menor en la 6ª cuerda
const BOXES = [[0, 3], [2, 5], [4, 8], [7, 10], [9, 13]];
function boxRange(s, n) {
  if (!n) return { from: 0, to: 12 };
  const sc = SCALES[s.scale] || SCALES.pm;
  const minorRoot = sc.minor ? s.key : (s.key + 9) % 12, rf = (minorRoot - 4 + 12) % 12;
  let [a, b] = BOXES[n - 1]; a += rf; b += rf;
  if (a > 10) { a -= 12; b -= 12; }
  if (a < 0) { a += 12; b += 12; }
  return { from: Math.max(0, a - (a > 0 ? 1 : 0)), to: Math.max(b, a + 4) };
}
const J = { st: { ...STYLES[0] }, bpm: 100, run: false, step: 0, bar: 0, next: 0, timer: null, drums: true, bass: true, gtr: true, keys: false, callResp: false, arpOnly: false, startedAt: 0, scale: "pm", box: 0, idx: -1, listen: false, heard: null, intMode: "notes", lickIdx: 0, stats: { tone: 0, scale: 0, out: 0 } };
let jel;
function rootPc(ch) { const m = ch.match(/^([A-G])(#|b)?/); if (!m) return 4; let pc = NOTES.indexOf(m[1]); if (m[2] === "#") pc++; if (m[2] === "b") pc--; return (pc + 12) % 12; }
function chordPcs(ch) {
  const c = CHORDS[ch]; if (!c) return new Set([rootPc(ch)]);
  return new Set([...c.f].map((x, i) => x === "x" ? null : (A.TUNING[i] + +x) % 12).filter(x => x !== null));
}
function chordMidisOf(ch) {
  const c = CHORDS[ch];
  if (c) return [...c.f].map((x, i) => x === "x" ? null : A.TUNING[i] + parseInt(x, 10)).filter(m => m != null);
  const r = rootPc(ch);
  return [48 + r, 52 + r, 55 + r];
}
function detectSongKey(acordes) {
  const first = acordes?.[0]?.c || "Em";
  const key = rootPc(first);
  const minor = /^[A-G](#|b)?m(?!aj)/i.test(first);
  return { key, scale: minor ? "pm" : "pM" };
}
function buildSongJamStyle(qId) {
  const q = (data.secuencias || []).find(x => x.id === qId);
  if (!q || !q.acordes?.length) return null;
  const song = (data.canciones || []).find(s => s.id === q.cancion);
  const { key, scale } = detectSongKey(q.acordes);
  const prog = [];
  for (const a of q.acordes) {
    const bars = Math.max(1, Math.min(4, Math.round((a.t || 4) / 4)));
    for (let k = 0; k < bars; k++) prog.push(a.c);
  }
  const st = q.rasgueo || song?.rasgueo || "pop";
  const drums = st === "balada" ? "ballad" : st === "shuffle" ? "shuffle" : (st === "galope" || st === "rapido") ? "gallop" : "rock";
  const bassPat = drums === "gallop" ? "gallop" : drums === "ballad" ? "half" : drums === "shuffle" ? "boogie" : "eighths";
  const tone = (st === "galope" || st === "rapido") ? "metal" : st === "rock8" ? "crunch" : (st === "balada" || st === "pop") ? "chorus" : (st === "country" || st === "boomchicka") ? "acustica" : "limpia";
  const keys = st === "balada" || st === "pop";
  return {
    id: "song:" + q.id,
    name: song ? `${song.titulo} · ${q.nombre}` : q.nombre,
    key,
    bpm: q.bpm || song?.bpmMeta || 96,
    prog: prog.slice(0, 16),
    drums,
    bassPat,
    scale,
    swing: st === "shuffle",
    tone,
    keys,
    note: `Canción: ${song ? `${song.titulo} (${song.artista || ""})` : q.nombre} · improvisa en ${NOTES[key]} (${SCALES[scale].name}).`,
  };
}
function fillJamSongs() {
  const sel = $("#jSong", jel); if (!sel) return;
  const seqs = (data.secuencias || []).filter(q => q.acordes?.length >= 2);
  const songs = new Map((data.canciones || []).map(s => [s.id, s]));
  const rep = [], mine = [];
  for (const q of seqs) {
    const s = q.cancion ? songs.get(q.cancion) : null;
    if (s) {
      const part = q.nombre.split(" · ").slice(1).join(" · ");
      rep.push(`<option value="${esc(q.id)}">${esc(s.titulo)}${part ? " · " + esc(part) : ""}</option>`);
    } else mine.push(`<option value="${esc(q.id)}">${esc(q.nombre)}</option>`);
  }
  sel.innerHTML = `<option value="">Estilo libre (pistas integradas)</option>` +
    (rep.length ? `<optgroup label="Canciones del repertorio">${rep.join("")}</optgroup>` : "") +
    (mine.length ? `<optgroup label="Mis secuencias">${mine.join("")}</optgroup>` : "");
}
function mountJam(el) {
  jel = el;
  el.innerHTML = `
  <div class="cols" style="--cols:minmax(0,1fr) minmax(0,1.4fr)">
  <div class="col">
  <div class="panel screen">
    <div class="row between" style="align-items:flex-start;gap:8px">
      <div><div class="label">Pista de acompañamiento</div><h2>Improvisa sobre una banda virtual</h2></div>
      <div class="row" style="gap:6px;flex-wrap:wrap">
        <button class="btn small" id="jLooperBtn" title="Looper de 4 pistas sincronizado con exportación WAV">🔁 Looper</button>
        <button class="btn small" id="jMasteryBtn" title="CAGED estilo Hendrix, Círculo de Quintas y Laboratorio de Bends">🎸 Academia</button>
        <button class="btn small ghost" id="jSlowBtn" title="Tocar sobre tu propio MP3/WAV con velocidad lenta y loop A–B">Audio A–B</button>
      </div>
    </div>
    <select id="jStyle" aria-label="Estilo">${STYLES.map(s => `<option value="${s.id}">${s.name}</option>`).join("")}</select>
    <select id="jSong" aria-label="Improvisar sobre una canción de tu repertorio"></select>
    <div class="row" style="gap:6px;flex-wrap:nowrap">
      <input type="text" id="jCustom" placeholder="Tu progresión: ej. Am F C G" aria-label="Progresión personalizada" style="flex:1;min-height:38px;padding:6px 10px">
      <button class="btn small" id="jCustomGo">Usar</button>
    </div>
    <label class="field" for="jGroove">Ritmo / Groove
      <select id="jGroove" style="min-height:38px;padding:6px 10px">
        <option value="rock">Rock 8vos</option>
        <option value="ballad">Balada suave</option>
        <option value="shuffle">Blues Shuffle</option>
        <option value="gallop">Metal Galope</option>
      </select>
    </label>
    <p class="note" id="jNote"></p>
    <div class="prog-chords" id="jProg"></div>
    <div class="row between" style="align-items:flex-end">
      <div><div class="label">Tempo</div><div class="big" style="font-size:2.6rem"><span id="jBpm">100</span><span style="font-size:1rem;color:var(--muted)"> BPM</span></div></div>
      <div class="row"><button class="btn" data-jd="-5">−5</button><button class="btn" data-jd="5">+5</button></div>
    </div>
    <div class="row" style="gap:10px;flex-wrap:wrap">
      <label class="switch"><input type="checkbox" id="jDr" checked> Batería</label>
      <label class="switch"><input type="checkbox" id="jBa" checked> Bajo</label>
      <label class="switch"><input type="checkbox" id="jGt" checked> Guitarra rítmica</label>
      <label class="switch"><input type="checkbox" id="jKeys"> Teclado</label>
    </div>
    <button class="btn primary block" id="jStart" data-primary>Tocar</button>
  </div>
  </div>
  <div class="col">
  <div class="panel">
    <div class="row between"><div class="label" id="jScaleName">Pentatónica menor</div><span class="chip acc" id="jKey"></span></div>
    <div class="row" style="gap:8px;flex-wrap:wrap">
      <select id="jScaleSel" aria-label="Escala" style="min-height:36px;padding:4px 8px">${Object.entries(SCALES).map(([k, v]) => `<option value="${k}">${esc(v.name)}</option>`).join("")}</select>
      <select id="jBox" aria-label="Zona del mástil" style="min-height:36px;padding:4px 8px"><option value="0">Todo el mástil</option>${[1, 2, 3, 4, 5].map(n => `<option value="${n}">Caja ${n}</option>`).join("")}</select>
      <button class="btn small" id="jIntMode" title="Cambiar entre nombres de notas e intervalos (R, b3, 5)">Notas</button>
      <button class="btn small" id="jLickBtn" title="Escucha una idea de frase en esta escala">💡 Idea de solo</button>
      <label class="chip-toggle" title="Usa audífonos: así el micrófono solo te escucha a ti"><input type="checkbox" id="jListen"> Escuchar lo que toco</label>
      <label class="chip-toggle" title="La app toca una frase corta y te deja el siguiente compás libre para responder"><input type="checkbox" id="jCallResp"> Escucha y repite</label>
      <label class="chip-toggle" title="Muestra solo las notas del acorde que suena en cada compás (tocar los cambios)"><input type="checkbox" id="jArpOnly"> Solo arpegio del acorde</label>
      <span class="jnext" id="jNext"></span>
    </div>
    <div class="jam-cr-banner" id="jCrBanner" hidden></div>
    <div class="fret-wrap" id="jFret"></div>
    <p class="note">Haz clic en cualquier nota del diapasón para escucharla. Naranja: tónica. Verde: notas del acorde que está sonando.</p>
    <div class="jheard" id="jHeard" hidden></div>
  </div>
  </div>
  </div>`;
  fillJamSongs();
  $("#jLooperBtn", el).onclick = () => openLooper();
  $("#jMasteryBtn", el).onclick = () => openMastery("caged");
  $("#jSlowBtn", el).onclick = () => openSlowdowner();
  $("#jStyle", el).onchange = e => {
    J.st = { ...STYLES.find(s => s.id === e.target.value) };
    J.bpm = J.st.bpm; J.keys = !!J.st.keys;
    $("#jSong", el).value = ""; $("#jKeys", el).checked = J.keys;
    renderJam();
  };
  $("#jSong", el).onchange = e => {
    if (!e.target.value) {
      J.st = { ...(STYLES.find(s => s.id === $("#jStyle", el).value) || STYLES[0]) };
    } else {
      const built = buildSongJamStyle(e.target.value);
      if (built) J.st = built;
    }
    J.bpm = J.st.bpm; J.keys = !!J.st.keys; $("#jKeys", el).checked = J.keys;
    renderJam();
  };
  const applyCustomProg = () => {
    const raw = ($("#jCustom", el).value || "").trim();
    const toks = raw.split(/[\s,|–—-]+/).map(x => x.trim()).filter(Boolean).slice(0, 16);
    if (toks.length < 2) { toast("Escribe al menos 2 acordes, ej: Am F C G"); return; }
    const { key, scale } = detectSongKey(toks.map(c => ({ c })));
    const gr = $("#jGroove", el).value || "rock";
    J.st = {
      id: "custom",
      name: toks.join(" – "),
      key,
      bpm: J.bpm || 96,
      prog: toks,
      drums: gr,
      bassPat: gr === "gallop" ? "gallop" : gr === "ballad" ? "half" : gr === "shuffle" ? "boogie" : "eighths",
      scale,
      swing: gr === "shuffle",
      tone: gr === "gallop" ? "metal" : gr === "ballad" ? "chorus" : gr === "shuffle" ? "limpia" : "crunch",
      keys: gr === "ballad",
      note: `Progresión propia (${toks.join(" · ")}) · escala sugerida: ${NOTES[key]} ${SCALES[scale].name}.`,
    };
    $("#jSong", el).value = "";
    renderJam();
    toast(`Progresión lista: ${toks.join(" – ")}`);
  };
  $("#jCustomGo", el).onclick = applyCustomProg;
  $("#jCustom", el).onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); applyCustomProg(); } };
  $("#jGroove", el).onchange = e => {
    const gr = e.target.value;
    J.st = { ...J.st, drums: gr, bassPat: gr === "gallop" ? "gallop" : gr === "ballad" ? "half" : gr === "shuffle" ? "boogie" : "eighths", swing: gr === "shuffle" };
    renderJam(J.run ? J.idx : -1);
  };
  $("#jScaleSel", el).onchange = e => { J.st = { ...J.st, scale: e.target.value }; renderJam(J.run ? J.idx : -1); };
  $("#jIntMode", el).onclick = () => { J.intMode = J.intMode === "notes" ? "intervals" : "notes"; $("#jIntMode", el).textContent = J.intMode === "notes" ? "Notas" : "Intervalos"; renderJam(J.run ? J.idx : -1); };
  $("#jLickBtn", el).onclick = () => {
    const a = A.ctx(); if (!a) return;
    A.setDelayBpm(J.bpm);
    const ch = J.st.prog[Math.max(0, J.idx)] || J.st.prog[0];
    const played = scheduleCallLick(a, J.st, a.currentTime + .04, 60 / J.bpm / 4, ch, J.lickIdx++);
    toast(`Idea de solo: ${played.map(m => NOTES[m % 12]).join(" – ")}`);
  };
  $("#jFret", el).onclick = e => {
    const g = e.target.closest(".fb-note[data-midi]"); if (!g) return;
    A.pluck(+g.dataset.midi, 0, .4, 1.3, { tone: J.st.tone === "acustica" ? "limpia" : (J.st.tone || "limpia"), delay: .2 });
    g.classList.add("pop"); setTimeout(() => g.classList.remove("pop"), 260);
  };
  el.querySelectorAll("[data-jd]").forEach(b => b.onclick = () => { J.bpm = Math.min(220, Math.max(40, J.bpm + +b.dataset.jd)); $("#jBpm", el).textContent = J.bpm; if (J.run) A.setDelayBpm(J.bpm); });
  $("#jDr", el).onchange = e => J.drums = e.target.checked;
  $("#jBa", el).onchange = e => J.bass = e.target.checked;
  $("#jGt", el).onchange = e => J.gtr = e.target.checked;
  $("#jKeys", el).onchange = e => J.keys = e.target.checked;
  $("#jCallResp", el).onchange = e => { J.callResp = e.target.checked; if (!J.callResp && $("#jCrBanner", el)) $("#jCrBanner", el).hidden = true; };
  $("#jArpOnly", el).onchange = e => { J.arpOnly = e.target.checked; renderJam(J.run ? J.idx : -1); };
  $("#jStart", el).onclick = toggleJam;
  $("#jBox", el).onchange = e => { J.box = +e.target.value; renderJam(J.run ? J.idx : -1); };
  $("#jListen", el).onchange = async e => { J.listen = e.target.checked; data.ajustes.jamListen = J.listen; save(); if (J.run) J.listen ? await startJamListen() : stopJamListen(); paintHeard(); };
  J.listen = !!data.ajustes.jamListen; $("#jListen", el).checked = J.listen;
  J.keys = !!J.st.keys; $("#jKeys", el).checked = J.keys;
  J.bpm = J.st.bpm; renderJam();
}
function scheduleCallLick(a, s, tBar, stepDur, chord, shapeIdx = null) {
  const iv = (SCALES[s.scale] || SCALES.pm).iv;
  const root = 60 + ((s.key + 12) % 12);
  const base = root > 67 ? root - 12 : root;
  const shapes = [
    [[0, 0], [1, 2], [2, 4], [3, 6], [2, 8]],
    [[4, 0], [3, 2], [2, 4], [1, 6], [0, 8]],
    [[0, 0], [2, 2], [1, 4], [3, 6], [4, 10]],
    [[2, 0], [3, 2], [4, 4], [5, 6], [4, 9]],
  ];
  const idx = shapeIdx != null ? shapeIdx : Math.floor(J.bar / 2);
  const pat = shapes[idx % shapes.length];
  const pcs = chordPcs(chord);
  const leadTone = s.tone === "acustica" ? "limpia" : (s.tone || "limpia");
  const out = [];
  pat.forEach(([deg, stOff], k) => {
    let midi = base + iv[deg % iv.length] + 12 * Math.floor(deg / iv.length);
    if (k === pat.length - 1 && !pcs.has(midi % 12)) {
      const nearest = iv.map(x => base + x).find(m => pcs.has(m % 12));
      if (nearest != null) midi = nearest;
    }
    out.push(midi);
    const dur = k === pat.length - 1 ? stepDur * 4.5 : stepDur * 1.9;
    A.pluck(midi, tBar + stOff * stepDur, .36, dur, { tone: leadTone, delay: .28, vib: k === pat.length - 1 });
  });
  return out;
}
function renderJam(curIdx = -1, crTurn = null) {
  const s = J.st, sc = SCALES[s.scale] || SCALES.pm;
  $("#jNote", jel).textContent = s.note || "";
  $("#jBpm", jel).textContent = J.bpm;
  $("#jGroove", jel).value = s.drums || "rock";
  $("#jScaleSel", jel).value = SCALES[s.scale] ? s.scale : "pm";
  $("#jProg", jel).innerHTML = s.prog.map((c, i) => `<span class="${i === curIdx ? "on" : ""}">${esc(c)}</span>`).join("");
  $("#jScaleName", jel).textContent = sc.name;
  $("#jKey", jel).textContent = "Tono: " + NOTES[s.key] + (s.key === 4 ? " (Mi)" : s.key === 9 ? " (La)" : "");
  J.idx = curIdx;
  const hl = curIdx >= 0 ? chordPcs(s.prog[curIdx]) : null, rg = boxRange(s, J.box);
  const arpCh = s.prog[Math.max(0, curIdx)] || s.prog[0];
  const arpRoot = rootPc(arpCh);
  const arpIv = [...chordPcs(arpCh)].map(p => (p - arpRoot + 12) % 12).sort((a, b) => a - b);
  const useArp = J.arpOnly && arpIv.length >= 2;
  $("#jFret", jel).innerHTML = fretboard({ root: useArp ? arpRoot : s.key, intervals: useArp ? arpIv : sc.iv, from: rg.from, to: rg.to, highlight: useArp ? null : hl, played: J.heard?.midi ?? null, playedCls: J.heard?.cls || "", mode: J.intMode });
  const nx = curIdx >= 0 ? s.prog[(curIdx + 1) % s.prog.length] : null;
  $("#jNext", jel).textContent = curIdx >= 0 ? `Suena ${s.prog[curIdx]} · sigue ${nx}` : "";
  const cr = $("#jCrBanner", jel);
  if (cr) {
    cr.hidden = !J.run || !J.callResp || !crTurn;
    if (!cr.hidden) {
      cr.className = "jam-cr-banner " + (crTurn === "listen" ? "listen" : "reply");
      cr.textContent = crTurn === "listen" ? "Escucha la frase de muestra…" : "¡Tu turno! Imita la frase o responde usando la escala";
    }
  }
}
function jamSchedule() {
  const a = A.ctx(), s = J.st, dr = DRUMS[s.drums], bp = BASS[s.bassPat];
  const stepDur = 60 / J.bpm / 4;
  while (J.next < a.currentTime + .12) {
    const st = J.step, barIdx = J.bar % s.prog.length, nextIdx = (J.bar + 1) % s.prog.length;
    const chord = s.prog[barIdx], nextChord = s.prog[nextIdx], r = rootPc(chord), nr = rootPc(nextChord);
    let t = J.next;
    if (s.swing && st % 4 === 2) t += (60 / J.bpm) / 6;
    const inFill = J.drums && J.bar % 4 === 3 && st >= 12;
    if (J.drums) {
      if (st === 0 && J.bar % 4 === 0) A.crash(t, .62);
      if (inFill) {
        if (st === 12) { A.snare(t, .75); A.tom(185, t, .6); }
        else if (st === 14) A.tom(140, t, .68);
        else if (st === 15) A.tom(105, t, .72);
      } else {
        if (dr.k[st] === "x") A.kick(t);
        if (dr.s[st] === "x") A.snare(t);
        else if (s.drums === "rock" && st === 11) A.ghostSnare(t, .24);
        if (dr.h[st] === "x") A.hat(t, st % 4 === 0 ? 1 : .7, st === 14 && J.bar % 2 === 1);
      }
    }
    if (J.bass && bp[st] === "x") {
      const base = 28 + ((r - 4 + 12) % 12), nBase = 28 + ((nr - 4 + 12) % 12);
      const isWalk = st >= 12 && nBase !== base;
      const off = s.bassPat === "boogie" ? BOOGIE[(st / 2) % 8] : 0;
      const midi = isWalk ? (nBase > base ? nBase - 1 : nBase + 1) : base + off;
      const len = s.bassPat === "half" ? 60 / J.bpm * 1.9 : s.bassPat === "gallop" ? 60 / J.bpm / 4.4 : 60 / J.bpm / 2.2;
      A.bass(midi, t, len);
    }
    if (J.keys && st === 0) A.pad(chordMidisOf(chord), t, Math.min(stepDur * 10, 1.5), .34);
    if (J.gtr && CHORDS[chord] && (st === 0 || (s.drums !== "gallop" && st === 8))) {
      A.strum(CHORDS[chord].f, t, { vol: .15, dur: s.drums === "ballad" ? 2.4 : 1.25, tone: s.tone || "limpia" });
    }
    if (J.callResp && st === 0 && J.bar % 2 === 0) scheduleCallLick(a, s, t, stepDur, chord);
    if (st === 0) {
      const crTurn = J.callResp ? (J.bar % 2 === 0 ? "listen" : "reply") : null;
      const delay = Math.max(0, (t - a.currentTime) * 1000);
      setTimeout(() => J.run && renderJam(barIdx, crTurn), delay);
    }
    J.next += stepDur; J.step = (J.step + 1) % 16; if (J.step === 0) J.bar++;
  }
}
function toggleJam() {
  const a = A.ctx(); if (!a) return;
  if (J.run) { stopJam(); return; }
  stopMetro(); window.dispatchEvent(new Event("riff:stop-seq")); window.dispatchEvent(new Event("riff:stop-rasgueo")); window.dispatchEvent(new Event("riff:stop-cambios"));
  A.setDelayBpm(J.bpm);
  Object.assign(J, { run: true, step: 0, bar: 0, next: a.currentTime + .1, startedAt: performance.now() });
  J.timer = setInterval(jamSchedule, 25); A.keepAwake(true); practiceStart("jam"); $("#jStart", jel).textContent = "Detener";
  J.stats = { tone: 0, scale: 0, out: 0 }; J.heard = null;
  if (J.listen) startJamListen();
  paintHeard();
}
// Escucha tus notas mientras improvisas: verde si es nota del acorde, azul si está en la escala, rojo si queda fuera
let jl = null;
async function startJamListen() {
  if (!(await A.micOn())) { toast(A.mic.error || "Sin micrófono"); J.listen = false; $("#jListen", jel).checked = false; return; }
  stopJamListen();
  jl = { pend: 0 };
  A.startOnsets(() => { jl && (jl.pend = performance.now()); });
  jl.iv = setInterval(() => {
    if (!jl.pend || performance.now() - jl.pend < 90) return;
    jl.pend = 0;
    const p = A.pitch({ minF: 70, maxF: 1400 }); if (!p.f || p.clarity < .8) return;
    const midi = Math.round(69 + 12 * Math.log2(p.f / 440)), pc = midi % 12, s = J.st;
    const chord = J.idx >= 0 ? chordPcs(s.prog[J.idx]) : new Set(), inScale = SCALES[s.scale].iv.some(i => (s.key + i) % 12 === pc);
    const cls = chord.has(pc) ? "tone" : inScale ? "scale" : "out";
    J.stats[cls]++; J.heard = { midi, cls, at: performance.now() };
    renderJam(J.idx); paintHeard();
  }, 30);
}
function stopJamListen() { if (jl) { clearInterval(jl.iv); A.stopOnsets(); jl = null; } }
function paintHeard() {
  const box = $("#jHeard", jel); if (!box) return;
  box.hidden = !J.listen;
  const st = J.stats, n = st.tone + st.scale + st.out;
  const h = J.heard, lab = h ? { tone: "nota del acorde", scale: "en la escala", out: "fuera de la escala" }[h.cls] : "";
  box.innerHTML = `<div class="row between" style="gap:10px;flex-wrap:wrap"><span>${h ? `Tocaste <b class="jh-${h.cls}">${NOTES[h.midi % 12]}</b> · ${lab}` : "Toca algo: cada nota se marca en el diapasón."}</span>
    ${n ? `<span class="note">${n} notas · ${Math.round((st.tone + st.scale) / n * 100)}% en la escala · ${Math.round(st.tone / n * 100)}% del acorde</span>` : ""}</div>
    <p class="note">Usa audífonos para que el micrófono no escuche la pista.</p>`;
}
function stopJam() {
  if (!J.run) return;
  J.run = false; practiceEnd("jam"); clearInterval(J.timer); A.keepAwake(false); $("#jStart", jel).textContent = "Tocar"; stopJamListen(); J.heard = null; renderJam();
  const st = J.stats, n = st.tone + st.scale + st.out;
  if (J.listen && n >= 10) toast(`${n} notas: ${Math.round((st.tone + st.scale) / n * 100)}% en la escala y ${Math.round(st.tone / n * 100)}% en notas del acorde`);
  const min = (performance.now() - J.startedAt) / 60000;
  if (min >= 1) { data.jams = data.jams || []; data.jams.push({ t: new Date().toISOString(), min: Math.round(min * 10) / 10, estilo: J.st.id, ...(J.listen && n >= 20 ? { pct: Math.round((st.tone + st.scale) / n * 100) } : {}) }); save(); toast(`Jam de ${Math.round(min)} min registrado`); }
}
function loadExternalJamProg(chords, title = "") {
  if (!jel || !chords?.length) return;
  const { key, scale } = detectSongKey(chords.map(c => ({ c })));
  J.st = {
    id: "harmony",
    name: title || chords.join(" – "),
    key,
    bpm: 92,
    prog: chords.slice(0, 16),
    drums: "rock",
    bassPat: "eighths",
    scale,
    swing: false,
    tone: "chorus",
    keys: true,
    note: `${title ? title + " · " : ""}Progresión cargada desde el Círculo de Quintas (${chords.join(" – ")}).`,
  };
  J.bpm = J.st.bpm; J.keys = true;
  if ($("#jKeys", jel)) $("#jKeys", jel).checked = true;
  if ($("#jCustom", jel)) $("#jCustom", jel).value = chords.join(" ");
  if ($("#jSong", jel)) $("#jSong", jel).value = "";
  renderJam();
  toast(`Listo en Jam: ${chords.join(" – ")}`);
}
export function onHide() { stopTabs(); stopMastil(); stopOido(); /* el resto del audio sigue sonando si cambias de pestaña a propósito */ }

// Secuencias de acordes: arma la progresión de una canción y practica los cambios en orden, con clic,
// banda virtual multipista, tempo automático y calificación por micrófono acorde por acorde.
import { data, save, tabs, saveTabs, toast, esc, practiceStart, practiceEnd, $ } from "../store.js";
import { CHORDS, STD, diagram, chordRootMidi, transposeChord, findBestCapo } from "../chords.js";
import * as A from "../audio.js";
import { classify, chordTemplate } from "../detect.js";
import { Highway, Feedback, ChordJudge, swapText } from "../ui/highway.js";
import { openMicSettings, warnGuideEcho, sheet, close as closeSheet } from "../ui/calib.js";
import { allPatterns, patternById, playHit, STRUM_SYMBOL } from "./rasgueo.js";
import { LIBRARY, CATS, DIFF, difficulty, LEVELS, currentLevel } from "../plan.js";
import { BigChords } from "../ui/bigchord.js";
import { tabForSong } from "../tabs/biblioteca.js";
import { extractFromWebText, searchLinks } from "../tabs/extractor.js";
import { attachTextTabBacking } from "../tabs/banda.js";
import { isDesktop, fetchPublicPage } from "../desktop.js";

let el;
const BEATS = [1, 2, 3, 4, 6, 8];
const P = { run: false, tick: null, t0: 0, next: 0, k: 0, segs: [], total: 0, bpm: 70, lastSeg: -1, results: [], listen: false, expected: 0, countIn: 4, timeline: [] };

/* ---------- Datos ---------- */
const PRESETS = [
  { nombre: "Pop de cuatro acordes", acordes: "G D Em C", bpm: 70, nota: "La progresión de cientos de canciones." },
  { nombre: "Balada ochentera", acordes: "C G Am F (mini)", bpm: 66 },
  { nombre: "Acordes del nivel 2", acordes: "Am E Dm A", bpm: 60 },
  { nombre: "Summer of '69 · coro", acordes: "Bm A D G", bpm: 70, cancion: "Summer of '69" },
  { nombre: "Back in Black · riff simplificado", acordes: "E5:2 D5:1 A5:1", bpm: 60, cancion: "Back in Black" },
  { nombre: "Blues en La · 12 compases", acordes: "A7 A7 A7 A7 D7 D7 A7 A7 E7 D7 A7 E7", bpm: 80 },
];
export function parseChords(text) {
  const out = [], bad = [];
  // Acepta "G D Em C", "G:2 C:2", "G x2" y comas. "F (mini)" se escribe como F(mini) o "F (mini)".
  const norm = text.replace(/F\s*\(mini\)/gi, "F_(mini)").replace(/,/g, " ");
  const toks = norm.split(/\s+/).filter(Boolean);
  for (let i = 0; i < toks.length; i++) {
    let tok = toks[i], t = 4;
    const m = tok.match(/^(.+?):(\d+)$/); if (m) { tok = m[1]; t = +m[2]; }
    const name = tok.replace("_", " ");
    const found = Object.keys(CHORDS).find(c => c.toLowerCase() === name.toLowerCase());
    const rep = toks[i + 1] && /^x(\d+)$/i.test(toks[i + 1]) ? +toks[++i].slice(1) : 1;
    if (!found) { bad.push(name); continue; }
    for (let r = 0; r < rep; r++) out.push({ c: found, t: Math.max(1, Math.min(16, t)) });
  }
  return { acordes: out, bad };
}
const secLabel = s => { const c = (s || "").replace(/\s*\([^)]*\)/g, "").trim(); return c ? c[0].toUpperCase() + c.slice(1) : ""; };
function buildFullChords(L) {
  const seqs = L.secuencias || [];
  const order = L.estructura?.length ? L.estructura : seqs.slice(0, 2).map(s => s.nombre);
  const full = [];
  for (const name of order) {
    const sq = seqs.find(x => x.nombre === name);
    if (!sq) continue;
    const parsed = parseChords(sq.acordes).acordes;
    if (parsed.length) parsed[0] = { ...parsed[0], sec: secLabel(sq.nombre) };
    full.push(...parsed);
  }
  return full;
}
function ensure() {
  let changed = false;
  if (!Array.isArray(data.secuencias)) {
    data.secuencias = PRESETS.map((p, i) => {
      const song = (data.canciones || []).find(s => s.titulo === p.cancion);
      return { id: "q" + i, nombre: p.nombre, cancion: song ? song.id : null, acordes: parseChords(p.acordes).acordes, bpm: p.bpm, auto: true, hist: [], fallos: {} };
    });
    changed = true;
  }
  // Secuencias de la biblioteca de canciones (solo una vez cada una: si la borras, no regresa)
  data.agregado = data.agregado || { canciones: [], secuencias: [] };
  data.agregado.secuencias = data.agregado.secuencias || [];
  LIBRARY.forEach((L, i) => {
    const song = (data.canciones || []).find(s => s.titulo === L.titulo);
    const baseBpm = sqBpm => sqBpm || (L.bpm ? Math.max(55, Math.min(95, Math.round(L.bpm * .7))) : 60);
    let addedNewSec = false;
    (L.secuencias || []).forEach((sq, j) => {
      const key = L.titulo + "::" + sq.nombre;
      if (data.agregado.secuencias.includes(key)) return;
      data.agregado.secuencias.push(key); changed = true; addedNewSec = true;
      if (!song) return;
      data.secuencias.push({ id: `l${i}-${j}`, nombre: `${L.titulo} · ${sq.nombre}`, cancion: song.id, acordes: parseChords(sq.acordes).acordes, bpm: baseBpm(sq.bpm), capo: L.capo || 0, auto: true, hist: [], fallos: {} });
    });
    // Modo canción completa: encadena las secciones en orden cuando hay estrofa + coro (o estructura)
    const seqs = L.secuencias || [];
    if (song && seqs.length >= 2) {
      const fkey = L.titulo + "::canción completa";
      const full = buildFullChords(L);
      if (!data.agregado.secuencias.includes(fkey)) {
        data.agregado.secuencias.push(fkey); changed = true;
        if (full.length >= 2) {
          data.secuencias.push({ id: `lf${i}`, nombre: `${L.titulo} · canción completa`, cancion: song.id, acordes: full, bpm: baseBpm(null), capo: L.capo || 0, auto: true, hist: [], fallos: {} });
        }
      } else if (addedNewSec && full.length >= 2) {
        const ex = data.secuencias.find(x => x.id === `lf${i}`);
        if (ex && !(ex.hist && ex.hist.length)) { ex.acordes = full; changed = true; }
      }
    }
  });
  if (changed) save();
}
const capoOf = q => {
  if (!q) return 0;
  if (q.capoManual) return q.capo || 0;
  const song = (data.canciones || []).find(s => s.id === q.cancion);
  return song?.capo ?? q.capo ?? 0;
};
const list = () => data.secuencias || [];
const cur = () => list().find(q => q.id === data.ajustes.secId) || list()[0];
const distinct = q => [...new Set(q.acordes.map(a => a.c))];
const changesIn = q => q.acordes.filter((a, i) => a.c !== q.acordes[(i - 1 + q.acordes.length) % q.acordes.length].c).length;
const clampBpm = v => Math.max(20, Math.min(200, Math.round(v)));
const bpmStep = (v, d) => clampBpm(v + d * (v < 40 || (v === 40 && d < 0) ? 2 : 5));
function nextBpm(bpm, ratio) {
  if (ratio >= .95) return clampBpm(bpm * 1.1);
  if (ratio >= .85) return clampBpm(bpm * 1.05);
  if (ratio < .7) return clampBpm(bpm * .9);
  return bpm;
}

/* ---------- Configuración de banda y tonos ---------- */
const bandOn = () => data.ajustes.secBand !== false;
const bandCfg = () => {
  const aj = data.ajustes;
  return {
    drums: aj.secBandDrums !== false,
    bass: aj.secBandBass !== false,
    keysMode: aj.secBandKeys || "auto",   // "auto" | "on" | "off"
    vol: aj.secBandVol ?? .78,
    tone: aj.secTone || "auto",           // "auto" | "acustica" | "limpia" | "crunch"
  };
};
function resolveKeys(cfg, style, song) {
  if (cfg.keysMode === "on") return true;
  if (cfg.keysMode === "off") return false;
  const cat = song?.cat || "";
  return style === "balada" || style === "pop" || style === "reggae" || cat === "rock80" || cat === "pop" || cat === "espanol";
}
function resolveTone(cfg, q, song, chordName = "") {
  if (cfg.tone && cfg.tone !== "auto") return cfg.tone;
  const cat = song?.cat || "";
  const st = q?.rasgueo || song?.rasgueo || "";
  if (cat === "metal" || st === "galope" || st === "rapido") return "metal";
  if (chordName.endsWith("5") || (q?.acordes || []).some(a => a.c.endsWith("5")) || st === "rock8") return "crunch";
  if (cat === "rock80" || cat === "pop") return "chorus";
  if (cat === "espanol" || cat === "reggae" || st.startsWith("funk") || st === "reggae" || st === "ska") return "limpia";
  return "acustica";
}
function chordMidisOf(name, shift = 0) {
  const ch = CHORDS[name];
  if (!ch) return [48 + shift, 55 + shift, 60 + shift];
  const out = [];
  for (let i = 0; i < 6; i++) if (ch.f[i] !== "x") out.push(STD[i] + (+ch.f[i]) + shift);
  return out.slice(0, 5);
}
function knownChordsSet() {
  const lv = currentLevel().id;
  const set = new Set();
  for (const l of LEVELS) if (l.id <= lv) l.chords.forEach(c => set.add(c));
  Object.keys(data.acordesLimpios || {}).forEach(c => set.add(c));
  Object.keys(data.calibracion || {}).forEach(c => set.add(c));
  return set;
}

/* ---------- Vista previa de canción con banda ---------- */
const PRV = { run: false, iv: null, id: null };
function stopPreview() {
  if (!PRV.run) return;
  clearInterval(PRV.iv); PRV.run = false; PRV.id = null;
  document.querySelectorAll("[data-sqprev]").forEach(b => { b.textContent = "▶"; b.classList.remove("on"); });
}
function previewSequence(q, keyId) {
  if (PRV.run && PRV.id === keyId) { stopPreview(); return; }
  stopPreview();
  if (P.run || LRN.run || !q?.acordes?.length) return;
  const a = A.ctx(); if (!a) return;
  window.dispatchEvent(new Event("riff:stop-audio"));
  window.dispatchEvent(new Event("riff:stop-tabs"));
  const song = (data.canciones || []).find(s => s.id === q.cancion);
  const style = q.rasgueo || song?.rasgueo || "pop";
  const pat = patternById(style) || patternById("pop");
  const spb = pat?.spb || 2;
  const bpm = song?.bpmMeta ? Math.max(66, Math.min(156, song.bpmMeta)) : (q.bpm || 90);
  const slot = 60 / bpm / spb;
  const shift = capoOf(q);
  const cfg = bandCfg();
  const keys = resolveKeys(cfg, style, song);
  const chords = q.acordes.slice(0, 4);
  const slots = [];
  for (let ci = 0; ci < chords.length; ci++) {
    const ch = chords[ci], nx = chords[(ci + 1) % chords.length];
    const beats = Math.min(4, Math.max(2, ch.t || 4));
    for (let s = 0; s < beats * spb; s++) {
      slots.push({ c: ch.c, nextC: nx.c, stepInBar: s % (4 * spb), isStart: ci === 0 && s === 0, chordStart: s === 0, chordDur: beats * spb * slot });
    }
  }
  const totalSlots = Math.min(slots.length, spb * 16);
  let idx = 0; const t0 = a.currentTime + .06;
  PRV.run = true; PRV.id = keyId;
  document.querySelectorAll("[data-sqprev]").forEach(b => {
    const on = b.dataset.sqprev === keyId;
    b.textContent = on ? "■" : "▶";
    b.classList.toggle("on", on);
  });
  const step = () => {
    if (!PRV.run) return;
    const now = A.now();
    while (idx < totalSlots && t0 + idx * slot < now + .15) {
      const sl = slots[idx], when = t0 + idx * slot;
      const chSym = pat ? pat.p[idx % pat.p.length] : (idx % spb === 0 ? "d" : "-");
      if (CHORDS[sl.c]) playHit(chSym, CHORDS[sl.c].f, when, slot, { shift, tone: resolveTone(cfg, q, song, sl.c) });
      A.playBandSlot(style, chordRootMidi(sl.c) + shift, sl.stepInBar, spb, when, slot, cfg.vol, {
        drums: cfg.drums,
        bass: cfg.bass,
        keys,
        chordMidis: keys ? chordMidisOf(sl.c, shift) : null,
        chordStart: sl.chordStart,
        chordDur: sl.chordDur,
        nextRoot: chordRootMidi(sl.nextC) + shift,
        isSectionStart: sl.isStart,
        isFillBar: idx >= totalSlots - spb * 4,
      });
      idx++;
    }
    if (idx >= totalSlots && now > t0 + totalSlots * slot + .15) stopPreview();
  };
  PRV.iv = setInterval(step, 30); step();
}

/* ---------- Montaje ---------- */
let hw, fb, judge, big, micWarned = false;
export function mountSecuencias(container) {
  el = container; ensure();
  el.innerHTML = `
  <div class="cols" style="--cols:minmax(0,1.5fr) minmax(0,1fr)">
  <div class="col">
  <div class="panel deck-panel screen">
   <div class="deck">
    <div class="deck-top">
      <div class="seg" role="radiogroup" id="sqModeSeg" aria-label="Modo de práctica" style="flex:0 0 auto">
        <button role="radio" data-sqm="aprender">Aprender</button><button role="radio" data-sqm="tempo">Con tempo</button>
      </div>
      <button class="song-pick" id="sqSongBtn" title="Elegir canción, banda o progresión" aria-label="Elegir canción">
        <span class="sp-main"><b id="sqSongName"></b><small id="sqSongMeta"></small></span>
        <span class="sp-chev" aria-hidden="true">▾</span>
      </button>
      <select id="sqSecPick" aria-label="Sección de la canción" style="flex:0 1 175px"></select>
      <button class="btn small" id="sqFullSong" hidden title="Encadena Intro, Verso, Coro y Puente con dinámica de banda">▶ Completa</button>
      <button class="btn small" id="sqGoTab" hidden title="Abrir el riff o solo de esta canción en Tabs">Tab ↗</button>
      <span id="sqManual" class="stepper sqstep" title="Tempo. Desde 20 BPM para ir muy lento; en automático la app sigue desde aquí."><button class="icon-btn" id="sqBm" aria-label="Más lento">−</button><input type="number" id="sqBpm" min="20" max="200" aria-label="Tempo en BPM"><button class="icon-btn" id="sqBp" aria-label="Más rápido">+</button></span>
      <select id="sqStrum" aria-label="Rasgueo" style="flex:0 1 195px"></select>
      <span class="deck-tempo" id="sqTempoTop"></span><span id="sqTitle" hidden></span>
    </div>
    <div class="prog-chords" id="sqStrip"></div>
    <div id="sqHwy"></div>
    <div class="lqueue" id="sqQueue" hidden></div>
    <div class="stage dstage" id="sqStage" aria-live="polite">
      <div class="meta">
        <span class="lab" id="sqLab">Listo</span>
        <div class="now"><span class="chordnow" id="sqNow"></span><span class="stage-chord" id="sqDiag"></span></div>
        <div class="beats" id="sqBeats" style="justify-content:flex-start"></div>
        <div class="sgrid stage-strum" id="sqStrumGrid" hidden></div>
        <div class="lmeter" id="sqMatch" hidden><span>Coincidencia</span><div class="bar"><div id="sqMatchBar"></div></div><b id="sqMatchPct">–</b></div>
        <span class="sub" id="sqSub"></span>
      </div>
      <div class="nextbox" id="sqNextBox"><span class="lab">Sigue</span><span class="nxt" id="sqNext"></span><span class="stage-chord" id="sqNextDiag"></span></div>
      <div class="lgo" id="sqGo" hidden></div>
    </div>
    <div class="panel hl" id="sqResult" hidden>
      <div class="label" id="sqResLabel"></div>
      <div class="row"><div class="stepper"><button class="icon-btn" id="sqMinus" aria-label="Uno menos">−</button><input type="number" id="sqResN" min="0" max="400" value="0" aria-label="Cambios limpios"><button class="icon-btn" id="sqPlus" aria-label="Uno más">+</button></div>
      <button class="btn primary" id="sqSave">Guardar</button><button class="btn" id="sqDrop">Descartar</button></div>
      <div id="sqResDiag" class="row between" style="margin-top:8px;gap:8px" hidden></div>
    </div>
    <div class="lprog" id="sqLearnProg" hidden></div>
    <div id="sqBig"></div>
    <div class="deck-ctl">
      <label class="chip-toggle"><input type="checkbox" id="sqAuto"> Tempo automático</label>
      <label class="chip-toggle"><input type="checkbox" id="sqMic"> Calificar con micrófono</label>
      <label class="chip-toggle" id="sqGuideRow"><input type="checkbox" id="sqGuide"> Sonido guía</label>
      <label class="chip-toggle" id="sqBandRow" title="Batería, bajo y teclado acompañando los acordes"><input type="checkbox" id="sqBand"> Banda</label>
      <button class="btn small" id="sqBandMix" title="Mezclador de banda: batería, bajo, teclado y tono">Mezcla</button>
      <select id="sqCapo" aria-label="Capo o afinación"><option value="0">Sin capo</option><option value="-1">½ tono abajo</option><option value="1">Capo 1</option><option value="2">Capo 2</option><option value="3">Capo 3</option><option value="4">Capo 4</option><option value="5">Capo 5</option><option value="6">Capo 6</option><option value="7">Capo 7</option></select>
      <button class="btn small ghost" id="sqCal">Micrófono</button>
      <select id="sqDur" aria-label="Duración de la ronda"><option value="1">1 minuto</option><option value="2">2 minutos</option><option value="3">3 minutos</option><option value="5">5 minutos</option><option value="10">10 minutos</option></select>
      <button class="btn small" id="sqSkip" hidden>Saltar acorde</button>
      <button class="btn primary" id="sqStart" data-primary>Empezar ronda</button>
    </div>
   </div>
  </div>
  </div>
  <div class="col">
  <div class="panel" id="sqStats"></div>
  <div class="panel" id="sqEditor"></div>
  </div>
  </div>`;
  hw = new Highway($("#sqHwy", el), { mode: "chords" });
  big = new BigChords($("#sqBig", el));
  fb = new Feedback($("#sqStage", el));
  judge = new ChordJudge({ onResult: (s, st) => { hw.mark(s.id, st); if (P.run && s.isChange) fb.show(st); } });
  $("#sqSongBtn", el).onclick = () => { if (!P.run && !LRN.run) openBrowser(); };
  $("#sqSecPick", el).onchange = e => { if (P.run || LRN.run) return; stopPreview(); data.ajustes.secId = e.target.value; save(); render(); };
  $("#sqFullSong", el).onclick = () => {
    if (P.run || LRN.run) return;
    stopPreview();
    const q = cur(), song = (data.canciones || []).find(s => s.id === q?.cancion);
    if (!song) return;
    const sibs = list().filter(x => x.cancion === song.id);
    const fullExist = sibs.find(x => /completa/i.test(x.nombre));
    if (fullExist) { data.ajustes.secId = fullExist.id; save(); render(); toast(`Arreglo completo: ${song.titulo}`); return; }
    if (sibs.length < 2) return;
    const fullChords = [];
    sibs.forEach(s => {
      const part = s.nombre.split(" · ").slice(1).join(" · ") || "Sección";
      s.acordes.forEach((a, i) => fullChords.push({ c: a.c, t: a.t, ...(i === 0 ? { sec: part[0].toUpperCase() + part.slice(1) } : {}) }));
    });
    const fullSeq = { id: "full-" + song.id, nombre: `${song.titulo} · completa`, cancion: song.id, acordes: fullChords, bpm: q.bpm || song.bpmMeta || 84, rasgueo: q.rasgueo || song.rasgueo || "pop", auto: true, hist: [] };
    data.secuencias.push(fullSeq);
    data.ajustes.secId = fullSeq.id;
    save(); render();
    toast(`Canción completa armada: ${song.titulo} (${sibs.length} secciones)`);
  };
  $("#sqGoTab", el).onclick = () => {
    if (P.run || LRN.run) return;
    stopPreview();
    const q = cur(), song = (data.canciones || []).find(s => s.id === q?.cancion), tb = song && tabForSong(song.titulo);
    if (tb) window.dispatchEvent(new CustomEvent("riff:go", { detail: { view: "practicar", opts: { tab: "tabs", tabId: tb.id } } }));
  };
  $("#sqAuto", el).onchange = e => { const q = cur(); q.auto = e.target.checked; save(); renderTempo(); idle(); };
  $("#sqMic", el).onchange = e => { data.ajustes.secMic = e.target.checked; save(); renderStats(); };
  $("#sqBpm", el).onchange = e => { if (P.run) return renderTempo(); const q = cur(); q.bpm = clampBpm(+e.target.value || q.bpm); e.target.value = q.bpm; save(); renderTempo(); idle(); };
  const nudge = d => { if (P.run || LRN.run) return; const q = cur(); q.bpm = bpmStep(q.bpm, d); save(); renderTempo(); idle(); };
  $("#sqBm", el).onclick = () => nudge(-1); $("#sqBp", el).onclick = () => nudge(1);
  $("#sqStart", el).onclick = toggle;
  el.querySelectorAll("[data-sqm]").forEach(b => b.onclick = () => { if (P.run || LRN.run) return; const q = cur(); q.modo = b.dataset.sqm; save(); render(); });
  $("#sqSkip", el).onclick = () => { if (LRN.run) learnAdvance(!LRN.mic); };
  $("#sqStrum", el).onchange = e => { if (P.run) return; const q = cur(); q.rasgueo = e.target.value; q.rasgueoManual = true; save(); render(); };
  $("#sqGuide", el).onchange = e => { data.ajustes.secGuia = e.target.checked; save(); };
  $("#sqBand", el).onchange = e => { data.ajustes.secBand = e.target.checked; save(); paintBandBtn(); };
  $("#sqBandMix", el).onclick = () => { if (!P.run) openBandMixer(); };
  $("#sqCapo", el).onchange = e => { if (P.run || LRN.run) return; const q = cur(); q.capo = +e.target.value; q.capoManual = true; save(); render(); };
  const dur = $("#sqDur", el); dur.value = String(data.ajustes.secMin || 1);
  dur.onchange = () => { data.ajustes.secMin = +dur.value; save(); };
  $("#sqCal", el).onclick = () => { if (P.run) return; const q = cur(); openMicSettings({ chords: distinct(q), title: "Micrófono y calibración", onDone: () => renderStats() }); };
  const rn = $("#sqResN", el);
  $("#sqMinus", el).onclick = () => rn.value = Math.max(0, (+rn.value || 0) - 1);
  $("#sqPlus", el).onclick = () => rn.value = (+rn.value || 0) + 1;
  $("#sqDrop", el).onclick = () => { $("#sqResult", el).hidden = true; idle(); };
  $("#sqSave", el).onclick = saveRound;
  window.addEventListener("riff:stop-seq", () => { stopPreview(); if (P.run) stop(true); if (LRN.run) learnStop(); });
  window.addEventListener("riff:stop-audio", () => stopPreview());
  render();
}
export function showSecuencia(id) { if (P.run) return; stopPreview(); if (list().some(q => q.id === id)) { data.ajustes.secId = id; save(); render(); } }

function paintBandBtn() {
  const b = $("#sqBandMix", el); if (!b) return;
  const q = cur(), song = (data.canciones || []).find(s => s.id === q?.cancion);
  const cfg = bandCfg(), st = q?.rasgueo || song?.rasgueo || "pop";
  const count = (cfg.drums ? 1 : 0) + (cfg.bass ? 1 : 0) + (resolveKeys(cfg, st, song) ? 1 : 0);
  b.textContent = `Mezcla ${bandOn() ? count + "/3" : "off"}`;
  b.classList.toggle("on", bandOn() && count > 0);
}

function render() {
  const q = cur(); if (!q) return;
  const song = (data.canciones || []).find(s => s.id === q.cancion);
  if (song) {
    $("#sqSongName", el).textContent = song.titulo;
    $("#sqSongMeta", el).textContent = song.artista || "Canción";
    const sibs = list().filter(x => x.cancion === song.id);
    const labelOf = x => {
      const part = x.nombre.split(" · ").slice(1).join(" · ") || x.nombre;
      return part[0] ? part[0].toUpperCase() + part.slice(1) : part;
    };
    $("#sqSecPick", el).innerHTML = sibs.map(x => `<option value="${x.id}" ${x.id === q.id ? "selected" : ""}>${esc(labelOf(x))}</option>`).join("");
    $("#sqFullSong", el).hidden = sibs.length < 2 || /completa/i.test(q.nombre);
    const tb = tabForSong(song.titulo);
    $("#sqGoTab", el).hidden = !tb;
  } else {
    const mine = list().filter(x => !x.cancion);
    $("#sqSongName", el).textContent = q.nombre;
    $("#sqSongMeta", el).textContent = "Mis progresiones · cambiar canción";
    $("#sqSecPick", el).innerHTML = mine.map(x => `<option value="${x.id}" ${x.id === q.id ? "selected" : ""}>${esc(x.nombre)}</option>`).join("");
    $("#sqFullSong", el).hidden = true;
    $("#sqGoTab", el).hidden = true;
  }
  $("#sqTitle", el).textContent = q.nombre;
  if (!q.rasgueoManual) q.rasgueo = song && song.rasgueo ? song.rasgueo : (q.rasgueo || "");
  $("#sqStrum", el).innerHTML = `<option value="">Sin rasgueo (solo clic)</option>` + allPatterns().map(p => `<option value="${p.id}" ${q.rasgueo === p.id ? "selected" : ""}>Rasgueo: ${esc(p.nombre)}</option>`).join("");
  $("#sqGuideRow", el).hidden = !q.rasgueo; $("#sqGuide", el).checked = data.ajustes.secGuia !== false;
  $("#sqBand", el).checked = bandOn();
  paintBandBtn();
  $("#sqCapo", el).value = String(capoOf(q));
  $("#sqAuto", el).checked = q.auto !== false;
  $("#sqMic", el).checked = data.ajustes.secMic !== false;
  strip(-1); renderTempo(); idle(); renderStats(); renderEditor();
}
function strip(active) {
  const q = cur();
  const box = $("#sqStrip", el);
  box.innerHTML = q.acordes.map((a, i) => `${a.sec ? `<em class="sec-tag">${esc(a.sec)}</em>` : ""}<span class="${i === active ? "on" : ""}" data-ch="${esc(a.c)}" title="Haz clic para escuchar ${esc(a.c)}">${esc(a.c)}<small>${a.t}</small></span>`).join("") || `<span class="muted">Sin acordes</span>`;
  box.querySelectorAll("[data-ch]").forEach(sp => sp.onclick = () => {
    if (P.run || LRN.run) return;
    const ch = sp.dataset.ch;
    if (CHORDS[ch]) {
      const song = (data.canciones || []).find(s => s.id === q.cancion);
      A.strum(CHORDS[ch].f, 0, { shift: capoOf(q), tone: resolveTone(bandCfg(), q, song, ch), vol: .3 });
      stageShow(ch, null);
    }
  });
}
function renderTempo() {
  const q = cur(), auto = q.auto !== false;
  $("#sqBpm", el).value = q.bpm;
  $("#sqTempoTop", el).innerHTML = `<small>BPM${auto ? " · auto" : ""}</small>`;
}
function stageShow(name, next) {
  if ($("#sqNow", el).textContent !== (name || "—")) $("#sqDiag", el).innerHTML = name && CHORDS[name] ? diagram(name) : "";
  swapText($("#sqNow", el), name || "—");
  $("#sqNextBox", el).hidden = !next; $("#sqNext", el).textContent = next || "";
  $("#sqNextDiag", el).innerHTML = next && CHORDS[next] ? diagram(next) : "";
  big?.set(name || null, next || null);
}
function idle() {
  const q = cur(), a0 = q.acordes[0], nx = q.acordes.find(a => a.c !== (a0 && a0.c));
  $("#sqStage", el).classList.remove("live");
  $("#sqLab", el).textContent = "Listo"; $("#sqBeats", el).innerHTML = "";
  stageShow(a0 && a0.c, nx && nx.c);
  strumGrid(q, -1);
  const ch = changesIn(q), total = q.acordes.reduce((s, a) => s + a.t, 0) || 1;
  $("#sqSub", el).textContent = distinct(q).length < 2 ? "Agrega al menos dos acordes distintos" :
    `${q.bpm} BPM · ${q.acordes.length} acordes · ${Math.round(ch * q.bpm / total)} cambios por minuto`;
  $("#sqStart", el).disabled = distinct(q).length < 2;
  if (!P.run && hw) {
    fb.reset();
    const beat = 60 / q.bpm, list = []; let t = 1, n = 0;
    while (q.acordes.length && t < 12 && n < 200) { const a = q.acordes[n % q.acordes.length]; list.push({ id: "p" + n, t0: t, t1: t + a.t * beat, label: a.c }); t += a.t * beat; n++; }
    hw.preview(list, strumHits(q, 1, 12, q.bpm, 0));
  }
  applyMode(q);
}
// Patrón de rasgueo en grande dentro de la tarjeta: la casilla que suena se ilumina y la del siguiente golpe se marca
const COUNTS = { 2: ["", "y"], 3: ["", "y", "a"], 4: ["", "e", "y", "a"] };
function strumGrid(q, active) {
  const box = $("#sqStrumGrid", el), p = q.rasgueo ? patternById(q.rasgueo) : null;
  box.hidden = !p; $("#sqBeats", el).hidden = !!p;
  if (!p) return;
  if (box.dataset.pat !== p.id + p.p) {
    box.dataset.pat = p.id + p.p;
    box.style.setProperty("--n", p.p.length); box.style.setProperty("--half", p.p.length / 2);
    box.innerHTML = [...p.p].map((c, i) => { const sub = i % p.spb; return `<div class="scell ${c === "-" ? "rest" : ""} ${"DU".includes(c) ? "acc" : ""} ${c === "x" ? "mute" : ""} ${c === "b" ? "bass" : ""} ${sub === 0 ? "beat" : ""}"><span class="sym">${STRUM_SYMBOL[c]}</span><span class="cnt">${sub === 0 ? Math.floor(i / p.spb) + 1 : COUNTS[p.spb][sub]}</span></div>`; }).join("");
  }
  const cells = box.children;
  let nextHit = -1;
  if (active >= 0) for (let j = 1; j <= p.p.length; j++) { const k = (active + j) % p.p.length; if (p.p[k] !== "-") { nextHit = k; break; } }
  for (let i = 0; i < cells.length; i++) { cells[i].classList.toggle("on", i === active); cells[i].classList.toggle("next", i === nextHit && i !== active); }
}
// Golpes del patrón de rasgueo a lo largo del tiempo, empezando en t0
function strumHits(q, t0, until, bpm, k0) {
  const p = q.rasgueo ? patternById(q.rasgueo) : null; if (!p) return [];
  const dt = 60 / bpm / p.spb, out = [];
  for (let k = k0 || 0, t = t0; t < until; k++, t += dt) { const c = p.p[k % p.p.length]; if (c !== "-") out.push({ id: "s" + k, t, c, sym: STRUM_SYMBOL[c], acc: "DU".includes(c) }); }
  return out;
}

/* ---------- Mezclador de Banda ---------- */
function openBandMixer() {
  const q = cur(), song = (data.canciones || []).find(s => s.id === q?.cancion);
  const { body } = sheet("Banda de acompañamiento", () => { stopPreview(); paintBandBtn(); });
  const cfg = bandCfg();
  const st = q?.rasgueo || song?.rasgueo || "pop";
  const patName = patternById(st)?.nombre || "Pop básico";
  body.innerHTML = `
    <p class="sheet-lead">La banda sigue los acordes, la cejilla y el estilo de rasgueo (<b>${esc(patName)}</b>), agregando redobles de batería cada 4 compases y notas de paso en el bajo.</p>
    <ul class="cal-list">
      <li><label class="switch" style="width:100%"><input type="checkbox" id="bmMaster" ${bandOn() ? "checked" : ""}> <span><b>Activar banda durante la ronda</b></span></label></li>
      <li><label class="switch" style="width:100%"><input type="checkbox" id="bmDrums" ${cfg.drums ? "checked" : ""}> <span><b>Batería</b> <small class="note">· bombo, tarola, contratiempo, crash y fills</small></span></label></li>
      <li><label class="switch" style="width:100%"><input type="checkbox" id="bmBass" ${cfg.bass ? "checked" : ""}> <span><b>Bajo eléctrico</b> <small class="note">· tónica, quinta y caminatas al siguiente acorde</small></span></label></li>
    </ul>
    <div class="grid2" style="margin-top:8px">
      <label class="field">Teclado / Pad armónico
        <select id="bmKeys">
          <option value="auto" ${cfg.keysMode === "auto" ? "selected" : ""}>Automático (baladas, pop y 80s)</option>
          <option value="on" ${cfg.keysMode === "on" ? "selected" : ""}>Siempre encendido</option>
          <option value="off" ${cfg.keysMode === "off" ? "selected" : ""}>Apagado</option>
        </select>
      </label>
      <label class="field">Tono del sonido guía
        <select id="bmTone">
          <option value="auto" ${cfg.tone === "auto" ? "selected" : ""}>Automático según canción</option>
          ${A.AMP_PRESETS.map(p => `<option value="${p.id}" ${cfg.tone === p.id ? "selected" : ""}>${esc(p.label)}</option>`).join("")}
        </select>
      </label>
    </div>
    <div class="grid2" style="margin-top:8px">
      <label class="field">Motor de sonido
        <select id="bmEngine">
          <option value="studio" ${A.getAudioEngine() === "studio" ? "selected" : ""}>Estudio · Samples reales</option>
          <option value="synth" ${A.getAudioEngine() === "synth" ? "selected" : ""}>Sintetizador ligero</option>
        </select>
      </label>
      <div class="field"><span>Estado del motor</span><span class="note" id="bmEngState"></span></div>
    </div>
    <label class="ms-meter" style="margin-top:8px">Volumen de la banda <input type="range" id="bmVol" min="0.2" max="1.4" step="0.05" value="${cfg.vol}" style="accent-color:var(--amber-2)"></label>
    <p class="note">Si usas <i>Calificar con micrófono</i>, ponte audífonos para que el micrófono escuche solo tu guitarra.</p>
    <div class="row between sheet-foot">
      <button class="btn" id="bmPreview" data-sqprev="mixer">▶ Probar banda con esta canción</button>
      <button class="btn primary" data-close>Listo</button>
    </div>`;
  const paintEng = () => {
    const lbl = $("#bmEngState", body); if (!lbl) return;
    const s = A.audioStatus();
    lbl.textContent = s.mode === "studio" ? (s.ready ? `Estudio listo ✓ (${s.readyCount}/${s.total})` : `Cargando samples (${s.readyCount}/${s.total})…`) : "Sintetizador ligero activo";
  };
  paintEng();
  $("#bmMaster", body).onchange = e => { data.ajustes.secBand = e.target.checked; $("#sqBand", el).checked = e.target.checked; save(); paintBandBtn(); };
  $("#bmDrums", body).onchange = e => { data.ajustes.secBandDrums = e.target.checked; save(); paintBandBtn(); };
  $("#bmBass", body).onchange = e => { data.ajustes.secBandBass = e.target.checked; save(); paintBandBtn(); };
  $("#bmKeys", body).onchange = e => { data.ajustes.secBandKeys = e.target.value; save(); paintBandBtn(); };
  $("#bmTone", body).onchange = e => { data.ajustes.secTone = e.target.value; save(); };
  $("#bmEngine", body).onchange = e => { A.setAudioEngine(e.target.value); paintEng(); };
  $("#bmVol", body).oninput = e => { data.ajustes.secBandVol = +e.target.value; save(); };
  $("#bmPreview", body).onclick = () => { previewSequence(q, "mixer"); setTimeout(paintEng, 150); };
}

/* ---------- Estadísticas ---------- */
function renderStats() {
  const q = cur(), h = (q.hist || []).slice(-20), box = $("#sqStats", el);
  const song = (data.canciones || []).find(s => s.id === q.cancion);
  const capo = capoOf(q);
  const fallos = Object.entries(q.fallos || {}).filter(([, v]) => v[1] >= 3 && v[0] < v[1]).map(([k, v]) => ({ k, ok: v[0], tot: v[1], p: v[0] / v[1] })).sort((a, b) => a.p - b.p).slice(0, 3);
  let chart = `<div class="empty">Aún no hay rondas con esta secuencia. Cada ronda guardada aparece aquí con su tempo.</div>`;
  if (h.length) {
    const W = 340, H = 120, L = 30, R = 10, T = 12, B = 20, max = Math.max(...h.map(x => x.bpm)) + 10, min = Math.max(0, Math.min(...h.map(x => x.bpm)) - 10);
    const xs = i => h.length === 1 ? L + (W - L - R) / 2 : L + i * (W - L - R) / (h.length - 1), ys = v => T + (H - T - B) * (1 - (v - min) / (max - min));
    chart = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Tempo por ronda">
      ${[min, Math.round((min + max) / 2), max].map(v => `<line x1="${L}" x2="${W - R}" y1="${ys(v)}" y2="${ys(v)}" stroke="var(--line)"/><text x="${L - 5}" y="${ys(v) + 3}" font-size="9" text-anchor="end" fill="var(--muted)" font-family="JetBrains Mono,monospace">${v}</text>`).join("")}
      <polyline points="${h.map((x, i) => xs(i) + "," + ys(x.bpm)).join(" ")}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>
      ${h.map((x, i) => `<circle cx="${xs(i)}" cy="${ys(x.bpm)}" r="3.5" fill="${x.ratio >= .85 ? "var(--good)" : x.ratio < .7 ? "var(--warn)" : "var(--muted)"}"/>`).join("")}
      <text x="${L}" y="${H - 4}" font-size="9" fill="var(--muted)" font-family="Barlow,sans-serif">BPM por ronda · verde: subió, gris: igual, naranja: bajó</text></svg>`;
  }
  box.innerHTML = `<div class="label">Tu avance con esta secuencia</div>${chart}
    ${song?.tip ? `<p class="note"><b>Consejo:</b> ${esc(song.tip)}</p>` : ""}
    ${song?.bpmMeta || capo ? `<p class="note">${song?.bpmMeta ? `<b>Tempo original:</b> ≈ ${song.bpmMeta} BPM` : ""}${song?.bpmMeta && capo ? " · " : ""}${capo > 0 ? `<b>Capo:</b> traste ${capo}` : capo < 0 ? "<b>Afinación:</b> ½ tono abajo" : ""}</p>` : ""}
    <p class="note">${q.auto !== false ? "Tempo automático: sube si 85% o más de los cambios salen limpios y a tiempo, se mantiene entre 70 y 85%, y baja si salen menos del 70%." : "Tempo fijo: cámbialo junto al selector de secuencia."}${data.ajustes.secMic !== false ? " La sensibilidad y la prueba de bocinas están en Micrófono." : ""}</p>
    ${q.aprender ? `<p class="note"><b>Aprender:</b> tu mejor marca es cambiar en ${q.aprender.mejor.toFixed(1)} s (≈${Math.round(60 / Math.max(q.aprender.mejor, .2))} BPM)${q.aprender.mejor <= GOAL ? ", ya lista para tempo" : `; la meta para pasar a tempo es ${GOAL.toFixed(1)} s`}.</p>` : ""}
    ${(() => { const ds = distinct(q), ok = ds.filter(c => data.calibracion[c]); return `<p class="note"><b>Calibración:</b> ${ok.length === ds.length ? "todos los acordes de esta secuencia están calibrados." : `${ok.length} de ${ds.length} acordes calibrados${ds.length - ok.length ? ` (faltan ${ds.filter(c => !data.calibracion[c]).join(", ")})` : ""}.`}</p>`; })()}
    ${fallos.length ? `<div class="stack"><div class="label">Los cambios que más te cuestan</div>
      ${fallos.map(f => { const [a, b] = f.k.split("→"); return `<div class="row between"><span><b>${esc(a)} → ${esc(b)}</b> <span class="note">${Math.round(f.p * 100)}% limpios en ${f.tot} intentos</span></span>
        <button class="btn small" data-pair="${esc(a)}|${esc(b)}">Practicar este par</button></div>`; }).join("")}</div>` :
      (data.ajustes.secMic !== false ? (Object.keys(q.fallos || {}).length ? `<p class="note">Todos los cambios de esta secuencia te están saliendo limpios.</p>` : "") : `<p class="note">Con la calificación por micrófono, aquí verás qué cambio de la secuencia te cuesta más.</p>`)}`;
  box.querySelectorAll("[data-pair]").forEach(b => b.onclick = () => {
    const [a, c] = b.dataset.pair.split("|");
    window.dispatchEvent(new CustomEvent("riff:go", { detail: { view: "practicar", opts: { tab: "cambios", pair: [a, c], mode: "guia" } } }));
  });
}

/* ---------- Editor ---------- */
function renderEditor() {
  const q = cur(), box = $("#sqEditor", el);
  const opts = Object.keys(CHORDS).map(c => `<option>${esc(c)}</option>`).join("");
  const songs = (data.canciones || []).map(s => `<option value="${s.id}" ${q.cancion === s.id ? "selected" : ""}>${esc(s.titulo)}</option>`).join("");
  box.innerHTML = `
    <div class="row between"><div class="label">Editar secuencia</div>
      <div class="row"><button class="btn small" id="qImportWeb" title="Extraer acordes y tabs de una página web o texto">Importar web</button><button class="btn small" id="qNew">Nueva</button><button class="btn small" id="qDel">Borrar</button></div></div>
    <label class="field" for="qName">Nombre<input type="text" id="qName" maxlength="60" value="${esc(q.nombre)}"></label>
    <label class="field" for="qSong">Canción del repertorio (opcional)<select id="qSong"><option value="">Ninguna</option>${songs}</select></label>
    <div class="row between" style="gap:6px;flex-wrap:wrap">
      <span class="note">Tonalidad</span>
      <span class="row" style="gap:6px">
        <button class="btn small" id="qTrDown" title="Bajar 1 semitono">−1 st</button>
        <button class="btn small" id="qTrUp" title="Subir 1 semitono">+1 st</button>
        <button class="btn small" id="qEasyCapo" title="Busca automáticamente el capo con acordes abiertos más fáciles">✨ Capo fácil</button>
      </span>
    </div>
    <div class="stack" style="gap:6px">
      <div class="label">Acordes en orden · t = tiempos</div>
      ${q.acordes.length ? `<ol class="seqlist">${q.acordes.map((a, i) => `
        <li><span class="num muted">${i + 1}</span><b>${esc(a.c)}</b>
          <select data-beats="${i}" aria-label="Tiempos de ${esc(a.c)}">${BEATS.map(b => `<option value="${b}" ${a.t === b ? "selected" : ""}>${b} t</option>`).join("")}${BEATS.includes(a.t) ? "" : `<option selected value="${a.t}">${a.t} t</option>`}</select>
          <span class="row" style="gap:4px;flex-wrap:nowrap">
            <button class="icon-btn sm" data-up="${i}" aria-label="Subir" ${i === 0 ? "disabled" : ""}>↑</button>
            <button class="icon-btn sm" data-down="${i}" aria-label="Bajar" ${i === q.acordes.length - 1 ? "disabled" : ""}>↓</button>
            <button class="icon-btn sm" data-rm="${i}" aria-label="Quitar ${esc(a.c)}">✕</button></span></li>`).join("")}</ol>` : `<div class="empty">Agrega los acordes de la canción en el orden en que suenan.</div>`}
    </div>
    <div class="row" style="flex-wrap:nowrap">
      <select id="qAddC" aria-label="Acorde para agregar" style="flex:1">${opts}</select>
      <select id="qAddT" aria-label="Tiempos">${BEATS.map(b => `<option value="${b}" ${b === 4 ? "selected" : ""}>${b} t</option>`).join("")}</select>
      <button class="btn small" id="qAdd">Agregar</button>
    </div>
    <details>
      <summary>Escribir la secuencia de una vez</summary>
      <div class="stack" style="margin-top:8px">
        <input type="text" id="qText" placeholder="G D Em C   o   G:2 C:2 D:4   o   A7 x4 D7 x2" aria-label="Secuencia escrita">
        <p class="note">Separa los acordes con espacios. Usa <span class="num">:2</span> para cambiar los tiempos y <span class="num">x4</span> para repetir.</p>
        <button class="btn small" id="qApply" style="align-self:flex-start">Reemplazar acordes</button>
      </div>
    </details>`;
  const mutate = fn => { if (P.run) { toast("Detén la ronda para editar"); return; } fn(); save(); strip(-1); idle(); renderEditor(); };
  $("#qName", box).onchange = e => mutate(() => { q.nombre = e.target.value.trim() || "Sin nombre"; $("#sqTitle", el).textContent = q.nombre; render(); });
  $("#qSong", box).onchange = e => mutate(() => { q.cancion = e.target.value || null; render(); });
  const doTranspose = semis => mutate(() => {
    q.acordes.forEach(a => { a.c = transposeChord(a.c, semis); });
    toast(semis > 0 ? "Secuencia transpuesta +1 semitono" : "Secuencia transpuesta −1 semitono");
  });
  $("#qTrDown", box).onclick = () => doTranspose(-1);
  $("#qTrUp", box).onclick = () => doTranspose(1);
  $("#qEasyCapo", box).onclick = () => {
    if (P.run) { toast("Detén la ronda para simplificar"); return; }
    const best = findBestCapo(q.acordes.map(a => a.c));
    if (!best.total) return;
    if (best.capo === 0) { toast("Esta secuencia ya está en su posición más cómoda sin capo"); return; }
    q.acordes.forEach((a, i) => { a.c = best.transposed[i]; });
    q.capo = Math.min(7, (capoOf(q) + best.capo) % 12);
    q.capoManual = true;
    save(); render();
    toast(`Simplificada con Capo ${q.capo} (${best.easyCount}/${best.total} acordes abiertos)`);
  };
  box.querySelectorAll("[data-beats]").forEach(s => s.onchange = () => mutate(() => q.acordes[+s.dataset.beats].t = +s.value));
  box.querySelectorAll("[data-up]").forEach(b => b.onclick = () => mutate(() => { const i = +b.dataset.up; [q.acordes[i - 1], q.acordes[i]] = [q.acordes[i], q.acordes[i - 1]]; }));
  box.querySelectorAll("[data-down]").forEach(b => b.onclick = () => mutate(() => { const i = +b.dataset.down; [q.acordes[i + 1], q.acordes[i]] = [q.acordes[i], q.acordes[i + 1]]; }));
  box.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => mutate(() => q.acordes.splice(+b.dataset.rm, 1)));
  $("#qAdd", box).onclick = () => mutate(() => q.acordes.push({ c: $("#qAddC", box).value, t: +$("#qAddT", box).value }));
  $("#qApply", box).onclick = () => {
    const r = parseChords($("#qText", box).value);
    if (r.bad.length) { toast("No conozco: " + r.bad.join(", ")); return; }
    if (!r.acordes.length) { toast("Escribe al menos dos acordes"); return; }
    mutate(() => q.acordes = r.acordes);
  };
  $("#qNew", box).onclick = () => {
    if (P.run) return;
    const q2 = { id: "u" + Date.now(), nombre: "Mi secuencia", cancion: null, acordes: [], bpm: 60, auto: true, hist: [], fallos: {} };
    data.secuencias.push(q2); data.ajustes.secId = q2.id; save(); render();
    setTimeout(() => $("#qName", el)?.focus(), 0);
  };
  $("#qImportWeb", box).onclick = () => { if (!P.run && !LRN.run) openWebExtractor(); };
  let armed = false;
  $("#qDel", box).onclick = e => {
    if (P.run) return;
    if (!armed) { armed = true; e.target.textContent = "¿Seguro?"; setTimeout(() => { armed = false; if (e.target.isConnected) e.target.textContent = "Borrar"; }, 3000); return; }
    data.secuencias = data.secuencias.filter(x => x.id !== q.id);
    if (!data.secuencias.length) data.secuencias.push({ id: "u" + Date.now(), nombre: "Mi secuencia", cancion: null, acordes: [], bpm: 60, auto: true, hist: [], fallos: {} });
    data.ajustes.secId = data.secuencias[0].id; save(); render(); toast("Secuencia borrada");
  };
}

/* ---------- Reproducción ---------- */
async function toggle() {
  stopPreview();
  if (LRN.run || (!P.run && modeOf(cur()) === "aprender")) return learnToggle();
  if (P.run) {
    const played = A.now() - P.t0;
    if (played >= 15) finish(played); else stop(true);
    return;
  }
  const a = A.ctx(); if (!a) return;
  const q = cur(); if (distinct(q).length < 2) return;
  P.listen = $("#sqMic", el).checked;
  if (P.listen) {
    if (!A.mic.an) { $("#sqLab", el).textContent = "Silencia las cuerdas"; $("#sqSub", el).textContent = "Midiendo el ruido del cuarto…"; }
    if (!(await A.micOn())) {
      if (!micWarned) { toast("Sin micrófono: la ronda sigue sin calificación automática"); micWarned = true; }
      P.listen = false;
    }
  }
  window.dispatchEvent(new Event("riff:stop-audio")); window.dispatchEvent(new Event("riff:stop-cambios")); window.dispatchEvent(new Event("riff:stop-rasgueo")); window.dispatchEvent(new Event("riff:stop-tabs"));
  $("#sqResult", el).hidden = true;
  P.bpm = q.bpm; const beat = 60 / P.bpm;
  P.segs = []; let acc = 0, curSec = "";
  q.acordes.forEach((x, i) => { if (x.sec) curSec = x.sec; P.segs.push({ c: x.c, start: acc, len: x.t, i, sec: curSec, secStart: i === 0 || !!x.sec }); acc += x.t; });
  P.total = acc; P.names = distinct(q); P.shift = capoOf(q);
  P.t0 = a.currentTime + .1 + P.countIn * beat;
  P.next = a.currentTime + .1; P.k = -P.countIn; P.lastSeg = -1;
  P.dur = (+$("#sqDur", el).value || 1) * 60; $("#sqDur", el).disabled = true;
  const end = P.t0 + P.dur, tl = []; let t = P.t0, n = 0, prev = null;
  while (true) {
    const s = P.segs[n % P.segs.length], len = s.len * beat;
    if (t + len * .5 > end) break;
    tl.push({ id: "q" + n, idx: n, t0: t, t1: Math.min(t + len, end), c: s.c, i: s.i, sec: s.sec, secStart: s.secStart, isChange: prev !== null && prev !== s.c, from: prev });
    prev = s.c; t += len; n++;
  }
  P.timeline = tl; P.expected = tl.filter(s => s.isChange).length;
  hw.reset(); fb.reset();
  hw.addMany(tl.map(s => ({ id: s.id, t0: s.t0, t1: s.t1, label: s.c })));
  const song = (data.canciones || []).find(s => s.id === q.cancion);
  const cfg = bandCfg();
  P.song = song; P.cfg = cfg;
  P.strums = strumHits(q, P.t0, end, P.bpm, 0); P.si = 0; P.lastSi = -1; P.guide = !!q.rasgueo && $("#sqGuide", el).checked;
  P.band = $("#sqBand", el).checked;
  P.bandStyle = q.rasgueo || song?.rasgueo || "pop";
  P.bandKeys = resolveKeys(cfg, P.bandStyle, song);
  P.bandSpb = patternById(P.bandStyle)?.spb || 2;
  P.bandDt = 60 / P.bpm / P.bandSpb;
  P.bandHits = [];
  if (P.band) for (let k = 0, bt = P.t0; bt < end; k++, bt += P.bandDt) P.bandHits.push({ t: bt, k });
  P.bi = 0;
  hw.setStrums(P.strums);
  if ((P.guide || P.band) && P.listen) warnGuideEcho();
  if (P.listen && q.rasgueo) { hw.tickOffset = data.ajustes.latenciaMic ?? .06; A.startOnsets(t => hw.tick(t, "hit")); }
  judge.setSegments(P.listen ? tl : []);
  hw.run(() => A.now());
  P.run = true; practiceStart("secuencias"); $("#sqStage", el).classList.add("live"); $("#sqStart", el).textContent = "Detener";
  $("#sqSongBtn", el).disabled = true; $("#sqSecPick", el).disabled = true; $("#sqCapo", el).disabled = true;
  P.tick = setInterval(tick, 40); A.keepAwake(true); tick();
}
function stop(cancel) {
  practiceEnd("secuencias");
  P.run = false; clearInterval(P.tick); A.keepAwake(false); hw.stop(); A.stopOnsets();
  $("#sqStart", el).textContent = "Empezar ronda"; $("#sqSongBtn", el).disabled = false; $("#sqSecPick", el).disabled = false; $("#sqDur", el).disabled = false; $("#sqCapo", el).disabled = false;
  if (cancel) { strip(-1); idle(); }
}
function segAt(beatIdx) {
  const p = ((beatIdx % P.total) + P.total) % P.total, loop = Math.floor(beatIdx / P.total);
  const s = P.segs.find(s => p >= s.start && p < s.start + s.len);
  return { s, loop, inSeg: p - s.start, abs: loop * P.segs.length + s.i };
}
function tick() {
  const a = A.ctx(), now = a.currentTime, beat = 60 / P.bpm, end = P.t0 + P.dur;
  while (P.next < now + .12 && P.next < end) {
    if (P.k < 0) A.beep(P.k === -P.countIn ? 1300 : 900, .05, P.next, .4);
    else { const g = segAt(P.k); A.click(g.inSeg === 0, P.next, P.band ? .25 : P.guide ? .5 : 1); }
    P.next += beat; P.k++;
  }
  if (P.guide) {
    const q = cur(), p = patternById(q.rasgueo), dt = 60 / P.bpm / (p ? p.spb : 2);
    while (P.si < P.strums.length && P.strums[P.si].t < now + .12) {
      const st = P.strums[P.si++], seg = P.timeline.find(s => st.t >= s.t0 - .001 && st.t < s.t1);
      if (seg && CHORDS[seg.c]) playHit(st.c, CHORDS[seg.c].f, st.t, dt, { shift: P.shift, tone: resolveTone(P.cfg, q, P.song, seg.c) });
    }
  }
  // Banda completa: batería (con crash y redobles), bajo caminante y teclado/pad armónico
  if (P.band) {
    const barSlots = P.bandSpb * 4;
    while (P.bi < P.bandHits.length && P.bandHits[P.bi].t < now + .12) {
      const bh = P.bandHits[P.bi++], seg = P.timeline.find(s => bh.t >= s.t0 - .001 && bh.t < s.t1);
      if (seg) {
        const nextSeg = P.timeline[seg.idx + 1] || P.timeline[0];
        const barNum = Math.floor(bh.k / barSlots);
        const isSegFirstSlot = Math.abs(bh.t - seg.t0) < P.bandDt * .5;
        const secTxt = seg.sec || "";
        const energy = /coro|chorus|estrib|solo|puente/i.test(secTxt) ? "chorus" : /verso|verse|intro/i.test(secTxt) ? "verse" : "normal";
        A.playBandSlot(P.bandStyle, chordRootMidi(seg.c) + P.shift, bh.k % barSlots, P.bandSpb, bh.t, P.bandDt, P.cfg.vol, {
          drums: P.cfg.drums,
          bass: P.cfg.bass,
          keys: P.bandKeys,
          chordMidis: P.bandKeys ? chordMidisOf(seg.c, P.shift) : null,
          chordStart: isSegFirstSlot,
          chordDur: Math.max(.3, seg.t1 - seg.t0),
          nextRoot: nextSeg ? chordRootMidi(nextSeg.c) + P.shift : null,
          isSectionStart: isSegFirstSlot && !!seg.secStart,
          isFillBar: barNum % 4 === 3,
          energy,
          fillVar: Math.floor(barNum / 4),
        });
      }
    }
  }
  if (P.listen && now >= P.t0 - .2) {
    const lab = classify(A.chroma(), P.names, P.shift);
    judge.frame(now, lab);
    if (lab) { const tc = now - .12, exp = P.timeline.find(s => tc >= s.t0 && tc < s.t1); hw.heard(tc - .03, tc + .03, lab, !!exp && exp.c === lab); }
  }
  if (now < P.t0) {
    const n = Math.min(P.countIn, Math.floor((now - (P.t0 - P.countIn * beat)) / beat) + 1);
    $("#sqLab", el).textContent = "Entrada";
    if (P.lastSeg !== -2) { P.lastSeg = -2; stageShow(P.segs[0].c, P.segs.find(s => s.c !== P.segs[0].c)?.c); }
    $("#sqSub", el).textContent = `Empieza en ${P.countIn - Math.max(1, n) + 1}…`; return;
  }
  const el2 = now - P.t0, left = Math.max(0, P.dur - el2), b = Math.floor(el2 / beat), g = segAt(b);
  if (g.abs !== P.lastSeg) {
    P.lastSeg = g.abs; strip(g.s.i);
    let j = 1, nx = P.segs[(g.s.i + 1) % P.segs.length];
    while (nx.c === g.s.c && j < P.segs.length) { j++; nx = P.segs[(g.s.i + j) % P.segs.length]; }
    stageShow(g.s.c, nx.c !== g.s.c ? nx.c : null);
  }
  if (P.strums && P.strums.length) {
    const p = patternById(cur().rasgueo), dt = 60 / P.bpm / p.spb, k = Math.floor((now - P.t0) / dt + 1e-6), i = ((k % p.p.length) + p.p.length) % p.p.length;
    if (i !== P.lastSi) { P.lastSi = i; strumGrid(cur(), i); }
  }
  $("#sqLab", el).textContent = left >= 60 ? `Quedan ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, "0")}` : `Quedan ${Math.ceil(left)} s`;
  $("#sqBeats", el).innerHTML = Array.from({ length: g.s.len }, (_, i) => `<i class="${i === g.inSeg ? "on" : ""} ${i === 0 ? "acc" : ""}"></i>`).join("");
  $("#sqSub", el).textContent = `${P.bpm} BPM${g.s.sec ? " · " + g.s.sec : ""}`;
  if (left <= 0) finish();
}
function finish(played = null) {
  if (played != null) {
    const tEnd = P.t0 + played;
    P.timeline = P.timeline.filter(s => s.t1 <= tEnd + .05); P.expected = P.timeline.filter(s => s.isChange).length;
    if (P.listen) { judge.segs = judge.segs.filter(s => s.t1 <= tEnd + .05); judge.flush(tEnd); }
    P.partial = played;
  } else P.partial = null;
  if (P.listen && played == null) judge.flush(P.t0 + P.dur);
  stop(false); A.chime();
  $("#sqStage", el).classList.remove("live"); $("#sqLab", el).textContent = "¡Tiempo!"; $("#sqBeats", el).innerHTML = ""; strip(-1);
  $("#sqSub", el).textContent = fb.best ? `Mejor racha: ${fb.best}` : "";
  P.results = P.listen ? judge.segs.filter(s => s.isChange).map(s => ({ from: s.from, to: s.c, ok: s.status === "ok" })) : [];
  const rn = $("#sqResN", el), rl = $("#sqResLabel", el), exp = Math.max(0, P.expected);
  if (P.listen) {
    const ok = P.results.filter(r => r.ok).length;
    const clean = Math.min(ok, exp), ratio = exp ? clean / exp : 0;
    const grade = ratio >= .95 ? "S" : ratio >= .85 ? "A" : ratio >= .7 ? "B" : "C";
    rn.value = clean;
    rl.innerHTML = `<span class="grade-pill g-${grade}">Rango ${grade}</span> El micrófono escuchó <b>${clean} de ${exp}</b> cambios limpios y a tiempo a ${P.bpm} BPM. Corrige el número si hace falta.`;
  } else { rn.value = exp; rl.textContent = `Hubo ${exp} cambios a ${P.bpm} BPM. ¿Cuántos salieron limpios y a tiempo?`; }
  if (P.partial != null) rl.textContent = `Ronda detenida a los ${Math.floor(P.partial / 60)}:${String(Math.floor(P.partial % 60)).padStart(2, "0")}. ` + rl.textContent;
  const diag = $("#sqResDiag", el);
  if (diag) {
    diag.hidden = true; diag.innerHTML = "";
    if (P.listen && P.results.length) {
      const byPair = new Map();
      for (const r of P.results) {
        const k = `${r.from}|${r.to}`, v = byPair.get(k) || { from: r.from, to: r.to, ok: 0, tot: 0 };
        v.tot++; if (r.ok) v.ok++; byPair.set(k, v);
      }
      const worst = [...byPair.values()].filter(v => v.ok < v.tot).sort((a, b) => (a.ok / a.tot) - (b.ok / b.tot) || (b.tot - b.ok) - (a.tot - a.ok))[0];
      if (worst) {
        diag.hidden = false;
        diag.innerHTML = `<span class="note">El cambio que más falló en esta ronda: <b>${esc(worst.from)} → ${esc(worst.to)}</b> (${worst.ok}/${worst.tot} limpios)</span>
          <button class="btn small" id="sqFixPair">Practicar ${esc(worst.from)} ↔ ${esc(worst.to)}</button>`;
        $("#sqFixPair", diag).onclick = () => {
          $("#sqResult", el).hidden = true;
          window.dispatchEvent(new CustomEvent("riff:go", { detail: { view: "practicar", opts: { tab: "cambios", pair: [worst.from, worst.to], mode: "guia" } } }));
        };
      }
    }
  }
  $("#sqResult", el).hidden = false;
}
function saveRound() {
  const q = cur(), exp = Math.max(1, P.expected), n = Math.max(0, Math.round(+$("#sqResN", el).value || 0));
  const ratio = Math.min(1, n / exp), pct = Math.round(ratio * 100), t = new Date().toISOString();
  q.hist = [...(q.hist || []), { t, bpm: P.bpm, ratio: Math.round(ratio * 100) / 100, ...(P.partial != null ? { parcial: Math.round(P.partial) } : {}) }].slice(-60);
  if (P.listen) { q.fallos = q.fallos || {}; P.results.forEach(r => { const k = r.from + "→" + r.to, v = q.fallos[k] || [0, 0]; v[0] += r.ok ? 1 : 0; v[1]++; q.fallos[k] = v; }); }
  let msg = `Guardado: ${pct}% limpios.`;
  if (q.auto !== false) {
    const nb = nextBpm(P.bpm, ratio); q.bpm = nb;
    msg = nb > P.bpm ? `${pct}% limpios. ¡Sube a ${nb} BPM!` : nb < P.bpm ? `${pct}% limpios. Bajamos a ${nb} BPM para afianzar` : `${pct}% limpios. Repite a ${nb} BPM`;
  }
  save(); toast(msg);
  $("#sqResult", el).hidden = true; renderTempo(); idle(); renderStats();
}

/* ---------- Modo Aprender: sin tempo ---------- */
const LRN = { run: false, iv: null, seq: [], names: [], idx: 0, tPrompt: 0, hits: 0, times: [], first: true, offered: false, mic: true, match: 0 };
const GOAL = 1.0, OVERHEAD = .3;
const modeOf = q => q.modo || ((q.hist && q.hist.length) ? "tempo" : "aprender");
const median = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
function collapse(list) { const out = list.filter((c, i) => c !== list[(i - 1 + list.length) % list.length]); return out.length ? out : list.slice(0, 1); }
function applyMode(q) {
  const learn = modeOf(q) === "aprender";
  el.querySelectorAll("[data-sqm]").forEach(b => b.setAttribute("aria-checked", (b.dataset.sqm === "aprender") === learn));
  $("#sqHwy", el).hidden = learn; $("#sqQueue", el).hidden = !learn; $("#sqStrip", el).hidden = learn; $("#sqLearnProg", el).hidden = !learn; $("#sqMatch", el).hidden = !learn;
  ["sqAuto", "sqMic"].forEach(id => $("#" + id, el).closest("label").hidden = learn);
  $("#sqGuideRow", el).hidden = learn || !q.rasgueo; $("#sqBandRow", el).hidden = learn; $("#sqBandMix", el).hidden = learn; $("#sqCapo", el).hidden = learn; $("#sqDur", el).hidden = learn; $("#sqTempoTop", el).hidden = learn; $("#sqManual", el).hidden = learn; $("#sqStrum", el).hidden = learn;
  if (learn) { $("#sqStrumGrid", el).hidden = true; $("#sqBeats", el).hidden = true; }
  if (!P.run && !LRN.run) $("#sqStart", el).textContent = learn ? "Empezar a aprender" : "Empezar ronda";
  if (learn && !LRN.run) learnIdle(q);
}
function learnIdle(q) {
  const seq = collapse(q.acordes.map(a => a.c));
  stageShow(seq[0], seq[1]);
  $("#sqLab", el).textContent = "Sin tempo";
  $("#sqSub", el).textContent = "Toca el acorde que ves. Cuando suene bien, pasa solo al siguiente.";
  renderQueue(seq, 0, []);
  const r = q.aprender;
  learnProg(r && r.mejor != null ? r.mejor : null, 0, r ? `Tu mejor marca: cambias en ${r.mejor.toFixed(1)} s (≈${Math.round(60 / Math.max(r.mejor, .2))} BPM).` : "");
}
function renderQueue(seq, idx, times) {
  const past = [], N = seq.length;
  for (let k = Math.max(0, idx - 3); k < idx; k++) past.push({ c: seq[k % N], t: times[k - 1] ?? null, done: true });
  const next = []; for (let k = idx + 1; k <= idx + 4; k++) next.push({ c: seq[k % N] });
  $("#sqQueue", el).innerHTML = past.map(p => `<span class="lq done"><b>${esc(p.c)}</b><small>${p.t != null ? p.t.toFixed(1) + " s" : "✓"}</small></span>`).join("")
    + `<span class="lq cur"><b>${esc(seq[idx % N])}</b><small>ahora</small></span>`
    + next.map(n => `<span class="lq"><b>${esc(n.c)}</b></span>`).join("");
}
function learnProg(med, n, extra) {
  const box = $("#sqLearnProg", el), pct = med ? Math.max(4, Math.min(100, GOAL / med * 100)) : 0;
  box.innerHTML = `<div class="row between"><span>${med ? `Tu cambio: <b>${med.toFixed(1)} s</b> (≈${Math.round(60 / Math.max(med, .2))} BPM)` : "Tu cambio: —"}</span><span class="muted">Meta: ${GOAL.toFixed(1)} s (60 BPM)${n ? ` · ${Math.min(n, 8)} de 8 cambios` : ""}</span></div>
    <div class="bar ${med && med <= GOAL ? "good" : ""}"><div style="width:${pct}%"></div></div>${extra ? `<span class="note">${extra}</span>` : ""}`;
}
async function learnToggle() {
  if (LRN.run) { learnStop(); return; }
  const q = cur(), seq = collapse(q.acordes.map(a => a.c));
  if (seq.length < 2) { toast("La secuencia necesita al menos dos acordes distintos"); return; }
  LRN.mic = true;
  if (!A.mic.an) { $("#sqLab", el).textContent = "Silencia las cuerdas"; $("#sqSub", el).textContent = "Midiendo el ruido del cuarto…"; }
  if (!(await A.micOn())) { LRN.mic = false; toast("Sin micrófono: pulsa Ya lo tengo (o Espacio) cuando suene bien cada acorde"); }
  window.dispatchEvent(new Event("riff:stop-audio")); window.dispatchEvent(new Event("riff:stop-rasgueo")); window.dispatchEvent(new Event("riff:stop-cambios")); window.dispatchEvent(new Event("riff:stop-tabs"));
  practiceStart("aprender");
  Object.assign(LRN, { run: true, q, seq, names: distinct(q), shift: capoOf(q), idx: 0, tPrompt: performance.now(), hits: 0, times: [], first: true, offered: false, hinted: false, match: 0 });
  fb.reset(); $("#sqStage", el).classList.add("live"); $("#sqStart", el).textContent = "Detener"; $("#sqSongBtn", el).disabled = true; $("#sqSecPick", el).disabled = true;
  $("#sqSkip", el).hidden = false; $("#sqSkip", el).textContent = LRN.mic ? "Saltar acorde" : "Ya lo tengo";
  $("#sqSkip", el).toggleAttribute("data-primary", !LRN.mic);
  $("#sqLab", el).textContent = "Toca este acorde"; learnShow(); learnProg(null, 0, "");
  LRN.iv = setInterval(learnTick, 50); A.keepAwake(true);
}
function learnStop() {
  clearInterval(LRN.iv); LRN.run = false; A.keepAwake(false); clearInterval(LRN.goIv); practiceEnd("aprender", "secuencias");
  $("#sqGo", el).hidden = true; $("#sqSkip", el).hidden = true; $("#sqSkip", el).removeAttribute("data-primary"); $("#sqSongBtn", el).disabled = false; $("#sqSecPick", el).disabled = false;
  $("#sqStage", el).classList.remove("live");
  const q = LRN.q, med = median(LRN.times.slice(-8));
  if (q && med != null && LRN.times.length >= 4) {
    q.aprender = { mejor: Math.min(med, q.aprender?.mejor ?? Infinity), ultima: med, t: new Date().toISOString() };
    save(); renderStats();
  }
  $("#sqStart", el).textContent = "Empezar a aprender";
  if (q) learnIdle(q);
}
function learnShow() {
  const N = LRN.seq.length, c = LRN.seq[LRN.idx % N], nx = LRN.seq[(LRN.idx + 1) % N];
  stageShow(c, nx); renderQueue(LRN.seq, LRN.idx, LRN.times);
  $("#sqSub", el).textContent = LRN.mic ? "Escuchando…" : "Pulsa Ya lo tengo cuando suene bien";
}
function learnTick() {
  if (!LRN.run || !$("#sqGo", el).hidden) return;
  const exp = LRN.seq[LRN.idx % LRN.seq.length];
  if (LRN.mic) {
    const fr = A.chroma(), lab = classify(fr, LRN.names, LRN.shift), m = fr.on ? A.cosSim(fr.chroma, chordTemplate(exp, LRN.shift)) : 0;
    LRN.match = LRN.match * .6 + m * .4;
    $("#sqMatchBar", el).style.width = Math.round(LRN.match * 100) + "%"; $("#sqMatchBar", el).parentElement.classList.toggle("good", lab === exp);
    $("#sqMatchPct", el).textContent = fr.on ? Math.round(LRN.match * 100) + "%" : "–";
    $("#sqSub", el).textContent = !fr.on ? "Toca el acorde" : lab === exp ? `¡Eso es ${exp}!` : lab ? `Escucho ${lab}, no ${exp}` : "Escucho algo, pero no es claro: revisa que cada cuerda suene";
    if (lab === exp) LRN.hits++; else if (lab) LRN.hits = Math.max(0, LRN.hits - 1);
    if (LRN.hits >= 4) { learnAdvance(true); return; }
  }
  if (!LRN.hinted && performance.now() - LRN.tPrompt > 8000) {
    LRN.hinted = true; toast(`¿Te atoras con ${exp}? Mira el diagrama: los números son los dedos. Si no avanza, usa Saltar acorde.`);
  }
}
function learnAdvance(counted) {
  const dt = Math.max(.1, (performance.now() - LRN.tPrompt) / 1000 - (LRN.mic ? OVERHEAD : 0));
  if (!LRN.first && counted) LRN.times.push(dt);
  else if (!LRN.first) LRN.times.push(Math.max(dt, 3));
  LRN.first = false;
  fb.show(counted ? "ok" : "miss");
  LRN.idx++; LRN.tPrompt = performance.now(); LRN.hits = 0; LRN.hinted = false; LRN.match = 0;
  learnShow();
  const last = LRN.times.slice(-8), med = median(last);
  learnProg(med, LRN.times.length, "");
  if (!LRN.offered && last.length >= 8 && med <= GOAL && Math.max(...last) <= 2) offerTempo(med);
}
function offerTempo(med) {
  LRN.offered = true;
  const box = $("#sqGo", el); let n = 5;
  const paint = () => box.innerHTML = `<div><b>¡Ya cambias en ${med.toFixed(1)} s!</b><span>Eso es suficiente para tocar con tempo. Empezamos a 60 BPM en ${n}…</span></div>
    <div class="row"><button class="btn primary small" id="goNow">Empezar ya</button><button class="btn small" id="goStay">Seguir sin tempo</button></div>`;
  paint(); box.hidden = false; A.chime();
  const go = () => {
    clearInterval(LRN.goIv); const q = LRN.q; learnStop();
    q.modo = "tempo"; if (!(q.hist && q.hist.length) || q.bpm < 60) q.bpm = 60; save(); render();
    toggle();
  };
  box.querySelector("#goNow").onclick = go;
  box.querySelector("#goStay").onclick = () => { clearInterval(LRN.goIv); box.hidden = true; LRN.tPrompt = performance.now(); };
  LRN.goIv = setInterval(() => { n--; if (n <= 0) go(); else { paint(); box.querySelector("#goNow").onclick = go; box.querySelector("#goStay").onclick = () => { clearInterval(LRN.goIv); box.hidden = true; }; } }, 1000);
}

/* ---------- Buscador avanzado de canciones: bandas, tus acordes, vista previa con banda ---------- */
function openBrowser() {
  const f = data.ajustes.secFilt = Object.assign({ cat: "todas", dif: "todas", q: "", quick: "todas", artist: "", sort: "dif" }, data.ajustes.secFilt || {});
  const { body } = sheet("Elegir canción o progresión", () => stopPreview());
  body.closest(".sheet").classList.add("wide");
  const seqBySong = new Map();
  for (const x of list()) if (x.cancion) { const arr = seqBySong.get(x.cancion) || []; arr.push(x); seqBySong.set(x.cancion, arr); }
  const songs = (data.canciones || []).filter(s => seqBySong.has(s.id));
  const mine = list().filter(x => !x.cancion);
  const known = knownChordsSet();
  const canPlayWithKnown = s => (seqBySong.get(s.id) || []).some(q => q.acordes.length && q.acordes.every(a => known.has(a.c)));
  const catCount = k => songs.filter(s => (s.cat || "otras") === k).length;

  body.innerHTML = `
    <div class="brw-filters">
      <input type="search" id="brQ" placeholder="Buscar canción, banda o acordes (ej. Metallica o G C D)…" value="${esc(f.q)}" aria-label="Buscar canción, artista o acordes">
      <select id="brSort" aria-label="Ordenar por" style="flex:0 1 170px">
        <option value="dif" ${f.sort === "dif" ? "selected" : ""}>Orden: Dificultad</option>
        <option value="artista" ${f.sort === "artista" ? "selected" : ""}>Orden: Banda / Artista</option>
        <option value="titulo" ${f.sort === "titulo" ? "selected" : ""}>Orden: Título (A–Z)</option>
        <option value="bpm" ${f.sort === "bpm" ? "selected" : ""}>Orden: Tempo (BPM)</option>
        <option value="anio" ${f.sort === "anio" ? "selected" : ""}>Orden: Año</option>
      </select>
      <div class="seg" role="radiogroup" aria-label="Dificultad" id="brDif">${["todas", "facil", "intermedia", "avanzada"].map(d => `<button role="radio" data-d="${d}" aria-checked="${f.dif === d}">${d === "todas" ? "Toda dif." : DIFF[d]}</button>`).join("")}</div>
      <button class="btn small" id="brImportBtn" title="Importar canción o tab desde una página o texto">+ Importar web</button>
    </div>
    <div class="brw-quick" role="radiogroup" aria-label="Filtro rápido" id="brQuick"></div>
    <div class="brw-cats" role="radiogroup" aria-label="Género" id="brCats">${[["todas", "Todos los géneros"], ...Object.entries(CATS)].filter(([k]) => k === "todas" || catCount(k)).map(([k, v]) => `<button role="radio" data-c="${k}" aria-checked="${f.cat === k}">${v}${k === "todas" ? "" : ` <small>${catCount(k)}</small>`}</button>`).join("")}</div>
    <div class="brw-artists" id="brArtists" aria-label="Bandas destacadas"></div>
    <div class="brw-count note" id="brCount"></div>
    <div class="brw-list" id="brList"></div>`;

  const paintQuick = () => {
    const favN = songs.filter(s => s.fav).length;
    const knownN = songs.filter(canPlayWithKnown).length;
    const tabN = songs.filter(s => tabForSong(s.titulo)).length;
    const pracN = songs.filter(s => s.estado === "practicando" || s.estado === "dominada").length;
    const pills = [
      ["todas", `Todas (${songs.length})`],
      ["conocidos", `Con mis acordes (${knownN})`],
      ["tab", `Con Tab (${tabN})`],
      ["fav", `★ Favoritas (${favN})`],
      ["practica", `En práctica (${pracN})`],
      ["mias", `Mis progresiones (${mine.length})`],
    ];
    $("#brQuick", body).innerHTML = pills.map(([k, l]) => `<button role="radio" data-qk="${k}" aria-checked="${f.quick === k}">${esc(l)}</button>`).join("");
    $("#brQuick", body).querySelectorAll("[data-qk]").forEach(b => b.onclick = () => {
      f.quick = b.dataset.qk;
      if (f.quick === "mias") f.artist = "";
      save(); paintQuick(); paint();
    });
  };

  const paintArtists = basePool => {
    const box = $("#brArtists", body);
    if (f.quick === "mias") { box.hidden = true; return; }
    const counts = new Map();
    for (const s of basePool) if (s.artista) counts.set(s.artista, (counts.get(s.artista) || 0) + 1);
    const top = [...counts.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 14);
    if (!top.length && !f.artist) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = `<span class="brw-albl">Bandas:</span>` +
      (f.artist && !top.some(([a]) => a === f.artist) ? `<button class="on" data-art="${esc(f.artist)}">${esc(f.artist)} ✕</button>` : "") +
      top.map(([a, n]) => `<button class="${f.artist === a ? "on" : ""}" data-art="${esc(a)}">${esc(a)} <small>${n}</small></button>`).join("");
    box.querySelectorAll("[data-art]").forEach(b => b.onclick = () => {
      f.artist = f.artist === b.dataset.art ? "" : b.dataset.art;
      save(); paint();
    });
  };

  const matchQuery = (s, seqs, rawQ) => {
    if (!rawQ) return true;
    const text = `${s.titulo} ${s.artista} ${CATS[s.cat || "otras"] || ""}`.toLowerCase();
    if (text.includes(rawQ)) return true;
    const toks = rawQ.split(/[\s,]+/).filter(Boolean);
    if (!toks.length) return true;
    const songChords = new Set();
    seqs.forEach(x => x.acordes.forEach(a => songChords.add(a.c.toLowerCase())));
    return toks.every(tk => [...songChords].some(c => c === tk || c.startsWith(tk)));
  };

  const paint = () => {
    const rawQ = f.q.trim().toLowerCase();
    $("#brCats", body).hidden = f.quick === "mias";
    $("#brDif", body).hidden = f.quick === "mias";
    if (f.quick === "mias") {
      paintArtists([]);
      const res = mine.filter(x => !rawQ || `${x.nombre} ${x.acordes.map(a => a.c).join(" ")}`.toLowerCase().includes(rawQ));
      $("#brCount", body).textContent = `${res.length} ${res.length === 1 ? "progresión propia o ejemplo" : "progresiones propias y ejemplos"}`;
      $("#brList", body).innerHTML = res.length ? res.map(x => `
        <div class="brw-row">
          <div class="brw-head">
            <button class="icon-btn brw-prev ${PRV.id === x.id ? "on" : ""}" data-sqprev="${esc(x.id)}" data-prevseq="${esc(x.id)}" title="Escuchar vista previa con banda">${PRV.id === x.id ? "■" : "▶"}</button>
            <div class="brw-t"><b>${esc(x.nombre)}</b><small>${x.bpm} BPM · ${esc([...new Set(x.acordes.map(a => a.c))].join(" – ") || "Sin acordes")}</small></div>
          </div>
          <div class="brw-seqs"><button class="btn small ${x.id === data.ajustes.secId ? "primary" : ""}" data-pick="${esc(x.id)}">Practicar</button></div>
        </div>`).join("") : `<p class="note">No hay progresiones con ese texto.</p>`;
      bindList();
      return;
    }

    const preArtist = songs.filter(s => {
      if (f.cat !== "todas" && (s.cat || "otras") !== f.cat) return false;
      if (f.dif !== "todas" && difficulty(s.nivel) !== f.dif) return false;
      if (f.quick === "fav" && !s.fav) return false;
      if (f.quick === "conocidos" && !canPlayWithKnown(s)) return false;
      if (f.quick === "tab" && !tabForSong(s.titulo)) return false;
      if (f.quick === "practica" && s.estado !== "practicando" && s.estado !== "dominada") return false;
      return matchQuery(s, seqBySong.get(s.id) || [], rawQ);
    });
    paintArtists(preArtist);

    const res = (f.artist ? preArtist.filter(s => s.artista === f.artist) : preArtist).sort((a, b) => {
      if (f.sort === "artista") return (a.artista || "").localeCompare(b.artista || "") || a.titulo.localeCompare(b.titulo);
      if (f.sort === "titulo") return a.titulo.localeCompare(b.titulo);
      if (f.sort === "bpm") return (a.bpmMeta || 999) - (b.bpmMeta || 999) || a.titulo.localeCompare(b.titulo);
      if (f.sort === "anio") return (a.anio || 9999) - (b.anio || 9999) || a.titulo.localeCompare(b.titulo);
      return (a.nivel || 1) - (b.nivel || 1) || a.titulo.localeCompare(b.titulo);
    });

    $("#brCount", body).textContent = `Mostrando ${res.length} de ${songs.length} canciones${f.artist ? ` · Banda: ${f.artist}` : ""}${f.quick === "conocidos" ? ` · Acordes de tu nivel (${[...known].slice(0, 8).join(", ")}${known.size > 8 ? "…" : ""})` : ""}`;
    $("#brList", body).innerHTML = res.length ? res.map(s => {
      const d = difficulty(s.nivel), seqs = seqBySong.get(s.id) || [], tb = tabForSong(s.titulo);
      const pSeq = seqs[0];
      return `<div class="brw-row">
        <div class="brw-head">
          <button class="icon-btn brw-fav ${s.fav ? "on" : ""}" data-fav="${esc(s.id)}" aria-label="Favorita" title="${s.fav ? "Quitar de favoritas" : "Guardar en favoritas"}">${s.fav ? "★" : "☆"}</button>
          ${pSeq ? `<button class="icon-btn brw-prev ${PRV.id === s.id ? "on" : ""}" data-sqprev="${esc(s.id)}" data-prevseq="${esc(pSeq.id)}" aria-label="Escuchar ${esc(s.titulo)}" title="Vista previa con banda">${PRV.id === s.id ? "■" : "▶"}</button>` : ""}
          <div class="brw-t">
            <b>${esc(s.titulo)}</b>
            <span class="dchip ${d}">${DIFF[d]}</span>
            ${s.bpmMeta ? `<span class="brw-bpm">${s.bpmMeta} BPM</span>` : ""}
            <small>${esc(s.artista)}${s.anio ? " · " + s.anio : ""} · ${esc(CATS[s.cat || "otras"])}${s.capo > 0 ? " · capo " + s.capo : s.capo < 0 ? " · ½ tono abajo" : ""}</small>
          </div>
        </div>
        <div class="brw-seqs">${seqs.map(x => {
          const nm = x.nombre.split(" · ").slice(1).join(" · ") || "practicar";
          const chList = [...new Set(x.acordes.map(a => a.c))];
          return `<button class="btn small ${x.id === data.ajustes.secId ? "primary" : ""}" data-pick="${esc(x.id)}">${esc(nm)} <span class="note">${esc(chList.slice(0, 5).join(" "))}${chList.length > 5 ? "…" : ""}</span></button>`;
        }).join("")}${tb ? `<button class="btn small brw-tabbtn" data-tab="${esc(tb.id)}" title="Practicar el riff o solo en Tabs con banda">Tab ↗</button>` : ""}</div>
      </div>`;
    }).join("") : `<p class="note">No hay canciones con estos filtros. Prueba quitar algún filtro o buscar otra banda.</p>`;
    bindList();
  };

  function bindList() {
    const box = $("#brList", body);
    box.querySelectorAll("[data-pick]").forEach(b => b.onclick = () => { stopPreview(); data.ajustes.secId = b.dataset.pick; save(); closeSheet(); render(); });
    box.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { stopPreview(); closeSheet(); window.dispatchEvent(new CustomEvent("riff:go", { detail: { view: "practicar", opts: { tab: "tabs", tabId: b.dataset.tab } } })); });
    box.querySelectorAll("[data-fav]").forEach(b => b.onclick = () => {
      const s = songs.find(x => x.id === b.dataset.fav); if (!s) return;
      s.fav = !s.fav; save(); paintQuick(); paint();
    });
    box.querySelectorAll("[data-prevseq]").forEach(b => b.onclick = () => {
      const q = list().find(x => x.id === b.dataset.prevseq);
      if (q) previewSequence(q, b.dataset.sqprev);
    });
  }

  body.querySelectorAll("[data-d]").forEach(b => b.onclick = () => { f.dif = b.dataset.d; body.querySelectorAll("[data-d]").forEach(x => x.setAttribute("aria-checked", x === b)); save(); paint(); });
  body.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { f.cat = b.dataset.c; body.querySelectorAll("[data-c]").forEach(x => x.setAttribute("aria-checked", x === b)); save(); paint(); });
  $("#brSort", body).onchange = e => { f.sort = e.target.value; save(); paint(); };
  $("#brQ", body).oninput = e => { f.q = e.target.value; paint(); };
  $("#brImportBtn", body).onclick = () => { stopPreview(); openWebExtractor(f.q); };
  paintQuick();
  paint();
  setTimeout(() => $("#brQ", body)?.focus(), 50);
}

/* ---------- Extractor inteligente de páginas de acordes y tabs ---------- */
function openWebExtractor(initialQuery = "") {
  const { body } = sheet("Importar acordes o tabs de una página");
  body.closest(".sheet").classList.add("wide");
  const links = searchLinks(initialQuery || cur()?.nombre || "");
  body.innerHTML = `
    <p class="sheet-lead">Pega el texto copiado de cualquier hoja de acordes o tab (Ultimate Guitar, LaCuerda, Songsterr…) o intenta leer una URL pública abierta. Riff detecta título, artista, capo, BPM, secciones de acordes y tablatura.</p>
    <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center">
      <input type="url" id="wxUrl" placeholder="https://… (opcional: URL pública abierta)" style="flex:1 1 260px" aria-label="URL pública">
      <button class="btn small" id="wxFetch" ${isDesktop() ? "" : 'title="En versión web, copia y pega el texto abajo; en la app local descarga URLs públicas"'}>Leer URL</button>
      <button class="btn small" id="wxPaste">Pegar portapapeles</button>
    </div>
    <div class="wx-links">
      <span class="note">Buscar canción en:</span>
      ${links.map(l => `<a class="btn small ghost" href="${l.url}" target="_blank" rel="noopener">${esc(l.name)} ↗</a>`).join("")}
    </div>
    <div class="grid2">
      <label class="field">Título<input type="text" id="wxTitle" placeholder="Se detecta solo si viene en el texto"></label>
      <label class="field">Banda / Artista<input type="text" id="wxArtist" placeholder="Opcional"></label>
    </div>
    <textarea id="wxRaw" rows="7" spellcheck="false" placeholder="Ejemplo:&#10;Wonderwall Chords by Oasis&#10;Capo: 2nd fret · 87 BPM&#10;[Verse]&#10;Em7  G  Dsus4  A7sus4&#10;Today is gonna be the day..."></textarea>
    <div class="wx-preview" id="wxPrev"><span class="note">Pega o lee una página para ver las secciones y acordes detectados.</span></div>
    <div class="row between sheet-foot">
      <label class="chip-toggle"><input type="checkbox" id="wxKeepTab" checked> Guardar tab ASCII si se detecta</label>
      <div class="row" style="gap:8px">
        <button class="btn" data-close>Cancelar</button>
        <button class="btn primary" id="wxSave" disabled>Guardar y practicar</button>
      </div>
    </div>`;

  let lastParsed = null;
  const analyze = () => {
    const raw = $("#wxRaw", body).value;
    const prev = $("#wxPrev", body), saveBtn = $("#wxSave", body);
    if (!raw.trim()) {
      lastParsed = null;
      prev.innerHTML = `<span class="note">Pega el texto de la canción arriba para analizarlo.</span>`;
      saveBtn.disabled = true;
      return;
    }
    const res = extractFromWebText(raw, { fallbackTitle: $("#wxTitle", body).value, fallbackArtist: $("#wxArtist", body).value });
    if (!$("#wxTitle", body).value.trim() && res.titulo && res.titulo !== "Canción importada") $("#wxTitle", body).value = res.titulo;
    if (!$("#wxArtist", body).value.trim() && res.artista) $("#wxArtist", body).value = res.artista;
    lastParsed = res;
    const ok = res.secciones.length > 0 || !!res.tab;
    saveBtn.disabled = !ok;
    if (!ok) {
      prev.innerHTML = `<span class="note">No detecté acordes ni líneas de tab todavía. Asegúrate de copiar las líneas con nombres de acordes (G, Am, D…) o renglones de tablatura (e|---|).</span>`;
      return;
    }
    prev.innerHTML = `
      <div class="wx-meta">
        <b>${esc($("#wxTitle", body).value.trim() || res.titulo)}</b>
        ${res.artista || $("#wxArtist", body).value.trim() ? `<span>· ${esc($("#wxArtist", body).value.trim() || res.artista)}</span>` : ""}
        <span class="brw-bpm">${res.bpm} BPM</span>
        ${res.capo ? `<span class="brw-bpm">Capo ${res.capo}</span>` : ""}
      </div>
      ${res.secciones.length ? `<ul class="wx-secs">${res.secciones.map(s => `<li><b>${esc(s.nombre)}:</b> <span class="num">${esc(s.acordes.join(" · "))}</span></li>`).join("")}</ul>` : ""}
      ${res.tab ? `<p class="note">✓ Tab ASCII detectada: <b>${res.tab.compases.length} compases</b>, ${res.tab.notas} notas.</p>` : ""}
      ${res.simplificados.length ? `<p class="note">Acordes adaptados al diccionario: ${esc(res.simplificados.slice(0, 6).join(", "))}</p>` : ""}`;
  };

  $("#wxRaw", body).oninput = analyze;
  $("#wxTitle", body).oninput = () => { if (lastParsed) analyze(); };
  $("#wxArtist", body).oninput = () => { if (lastParsed) analyze(); };

  $("#wxPaste", body).onclick = async () => {
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) { $("#wxRaw", body).value = txt; analyze(); }
      else toast("El portapapeles está vacío");
    } catch (e) {
      toast("Pega manualmente en el cuadro con Ctrl+V");
      $("#wxRaw", body).focus();
    }
  };

  $("#wxFetch", body).onclick = async () => {
    const u = $("#wxUrl", body).value.trim();
    if (!u) { toast("Escribe una URL primero"); return; }
    if (!isDesktop()) {
      toast("En versión web, abre el enlace en tu navegador, copia el texto (Ctrl+A, Ctrl+C) y pégalo abajo.");
      return;
    }
    $("#wxPrev", body).innerHTML = `<span class="note">Leyendo URL pública…</span>`;
    try {
      const r = await fetchPublicPage(u);
      if (r.blocked) {
        $("#wxPrev", body).innerHTML = `<span class="note">Ese sitio bloquea la lectura automática (HTTP ${r.status}). Abre la página en tu navegador, selecciona el texto (Ctrl+A, Ctrl+C) y pégalo aquí abajo.</span>`;
        return;
      }
      if (!r.ok || !r.text) {
        $("#wxPrev", body).innerHTML = `<span class="note">${esc(r.error || "No pude leer esa URL. Copia y pega el texto abajo.")}</span>`;
        return;
      }
      $("#wxRaw", body).value = r.text;
      if (r.title && !$("#wxTitle", body).value.trim()) $("#wxTitle", body).value = r.title;
      analyze();
    } catch (e) {
      $("#wxPrev", body).innerHTML = `<span class="note">Error al leer la URL. Copia y pega el texto manualmente abajo.</span>`;
    }
  };

  $("#wxSave", body).onclick = () => {
    if (!lastParsed) return;
    const titulo = ($("#wxTitle", body).value.trim() || lastParsed.titulo || "Canción importada").slice(0, 60);
    const artista = ($("#wxArtist", body).value.trim() || lastParsed.artista || "").slice(0, 50);
    let firstSeqId = null;

    if (lastParsed.secciones.length) {
      data.canciones = data.canciones || [];
      let song = data.canciones.find(s => s.titulo.toLowerCase() === titulo.toLowerCase());
      if (!song) {
        song = {
          id: "w" + Date.now().toString(36),
          titulo,
          artista: artista || "Importada",
          nivel: 2,
          bpmMeta: lastParsed.bpm,
          capo: lastParsed.capo || 0,
          rasgueo: "pop",
          cat: "otras",
          estado: "practicando",
          notas: "Importada desde página / texto",
        };
        data.canciones.unshift(song);
      }
      data.secuencias = data.secuencias || [];
      const baseBpm = Math.max(50, Math.min(110, Math.round((lastParsed.bpm || 90) * .75)));
      const fullAcordes = [];
      lastParsed.secciones.forEach((sec, idx) => {
        const parsed = parseChords(sec.acordes.join(" ")).acordes;
        if (!parsed.length) return;
        const id = `w${Date.now().toString(36)}-${idx}`;
        if (!firstSeqId) firstSeqId = id;
        data.secuencias.push({
          id,
          nombre: `${titulo} · ${sec.nombre}`,
          cancion: song.id,
          acordes: parsed,
          bpm: baseBpm,
          capo: lastParsed.capo || 0,
          auto: true,
          hist: [],
          fallos: {},
        });
        parsed[0] = { ...parsed[0], sec: secLabel(sec.nombre) };
        fullAcordes.push(...parsed);
      });
      if (lastParsed.secciones.length >= 2 && fullAcordes.length >= 2) {
        const fid = `wf${Date.now().toString(36)}`;
        data.secuencias.push({
          id: fid,
          nombre: `${titulo} · canción completa`,
          cancion: song.id,
          acordes: fullAcordes,
          bpm: baseBpm,
          capo: lastParsed.capo || 0,
          auto: true,
          hist: [],
          fallos: {},
        });
        firstSeqId = firstSeqId || fid;
      }
      if (firstSeqId) data.ajustes.secId = firstSeqId;
    }

    let savedTab = false;
    if (lastParsed.tab && $("#wxKeepTab", body).checked) {
      const tb = Object.assign({}, lastParsed.tab, {
        id: "t" + Date.now().toString(36),
        titulo,
        artista,
        creado: Date.now(),
      });
      attachTextTabBacking(tb);
      tabs.unshift(tb);
      if (saveTabs()) {
        data.ajustes.tabId = tb.id;
        savedTab = true;
      } else {
        tabs.shift();
      }
    }

    save();
    closeSheet();
    if (firstSeqId) {
      render();
      toast(`Guardada "${titulo}" (${lastParsed.secciones.length} ${lastParsed.secciones.length === 1 ? "sección" : "secciones"})${savedTab ? " + Tab con banda" : ""}`);
    } else if (savedTab) {
      window.dispatchEvent(new CustomEvent("riff:go", { detail: { view: "practicar", opts: { tab: "tabs", tabId: data.ajustes.tabId } } }));
      toast(`Tab guardada: "${titulo}"`);
    }
  };
}

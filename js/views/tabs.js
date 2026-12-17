// Tabs y riffs: importa tabs de Guitar Pro / MusicXML o pega tabs de texto, y apréndelas nota por nota.
// En modo Aprender la app muestra una nota (o acorde) a la vez y espera a escucharla por el micrófono antes de
// pasar a la siguiente. "Escuchar" toca la sección con guitarra sintetizada a la velocidad que elijas.
// Las tabs importadas se guardan solo en este dispositivo.
import { data, save, tabs, saveTabs, toast, esc, practiceStart, practiceEnd, $ } from "../store.js";
import * as A from "../audio.js";
import { parseTextTab, stdTuning } from "../tabs/texto.js";
import { builtinTabs, builtinRiffs, builtinExercises, TAB_STYLES } from "../tabs/biblioteca.js";
import { buildTabBacking, attachTextTabBacking } from "../tabs/banda.js";
import { extractFromWebText } from "../tabs/extractor.js";
import { isDesktop, listLocalTabs, fetchLocalTabBytes, saveLocalTab } from "../desktop.js";
import { loadAlphaTab, readScore, listTracks, guessTrack, trackToTab, tuningLabel, tracksForBacking, fixTabTexts, fixText } from "../tabs/gp.js";
import { TabStaff, fretMini, fretFullNeck, noteName, pcName, stringName, renderFullTab, computeGuides } from "../ui/tabstaff.js";
import { openComposer } from "../ui/composer.js";
import { findShapes, shapeHint } from "../tabs/formas.js";
import { savePistas, loadPista, deletePistas } from "../tabs/pistas.js";
import { Feedback, swapText } from "../ui/highway.js";
import { openMicSettings, sheet, close as closeSheet, warnGuideEcho } from "../ui/calib.js";

const allTabs = () => [...tabs, ...builtinTabs()];
const curTab = () => allTabs().find(t => t.id === data.ajustes.tabId) || allTabs()[0];
const tabTone = t => data.ajustes.tabTone || t.tone || "acustica";
// Progreso por pista: la pista con la que importaste usa el id de la tab; las demás, "id#pista"
const progKey = t => t.pistaIdx != null && t.pistaIdx !== t.pistaOrig ? `${t.id}#${t.pistaIdx}` : t.id;
const prog = t => { data.tabsProg = data.tabsProg || {}; const k = progKey(t); return (data.tabsProg[k] = data.tabsProg[k] || {}); };
const progBase = t => { data.tabsProg = data.tabsProg || {}; return (data.tabsProg[t.id] = data.tabsProg[t.id] || {}); };
const isStd = t => stdTuning(t.cuerdas).every((m, k) => m === t.afin[k]);
const velOf = t => { const p = prog(t), k = range(t).key; return p.vel?.[k] ?? .6; };
function setVel(t, v) { const p = prog(t); p.vel = p.vel || {}; p.vel[range(t).key] = Math.round(Math.max(.3, Math.min(1.2, v)) * 100) / 100; save(); }
const shapeCache = new Map();
function shapesOf(t) {
  const k = t.id + ":" + (t.pistaIdx ?? "") + ":" + t.ev.length;
  if (!shapeCache.has(k)) { let f = []; try { f = findShapes(t); } catch (e) {} shapeCache.set(k, f); }
  return shapeCache.get(k);
}
const shapeAt = (t, i) => shapesOf(t).find(x => i >= x.i && i <= x.j);
// Movimiento de la tab al escuchar y con tempo: "nota" (salta de nota en nota) o "continuo" (se desliza parejo)
const smoothMove = () => data.ajustes.tabMov === "continuo";
const modeOf = t => prog(t).modo === "tempo" ? "tempo" : "aprender";
const median = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };

/* ---------- Secciones y rango ---------- */
function sections(t) {
  const out = []; const N = t.compases.length;
  t.compases.forEach((c, k) => { if (c.sec) out.push({ a: k, name: c.sec }); });
  out.forEach((s, k) => s.b = (out[k + 1]?.a ?? N) - 1);
  return out.filter(s => t.ev.some(e => e.c >= s.a && e.c <= s.b));
}
function range(t) {
  const p = prog(t), N = t.compases.length;
  let a = p.sel?.a ?? 0, b = p.sel?.b ?? N - 1;
  a = Math.max(0, Math.min(N - 1, a)); b = Math.max(a, Math.min(N - 1, b));
  let from = t.ev.findIndex(e => e.c >= a), to = -1;
  for (let i = t.ev.length - 1; i >= 0; i--) if (t.ev[i].c <= b) { to = i; break; }
  if (from < 0 || to < from) { from = 0; to = t.ev.length - 1; a = 0; b = N - 1; }
  return { a, b, from, to, key: `b${a}-${b}` };
}

/* ---------- Montaje ---------- */
let el, staff, fb;
export function mountTabs(container) {
  el = container;
  // corrige textos mal leídos (acentos) de tabs importadas antes
  if (tabs.map(fixTabTexts).some(Boolean)) saveTabs();
  el.innerHTML = `
  <div class="cols" style="--cols:minmax(0,1.5fr) minmax(0,1fr)">
  <div class="col">
  <div class="panel deck-panel screen">
   <div class="deck">
    <div class="deck-top">
      <select id="tbPick" aria-label="Elegir tab"></select>
      <button class="btn small" id="tbBrowse" title="Buscar tab o riff por banda, estilo y dificultad"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>Canciones</button>
      <button class="btn small" id="tbCompBtn" title="Crear tu propia tab o riff visualmente y practicarlo">✍️ Crear Tab</button>
      <select id="tbSec" aria-label="Sección" style="flex:0 1 210px"></select>
      <button class="btn small" id="tbGoSeq" hidden title="Practicar los acordes de esta canción en Secuencias">Acordes ↗</button>
      <span id="tbBars" class="row" style="gap:6px" hidden><input type="number" id="tbA" min="1" aria-label="Desde el compás" style="width:70px"><span class="note">a</span><input type="number" id="tbB" min="1" aria-label="Hasta el compás" style="width:70px"></span>
    </div>
    <div id="tbStaffBox"><div class="tbtools">
      <button class="icon-btn tbtool" id="tbHome" aria-label="Volver al inicio de la sección" title="Volver al inicio de la sección"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 5v14M19 5l-9 7 9 7z"/></svg></button>
      <button class="icon-btn tbtool" id="tbNeckToggle" aria-label="Mostrar u ocultar mástil completo en vivo" title="Mástil en vivo (15 trastes)"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M7 6v12M12 6v12M17 6v12"/></svg></button>
      <button class="icon-btn tbtool" id="tbFull" aria-label="Ver la tab completa" title="Ver la tab completa"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 10h16M4 14h16M4 18h10"/></svg></button>
      </div></div>
    <div id="tbFullNeck" class="fullneck-wrap" hidden></div>
    <div class="stage dstage tbstage" id="tbStage" aria-live="polite">
      <div class="meta">
        <span class="lab" id="tbLab">Listo</span>
        <div class="now"><button class="tbnote" id="tbNow" title="Escuchar esta nota"></button><span class="tbwhere" id="tbWhere"></span></div>
        <div class="lmeter" id="tbMatch"><span>Escucho</span><div class="bar"><div id="tbMatchBar"></div></div><b id="tbHeard">–</b></div>
        <span class="sub" id="tbSub"></span>
      </div>
      <div class="tbfret" id="tbFret"></div>
    </div>
    <div class="lprog" id="tbProg"></div>
    <div class="deck-ctl">
      <div class="seg" role="radiogroup" id="tbModeSeg" aria-label="Modo de práctica" style="flex:0 0 auto">
        <button role="radio" data-tbm="aprender">Aprender</button><button role="radio" data-tbm="tempo">Con tempo</button>
      </div>
      <span class="tbvel" title="Velocidad respecto al tempo original"><button class="icon-btn" id="tbVm" aria-label="Más lento">−</button><b><span id="tbVel">60%</span><small id="tbTempo"></small></b><button class="icon-btn" id="tbVp" aria-label="Más rápido">+</button></span>
      <label class="chip-toggle" id="tbMicRow" title="Avanza solo cuando el micrófono escucha la nota"><input type="checkbox" id="tbMic"> Micrófono</label>
      <label class="chip-toggle" title="Al terminar la sección, vuelve a empezar"><input type="checkbox" id="tbLoop"> Repetir</label>
      <label class="chip-toggle tb-tempo" title="La app toca la tab contigo (mejor con audífonos)"><input type="checkbox" id="tbGuide"> Sonido guía</label>
      <button class="btn small tb-learn" id="tbListen">Escuchar</button>
      <button class="btn small" id="tbMix" hidden>Pistas</button>
      <button class="btn small tb-tempo" id="tbRamp" title="Subir la velocidad automáticamente cada ciertas vueltas">Rampa</button>
      <button class="icon-btn" id="tbCal" aria-label="Ajustes: afinación, clic, velocidad y micrófono" title="Ajustes: afinación, clic, velocidad y micrófono"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/></svg></button>
      <button class="btn small" id="tbSkip" hidden>Saltar nota</button>
      <button class="btn primary" id="tbStart" data-primary>Empezar</button>
    </div>
   </div>
  </div>
  </div>
  <div class="col">
  <div class="panel" id="tbLib"></div>
  <div class="panel" id="tbImport"></div>
  </div>
  </div>`;
  staff = new TabStaff($("#tbStaffBox", el), { onPick: i => jumpTo(i) });
  fb = new Feedback($("#tbStage", el));
  $("#tbPick", el).onchange = e => { stopAll(); data.ajustes.tabId = e.target.value; save(); render(); };
  $("#tbBrowse", el).onclick = () => { if (!L.run && !T.run) openTabBrowser(); };
  $("#tbCompBtn", el).onclick = () => { if (!L.run && !T.run) openComposer(); };
  $("#tbNeckToggle", el).onclick = () => {
    data.ajustes.tabFullNeck = !data.ajustes.tabFullNeck;
    save();
    $("#tbNeckToggle", el).classList.toggle("on", !!data.ajustes.tabFullNeck);
    $("#tbFullNeck", el).hidden = !data.ajustes.tabFullNeck;
    show();
  };
  $("#tbFullNeck", el).onclick = e => {
    const g = e.target.closest(".fb-note[data-midi]"); if (!g) return;
    A.pluck(+g.dataset.midi, 0, .38, 1.1, { tone: tabTone(curTab()) });
  };
  $("#tbGoSeq", el).onclick = () => {
    if (L.run || T.run) return;
    stopAll();
    const seq = seqForTab(curTab());
    if (seq) window.dispatchEvent(new CustomEvent("riff:go", { detail: { view: "practicar", opts: { tab: "secuencia", seq: seq.id } } }));
  };
  $("#tbSec", el).onchange = e => {
    stopAll(); const t = curTab(), p = prog(t), v = e.target.value;
    if (v === "all") p.sel = null;
    else if (v === "custom") { const r = range(t); p.sel = { a: r.a, b: r.b, custom: true }; }
    else { const [a, b] = v.split("-").map(Number); p.sel = { a, b }; }
    p.pos = null; save(); render();
  };
  const onBars = () => { stopAll(); const t = curTab(), p = prog(t), N = t.compases.length; const a = Math.max(1, Math.min(N, +$("#tbA", el).value || 1)), b = Math.max(a, Math.min(N, +$("#tbB", el).value || a)); p.sel = { a: a - 1, b: b - 1, custom: true }; p.pos = null; save(); render(); };
  $("#tbA", el).onchange = onBars; $("#tbB", el).onchange = onBars;
  $("#tbMic", el).onchange = e => { data.ajustes.tabMic = e.target.checked; save(); };
  $("#tbLoop", el).onchange = e => { data.ajustes.tabLoop = e.target.checked; save(); };
  const step = d => { if (T.run) return; const t = curTab(); setVel(t, velOf(t) + d); paintVel(); if (PL.run) { stopListen(); listen(); } };
  $("#tbVm", el).onclick = () => step(-.05); $("#tbVp", el).onclick = () => step(.05);
  el.querySelectorAll("[data-tbm]").forEach(b => b.onclick = () => { if (L.run || T.run) return; if (PL.run) stopListen(); prog(curTab()).modo = b.dataset.tbm; save(); applyMode(); });
  $("#tbGuide", el).onchange = e => { data.ajustes.tabGuide = e.target.checked; save(); };
  $("#tbListen", el).onclick = () => PL.run ? stopListen() : listen();
  $("#tbStart", el).onclick = () => L.run ? learnStop() : T.run ? tempoStopManual() : modeOf(curTab()) === "tempo" ? tempoStart() : learnStart();
  $("#tbSkip", el).onclick = () => { if (L.run) advance(!L.mic); };
  $("#tbNow", el).onclick = () => { const t = curTab(), i = cursor(); if (t && !T.run) playEvent(t, t.ev[i], A.ctx() && A.now() + .02, t.ev[i + 1]); };
  $("#tbCal", el).onclick = openSettings;
  $("#tbHome", el).onclick = goStart;
  $("#tbFull", el).onclick = openFull;
  $("#tbMix", el).onclick = openMixer;
  $("#tbRamp", el).onclick = () => { if (!T.run) openRampSheet(); };
  document.addEventListener("keydown", e => {
    if (el.offsetParent === null || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest && e.target.closest("input,select,textarea,[contenteditable]")) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { if (el.contains(e.target) || T.run) return; jumpTo(cursor() + (e.key === "ArrowRight" ? 1 : -1)); e.preventDefault(); }
  });
  window.addEventListener("riff:stop-audio", () => { if (PL.run) stopListen(); });
  window.addEventListener("riff:stop-tabs", () => stopAll());
  window.addEventListener("riff:desktop-state", () => paintDesktopBox());
  renderImport();
  render();
  if (isDesktop()) syncLocalTabs({ silent: true });
}
export function showTab(id, opts = {}) {
  if (!allTabs().some(t => t.id === id)) return;
  stopAll(); data.ajustes.tabId = id;
  const t = curTab();
  const apply = () => {
    const p = prog(t);
    if (opts.tabSel) { p.sel = { a: opts.tabSel.a, b: opts.tabSel.b, custom: true }; p.pos = null; }
    if (opts.tabMode) p.modo = opts.tabMode;
    save(); render();
  };
  if (opts.tabPista != null && t.pistas && t.pistaIdx !== opts.tabPista) switchTrack(t, opts.tabPista).then(apply); else apply();
}
export function stopTabs() { stopAll(); }
// Vista previa desde la lista: abre la tab (si hace falta) y la toca completa; otro toque la detiene
function previewTab(id) {
  if (PL.run && PL.preview && data.ajustes.tabId === id) { stopListen(); return; }
  if (data.ajustes.tabId !== id) showTab(id); else stopAll();
  listen(true);
}
function paintPreview() {
  document.querySelectorAll("[data-prev]").forEach(b => {
    const on = PL.run && PL.preview && b.dataset.prev === data.ajustes.tabId;
    b.textContent = on ? "■" : "▶"; b.classList.toggle("on", on);
    const nm = b.closest("li, .brw-row")?.querySelector("b")?.textContent || "";
    b.setAttribute("aria-label", (on ? "Detener la vista previa de " : "Vista previa de ") + nm);
  });
}
function seqForTab(t) {
  if (!t) return null;
  const q = (t.cancion || t.titulo || "").trim().toLowerCase();
  if (!q) return null;
  const song = (data.canciones || []).find(s => (s.titulo || "").trim().toLowerCase() === q);
  if (!song) return null;
  const seqs = (data.secuencias || []).filter(x => x.cancion === song.id);
  return seqs[0] || null;
}
function stopAll() { if (L.run) learnStop(); if (T.run) tempoStop(); if (PL.run) stopListen(); }

/* ---------- Pintar ---------- */
function render() {
  const t = curTab();
  const pick = $("#tbPick", el);
  const mine = tabs.map(x => `<option value="${esc(x.id)}">${esc(x.titulo)}${x.pista && x.fuente === "gp" ? " · " + esc(x.pista) : ""}</option>`).join("");
  const rfGroups = Object.entries(TAB_STYLES).filter(([k]) => k !== "todas").map(([k, label]) => {
    const list = builtinRiffs().filter(x => (x.tipo || "rock") === k);
    return list.length ? `<optgroup label="${esc(label)}">${list.map(x => `<option value="${esc(x.id)}">${esc(x.titulo)} · ${esc(x.artista)}</option>`).join("")}</optgroup>` : "";
  }).join("");
  const ej = builtinExercises().map(x => `<option value="${esc(x.id)}">${esc(x.titulo)}</option>`).join("");
  pick.innerHTML = (mine ? `<optgroup label="Tus tabs">${mine}</optgroup>` : "") + rfGroups + `<optgroup label="Ejercicios">${ej}</optgroup>`;
  pick.value = t.id;
  $("#tbGoSeq", el).hidden = !seqForTab(t);
  $("#tbMic", el).checked = data.ajustes.tabMic !== false;
  $("#tbLoop", el).checked = !!data.ajustes.tabLoop;
  $("#tbGuide", el).checked = !!data.ajustes.tabGuide;
  const r = range(t), secs = sections(t), p = prog(t);
  const sel = $("#tbSec", el), N = t.compases.length;
  sel.innerHTML = `<option value="all">Toda (${N} ${N === 1 ? "compás" : "compases"})</option>` +
    secs.map(s => `<option value="${s.a}-${s.b}">${esc(s.name)} · ${s.a === s.b ? "compás " + (s.a + 1) : "compases " + (s.a + 1) + "–" + (s.b + 1)}</option>`).join("") +
    `<option value="custom">Elegir compases…</option>`;
  sel.value = !p.sel ? "all" : p.sel.custom ? "custom" : `${p.sel.a}-${p.sel.b}`;
  if (!sel.value) sel.value = "custom";
  $("#tbBars", el).hidden = sel.value !== "custom";
  $("#tbA", el).value = r.a + 1; $("#tbB", el).value = r.b + 1; $("#tbA", el).max = $("#tbB", el).max = N;
  staff.set(t, r.from, r.to); staff.setLabels(viewTuning(t)); staff.setShapes(shapesOf(t)); staff.setGuides(data.ajustes.tabGuides !== false);
  let pos = p.pos != null && p.pos >= r.from && p.pos <= r.to ? p.pos : r.from;
  L.view = pos; staff.setCursor(pos, true);
  show(); applyMode(); renderLib(); paintMix(); paintRampBtn();
}
function rampCfg() {
  return Object.assign({ on: false, start: .5, target: 1, step: .05, passes: 2 }, data.ajustes.tabRamp || {});
}
function paintRampBtn() {
  const b = $("#tbRamp", el); if (!b) return;
  const rc = rampCfg(), t = curTab();
  b.classList.toggle("on", !!rc.on);
  b.textContent = rc.on && t ? `Rampa ${Math.round(velOf(t) * 100)}→${Math.round(rc.target * 100)}%` : "Rampa";
}
function openRampSheet() {
  const t = curTab(), rc = rampCfg();
  const curV = Math.round(velOf(t) * 100) / 100;
  const startVal = rc.on ? rc.start : Math.min(.95, Math.max(.3, curV));
  const { body } = sheet("Entrenador de velocidad (Rampa)", () => paintRampBtn());
  const pctOpts = (min, max, sel) => {
    const xs = [];
    for (let v = min; v <= max + 1; v += 5) xs.push(`<option value="${(v / 100).toFixed(2)}" ${Math.round(sel * 100) === v ? "selected" : ""}>${v}%</option>`);
    return xs.join("");
  };
  body.innerHTML = `<p class="sheet-lead">Sube la velocidad de forma automática cada cierto número de vueltas. Ideal para dominar riffs difíciles de lento a original.</p>
    <div class="ms-block"><label class="switch"><input type="checkbox" id="rmOn" ${rc.on ? "checked" : ""}> Activar rampa automática</label></div>
    <div class="grid2">
      <label class="field">Velocidad inicial<select id="rmStart">${pctOpts(30, 95, startVal)}</select></label>
      <label class="field">Velocidad meta<select id="rmTarget">${pctOpts(60, 120, rc.target)}</select></label>
      <label class="field">Subir por paso<select id="rmStep"><option value="0.05" ${rc.step <= .06 ? "selected" : ""}>+5%</option><option value="0.10" ${rc.step > .06 ? "selected" : ""}>+10%</option></select></label>
      <label class="field">Vueltas por velocidad<select id="rmPasses"><option value="1" ${rc.passes === 1 ? "selected" : ""}>1 vuelta</option><option value="2" ${rc.passes === 2 ? "selected" : ""}>2 vueltas</option><option value="3" ${rc.passes === 3 ? "selected" : ""}>3 vueltas</option></select></label>
    </div>
    <p class="note">Funciona con o sin micrófono. Si usas micrófono, solo sube de nivel cuando logras al menos 75% de precisión.</p>
    <div class="row between sheet-foot"><button class="btn" id="rmSave">Guardar</button><button class="btn primary" id="rmGo">Empezar rampa ahora</button></div>`;
  const readForm = forceOn => {
    const start = +$("#rmStart", body).value, target = Math.max(start + .05, +$("#rmTarget", body).value);
    return { on: forceOn != null ? forceOn : $("#rmOn", body).checked, start, target: Math.min(1.2, Math.round(target * 100) / 100), step: +$("#rmStep", body).value, passes: +$("#rmPasses", body).value };
  };
  $("#rmSave", body).onclick = () => { data.ajustes.tabRamp = readForm(); save(); paintRampBtn(); closeSheet(); toast(data.ajustes.tabRamp.on ? "Rampa automática activada" : "Rampa desactivada"); };
  $("#rmGo", body).onclick = () => {
    const cfg = readForm(true);
    data.ajustes.tabRamp = cfg; data.ajustes.tabLoop = true; $("#tbLoop", el).checked = true;
    setVel(t, cfg.start); save(); paintVel(); paintRampBtn(); closeSheet(); tempoStart();
  };
}
function paintVel() {
  const t = curTab(), v = velOf(t), base = t.tempo || 80;
  $("#tbVel", el).textContent = Math.round(v * 100) + "%";
  $("#tbTempo", el).textContent = `${t.tempo ? "" : "≈"}${Math.round(base * v)} BPM`;
  $("#tbVel", el).closest(".tbvel").title = t.tempo ? `Velocidad: ${Math.round(base * v)} de ${t.tempo} BPM originales` : "Velocidad (la tab de texto no trae tempo; es aproximado)";
  paintRampBtn();
}
function applyMode() {
  const t = curTab(), m = modeOf(t);
  el.querySelectorAll("[data-tbm]").forEach(b => b.setAttribute("aria-checked", b.dataset.tbm === m));
  el.querySelectorAll(".tb-tempo").forEach(x => x.hidden = m !== "tempo");
  el.querySelectorAll(".tb-learn").forEach(x => x.hidden = m !== "aprender");
  $("#tbMicRow", el).title = m === "tempo" ? "Califica cada nota: a tiempo, tarde o temprano, equivocada o sin tocar" : "Avanza solo cuando el micrófono escucha la nota";
  $("#tbStart", el).textContent = "Empezar";
  paintVel(); renderProgIdle();
}
const cursor = () => L.run ? L.idx : (L.view ?? 0);
function jumpTo(i) {
  const t = curTab(), r = range(t); i = Math.max(r.from, Math.min(r.to, i));
  if (L.run) { L.idx = i; L.tPrompt = performance.now(); L.tcAudio = A.now(); L.good = 0; L.goodSince = 0; L.first = true; }
  else { L.view = i; prog(t).pos = i; }
  staff.setCursor(i); show();
}
// Nota MIDI que debe sonar con la afinación de tu guitarra
function target(t, n) {
  if (prog(t).afin === "std" && !isStd(t)) return n[2] - t.afin[n[0]] + stdTuning(t.cuerdas)[n[0]];
  return n[2];
}
const viewTuning = t => prog(t).afin === "std" && !isStd(t) ? stdTuning(t.cuerdas) : t.afin;
function stringLabel(t, s) { return `cuerda ${s + 1} · ${stringName(viewTuning(t), s)}`; }
function tuningName(t) {
  const std = stdTuning(t.cuerdas), d = t.afin.map((m, k) => m - std[k]);
  if (d.every(x => x === -1)) return { short: "½ tono abajo", long: "Mi bemol (medio tono abajo)" };
  if (d.every(x => x === -2)) return { short: "un tono abajo", long: "Re (un tono abajo)" };
  if (d.slice(0, -1).every(x => x === 0) && d[d.length - 1] === -2) return { short: "Drop D", long: "Drop D (6ª cuerda en Re)" };
  if (d.slice(0, -1).every(x => x === -1) && d[d.length - 1] === -3) return { short: "Drop C#", long: "Drop C# (medio tono abajo y 6ª en Do#)" };
  return { short: tuningLabel(t.afin), long: tuningLabel(t.afin) };
}
function show() {
  const t = curTab(), i = cursor(), e = t.ev[i], nx = t.ev[i + 1], r = PL.run && PL.preview ? PL.r : range(t);
  if (!e) return;
  const playable = e.n.filter(n => !n[3].includes("x"));
  const now = $("#tbNow", el), where = $("#tbWhere", el);
  if (e.n.length === 1) {
    const n = e.n[0];
    swapText(now, n[3].includes("x") ? "×" : String(n[1]));
    where.innerHTML = `<b>${esc(stringLabel(t, n[0]))}</b><span>${n[3].includes("x") ? "Nota apagada: rasguea con la mano encima de las cuerdas" : "Suena " + esc(noteName(target(t, n)))}${techText(n[3])}</span>`;
  } else {
    swapText(now, playable.length ? `${e.n.length} notas` : "×");
    where.innerHTML = `<b>${e.n.map(n => `<span class="tbchip">${stringName(viewTuning(t), n[0])}<i>${n[3].includes("x") ? "×" : n[1]}</i></span>`).join("")}</b><span>Toca las ${e.n.length} cuerdas juntas${techText(e.n.map(n => n[3]).join(""))}</span>`;
  }
  now.classList.toggle("multi", e.n.length > 1);
  const sh = shapeAt(t, i);
  if (sh) where.insertAdjacentHTML("beforeend", `<span class="tbshape" title="Pon la mano en esta forma de acorde y toca las notas sin moverla">Mano en <b>${esc(shapeHint(sh.shape))}</b></span>`);
  if (data.ajustes.tabGuides !== false) {
    const gd = computeGuides(t)[i];
    if (gd) {
      const fins = gd.fingers.filter(Boolean);
      const finTxt = fins.length === 1 ? `dedo ${fins[0]}` : fins.length > 1 ? `dedos ${fins.join("-")}` : "";
      const txt = [gd.pick ? `púa ${gd.pick}` : "", finTxt].filter(Boolean).join(" · ");
      if (txt) where.insertAdjacentHTML("beforeend", `<span class="tbshape tbguides" title="Sugerencia de púa y digitación">${esc(txt)}</span>`);
    }
  }
  $("#tbFret", el).innerHTML = fretMini(t, e.n, nx && i < r.to ? nx.n : [], sh ? sh.shape : null);
  const fnBox = $("#tbFullNeck", el);
  if (fnBox) {
    const on = !!data.ajustes.tabFullNeck;
    fnBox.hidden = !on;
    $("#tbNeckToggle", el)?.classList.toggle("on", on);
    if (on) {
      const gd = data.ajustes.tabGuides !== false ? computeGuides(t)[i] : null;
      fnBox.innerHTML = fretFullNeck(t, e.n, nx && i < r.to ? nx.n : [], gd?.fingers || null);
    }
  }
  $("#tbSub", el).textContent = `Compás ${e.c + 1} · nota ${i - r.from + 1} de ${r.to - r.from + 1}${t.capo ? ` · cejilla ${t.capo}º` : ""}${isStd(t) ? "" : prog(t).afin === "std" ? " · tu guitarra en estándar" : " · afina " + tuningName(t).short}`;
}
function techText(fl) {
  const out = [];
  if (fl.includes("H")) out.push("ligada (sin atacar)"); else if (fl.includes("h")) out.push("luego hammer-on o pull-off");
  if (fl.includes("/")) out.push("luego desliza"); if (fl.includes("S")) out.push("llega deslizando");
  if (fl.includes("b")) out.push("con bend"); if (fl.includes("m")) out.push("palm mute"); if (fl.includes("~")) out.push("vibrato"); if (fl.includes("*")) out.push("armónico");
  return out.length ? " · " + out.join(", ") : "";
}
function renderProgIdle() {
  const t = curTab(), r = range(t), rec = prog(t)[r.key];
  const box = $("#tbProg", el);
  if (modeOf(t) === "tempo") {
    const tr = prog(t).tempo?.[r.key];
    box.innerHTML = tr ? `<span>Mejor vuelta en esta sección: <b>${Math.round(tr.pct * 100)}%</b> de notas bien a ${Math.round(tr.vel * 100)}% de velocidad · ${tr.pasadas} ${tr.pasadas === 1 ? "vuelta" : "vueltas"}</span>`
      : `<span class="note tbhint">Cuenta un compás de entrada y la tab avanza al tempo. Empieza lento: la velocidad sube sola cuando tocas bien.</span>`;
    return;
  }
  box.innerHTML = rec ? `<span>Tu mejor paso en esta sección: <b>${rec.med.toFixed(1)} s por nota</b> · ${rec.pasadas} ${rec.pasadas === 1 ? "vez completa" : "veces completa"}</span>`
    : `<span class="note tbhint">La app avanza al escuchar cada nota. Muévete con ← → o con clic en la tab.</span>`;
}

/* ---------- Biblioteca ---------- */
let libSearch = "", libDif = "todas", libStyle = "todas";
function renderLib() {
  const box = $("#tbLib", el), t = curTab(), allRiffs = builtinRiffs();
  const row = x => {
    const notas = x.notas ?? x.ev.reduce((a, e) => a + e.n.length, 0);
    const dif = x.nivel ? (x.nivel <= 2 ? "Fácil" : x.nivel === 3 ? "Media" : "Avanzada") : null;
    return `<li class="${x.id === t.id ? "on" : ""}"><button class="tbitem" data-open="${esc(x.id)}"><b>${esc(x.titulo)}</b><small>${esc([x.artista, x.fuente === "gp" ? x.pista : null, dif, `${x.compases.length} compases`, `${notas} notas`].filter(Boolean).join(" · "))}</small></button><button class="icon-btn tbprev" data-prev="${esc(x.id)}" aria-label="Vista previa de ${esc(x.titulo)}" title="Vista previa: escúchala completa a velocidad original">▶</button>${x.ejercicio || x.integrada ? "" : `<button class="icon-btn" data-del="${esc(x.id)}" aria-label="Borrar ${esc(x.titulo)}" title="Borrar">✕</button>`}</li>`;
  };
  const filteredRiffs = () => {
    const q = libSearch.trim().toLowerCase();
    return allRiffs.filter(x => {
      if (libStyle !== "todas" && (x.tipo || "rock") !== libStyle) return false;
      if (libDif === "facil" && (x.nivel || 2) > 2) return false;
      if (libDif === "media" && (x.nivel || 2) !== 3) return false;
      if (libDif === "avanzada" && (x.nivel || 2) < 4) return false;
      return !q || `${x.titulo} ${x.artista}`.toLowerCase().includes(q);
    });
  };
  const countOf = k => k === "todas" ? allRiffs.length : allRiffs.filter(x => (x.tipo || "rock") === k).length;
  const curList = filteredRiffs();
  box.innerHTML = `<h3>Tus tabs</h3>
    ${tabs.length ? `<ul class="tblist">${tabs.map(row).join("")}</ul>` : `<p class="note">Todavía no importas ninguna. Practica con los riffs de canciones o los ejercicios de abajo.</p>`}
    <div class="row between" style="margin-top:8px"><div class="label" id="tbRiffCount">Riffs y canciones (${curList.length === allRiffs.length ? allRiffs.length : `${curList.length} de ${allRiffs.length}`})</div></div>
    <div class="tbsearch">
      <input type="search" id="tbSearch" placeholder="Buscar riff o artista…" value="${esc(libSearch)}" aria-label="Buscar riff o artista">
      <select id="tbStyle" aria-label="Estilo de tab">${Object.entries(TAB_STYLES).map(([k, label]) => `<option value="${k}" ${libStyle === k ? "selected" : ""}>${esc(label)} (${countOf(k)})</option>`).join("")}</select>
      <div class="seg" role="radiogroup" aria-label="Dificultad de riffs" id="tbDif">
        ${[["todas", "Todas"], ["facil", "Fácil"], ["media", "Media"], ["avanzada", "Avanz."]].map(([k, l]) => `<button role="radio" data-dif="${k}" aria-checked="${libDif === k}">${l}</button>`).join("")}
      </div>
    </div>
    <ul class="tblist" id="tbRiffsList">${curList.map(row).join("") || `<li class="note" style="padding:8px">Sin coincidencias.</li>`}</ul>
    <details style="margin-top:8px" ${t.ejercicio ? "open" : ""}>
      <summary class="label" style="cursor:pointer">Ejercicios (${builtinExercises().length})</summary>
      <ul class="tblist" style="margin-top:6px">${builtinExercises().map(row).join("")}</ul>
    </details>`;
  const bindRows = scope => {
    scope.querySelectorAll("[data-open]").forEach(b => b.onclick = () => showTab(b.dataset.open));
    scope.querySelectorAll("[data-prev]").forEach(b => b.onclick = () => previewTab(b.dataset.prev));
    paintPreview();
  };
  const updateList = () => {
    const res = filteredRiffs();
    $("#tbRiffCount", box).textContent = `Riffs y canciones (${res.length === allRiffs.length ? allRiffs.length : `${res.length} de ${allRiffs.length}`})`;
    const ul = $("#tbRiffsList", box);
    ul.innerHTML = res.map(row).join("") || `<li class="note" style="padding:8px">Sin coincidencias.</li>`;
    bindRows(ul);
  };
  bindRows(box);
  $("#tbSearch", box).oninput = e => { libSearch = e.target.value; updateList(); };
  $("#tbStyle", box).onchange = e => { libStyle = e.target.value; updateList(); };
  box.querySelectorAll("[data-dif]").forEach(b => b.onclick = () => {
    libDif = b.dataset.dif;
    box.querySelectorAll("[data-dif]").forEach(x => x.setAttribute("aria-checked", x === b));
    updateList();
  });
  box.querySelectorAll("[data-del]").forEach(b => b.onclick = () => {
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "¿Borrar?"; b.classList.add("danger"); setTimeout(() => { if (b.isConnected) { b.dataset.sure = ""; b.textContent = "✕"; b.classList.remove("danger"); } }, 3000); return; }
    stopAll();
    const k = tabs.findIndex(x => x.id === b.dataset.del), gone = k >= 0 ? tabs[k] : null; if (k >= 0) tabs.splice(k, 1);
    if (gone?.pistas) deletePistas(gone.id, gone.pistas.map(x => x.i)).catch(() => {});
    saveTabs(); if (data.tabsProg) for (const key of Object.keys(data.tabsProg)) if (key === b.dataset.del || key.startsWith(b.dataset.del + "#")) delete data.tabsProg[key];
    if (data.ajustes.tabId === b.dataset.del) data.ajustes.tabId = null;
    save(); render(); toast("Tab borrada");
  });
}

function paintDesktopBox() {
  const box = $("#tbDesktopBox", el); if (!box) return;
  box.hidden = !isDesktop();
}
async function syncLocalTabs({ silent = false } = {}) {
  if (!isDesktop()) return;
  const st = $("#tbLocalMsg", el);
  if (st) st.textContent = "Revisando carpeta mis-tabs/…";
  try {
    const files = await listLocalTabs();
    const existing = new Set(tabs.map(t => t.archivo).filter(Boolean));
    const pending = files.filter(f => !existing.has(f.name));
    if (!pending.length) {
      if (st) st.textContent = files.length ? `${files.length} archivo(s) en mis-tabs/ ya sincronizados.` : "Carpeta mis-tabs/ lista. Suelta archivos .gp, .musicxml o .txt ahí.";
      if (!silent) toast(files.length ? "Todas las tabs de mis-tabs/ ya están cargadas" : "La carpeta mis-tabs/ está vacía");
      return;
    }
    let loaded = 0;
    for (const f of pending) {
      const bytes = await fetchLocalTabBytes(f.name);
      if (!bytes) continue;
      if (/\.(txt|tab)$/i.test(f.name)) {
        const text = new TextDecoder("utf-8").decode(bytes);
        const wx = extractFromWebText(text, { fallbackTitle: f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ") });
        const tabObj = wx.tab || parseTextTab(text, { titulo: f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ") }).tab;
        if (tabObj) {
          tabObj.archivo = f.name;
          attachTextTabBacking(tabObj);
          if (addTab(tabObj)) loaded++;
        }
      } else {
        const at = await loadAlphaTab().catch(() => null);
        if (!at) continue;
        const score = await readScore(bytes, at).catch(() => null);
        if (!score) continue;
        const tracks = listTracks(score);
        if (!tracks.length) continue;
        const best = guessTrack(tracks);
        if (best) { finishImport(score, best.i, f.name); loaded++; }
      }
    }
    if (st) st.textContent = loaded ? `Cargadas ${loaded} tab(s) nueva(s) de mis-tabs/.` : "Carpeta mis-tabs/ sincronizada.";
    if (loaded) toast(`${loaded} tab(s) cargadas desde mis-tabs/`);
  } catch (e) {
    if (st) st.textContent = "No pude leer mis-tabs/.";
  }
}

/* ---------- Importar ---------- */
function renderImport() {
  const box = $("#tbImport", el);
  box.innerHTML = `<h3>Importar una tab</h3>
    <div id="tbDesktopBox" class="tbdesktop" ${isDesktop() ? "" : "hidden"}>
      <div class="row between" style="gap:8px;align-items:center">
        <div><b>App local · carpeta mis-tabs/</b><div class="note" id="tbLocalMsg">Suelta archivos .gp, .musicxml o .txt en mis-tabs/</div></div>
        <button class="btn small primary" id="tbSyncLocal">Sincronizar</button>
      </div>
    </div>
    <div class="tbdrop" id="tbDrop">
      <label class="btn primary" for="tbFile">Abrir archivo Guitar Pro o MusicXML</label>
      <input type="file" id="tbFile" accept=".gp,.gp3,.gp4,.gp5,.gpx,.gp7,.xml,.musicxml,.mxl" hidden>
      <span class="note">.gp · .gp3 · .gp4 · .gp5 · .gpx · .musicxml. También puedes soltarlo aquí.</span>
    </div>
    <p class="note" id="tbFileMsg" role="status"></p>
    <details class="tbpaste">
      <summary>Pegar una tab de texto o página web</summary>
      <div class="stack" style="gap:8px;margin-top:8px">
        <div class="grid2"><label>Canción<input type="text" id="tbTitle" placeholder="Nombre"></label><label>Artista<input type="text" id="tbArtist" placeholder="Opcional"></label></div>
        <textarea id="tbText" rows="8" spellcheck="false" placeholder="e|-----0-----3--|&#10;B|---1---1------|&#10;G|-0-------0----|&#10;D|--------------|&#10;A|--------------|&#10;E|--------------|"></textarea>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button class="btn primary" id="tbPaste">Importar texto</button>
          <button class="btn" id="tbPasteClip">Pegar portapapeles</button>
          <span class="note" id="tbPasteMsg" role="status"></span>
        </div>
      </div>
    </details>
    <details class="tbhelp">
      <summary>¿Dónde consigo tabs así?</summary>
      <ul>
        <li><b>Archivos de Guitar Pro</b> (lo mejor: traen ritmo, tempo y todas las pistas). En los sitios de tabs, busca la versión "Guitar Pro" de la canción.</li>
        <li><b>MusicXML</b>: en partituras de MuseScore u otros editores, usa Exportar → MusicXML.</li>
        <li><b>Tabs de texto o páginas web</b>: selecciona el texto de la tab o canción en la página, cópialo y pégalo arriba. Riff limpia el ruido web y genera banda automática.</li>
        <li><b>PDF</b>: si puedes seleccionar el texto del PDF, cópialo y pégalo.</li>
      </ul>
      <p class="note">Las tabs se guardan en este dispositivo (y en <code>mis-tabs/</code> si usas el modo escritorio).</p>
    </details>`;
  $("#tbSyncLocal", box).onclick = () => syncLocalTabs({ silent: false });
  const file = $("#tbFile", box);
  file.onchange = () => { if (file.files[0]) importFile(file.files[0]); file.value = ""; };
  const drop = $("#tbDrop", box);
  drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", e => { e.preventDefault(); drop.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) importFile(f); });
  $("#tbPasteClip", box).onclick = async () => {
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) { $("#tbText", box).value = txt; toast("Texto pegado: revisa o pulsa Importar texto"); }
      else toast("El portapapeles está vacío");
    } catch (e) { toast("Pega manualmente con Ctrl+V"); $("#tbText", box).focus(); }
  };
  $("#tbPaste", box).onclick = () => {
    const msg = $("#tbPasteMsg", box);
    const raw = $("#tbText", box).value, ti = $("#tbTitle", box).value.trim(), ar = $("#tbArtist", box).value.trim();
    const wx = extractFromWebText(raw, { fallbackTitle: ti, fallbackArtist: ar });
    const r = wx.tab ? { tab: wx.tab } : parseTextTab(raw, { titulo: ti, artista: ar });
    if (r.error) { msg.textContent = r.error; return; }
    if (!ti && wx.titulo && wx.titulo !== "Canción importada") r.tab.titulo = wx.titulo;
    if (!ar && wx.artista) r.tab.artista = wx.artista;
    attachTextTabBacking(r.tab);
    if (addTab(r.tab)) {
      msg.textContent = ""; $("#tbText", box).value = ""; $("#tbTitle", box).value = ""; $("#tbArtist", box).value = "";
      toast(`Tab importada con banda: ${r.tab.compases.length} compases, ${r.tab.notas} notas`);
    }
  };
}
function addTab(t) {
  t.id = "t" + Date.now().toString(36); t.creado = Date.now();
  tabs.unshift(t);
  if (!saveTabs()) { tabs.shift(); toast("No hay espacio para guardar esta tab. Borra alguna que ya no uses."); return false; }
  stopAll(); data.ajustes.tabId = t.id; save(); render(); return true;
}
async function importFile(f) {
  const msg = $("#tbFileMsg", el);
  if (f.size > 8e6) { msg.textContent = "El archivo es demasiado grande para una tab (más de 8 MB)."; return; }
  msg.textContent = "Leyendo " + f.name + "…";
  let at;
  try { at = await loadAlphaTab(); }
  catch (e) { msg.textContent = "No pude descargar el lector de Guitar Pro. Revisa tu conexión: solo se necesita la primera vez."; return; }
  const bytes = new Uint8Array(await f.arrayBuffer());
  if (isDesktop()) saveLocalTab(f.name, bytes).catch(() => {});
  let score;
  try { score = await readScore(bytes, at); }
  catch (e) { msg.textContent = "No reconocí este archivo. Funciona con Guitar Pro 3 a 8 (.gp3, .gp4, .gp5, .gpx, .gp) y MusicXML sin comprimir (.musicxml o .xml)."; return; }
  const tracks = listTracks(score);
  if (!tracks.length) { msg.textContent = "El archivo no tiene pistas con tablatura (solo batería o voz sin cuerdas)."; return; }
  msg.textContent = "";
  if (tracks.length === 1) { finishImport(score, tracks[0].i, f.name); return; }
  pickTrack(score, tracks, f.name);
}
function finishImport(score, i, name) {
  const t = trackToTab(score, i);
  if (!t.titulo) t.titulo = name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
  t.archivo = name;
  if (!t.ev.length) { toast("Esa pista no tiene notas."); return; }
  // todas las pistas: para el acompañamiento y para cambiar la que aprendes
  t.acomp = tracksForBacking(score);
  const all = listTracks(score);
  t.pistas = all.map(x => ({ i: x.i, nombre: x.nombre, cuerdas: x.cuerdas, afinacion: x.afinacion, notas: x.notas }));
  t.pistaIdx = i; t.pistaOrig = i;
  fixTabTexts(t);
  const models = all.map(x => { const m = x.i === i ? t : trackToTab(score, x.i); return { i: x.i, pista: m.pista, afin: m.afin, cuerdas: m.cuerdas, capo: m.capo, ev: m.ev, notas: m.notas }; });
  models.forEach(m => { m.pista = fixText(m.pista); });
  if (addTab(t)) savePistas(t.id, models).catch(() => {});
  if (tabs[0] === t) toast(`Importada: ${t.titulo} · ${t.pista}${isStd(t) ? "" : ` · está en ${tuningName(t).long}: si tu guitarra está en estándar, cámbialo en Ajustes`}`);
}
function pickTrack(score, tracks, name) {
  const g = guessTrack(tracks);
  const { body } = sheet("Elige la pista");
  body.innerHTML = `<p class="sheet-lead"><b>${esc(fixText(score.title) || name)}</b>${score.artist ? " · " + esc(fixText(score.artist)) : ""} trae ${tracks.length} pistas. ¿Cuál quieres aprender?</p>
    <ul class="cal-list tbtracks">${tracks.map(t => `<li><label><input type="radio" name="tbTrack" value="${t.i}" ${t.i === g.i ? "checked" : ""}>
      <span><b>${esc(t.nombre)}</b><small>${t.cuerdas} cuerdas · ${esc(t.afinacion)}${t.capo ? " · capo " + t.capo : ""} · ${t.notas} notas</small></span></label></li>`).join("")}</ul>
    <div class="row sheet-foot"><button class="btn" data-close>Cancelar</button><button class="btn primary" id="tbTrackOk">Importar pista</button></div>`;
  $("#tbTrackOk", body).onclick = () => {
    const v = body.querySelector("input[name=tbTrack]:checked"); if (!v) return;
    closeSheet(); finishImport(score, +v.value, name);
  };
}

/* ---------- Aprender nota por nota ---------- */
const L = { run: false, iv: null, idx: 0, view: 0, tPrompt: 0, tcAudio: 0, lastOnset: -9, good: 0, goodSince: 0, times: [], slow: [], first: true, mic: true, match: 0, startedAt: 0, pass: 0 };
const OVERHEAD = .15;   // lo que tarda la detección en confirmar una nota
function tmpl(midis) {
  const v = new Array(12).fill(0);
  for (const m of midis) { v[m % 12] += 1; v[(m + 7) % 12] += .3; v[(m + 4) % 12] += .1; }
  return A.norm(v);
}
async function learnStart() {
  const t = curTab(); if (!t) return;
  if (PL.run) stopListen();
  window.dispatchEvent(new Event("riff:stop-audio")); window.dispatchEvent(new Event("riff:stop-seq")); window.dispatchEvent(new Event("riff:stop-rasgueo")); window.dispatchEvent(new Event("riff:stop-cambios"));
  L.mic = data.ajustes.tabMic !== false;
  if (L.mic && !(await A.micOn())) { L.mic = false; toast(A.mic.error || "Sin micrófono: avanza con Ya la toqué o la barra espaciadora"); }
  const r = range(t);
  Object.assign(L, { run: true, idx: L.view >= r.from && L.view <= r.to ? L.view : r.from, times: [], slow: [], first: true, good: 0, goodSince: 0, match: 0, startedAt: performance.now(), pass: 0, lastOnset: -9, attack: -9 });
  L.tPrompt = performance.now(); L.tcAudio = A.now();
  if (L.mic) A.startOnsets(tt => { L.lastOnset = tt; });
  staff.clearMarks(); fb.reset();
  $("#tbStage", el).classList.add("live");
  $("#tbStart", el).textContent = "Terminar";
  const sk = $("#tbSkip", el); sk.hidden = false; sk.textContent = L.mic ? "Saltar nota" : "Ya la toqué";
  sk.toggleAttribute("data-primary", !L.mic); $("#tbStart", el).toggleAttribute("data-primary", L.mic);
  $("#tbLab", el).textContent = L.mic ? "Toca esta nota" : "Toca y pulsa Ya la toqué";
  $("#tbListen", el).disabled = true;
  staff.setCursor(L.idx); show(); learnProg();
  L.iv = setInterval(learnTick, 40); A.keepAwake(true); practiceStart("tabs");
}
function learnStop() {
  clearInterval(L.iv); L.run = false; A.stopOnsets(); A.keepAwake(false);
  const t = curTab(); L.view = L.idx; if (t) prog(t).pos = L.idx;
  practiceEnd("tabs"); save();
  $("#tbStage", el).classList.remove("live");
  $("#tbStart", el).textContent = "Empezar"; $("#tbStart", el).setAttribute("data-primary", "");
  const sk = $("#tbSkip", el); sk.hidden = true; sk.removeAttribute("data-primary");
  $("#tbLab", el).textContent = "Listo"; $("#tbListen", el).disabled = false;
  $("#tbHeard", el).textContent = "–"; $("#tbMatchBar", el).style.width = "0";
  if (t) { show(); if (!L.done) renderProgIdle(); }
  L.done = false;
}
function learnProg(extra = "") {
  const t = curTab(), r = range(t), n = r.to - r.from + 1, k = L.idx - r.from;
  const med = median(L.times.slice(-16));
  $("#tbProg", el).innerHTML = `<div class="row between"><span>${extra || (med != null ? `Vas a <b>${med.toFixed(1)} s</b> por nota (mediana de las últimas ${Math.min(16, L.times.length)})` : "La primera nota no cuenta tiempo: tómate tu tiempo para ubicarla")}</span><span class="note">${k} / ${n}${L.pass ? " · vuelta " + (L.pass + 1) : ""}</span></div><div class="bar"><div style="width:${Math.round(k / n * 100)}%"></div></div>`;
}
function learnTick() {
  if (!L.run) return;
  const t = curTab(), e = t.ev[L.idx]; if (!e) return;
  if (!L.mic) return;
  const tg = e.n.filter(n => !n[3].includes("x")).map(n => target(t, n));
  const legato = e.n.every(n => /[HS]/.test(n[3]));
  // Un ataque nuevo: después de mostrar la nota (con un margen pequeño) y no el eco del ataque anterior,
  // que a veces el detector marca dos veces en ~100 ms.
  const armed = legato || (L.lastOnset >= L.tcAudio - .04 && L.lastOnset > L.attack + .15);
  let good = false, match = 0, heard = "–";
  if (!tg.length) { good = armed; match = good ? 1 : 0; heard = good ? "×" : "–"; }
  else if (tg.length === 1) {
    const p = A.pitch({ minF: t.cuerdas <= 5 ? 38 : 70, maxF: 1400 });
    if (p.f && p.clarity > .75) {
      const m = 69 + 12 * Math.log2(p.f / 440), d = m - tg[0], dd = Math.min(...[0, 12, -12, 24].map(o => Math.abs(d - o)));
      good = dd < .5; match = Math.max(0, 1 - dd / 2.5); heard = noteName(Math.round(m));
    } else {
      const fr = A.chroma();
      if (fr.on) { const s = A.cosSim(fr.chroma, tmpl(tg)); match = s; good = s > .9; heard = good ? pcName(tg[0]) : "…"; }
    }
  } else {
    const fr = A.chroma();
    if (fr.on) { const s = A.cosSim(fr.chroma, tmpl(tg)); match = s; good = s > .8; heard = Math.round(s * 100) + "%"; }
  }
  L.match = L.match * .5 + match * .5;
  $("#tbMatchBar", el).style.width = Math.round(L.match * 100) + "%";
  $("#tbMatchBar", el).parentElement.classList.toggle("good", good);
  $("#tbHeard", el).textContent = heard;
  const now = performance.now();
  if (good) { if (!L.goodSince) L.goodSince = now; } else L.goodSince = 0;
  if (good && armed) L.good++; else if (!good) L.good = 0;
  const need = tg.length > 1 ? 3 : 2;
  if (L.good >= need) { advance(true); return; }
  // Si el ataque no se detectó (nota suave), pero la nota correcta lleva sonando un segundo y es distinta a la anterior, cuenta.
  const prev = t.ev[L.idx - 1];
  if (L.goodSince && now - L.goodSince > 1000 && !(prev && prev.n.length === e.n.length && prev.n.every((n, k) => target(t, n) === target(t, e.n[k])))) { advance(true); return; }
  if (!L.hinted && now - L.tPrompt > 9000) { L.hinted = true; toast("¿Te atoras? Toca el número grande para escuchar la nota, o usa Saltar nota."); }
}
function advance(counted) {
  const t = curTab(), r = range(t);
  const dt = Math.max(.05, (performance.now() - L.tPrompt) / 1000 - (L.mic ? OVERHEAD : 0));
  if (!L.first) { L.times.push(counted ? dt : Math.max(dt, 3)); L.slow.push({ i: L.idx, dt: counted ? dt : 99 }); }
  L.first = false;
  staff.mark(L.idx, counted ? "ok" : "skip"); fb.show(counted ? "ok" : "miss");
  L.attack = L.lastOnset; L.idx++; L.tPrompt = performance.now(); L.tcAudio = A.now(); L.good = 0; L.goodSince = 0; L.hinted = false; L.match = 0;
  if (L.idx > r.to) { sectionDone(t, r); return; }
  staff.setCursor(L.idx); show(); learnProg();
}
function sectionDone(t, r) {
  const med = median(L.times), p = prog(t);
  let msg = "Sección completa";
  if (med != null && L.times.length >= 4) {
    const rec = p[r.key], best = !rec || med < rec.med;
    p[r.key] = { med: best ? med : rec.med, pasadas: (rec?.pasadas || 0) + 1, t: Date.now() };
    msg = `Sección completa: ${med.toFixed(1)} s por nota${best && rec ? " · ¡tu mejor paso!" : ""}`;
    save();
  }
  const slow = L.slow.filter(x => x.dt > Math.max(1.5, (med || 0) * 2)).sort((a, b) => b.dt - a.dt).slice(0, 3);
  if (slow.length) { const bar = t.ev[slow[0].i].c; p.dificil = { a: bar, b: bar, titulo: t.titulo, t: Date.now(), por: "aprender" }; save(); }
  else if (p.dificil && p.dificil.a >= r.a && p.dificil.b <= r.b && med != null && med <= .8) { delete p.dificil; save(); }
  const tips = slow.map(x => { const e = t.ev[x.i]; return `compás ${e.c + 1} (${e.n.length > 1 ? `acorde de ${e.n.length} notas` : `${e.n[0][0] + 1}ª cuerda, traste ${e.n[0][1]}`})`; });
  if (data.ajustes.tabLoop) {
    L.pass++; L.idx = r.from; L.first = true; L.times = []; L.slow = []; L.tPrompt = performance.now(); L.tcAudio = A.now();
    staff.clearMarks(); staff.setCursor(L.idx); show();
    learnProg(msg + (tips.length ? ". Te costaron: " + tips.join("; ") : "") + ". Otra vuelta.");
    toast(msg);
    return;
  }
  L.idx = r.from; L.done = true; learnStop();
  const ready = med != null && med <= .8;
  $("#tbProg", el).innerHTML = `<div class="row between" style="gap:10px"><span><b>${esc(msg)}.</b>${tips.length ? " Te costaron: " + esc(tips.join("; ")) + "." : ""} ${ready ? "Ya la ubicas bien: pruébala con tempo." : "Dale otra vuelta (o activa Repetir) hasta bajar de 0.8 s por nota."}</span>${ready ? `<button class="btn small" id="tbToTempo">Practicar con tempo</button>` : ""}</div>`;
  const go = $("#tbToTempo", el); if (go) go.onclick = () => { prog(t).modo = "tempo"; save(); applyMode(); tempoStart(); };
  toast(msg);
}

/* ---------- Escuchar (tu pista y, si quieres, el acompañamiento) ---------- */
const PL = { run: false, iv: null, j: 0, t0: 0, q: [], tl: null, r: null, bk: [], bi: 0, speed: 1, preview: false };
function secPerTick(t, e, speed) {
  let bpm = t.tempo || 80;
  for (let k = 0; k <= e.c; k++) if (t.compases[k]?.bpm) bpm = t.compases[k].bpm;
  return 60 / (bpm * speed * 960);
}
function playEvent(t, e, when, nextEv = null) {
  if (!e || !A.ctx()) return;
  const dur = Math.min(2.2, Math.max(.35, e.d * secPerTick(t, e, PL.run ? PL.speed : velOf(t)) + .25));
  const tone = tabTone(t);
  e.n.forEach((n, k) => {
    if (n[3].includes("x")) { A.chuck(when + k * .012, .35); return; }
    const nn = n[3].includes("/") && nextEv ? nextEv.n.find(m => m[0] === n[0]) : null;
    A.pluck(target(t, n), when + k * .018, .32, dur, {
      tone,
      pm: n[3].includes("m"),
      bend: n[3].includes("b") ? 2 : 0,
      harm: n[3].includes("*"),
      vib: n[3].includes("~"),
      slideTo: nn ? target(t, nn) : null,
    });
  });
}
// preview: toda la canción desde el principio, a la velocidad original y con el acompañamiento, sin repetir
function listen(preview = false) {
  const t = curTab(); if (!t || !A.ctx()) return;
  window.dispatchEvent(new Event("riff:stop-seq")); window.dispatchEvent(new Event("riff:stop-rasgueo")); window.dispatchEvent(new Event("riff:stop-cambios"));
  const speed = preview ? 1 : velOf(t);
  const r = preview ? { from: 0, to: t.ev.length - 1 } : range(t), tl = timeline(t, r, speed);
  if (preview) { staff.set(t, r.from, r.to); staff.setCursor(0, true); L.view = 0; }
  const j0 = preview ? 0 : (L.view >= r.from && L.view <= r.to ? L.view : r.from) - r.from, off = tl.times[j0];
  Object.assign(PL, { run: true, speed, preview, r, tl, j: j0, t0: A.now() + .15 - off, q: [], bk: [], bi: 0 });
  PL.bk = backingList(t, tl, off - .01);
  $("#tbListen", el).textContent = "Detener"; $("#tbStart", el).disabled = true;
  $("#tbLab", el).textContent = preview ? `Vista previa · ${Math.floor(tl.end / 60)}:${String(Math.floor(tl.end % 60)).padStart(2, "0")} a velocidad original` : "Escuchando";
  paintPreview();
  const step = () => {
    if (!PL.run) return;
    const now = A.now(), horizon = now + .2, n = PL.r.to - PL.r.from + 1;
    while (PL.j < n && PL.t0 + PL.tl.times[PL.j] < horizon) {
      const i = PL.r.from + PL.j, at = PL.t0 + PL.tl.times[PL.j];
      playEvent(t, t.ev[i], at, t.ev[i + 1]); PL.q.push({ at, i }); PL.j++;
    }
    while (PL.bi < PL.bk.length && PL.t0 + PL.bk[PL.bi].s < horizon) { playBacking(PL.bk[PL.bi], PL.t0 + PL.bk[PL.bi].s, t); PL.bi++; }
    if (PL.j >= n && PL.bi >= PL.bk.length && now > PL.t0 + PL.tl.end) {
      if (!data.ajustes.tabLoop || PL.preview) { stopListen(); return; }
      PL.t0 += PL.tl.end + .5; PL.j = 0; PL.bk = backingList(t, PL.tl, 0); PL.bi = 0;
    }
    while (PL.q.length && PL.q[0].at <= now) { const v = PL.q.shift(); L.view = v.i; if (!smoothMove()) staff.setCursor(v.i); show(); }
  };
  PL.iv = setInterval(step, 25); step();
  cancelAnimationFrame(PL.raf);
  const glide = () => {
    if (!PL.run) return;
    if (smoothMove()) {
      const now = A.now(), T0 = PL.t0, tm = PL.tl.times, n = tm.length;
      let j = 0; while (j + 1 < n && T0 + tm[j + 1] <= now) j++;
      if (now >= T0 + tm[0] - .3) {
        const a = T0 + tm[j], b = j + 1 < n ? T0 + tm[j + 1] : a + .5, frac = Math.max(0, Math.min(1, (now - a) / (b - a)));
        staff.play(staff.xAt(PL.r.from + j, now < a ? 0 : frac), PL.r.from + j);
      }
    }
    PL.raf = requestAnimationFrame(glide);
  };
  PL.raf = requestAnimationFrame(glide);
}
function stopListen() {
  clearInterval(PL.iv); cancelAnimationFrame(PL.raf); PL.run = false; PL.q = [];
  $("#tbListen", el).textContent = "Escuchar"; $("#tbStart", el).disabled = false;
  if (!L.run) $("#tbLab", el).textContent = "Listo";
  if (PL.preview) { PL.preview = false; if (staff.playX != null) staff.endPlay(); paintPreview(); render(); return; }
  if (staff.playX != null) { staff.endPlay(); staff.setCursor(L.view, true); }
}

/* ---------- Acompañamiento: las demás pistas del archivo de Guitar Pro ---------- */
const TIPO = { guitarra: "Guitarra rítmica", bajo: "Bajo", bateria: "Batería", voz: "Voz (melodía)", teclado: "Teclado / Pad" };
const mixOn = (t, x) => { const m = progBase(t).mix || {}; return m[x.i] ?? (x.tipo !== "voz"); };
const mixVol = t => progBase(t).mixVol ?? .8;
// Pistas de acompañamiento: todas menos la que estás aprendiendo (las tabs de texto generan banda automática si no traen)
const backing = t => {
  if (!t) return [];
  if (t.fuente === "texto" && !t.acomp) t.acomp = buildTabBacking(t);
  return (t.acomp || []).filter(x => x.i !== (t.pistaIdx ?? -1));
};
function backingShift(t) {
  if (prog(t).afin !== "std" || isStd(t)) return 0;
  const st = stdTuning(t.cuerdas), d0 = st[0] - t.afin[0];
  return t.afin.every((m, i) => st[i] - m === d0) ? d0 : 0;
}
function backingList(t, tl, fromSec) {
  if (!backing(t).length) return [];
  const out = [];
  for (const x of backing(t)) {
    if (!mixOn(t, x)) continue;
    for (const [tick, d, ms] of x.ev) {
      if (tick < tl.startTick || tick >= tl.endTick) continue;
      const s0 = tl.sec(tick); if (s0 < fromSec) continue;
      out.push({ s: s0, d: Math.max(.08, tl.sec(Math.min(tick + d, tl.endTick)) - s0), ms, tipo: x.tipo, vol: x.vol, tone: x.tone });
    }
  }
  return out.sort((a, b) => a.s - b.s);
}
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function playBacking(x, when, t) {
  const v = x.vol * mixVol(t);
  if (x.tipo === "bateria") { for (const m of x.ms) drum(m, when, v); return; }
  const sh = backingShift(t);
  if (x.tipo === "bajo") { A.bass(x.ms[0] + sh, when, Math.max(.12, Math.min(x.d, 1.6)), .78 * v); return; }
  if (x.tipo === "teclado") { A.pad(x.ms.map(m => m + sh), when, Math.max(.25, Math.min(x.d * .8, 1.55)), .48 * v); return; }
  if (x.tipo === "voz") { x.ms.forEach(m => A.beep(mtof(m + sh), Math.max(.18, Math.min(x.d, 1.6)), when, .05 * v, "triangle")); return; }
  x.ms.forEach((m, q) => A.pluck(m + sh, when + q * .014, .16 * v, Math.min(2.2, x.d + .2), { tone: x.tone || "acustica", pan: -.22 }));
}
function drum(m, t, v) {
  if (m === 35 || m === 36) A.kick(t, .9 * v);
  else if (m >= 37 && m <= 40) A.snare(t, .75 * v);
  else if (m === 42 || m === 44) A.hat(t, .45 * v);
  else if (m === 46) A.hat(t, .5 * v, true);
  else if (m === 49 || m === 52 || m === 55 || m === 57) A.crash(t, .72 * v);
  else if (m === 51 || m === 53 || m === 59) A.hat(t, .35 * v);
  else if (m >= 41 && m <= 50) A.tom(m <= 43 ? 105 : m <= 47 ? 145 : 185, t, .7 * v);
}
function paintMix() {
  const t = curTab(), b = $("#tbMix", el), bk = backing(t);
  b.hidden = !bk.length && !(t.pistas?.length > 1);
  const onCount = bk.filter(x => mixOn(t, x)).length;
  b.textContent = t.pistas?.length > 1 ? `Pistas · ${t.pista}` : `Banda ${onCount}/${bk.length}`;
  b.classList.toggle("on", onCount > 0);
}
async function switchTrack(t, i) {
  if (t.pistaIdx === i) return true;
  const m = await loadPista(t.id, i).catch(() => null);
  if (!m) { toast("No encontré esa pista en este dispositivo. Vuelve a importar el archivo."); return false; }
  stopAll();
  Object.assign(t, { ev: m.ev, afin: m.afin, cuerdas: m.cuerdas, capo: m.capo, pista: m.pista, notas: m.notas, pistaIdx: i });
  saveTabs(); save(); render();
  return true;
}
function openMixer() {
  const t = curTab(), bk = backing(t); if (!bk.length && !(t.pistas?.length > 1)) return;
  const { body } = sheet(t.pistas?.length > 1 ? "Pistas y banda" : "Banda de acompañamiento", () => paintMix());
  const learn = t.pistas?.length > 1 ? `<div class="label">Pista que aprendes</div>
    <ul class="cal-list tbtracks">${t.pistas.map(x => `<li><label><input type="radio" name="tbLearn" value="${x.i}" ${x.i === t.pistaIdx ? "checked" : ""}>
      <span><b>${esc(x.nombre)}</b><small>${x.cuerdas} cuerdas · ${esc(x.afinacion)} · ${x.notas} notas</small></span></label></li>`).join("")}</ul>
    <p class="note">Tu avance (secciones, récords y compases difíciles) se guarda por separado para cada pista.</p>` : "";
  body.innerHTML = `${learn}
    ${bk.length ? `<div class="row between" style="align-items:center"><div class="label">Banda que toca contigo</div>
      <div class="row" style="gap:6px"><button class="btn small" id="tbBandAll">Activar todas</button><button class="btn small" id="tbBandNone">Silenciar</button></div></div>
    <p class="sheet-lead">Elige qué instrumentos suenan contigo al pulsar <b>Escuchar</b> y al practicar <b>Con tempo</b>. Tu pista (<b>${esc(t.pista)}</b>) suena con <i>Escuchar</i> o con el <i>Sonido guía</i>.</p>
    <ul class="cal-list" id="tbMixList">${bk.map(x => `<li><label class="switch" style="width:100%"><input type="checkbox" data-mix="${x.i}" ${mixOn(t, x) ? "checked" : ""}> <span><b>${esc(x.nombre)}</b> <small class="note">· ${TIPO[x.tipo] || x.tipo}</small></span></label></li>`).join("")}</ul>
    <label class="ms-meter">Volumen de la banda <input type="range" id="tbMixVol" min="0.1" max="1.5" step="0.05" value="${mixVol(t)}" style="accent-color:var(--amber-2)"></label>
    <div class="grid2" style="margin-top:6px">
      <label class="field">Motor de sonido
        <select id="tbMixEng">
          <option value="studio" ${A.getAudioEngine() === "studio" ? "selected" : ""}>Estudio · Samples reales</option>
          <option value="synth" ${A.getAudioEngine() === "synth" ? "selected" : ""}>Sintetizador ligero</option>
        </select>
      </label>
      <div class="field"><span>Estado del motor</span><span class="note" id="tbMixEngSt">${(() => { const s = A.audioStatus(); return s.mode === "studio" ? (s.ready ? `Estudio listo ✓ (${s.readyCount}/${s.total})` : `Cargando samples (${s.readyCount}/${s.total})…`) : "Sintetizador ligero"; })()}</span></div>
    </div>
    <p class="note">Si calificas con el micrófono, usa audífonos: así el micrófono no confunde la banda con tu guitarra.</p>` : ""}
    ${t.fuente === "gp" && !t.pistas ? `<p class="note">Esta tab se importó antes de poder cambiar de pista. Para elegir otra guitarra, vuelve a importar el archivo.</p>` : ""}
    <div class="row between sheet-foot"><button class="btn" id="tbBandTest">${PL.run ? "Detener prueba" : "▶ Escuchar con banda"}</button><button class="btn primary" data-close>Listo</button></div>`;
  const syncAll = on => {
    const p = progBase(t); p.mix = p.mix || {};
    body.querySelectorAll("[data-mix]").forEach(c => { c.checked = on; p.mix[c.dataset.mix] = on; });
    save(); paintMix();
  };
  $("#tbBandAll", body)?.addEventListener("click", () => syncAll(true));
  $("#tbBandNone", body)?.addEventListener("click", () => syncAll(false));
  $("#tbBandTest", body)?.addEventListener("click", e => {
    if (PL.run) { stopListen(); e.currentTarget.textContent = "▶ Escuchar con banda"; }
    else { listen(false); e.currentTarget.textContent = "Detener prueba"; }
  });
  body.querySelectorAll("[data-mix]").forEach(c => c.onchange = () => { const p = progBase(t); p.mix = p.mix || {}; p.mix[c.dataset.mix] = c.checked; save(); paintMix(); });
  $("#tbMixVol", body)?.addEventListener("input", e => { progBase(t).mixVol = +e.target.value; save(); });
  $("#tbMixEng", body)?.addEventListener("change", e => {
    A.setAudioEngine(e.target.value);
    const s = A.audioStatus(), lbl = $("#tbMixEngSt", body);
    if (lbl) lbl.textContent = s.mode === "studio" ? (s.ready ? `Estudio listo ✓ (${s.readyCount}/${s.total})` : `Cargando samples (${s.readyCount}/${s.total})…`) : "Sintetizador ligero";
  });
  body.querySelectorAll("input[name=tbLearn]").forEach(r => r.onchange = async () => {
    const ok = await switchTrack(t, +r.value);
    if (ok) { closeSheet(); toast(`Ahora aprendes: ${t.pista}`); }
  });
}

/* ---------- Afinación y micrófono ---------- */
function openSettings() {
  const t = curTab(), p = prog(t);
  const { body } = sheet("Ajustes de práctica", () => { staff.setLabels(viewTuning(t)); show(); });
  const tl = tuningName(t);
  const st = A.audioStatus();
  body.innerHTML = `${isStd(t) ? `<p class="sheet-lead">Esta tab está en afinación estándar.</p>` : `
    <div class="ms-block"><b>Esta tab está en ${esc(tl.long)}</b>
      <label class="field">Tu guitarra está
        <select id="tbTuneSel"><option value="tab">afinada como la tab (${esc(tl.short)})</option><option value="std">en afinación estándar</option></select></label>
      <span class="note">Los trastes son los mismos; la app ajusta qué notas espera escuchar y cómo suenan.</span>
      ${t.cuerdas === 6 ? `<button class="btn" id="tbTuneGo">Afinar así en el afinador</button>` : ""}</div>`}
    <div class="ms-block"><b>Motor y sonido de guitarra</b><span class="note">Para Escuchar, banda y el Sonido guía.</span>
      <div class="grid2">
        <label class="field">Motor de audio
          <select id="tbEngSel"><option value="studio" ${st.mode === "studio" ? "selected" : ""}>Estudio · Samples reales</option><option value="synth" ${st.mode === "synth" ? "selected" : ""}>Sintetizador ligero</option></select></label>
        <label class="field">Tono
          <select id="tbToneSel"><option value="">Automático según el riff</option>${A.AMP_PRESETS.map(p => `<option value="${p.id}">${esc(p.label)}</option>`).join("")}</select></label>
      </div>
      <span class="note" id="tbEngNote">${st.mode === "studio" ? (st.ready ? `Samples reales activos (${st.readyCount}/${st.total} instrumentos)` : `Cargando samples reales en segundo plano (${st.readyCount}/${st.total})…`) : "Modo ligero sin descarga de samples"}</span></div>
    <div class="ms-block"><b>Movimiento de la tab</b><span class="note">Al escuchar y al tocar con tempo.</span>
      <div class="seg" role="radiogroup" aria-label="Movimiento de la tab"><button role="radio" data-mov="nota">Nota por nota</button><button role="radio" data-mov="continuo">Continuo</button></div>
      <span class="note" id="tbMovNote"></span></div>
    <div class="ms-block"><b>Con tempo y guías</b>
      <label class="switch"><input type="checkbox" id="tsGuides"> Mostrar guía de púa (↓/↑) y dedos (1–4)</label>
      <label class="switch"><input type="checkbox" id="tbClick"> Clic de metrónomo en cada tiempo</label>
      <label class="switch"><input type="checkbox" id="tbAuto"> Subir la velocidad sola: +5% cuando una vuelta sale con 90% o más, −5% si baja de 70%</label></div>
    <div class="ms-block"><b>Micrófono</b><span class="note">Sensibilidad, ruido del cuarto, prueba de bocinas y retraso del micrófono (para calificar a tiempo en Con tempo).</span>
      <button class="btn" id="tbMicSet">Ajustar micrófono</button></div>
    <div class="row sheet-foot"><button class="btn primary" data-close>Listo</button></div>`;
  const paintMov = () => {
    const m = smoothMove() ? "continuo" : "nota";
    body.querySelectorAll("[data-mov]").forEach(b => b.setAttribute("aria-checked", b.dataset.mov === m));
    $("#tbMovNote", body).textContent = m === "continuo" ? "La marca se desliza a velocidad constante entre notas. Se lee mejor en tempos rápidos." : "La marca salta a cada nota cuando suena. Se lee mejor en tempos lentos.";
  };
  body.querySelectorAll("[data-mov]").forEach(b => b.onclick = () => { data.ajustes.tabMov = b.dataset.mov; save(); paintMov(); });
  paintMov();
  const tt = $("#tbToneSel", body);
  if (tt) { tt.value = data.ajustes.tabTone || ""; tt.onchange = () => { data.ajustes.tabTone = tt.value; save(); }; }
  const te = $("#tbEngSel", body);
  if (te) {
    te.onchange = () => {
      A.setAudioEngine(te.value);
      const s2 = A.audioStatus();
      $("#tbEngNote", body).textContent = s2.mode === "studio" ? (s2.ready ? `Samples reales activos (${s2.readyCount}/${s2.total} instrumentos)` : `Cargando samples reales (${s2.readyCount}/${s2.total})…`) : "Modo ligero sin descarga de samples";
    };
  }
  const ck = $("#tbClick", body), au = $("#tbAuto", body), gd = $("#tsGuides", body);
  ck.checked = data.ajustes.tabClick !== false; au.checked = data.ajustes.tabAuto !== false; gd.checked = data.ajustes.tabGuides !== false;
  ck.onchange = () => { data.ajustes.tabClick = ck.checked; save(); }; au.onchange = () => { data.ajustes.tabAuto = au.checked; save(); };
  gd.onchange = () => { data.ajustes.tabGuides = gd.checked; save(); staff.setGuides(gd.checked); show(); };
  const tg = $("#tbTuneGo", body);
  if (tg) tg.onclick = () => { closeSheet(); window.dispatchEvent(new CustomEvent("riff:go", { detail: { view: "afinador", opts: { afinacion: t.afin.slice().reverse() } } })); };
  const ts = $("#tbTuneSel", body);
  if (ts) { ts.value = p.afin === "std" ? "std" : "tab"; ts.onchange = () => { p.afin = ts.value; save(); }; }
  $("#tbMicSet", body).onclick = () => { closeSheet(); openMicSettings({ title: "Micrófono", rhythm: true }); };
}

/* ---------- Buscador modal de tabs y riffs ---------- */
function openTabBrowser() {
  const f = data.ajustes.tabFilt = Object.assign({ style: "todas", dif: "todas", q: "", artist: "", sort: "dif" }, data.ajustes.tabFilt || {});
  const favs = () => (data.ajustes.tabFavs = data.ajustes.tabFavs || {});
  const { body } = sheet("Elegir tab, riff o ejercicio", () => { if (PL.run && PL.preview) stopListen(); });
  body.closest(".sheet").classList.add("wide");
  const allRiffs = builtinRiffs(), allEjs = builtinExercises();

  body.innerHTML = `
    <div class="brw-filters">
      <input type="search" id="tbBrQ" placeholder="Buscar riff, canción o banda (ej. Metallica, Soda Stereo)…" value="${esc(f.q)}" aria-label="Buscar tab o artista">
      <select id="tbBrSort" aria-label="Ordenar por" style="flex:0 1 170px">
        <option value="dif" ${f.sort === "dif" ? "selected" : ""}>Orden: Dificultad</option>
        <option value="artista" ${f.sort === "artista" ? "selected" : ""}>Orden: Banda / Artista</option>
        <option value="titulo" ${f.sort === "titulo" ? "selected" : ""}>Orden: Título (A–Z)</option>
        <option value="bpm" ${f.sort === "bpm" ? "selected" : ""}>Orden: Tempo (BPM)</option>
      </select>
      <div class="seg" role="radiogroup" aria-label="Dificultad" id="tbBrDif">
        ${[["todas", "Toda dif."], ["facil", "Fácil"], ["media", "Media"], ["avanzada", "Avanz."]].map(([k, l]) => `<button role="radio" data-d="${k}" aria-checked="${f.dif === k}">${l}</button>`).join("")}
      </div>
    </div>
    <div class="brw-quick" role="radiogroup" aria-label="Categoría de tab" id="tbBrCats"></div>
    <div class="brw-artists" id="tbBrArtists" aria-label="Bandas destacadas"></div>
    <div class="brw-count note" id="tbBrCount"></div>
    <div class="brw-list" id="tbBrList"></div>`;

  const paintCats = () => {
    const fv = favs();
    const favCount = [...tabs, ...allRiffs, ...allEjs].filter(x => fv[x.id]).length;
    const items = [
      ["todas", `Todos los riffs (${allRiffs.length})`],
      ...Object.entries(TAB_STYLES).filter(([k]) => k !== "todas").map(([k, l]) => [k, `${l} (${allRiffs.filter(x => (x.tipo || "rock") === k).length})`]),
      ["fav", `★ Favoritas (${favCount})`],
      ...(tabs.length ? [["mias", `Tus tabs (${tabs.length})`]] : []),
      ["ej", `Ejercicios (${allEjs.length})`],
    ];
    $("#tbBrCats", body).innerHTML = items.map(([k, l]) => `<button role="radio" data-st="${k}" aria-checked="${f.style === k}">${esc(l)}</button>`).join("");
    $("#tbBrCats", body).querySelectorAll("[data-st]").forEach(b => b.onclick = () => {
      f.style = b.dataset.st;
      if (f.style === "ej" || f.style === "mias") f.artist = "";
      save(); paintCats(); paint();
    });
  };

  const paint = () => {
    const q = f.q.trim().toLowerCase(), fv = favs();
    const poolBase = f.style === "ej" ? allEjs : f.style === "mias" ? tabs : f.style === "fav" ? [...tabs, ...allRiffs, ...allEjs].filter(x => fv[x.id]) : allRiffs;
    const preArtist = poolBase.filter(x => {
      if (!["todas", "ej", "mias", "fav"].includes(f.style) && (x.tipo || "rock") !== f.style) return false;
      const nv = x.nivel || 2;
      if (f.dif === "facil" && nv > 2) return false;
      if (f.dif === "media" && nv !== 3) return false;
      if (f.dif === "avanzada" && nv < 4) return false;
      return !q || `${x.titulo} ${x.artista || ""}`.toLowerCase().includes(q);
    });

    const aBox = $("#tbBrArtists", body);
    if (f.style === "ej" || f.style === "mias") {
      aBox.hidden = true;
    } else {
      const counts = new Map();
      for (const x of preArtist) if (x.artista && !x.ejercicio) counts.set(x.artista, (counts.get(x.artista) || 0) + 1);
      const top = [...counts.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 14);
      aBox.hidden = !top.length && !f.artist;
      if (!aBox.hidden) {
        aBox.innerHTML = `<span class="brw-albl">Bandas:</span>` +
          (f.artist && !top.some(([a]) => a === f.artist) ? `<button class="on" data-art="${esc(f.artist)}">${esc(f.artist)} ✕</button>` : "") +
          top.map(([a, n]) => `<button class="${f.artist === a ? "on" : ""}" data-art="${esc(a)}">${esc(a)} <small>${n}</small></button>`).join("");
        aBox.querySelectorAll("[data-art]").forEach(b => b.onclick = () => {
          f.artist = f.artist === b.dataset.art ? "" : b.dataset.art;
          save(); paint();
        });
      }
    }

    const res = (f.artist ? preArtist.filter(x => x.artista === f.artist) : preArtist).slice().sort((a, b) => {
      if (f.sort === "artista") return (a.artista || "").localeCompare(b.artista || "") || a.titulo.localeCompare(b.titulo);
      if (f.sort === "titulo") return a.titulo.localeCompare(b.titulo);
      if (f.sort === "bpm") return (a.tempo || 999) - (b.tempo || 999) || a.titulo.localeCompare(b.titulo);
      return (a.nivel || 2) - (b.nivel || 2) || a.titulo.localeCompare(b.titulo);
    });

    $("#tbBrCount", body).textContent = `Mostrando ${res.length} ${res.length === 1 ? "tab" : "tabs"}${f.artist ? ` · Banda: ${f.artist}` : ""} · todas con banda multipista`;
    const cur = curTab();
    $("#tbBrList", body).innerHTML = res.length ? res.map(x => {
      const nv = x.nivel || 2;
      const dClass = nv <= 2 ? "facil" : nv === 3 ? "intermedia" : "avanzada";
      const dLab = nv <= 2 ? "Fácil" : nv === 3 ? "Media" : "Avanzada";
      const notas = x.notas ?? x.ev.reduce((a, e) => a + e.n.length, 0);
      const bk = backing(x);
      const seq = seqForTab(x);
      const isOn = PL.run && PL.preview && data.ajustes.tabId === x.id;
      return `<div class="brw-row">
        <div class="brw-head">
          <button class="icon-btn brw-fav ${fv[x.id] ? "on" : ""}" data-fav="${esc(x.id)}" aria-label="Favorita" title="${fv[x.id] ? "Quitar de favoritas" : "Guardar en favoritas"}">${fv[x.id] ? "★" : "☆"}</button>
          <button class="icon-btn brw-prev ${isOn ? "on" : ""}" data-prev="${esc(x.id)}" aria-label="Vista previa de ${esc(x.titulo)}" title="Escuchar tab con banda">${isOn ? "■" : "▶"}</button>
          <div class="brw-t">
            <b>${esc(x.titulo)}</b>
            ${x.nivel ? `<span class="dchip ${dClass}">${dLab}</span>` : ""}
            ${x.tempo ? `<span class="brw-bpm">${x.tempo} BPM</span>` : ""}
            <small>${esc([x.artista, `${x.compases.length} compases`, `${notas} notas`, bk.length ? `Banda ${bk.length} pistas` : null, x.capo ? `cejilla ${x.capo}º` : null, !isStd(x) ? tuningName(x).short : null].filter(Boolean).join(" · "))}</small>
          </div>
        </div>
        <div class="brw-seqs">
          <button class="btn small ${x.id === cur.id ? "primary" : ""}" data-pick="${esc(x.id)}">Abrir tab</button>
          ${seq ? `<button class="btn small" data-seq="${esc(seq.id)}" title="Practicar acordes de esta canción">Acordes ↗</button>` : ""}
        </div>
      </div>`;
    }).join("") : `<p class="note">No hay tabs con estos filtros.</p>`;

    const box = $("#tbBrList", body);
    box.querySelectorAll("[data-pick]").forEach(b => b.onclick = () => { showTab(b.dataset.pick); closeSheet(); });
    box.querySelectorAll("[data-prev]").forEach(b => b.onclick = () => previewTab(b.dataset.prev));
    box.querySelectorAll("[data-fav]").forEach(b => b.onclick = () => {
      const id = b.dataset.fav;
      if (fv[id]) delete fv[id]; else fv[id] = 1;
      save(); paintCats(); paint();
    });
    box.querySelectorAll("[data-seq]").forEach(b => b.onclick = () => {
      stopAll(); closeSheet();
      window.dispatchEvent(new CustomEvent("riff:go", { detail: { view: "practicar", opts: { tab: "secuencia", seq: b.dataset.seq } } }));
    });
  };

  body.querySelectorAll("[data-d]").forEach(b => b.onclick = () => {
    f.dif = b.dataset.d;
    body.querySelectorAll("[data-d]").forEach(x => x.setAttribute("aria-checked", x === b));
    save(); paint();
  });
  $("#tbBrSort", body).onchange = e => { f.sort = e.target.value; save(); paint(); };
  $("#tbBrQ", body).oninput = e => { f.q = e.target.value; paint(); };
  paintCats();
  paint();
  setTimeout(() => $("#tbBrQ", body)?.focus(), 50);
}

/* ---------- Inicio y vista completa ---------- */
function goStart() {
  const t = curTab(), r = range(t);
  if (T.run) { clearInterval(T.iv); startPass(); return; }
  if (PL.run) { stopListen(); L.view = r.from; listen(); return; }
  if (L.run) { staff.clearMarks(); jumpTo(r.from); return; }
  L.view = r.from; prog(t).pos = r.from; staff.setCursor(r.from); show();
}
function openFull() {
  const t = curTab(), r = range(t);
  const { body } = sheet(t.titulo || "Tab completa");
  body.closest(".sheet").classList.add("wide");
  const tl = isStd(t) ? "afinación estándar" : tuningName(t).long;
  body.innerHTML = `<p class="sheet-lead">${esc([t.artista, t.fuente === "gp" ? t.pista : null, `${t.compases.length} compases`, tl, t.tempo ? t.tempo + " BPM" : null].filter(Boolean).join(" · "))}. La sección que practicas está resaltada; toca una nota para ir a ella.</p>
    <div class="tblegend"><span><b>h</b> hammer-on</span><span><b>p</b> pull-off</span><span><b>sl.</b> slide</span><span><b>↗</b> bend</span><span><b>∿</b> vibrato</span><span><b>P.M.</b> palm mute</span><span><b>×</b> nota muerta</span><span><b>&lt;12&gt;</b> armónico</span><span><b>(5)</b> nota de adorno</span>${shapesOf(t).length ? `<span><b class="pill">C</b> forma de acorde</span>` : ""}</div>
    <div class="tbfull" id="tbFullBox"></div>`;
  renderFullTab($("#tbFullBox", body), t, {
    cur: cursor(), sel: [r.a, r.b], labels: viewTuning(t), shapes: shapesOf(t),
    onPick: i => { closeSheet(); if (T.run) return; if (i < r.from || i > r.to) { const p = prog(t); p.sel = null; p.pos = i; save(); render(); } jumpTo(i); },
  });
}

/* ---------- Con tempo ----------
   Un compás de entrada y la tab avanza al tempo (al % de velocidad elegido). Con el micrófono, cada nota se califica:
   bien (ataque a tiempo y nota correcta), tarde/temprano (más de 70 ms) o sin ataque claro, equivocada o sin tocar.
   El ataque se mide con el detector de golpes del rasgueo (corregido por la latencia del micrófono) y la nota con el
   detector de tono (notas sueltas) o la croma (acordes). Las notas muy cortas se califican solo por el ataque. */
const T = { run: false, iv: null, raf: 0, ev: [], t0: 0, tEnd: 0, beats: [], bi: 0, gi: 0, k: -1, lat: .05, mic: false, speed: .6, pass: 0, startedAt: 0, minF: 70, maxF: 1400 };
const TIGHT = .07;
// Línea de tiempo en segundos desde el inicio del primer compás de la sección
function timeline(t, r, speed) {
  const C = t.compases, a = t.ev[r.from].c, b = t.ev[r.to].c;
  let bpm = t.tempo || 80; for (let k = 0; k <= a; k++) if (C[k]?.bpm) bpm = C[k].bpm;
  const bar = {}; let sec = 0;
  for (let k = a; k <= b; k++) {
    if (C[k].bpm) bpm = C[k].bpm;
    const defaultLen = C[k].len || (960 * 4 * C[k].n / C[k].d);
    const len = k + 1 < C.length ? C[k + 1].s - C[k].s : defaultLen;
    bar[k] = { s: sec, bpm, len, spt: 60 / (bpm * speed * 960) }; sec += len * bar[k].spt;
  }
  const at = (tick, k) => bar[k].s + (tick - C[k].s) * bar[k].spt;
  const times = []; for (let i = r.from; i <= r.to; i++) times.push(at(t.ev[i].t, t.ev[i].c));
  const last = t.ev[r.to], end = Math.min(sec, at(last.t + last.d, last.c) + .2);
  const beats = [];
  for (let k = a; k <= b; k++) {
    const bt = 960 * 4 / C[k].d, nBeats = Math.max(C[k].n, Math.round(bar[k].len / bt));
    for (let j = 0; j < nBeats; j++) beats.push({ t: at(C[k].s + j * bt, k), acc: j % C[k].n === 0 });
  }
  const beat0 = 60 / (bar[a].bpm * speed) * 4 / C[a].d, nIn = C[a].n;
  const startTick = C[a].s, endTick = b + 1 < C.length ? C[b + 1].s : C[b].s + bar[b].len;
  const secOf = tick => { let k = a; while (k < b && C[k + 1].s <= tick) k++; return at(tick, k); };
  return { times, end, beats, countIn: { n: nIn, dur: beat0 }, startTick, endTick, sec: secOf };
}
async function tempoStart() {
  const t = curTab(); if (!t) return;
  if (PL.run) stopListen();
  window.dispatchEvent(new Event("riff:stop-audio")); window.dispatchEvent(new Event("riff:stop-seq")); window.dispatchEvent(new Event("riff:stop-rasgueo")); window.dispatchEvent(new Event("riff:stop-cambios"));
  if (!A.ctx()) return;
  T.mic = data.ajustes.tabMic !== false;
  if (T.mic && !(await A.micOn())) { T.mic = false; toast(A.mic.error || "Sin micrófono: la tab avanza al tempo pero no se califica"); }
  if (T.mic && (data.ajustes.tabGuide || t.acomp?.some(x => mixOn(t, x)))) warnGuideEcho();
  T.run = true; practiceStart("tabs"); T.pass = 0; T.rampPass = 0; T.startedAt = performance.now(); T.lat = data.ajustes.latenciaMic ?? .05;
  if (T.mic) A.startOnsets(o => onsetIn(o));
  $("#tbStage", el).classList.add("live"); $("#tbStart", el).textContent = "Detener";
  el.querySelectorAll(".tbvel button").forEach(b => b.disabled = true);
  A.keepAwake(true);
  startPass();
  const loop = () => { if (!T.run) return; frameDraw(); T.raf = requestAnimationFrame(loop); };
  T.raf = requestAnimationFrame(loop);
}
// Detenido a media vuelta: si ya se calificaron varias notas, se guarda esa parte
function tempoStopManual() {
  const judged = T.ev.filter(x => x.done);
  if (T.mic && judged.length >= 8) { clearInterval(T.iv); T.ev = judged; T.partial = true; passDone(); return; }
  tempoStop();
}
function startPass() {
  T.partial = false; T.totalEv = 0;
  const t = curTab(), r = range(t), sp = velOf(t);
  const tl = timeline(t, r, sp);
  T.speed = sp; T.r = r; T.k = -1;
  const lead = .35 + tl.countIn.n * tl.countIn.dur;
  T.t0 = A.now() + lead; T.tEnd = T.t0 + tl.end;
  T.ev = tl.times.map((x, j) => {
    const i = r.from + j, e = t.ev[i], prev = tl.times[j - 1], next = tl.times[j + 1];
    const gp = prev != null ? x - prev : 1, gn = next != null ? next - x : 1;
    const W = Math.max(.05, Math.min(.12, gp * .45, gn * .45));
    const tg = e.n.filter(n => !n[3].includes("x")).map(n => target(t, n));
    return { i, at: T.t0 + x, W, dur: Math.min(gn, 1.5), tg, legato: e.n.every(n => /[HS]/.test(n[3])), onset: null, good: 0, bad: 0, done: false };
  });
  T.totalEv = T.ev.length;
  const all = T.ev.flatMap(x => x.tg);
  T.minF = all.length ? Math.max(38, 440 * Math.pow(2, (Math.min(...all) - 13 - 69) / 12)) : 70;
  T.maxF = all.length ? Math.min(2000, 440 * Math.pow(2, (Math.max(...all) + 2 - 69) / 12)) : 1400;
  T.beats = tl.beats.map(b => ({ at: T.t0 + b.t, acc: b.acc }));
  for (let j = 0; j < tl.countIn.n; j++) A.click(j === 0, T.t0 - (tl.countIn.n - j) * tl.countIn.dur, 1);
  T.countIn = tl.countIn; T.bi = 0; T.gi = 0; T.bk = backingList(t, tl, 0); T.ki = 0;
  staff.clearMarks(); fb.reset();
  const sk = T.ev[0]; staff.play(staff.xAt(sk.i, 0) - 30, sk.i);
  clearInterval(T.iv); T.iv = setInterval(tempoTick, 25);
}
function onsetIn(o) {
  if (!T.run) return;
  const oc = o - T.lat; let best = null, bd = 1;
  for (const x of T.ev) { if (x.done) continue; const d = Math.abs(oc - x.at); if (d <= x.W && d < bd) { bd = d; best = x; } if (x.at - oc > .5) break; }
  if (best && (best.onset == null || Math.abs(best.onset) > bd)) best.onset = oc - best.at;
}
function tempoTick() {
  if (!T.run) return;
  const now = A.now(), t = curTab();
  // clic y sonido guía
  while (T.bi < T.beats.length && T.beats[T.bi].at < now + .15) { const b = T.beats[T.bi++]; if (data.ajustes.tabClick !== false) A.click(b.acc, b.at, .8); }
  while (T.gi < T.ev.length && T.ev[T.gi].at < now + .15) { const x = T.ev[T.gi++]; if (data.ajustes.tabGuide) playEvent(t, t.ev[x.i], x.at, t.ev[x.i + 1]); }
  while (T.ki < T.bk.length && T.t0 + T.bk[T.ki].s < now + .15) { const x = T.bk[T.ki++]; playBacking(x, T.t0 + x.s, t); }
  if (!T.mic) { if (now > T.tEnd + .3) passDone(); return; }
  // análisis de lo que suena (el cuadro mira ~35 ms atrás, más la latencia del micrófono)
  const ft = now - .035 - T.lat;
  const cur = T.ev.findLast ? T.ev.findLast(x => x.at + .02 <= ft) : [...T.ev].reverse().find(x => x.at + .02 <= ft);
  if (cur && !cur.done && ft < cur.at + Math.max(cur.dur, .1) && cur.tg.length) {
    if (cur.tg.length === 1) {
      const p = A.pitch({ minF: T.minF, maxF: T.maxF });
      if (p.f && p.clarity > .75) {
        const m = 69 + 12 * Math.log2(p.f / 440), d = m - cur.tg[0], dd = Math.min(...[0, 12, -12, 24].map(o => Math.abs(d - o)));
        if (dd < .5) cur.good++; else { const prev = T.ev[T.ev.indexOf(cur) - 1]; if (!(prev && prev.tg.some(q => Math.abs(m - q) < .5))) cur.bad++; }
        $("#tbHeard", el).textContent = noteName(Math.round(m));
      }
    } else {
      const fr = A.chroma();
      if (fr.on) { const s = A.cosSim(fr.chroma, tmpl(cur.tg)); if (s > .75) cur.good++; else if (s < .55) cur.bad++; $("#tbHeard", el).textContent = Math.round(s * 100) + "%"; }
    }
  }
  // calificar las notas cuya ventana ya pasó
  const nowc = now - T.lat;
  for (const x of T.ev) {
    if (x.done) continue;
    if (nowc < x.at + Math.max(x.W, Math.min(x.dur, .35)) + .06) break;
    judge(x);
  }
  if (now > T.tEnd + .4 && T.ev.every(x => x.done)) passDone();
}
function judge(x) {
  x.done = true;
  const measurable = x.dur >= .13 && x.tg.length > 0, pitchOk = x.good > 0 || !measurable;
  const hit = x.onset != null, onTime = hit && Math.abs(x.onset) <= TIGHT;
  let st;
  if (!x.tg.length) st = hit ? "ok" : "miss";
  else if (x.legato) st = x.good > 0 || (!measurable && hit) ? "ok" : hit ? "meh" : "miss";
  else if (hit && x.bad >= 2 && x.good === 0 && measurable) st = "wrong";
  else if (hit && pitchOk) st = onTime ? "ok" : "meh";
  else if (!hit && x.good >= 2) st = "meh";
  else st = hit ? "meh" : "miss";
  x.st = st;
  staff.mark(x.i, st);
  if (st === "ok") { fb.streak++; fb.best = Math.max(fb.best, fb.streak); fb.paint(fb.streak % 10 === 0); }
  else fb.show(st);
}
function frameDraw() {
  const now = A.now(), t = curTab();
  const ev = T.ev; if (!ev.length) return;
  let k = T.k; while (k + 1 < ev.length && ev[k + 1].at <= now) k++;
  if (now < ev[0].at) {
    const left = ev[0].at - now, beatsLeft = Math.ceil((T.t0 - now) / T.countIn.dur);
    if (smoothMove()) staff.play(staff.xAt(ev[0].i, 0) - Math.min(30, left * 60), ev[0].i);
    else if (staff.cur !== ev[0].i || staff.playX != null) { staff.endPlay(); staff.setCursor(ev[0].i); }
    $("#tbLab", el).textContent = now < T.t0 && beatsLeft > 0 ? `Entrada: ${beatsLeft}` : "¡Ya!";
    if (T.k !== -1 || $("#tbSub", el).dataset.c !== "in") { $("#tbSub", el).dataset.c = "in"; T.k = -1; showAt(ev[0].i); }
    return;
  }
  const a = ev[k], b = ev[k + 1], frac = b ? (now - a.at) / (b.at - a.at) : Math.min(1, (now - a.at) / .5);
  if (smoothMove()) staff.play(staff.xAt(a.i, frac), a.i);
  else if (k !== T.k) { staff.endPlay(); staff.setCursor(a.i); }
  if (k !== T.k) { T.k = k; $("#tbSub", el).dataset.c = ""; showAt(a.i); $("#tbLab", el).textContent = T.mic ? "Tocando" : "Tocando (sin calificar)"; }
}
function showAt(i) { L.view = i; show(); }
function stepRamp(t, pctOk = 1) {
  const rc = rampCfg();
  if (!rc.on) return { note: "", finished: false, shouldLoop: false };
  if (pctOk < .75) return { note: `Rampa: repite al ${Math.round(velOf(t) * 100)}% (logra ≥75% para subir).`, finished: false, shouldLoop: true };
  T.rampPass = (T.rampPass || 0) + 1;
  if (T.rampPass < rc.passes) return { note: `Rampa: vuelta ${T.rampPass}/${rc.passes} al ${Math.round(velOf(t) * 100)}%.`, finished: false, shouldLoop: true };
  T.rampPass = 0;
  const curV = velOf(t);
  if (curV + .001 >= rc.target) {
    rc.on = false; data.ajustes.tabRamp = rc; save(); paintRampBtn(); A.chime();
    return { note: `¡Meta de rampa alcanzada al ${Math.round(rc.target * 100)}%!`, finished: true, shouldLoop: false };
  }
  const nv = Math.min(rc.target, Math.round((curV + rc.step) * 100) / 100);
  setVel(t, nv); paintVel();
  return { note: `Rampa: ¡subimos a ${Math.round(nv * 100)}%!`, finished: false, shouldLoop: true };
}
function passDone() {
  clearInterval(T.iv);
  const t = curTab(), r = T.r, p = prog(t), n = T.ev.length;
  if (!T.mic) {
    const rRes = stepRamp(t, 1);
    if (rRes.note) {
      $("#tbProg", el).innerHTML = `<div class="row between" style="gap:10px"><span><b>${esc(rRes.note)}</b></span></div>`;
      toast(rRes.note);
    }
    if ((data.ajustes.tabLoop || rRes.shouldLoop) && !rRes.finished && T.run) { T.pass++; startPass(); }
    else tempoStop(Boolean(rRes.note));
    return;
  }
  const c = { ok: 0, meh: 0, wrong: 0, miss: 0 }; T.ev.forEach(x => c[x.st]++);
  const pct = n ? (c.ok + c.meh * .5) / n : 0;
  const v0 = T.speed; let v1 = v0, note = "", rampRes = null;
  if (T.partial) note = "Vuelta incompleta: la velocidad no cambia.";
  else if (rampCfg().on) {
    rampRes = stepRamp(t, pct);
    v1 = velOf(t);
    note = rampRes.note;
  } else if (data.ajustes.tabAuto !== false) {
    if (pct >= .9 && v0 < 1) { v1 = Math.min(1, v0 + .05); note = `Sube a ${Math.round(v1 * 100)}%.`; }
    else if (pct < .7 && v0 > .3) { v1 = Math.max(.3, v0 - .05); note = `Baja a ${Math.round(v1 * 100)}% para afianzarla.`; }
    else note = pct >= .9 ? "¡Ya la tocas a velocidad original!" : "Se queda la velocidad.";
  }
  p.tempo = p.tempo || {};
  const rec = p.tempo[r.key];
  // mejor vuelta: la más rápida con 90% o más; si aún no hay una así, la de mayor porcentaje
  const enough = !T.partial || n >= T.totalEv * .5;   // una vuelta a medias cuenta para récord si llegaste a la mitad
  const better = enough && (!rec || (pct >= .9 ? (rec.pct < .9 || v0 > rec.vel) : (rec.pct < .9 && pct > rec.pct)));
  if (better || rec) p.tempo[r.key] = { pct: better ? pct : rec.pct, vel: better ? v0 : rec.vel, pasadas: (rec?.pasadas || 0) + (enough ? 1 : 0), t: Date.now() };
  if (v1 !== v0 && !rampRes) setVel(t, v1); else save();
  paintVel();
  // Diagnóstico accionable de timing (adelantado vs atrasado)
  const offsets = T.ev.filter(x => x.onset != null).map(x => x.onset);
  let timingHint = "";
  if (offsets.length >= 4) {
    const meanMs = Math.round((offsets.reduce((s, x) => s + x, 0) / offsets.length) * 1000);
    timingHint = meanMs > 28 ? `En promedio atacaste ${meanMs} ms tarde (anticipa ligeramente el pulso).` :
      meanMs < -28 ? `En promedio te adelantaste ${Math.abs(meanMs)} ms (espera un poco al pulso).` :
      `Pulso parejo (${meanMs >= 0 ? "+" : ""}${meanMs} ms).`;
  }
  // compás con más errores
  const byBar = {}, byBarSoft = {};
  T.ev.forEach(x => {
    const bar = t.ev[x.i].c;
    if (x.st === "wrong" || x.st === "miss") byBar[bar] = (byBar[bar] || 0) + 1;
    if (x.st !== "ok") byBarSoft[bar] = (byBarSoft[bar] || 0) + 1;
  });
  const worst = Object.entries(byBar).sort((a, b) => b[1] - a[1])[0] || Object.entries(byBarSoft).sort((a, b) => b[1] - a[1])[0];
  const parts = [`${T.partial ? "Hasta donde llegaste: " : ""}<b>${Math.round(pct * 100)}%</b> bien a ${Math.round(v0 * 100)}% de velocidad`, `${c.ok} a tiempo`];
  if (c.meh) parts.push(`${c.meh} tarde, temprano o sin ataque claro`); if (c.wrong) parts.push(`${c.wrong} ${c.wrong === 1 ? "equivocada" : "equivocadas"}`); if (c.miss) parts.push(`${c.miss} sin tocar`);
  const msg = parts.join(" · ") + (timingHint ? ". " + timingHint : "") + (note ? " " + note : "");
  if (worst && worst[1] >= 2) p.dificil = { a: +worst[0], b: +worst[0], titulo: t.titulo, t: Date.now(), por: "tempo", pct: Math.round(pct * 100) };
  else if (pct >= .9 && p.dificil && p.dificil.a >= r.a && p.dificil.b <= r.b) delete p.dificil;
  save();
  const wBar = worst && worst[1] >= 2 ? +worst[0] : null;
  const btns = wBar != null ? `<span class="row" style="gap:6px"><button class="btn small" id="tbIsolate" data-bar="${wBar}">Aislar compás ${wBar + 1} al 60%</button><button class="btn small" id="tbFix" data-bar="${wBar}">Aprender compás ${wBar + 1}</button></span>` : "";
  $("#tbProg", el).innerHTML = `<div class="row between" style="gap:10px"><span>${msg}</span>${btns}</div>`;
  const fix = $("#tbFix", el);
  if (fix) fix.onclick = () => { stopAll(); const bar = +fix.dataset.bar; p.sel = { a: bar, b: bar, custom: true }; p.pos = null; p.modo = "aprender"; save(); render(); };
  const iso = $("#tbIsolate", el);
  if (iso) iso.onclick = () => { stopAll(); const bar = +iso.dataset.bar; p.sel = { a: bar, b: Math.min(t.compases.length - 1, bar + 1), custom: true }; p.pos = null; p.modo = "tempo"; data.ajustes.tabLoop = true; setVel(t, .6); save(); render(); tempoStart(); };
  toast(`${Math.round(pct * 100)}% bien${note ? " · " + note : ""}`);
  if ((data.ajustes.tabLoop || rampRes?.shouldLoop) && !rampRes?.finished && T.run && !T.partial) { T.pass++; setTimeout(() => { if (T.run) startPass(); }, 1500); }
  else tempoStop(true);
}
function tempoStop(keepMsg) {
  clearInterval(T.iv); cancelAnimationFrame(T.raf); T.run = false; A.stopOnsets(); A.keepAwake(false);
  practiceEnd("tabs"); save();
  staff.endPlay();
  $("#tbStage", el).classList.remove("live"); $("#tbStart", el).textContent = "Empezar";
  el.querySelectorAll(".tbvel button").forEach(b => b.disabled = false);
  $("#tbLab", el).textContent = "Listo"; $("#tbHeard", el).textContent = "–";
  const t = curTab(), r = range(t); L.view = r.from; staff.setCursor(r.from, true); show();
  if (keepMsg !== true) renderProgIdle();
}

export const _tempoState = () => T;   // para pruebas

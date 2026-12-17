// Reproductor local Slowdowner + Loop A–B ("Tocar sobre tu audio").
// Carga cualquier MP3/WAV/OGG/M4A local sin subirlo a ningún servidor, cambia la velocidad
// manteniendo la afinación (preservesPitch = true) y permite marcar bucles precisos A–B.
import { esc, toast, $ } from "../store.js";
import * as A from "../audio.js";
import { sheet } from "./calib.js";

const SD = {
  audio: null,
  url: "",
  name: "",
  rate: 1,
  vol: .9,
  a: null,
  b: null,
  loop: true,
  eqMode: "normal",   // "normal" | "guitar" | "sides"
  markers: [],        // [{ label, t }]
  fxNodes: null,
  raf: 0,
  starting: false,
  ui: null,
};

function ensureAudioFx() {
  if (SD.fxNodes || !SD.audio) return;
  const ac = A.ctx(); if (!ac) return;
  try {
    const src = ac.createMediaElementSource(SD.audio);
    const hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 20;
    const mid = ac.createBiquadFilter(); mid.type = "peaking"; mid.frequency.value = 1450; mid.Q.value = .9; mid.gain.value = 0;
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 20000;
    // Ruta "sides" (L - R) que atenúa la voz/bajo centrados para escuchar mejor guitarras paneadas
    const split = ac.createChannelSplitter(2);
    const invR = ac.createGain(); invR.gain.value = -1;
    const sideGain = ac.createGain(); sideGain.gain.value = 0;
    const normGain = ac.createGain(); normGain.gain.value = 1;
    src.connect(hp).connect(mid).connect(lp);
    lp.connect(normGain).connect(ac.destination);
    lp.connect(split);
    split.connect(sideGain, 0);
    split.connect(invR, 1); invR.connect(sideGain);
    sideGain.connect(ac.destination);
    SD.fxNodes = { hp, mid, lp, normGain, sideGain };
    applyEqMode(SD.eqMode);
  } catch (e) {}
}
function applyEqMode(mode) {
  SD.eqMode = mode;
  const fx = SD.fxNodes, ac = A.ctx();
  if (!fx || !ac) return;
  const t = ac.currentTime;
  if (mode === "guitar") {
    fx.hp.frequency.setTargetAtTime(220, t, .03);
    fx.mid.gain.setTargetAtTime(6.5, t, .03);
    fx.lp.frequency.setTargetAtTime(5200, t, .03);
    fx.normGain.gain.setTargetAtTime(1, t, .03);
    fx.sideGain.gain.setTargetAtTime(0, t, .03);
  } else if (mode === "sides") {
    fx.hp.frequency.setTargetAtTime(160, t, .03);
    fx.mid.gain.setTargetAtTime(3.5, t, .03);
    fx.lp.frequency.setTargetAtTime(6500, t, .03);
    fx.normGain.gain.setTargetAtTime(0, t, .03);
    fx.sideGain.gain.setTargetAtTime(1.15, t, .03);
  } else {
    fx.hp.frequency.setTargetAtTime(20, t, .03);
    fx.mid.gain.setTargetAtTime(0, t, .03);
    fx.lp.frequency.setTargetAtTime(20000, t, .03);
    fx.normGain.gain.setTargetAtTime(1, t, .03);
    fx.sideGain.gain.setTargetAtTime(0, t, .03);
  }
}

function ensureAudio() {
  if (SD.audio) return SD.audio;
  const a = new Audio();
  a.preload = "metadata";
  a.preservesPitch = true;
  a.webkitPreservesPitch = true;
  a.mozPreservesPitch = true;
  a.playbackRate = SD.rate;
  a.volume = SD.vol;
  a.addEventListener("timeupdate", checkLoop);
  a.addEventListener("ended", () => {
    if (SD.loop && SD.a != null) { a.currentTime = SD.a; a.play().catch(() => {}); }
    else paintPlayBtn();
  });
  a.addEventListener("loadedmetadata", () => paintAll());
  a.addEventListener("play", () => { paintPlayBtn(); startRaf(); });
  a.addEventListener("pause", () => { paintPlayBtn(); stopRaf(); });
  SD.audio = a;
  return a;
}

function fmtT(sec) {
  if (!isFinite(sec) || sec < 0) return "0:00.0";
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60), d = Math.floor((sec % 1) * 10);
  return `${m}:${String(s).padStart(2, "0")}.${d}`;
}

function checkLoop() {
  const a = SD.audio;
  if (!a || !SD.loop || SD.a == null || SD.b == null || SD.b <= SD.a + .25) return;
  if (a.currentTime >= SD.b || a.currentTime < SD.a - .15) {
    a.currentTime = SD.a;
  }
}

function startRaf() {
  stopRaf();
  const step = () => {
    checkLoop();
    paintPos();
    if (SD.audio && !SD.audio.paused && SD.ui) SD.raf = requestAnimationFrame(step);
    else SD.raf = 0;
  };
  SD.raf = requestAnimationFrame(step);
}
function stopRaf() { if (SD.raf) { cancelAnimationFrame(SD.raf); SD.raf = 0; } }

export function stopSlowdowner() {
  if (SD.starting) return;
  if (SD.audio && !SD.audio.paused) SD.audio.pause();
  stopRaf();
  paintPlayBtn();
}
window.addEventListener("riff:stop-audio", () => stopSlowdowner());

function loadFile(file) {
  if (!file) return;
  const a = ensureAudio();
  a.pause();
  if (SD.url) { try { URL.revokeObjectURL(SD.url); } catch (e) {} }
  SD.url = URL.createObjectURL(file);
  SD.name = file.name;
  SD.a = null; SD.b = null; SD.markers = [];
  a.src = SD.url;
  a.playbackRate = SD.rate;
  a.preservesPitch = true; a.webkitPreservesPitch = true; a.mozPreservesPitch = true;
  a.load();
  paintAll();
  toast(`Cargado: ${file.name}`);
}

function togglePlay() {
  const a = ensureAudio();
  if (!SD.url) { toast("Primero elige o arrastra un archivo de audio (MP3, WAV, M4A…)"); return; }
  if (!a.paused) { a.pause(); return; }
  SD.starting = true;
  window.dispatchEvent(new Event("riff:stop-audio"));
  window.dispatchEvent(new Event("riff:stop-seq"));
  window.dispatchEvent(new Event("riff:stop-rasgueo"));
  window.dispatchEvent(new Event("riff:stop-cambios"));
  window.dispatchEvent(new Event("riff:stop-tabs"));
  SD.starting = false;
  if (SD.loop && SD.a != null && SD.b != null && SD.b > SD.a + .25 && (a.currentTime < SD.a || a.currentTime >= SD.b)) {
    a.currentTime = SD.a;
  }
  ensureAudioFx();
  a.playbackRate = SD.rate;
  a.play().catch(() => toast("No pude reproducir este archivo en el navegador."));
}

function setRate(v) {
  SD.rate = Math.max(.4, Math.min(1.25, Math.round(v * 100) / 100));
  if (SD.audio) {
    SD.audio.preservesPitch = true; SD.audio.webkitPreservesPitch = true; SD.audio.mozPreservesPitch = true;
    SD.audio.playbackRate = SD.rate;
  }
  if (!SD.ui) return;
  $("#sdRateVal", SD.ui).textContent = Math.round(SD.rate * 100) + "%";
  $("#sdRate", SD.ui).value = String(SD.rate);
  SD.ui.querySelectorAll("[data-sdrate]").forEach(b => b.classList.toggle("on", Math.abs(+b.dataset.sdrate - SD.rate) < .01));
}

function paintPlayBtn() {
  if (!SD.ui) return;
  const playing = SD.audio && !SD.audio.paused;
  const b = $("#sdPlay", SD.ui);
  if (b) b.textContent = playing ? "⏸ Pausar" : "▶ Reproducir";
}

function paintPos() {
  if (!SD.ui) return;
  const a = SD.audio, dur = a && isFinite(a.duration) && a.duration > 0 ? a.duration : 0;
  const cur = a ? a.currentTime : 0;
  const pct = dur ? Math.max(0, Math.min(100, cur / dur * 100)) : 0;
  const tm = $("#sdTime", SD.ui); if (tm) tm.textContent = `${fmtT(cur)} / ${fmtT(dur)}`;
  const fill = $("#sdFill", SD.ui); if (fill) fill.style.width = pct + "%";
  const head = $("#sdHead", SD.ui); if (head) head.style.left = pct + "%";
}

function paintMarkers() {
  if (!SD.ui) return;
  const a = SD.audio, dur = a && isFinite(a.duration) && a.duration > 0 ? a.duration : 0;
  const pinA = $("#sdPinA", SD.ui), pinB = $("#sdPinB", SD.ui), zone = $("#sdLoopZone", SD.ui);
  const pA = dur && SD.a != null ? Math.max(0, Math.min(100, SD.a / dur * 100)) : null;
  const pB = dur && SD.b != null ? Math.max(0, Math.min(100, SD.b / dur * 100)) : null;
  pinA.hidden = pA == null; if (pA != null) pinA.style.left = pA + "%";
  pinB.hidden = pB == null; if (pB != null) pinB.style.left = pB + "%";
  const valid = pA != null && pB != null && SD.b > SD.a + .25;
  zone.hidden = !valid;
  if (valid) { zone.style.left = pA + "%"; zone.style.width = Math.max(.5, pB - pA) + "%"; }
  $("#sdBtnA", SD.ui).textContent = SD.a != null ? `A · ${fmtT(SD.a)}` : "Marcar A";
  $("#sdBtnB", SD.ui).textContent = SD.b != null ? `B · ${fmtT(SD.b)}` : "Marcar B";
}

function paintSectionMarkers() {
  if (!SD.ui) return;
  const box = $("#sdSecList", SD.ui); if (!box) return;
  box.innerHTML = SD.markers.length ? SD.markers.map((m, i) => `<span class="row" style="gap:3px;flex-wrap:nowrap"><button class="btn small" data-sdj="${i}">${esc(m.label)} · ${fmtT(m.t)}</button><button class="icon-btn sm" data-sdd="${i}" aria-label="Quitar marcador">✕</button></span>`).join("") : `<span class="note">Guarda puntos rápidos (Intro, Solo, Outro) para saltar en 1 clic.</span>`;
  box.querySelectorAll("[data-sdj]").forEach(b => b.onclick = () => { if (SD.audio) { SD.audio.currentTime = SD.markers[+b.dataset.sdj].t; paintPos(); } });
  box.querySelectorAll("[data-sdd]").forEach(b => b.onclick = () => { SD.markers.splice(+b.dataset.sdd, 1); paintSectionMarkers(); });
}

function paintAll() {
  if (!SD.ui) return;
  $("#sdName", SD.ui).textContent = SD.name || "Ningún archivo cargado todavía";
  $("#sdLoop", SD.ui).checked = SD.loop;
  $("#sdVol", SD.ui).value = String(SD.vol);
  SD.ui.querySelectorAll("[data-sdeq]").forEach(b => b.setAttribute("aria-checked", b.dataset.sdeq === SD.eqMode));
  setRate(SD.rate);
  paintPlayBtn();
  paintPos();
  paintMarkers();
  paintSectionMarkers();
}

export function openSlowdowner() {
  ensureAudio();
  const { body } = sheet("Tocar sobre tu audio · Slowdowner A–B", () => {
    if (SD.audio && !SD.audio.paused) SD.audio.pause();
    stopRaf();
    SD.ui = null;
  });
  body.closest(".sheet").classList.add("wide");
  SD.ui = body;
  const presets = [.5, .65, .75, .85, 1, 1.1];
  body.innerHTML = `
    <p class="sheet-lead">Suelta cualquier archivo <b>MP3, WAV, OGG o M4A</b> de tu computadora para practicar encima más lento <b>sin cambiar la afinación</b> y repetir cualquier solo o riff en bucle A–B. Todo se queda 100% local en tu equipo.</p>
    <div class="sd-drop" id="sdDrop" tabindex="0" role="button" aria-label="Elegir o soltar archivo de audio">
      <input type="file" id="sdFile" accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac" hidden>
      <div><b id="sdName">${esc(SD.name || "Ningún archivo cargado todavía")}</b><small class="note">Haz clic aquí o arrastra un MP3 / WAV / M4A</small></div>
      <span class="btn small">Elegir audio</span>
    </div>
    <div class="sd-bar-wrap">
      <div class="row between"><span class="label">Línea de tiempo y bucle A–B</span><span class="num note" id="sdTime">0:00.0 / 0:00.0</span></div>
      <div class="sd-track" id="sdTrack" title="Haz clic para saltar a ese segundo">
        <div class="sd-fill" id="sdFill"></div>
        <div class="sd-loop" id="sdLoopZone" hidden></div>
        <div class="sd-pin a" id="sdPinA" hidden>A</div>
        <div class="sd-pin b" id="sdPinB" hidden>B</div>
        <div class="sd-head" id="sdHead"></div>
      </div>
    </div>
    <div class="row between" style="gap:8px;flex-wrap:wrap">
      <div class="row" style="gap:6px">
        <button class="btn small" id="sdBack" title="Retroceder 5 segundos">−5 s</button>
        <button class="btn primary" id="sdPlay">▶ Reproducir</button>
        <button class="btn small" id="sdFwd" title="Avanzar 5 segundos">+5 s</button>
      </div>
      <div class="row" style="gap:6px;flex-wrap:wrap">
        <button class="btn small" id="sdBtnA" title="Marcar inicio del bucle en el segundo actual">Marcar A</button>
        <button class="btn small" id="sdBtnB" title="Marcar fin del bucle en el segundo actual">Marcar B</button>
        <label class="chip-toggle"><input type="checkbox" id="sdLoop"> Loop A–B</label>
        <button class="btn small ghost" id="sdClearAB">Limpiar A–B</button>
      </div>
    </div>
    <div class="ms-block">
      <div class="row between"><b>Velocidad (misma afinación)</b><span class="num" id="sdRateVal">100%</span></div>
      <div class="sd-presets">${presets.map(r => `<button class="btn small" data-sdrate="${r}">${Math.round(r * 100)}%</button>`).join("")}</div>
      <input type="range" id="sdRate" min="0.4" max="1.25" step="0.05" value="${SD.rate}" style="width:100%;accent-color:var(--accent)">
    </div>
    <div class="ms-block">
      <div class="row between"><b>Enfoque de guitarra (EQ en vivo)</b>
        <div class="seg" role="radiogroup" style="flex:0 0 auto">
          <button role="radio" data-sdeq="normal" aria-checked="${SD.eqMode === "normal"}">Original</button>
          <button role="radio" data-sdeq="guitar" aria-checked="${SD.eqMode === "guitar"}">Enfocar Guitarra</button>
          <button role="radio" data-sdeq="sides" aria-checked="${SD.eqMode === "sides"}">Atenuar Voz/Centro</button>
        </div>
      </div>
      <div class="row between" style="gap:6px;flex-wrap:wrap">
        <span class="label">Marcadores de sección</span>
        <div class="row" style="gap:5px">${["Intro", "Verso", "Coro", "Solo"].map(lb => `<button class="btn small" data-sdmark="${lb}">+ ${lb}</button>`).join("")}</div>
      </div>
      <div class="row" id="sdSecList" style="gap:6px;flex-wrap:wrap"></div>
    </div>
    <label class="ms-meter">Volumen <input type="range" id="sdVol" min="0.05" max="1" step="0.05" value="${SD.vol}" style="accent-color:var(--amber-2)"></label>
    <div class="row sheet-foot"><button class="btn primary" data-close>Cerrar</button></div>`;

  const drop = $("#sdDrop", body), fileIn = $("#sdFile", body);
  drop.onclick = () => fileIn.click();
  drop.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileIn.click(); } };
  drop.ondragover = e => { e.preventDefault(); drop.classList.add("over"); };
  drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove("over"); if (e.dataTransfer?.files?.[0]) loadFile(e.dataTransfer.files[0]); };
  fileIn.onchange = () => { if (fileIn.files?.[0]) loadFile(fileIn.files[0]); fileIn.value = ""; };

  const track = $("#sdTrack", body);
  const seekAt = clientX => {
    const a = SD.audio; if (!a || !isFinite(a.duration) || !a.duration) return;
    const r = track.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    a.currentTime = frac * a.duration;
    paintPos();
  };
  track.addEventListener("pointerdown", e => {
    seekAt(e.clientX);
    const move = ev => seekAt(ev.clientX);
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  });

  $("#sdPlay", body).onclick = togglePlay;
  $("#sdBack", body).onclick = () => { if (SD.audio) { SD.audio.currentTime = Math.max(0, SD.audio.currentTime - 5); paintPos(); } };
  $("#sdFwd", body).onclick = () => { if (SD.audio && isFinite(SD.audio.duration)) { SD.audio.currentTime = Math.min(SD.audio.duration, SD.audio.currentTime + 5); paintPos(); } };
  $("#sdBtnA", body).onclick = () => {
    if (!SD.url) return;
    SD.a = SD.audio.currentTime;
    if (SD.b != null && SD.b <= SD.a + .25) SD.b = null;
    paintMarkers();
  };
  $("#sdBtnB", body).onclick = () => {
    if (!SD.url) return;
    const cur = SD.audio.currentTime;
    if (SD.a == null) SD.a = Math.max(0, cur - 4);
    if (cur <= SD.a + .25) { toast("Marca B después de A"); return; }
    SD.b = cur; SD.loop = true; $("#sdLoop", body).checked = true;
    paintMarkers();
  };
  $("#sdLoop", body).onchange = e => { SD.loop = e.target.checked; };
  $("#sdClearAB", body).onclick = () => { SD.a = null; SD.b = null; paintMarkers(); };
  body.querySelectorAll("[data-sdrate]").forEach(b => b.onclick = () => setRate(+b.dataset.sdrate));
  $("#sdRate", body).oninput = e => setRate(+e.target.value);
  $("#sdVol", body).oninput = e => { SD.vol = +e.target.value; if (SD.audio) SD.audio.volume = SD.vol; };
  body.querySelectorAll("[data-sdeq]").forEach(b => b.onclick = () => {
    ensureAudioFx(); applyEqMode(b.dataset.sdeq);
    body.querySelectorAll("[data-sdeq]").forEach(x => x.setAttribute("aria-checked", x === b));
  });
  body.querySelectorAll("[data-sdmark]").forEach(b => b.onclick = () => {
    if (!SD.url || !SD.audio) { toast("Primero carga un archivo de audio"); return; }
    SD.markers.push({ label: b.dataset.sdmark, t: SD.audio.currentTime });
    paintSectionMarkers();
  });

  paintAll();
}

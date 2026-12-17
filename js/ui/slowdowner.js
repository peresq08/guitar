// Reproductor local Slowdowner + Loop A–B ("Tocar sobre tu audio").
// Carga cualquier MP3/WAV/OGG/M4A local sin subirlo a ningún servidor, cambia la velocidad
// manteniendo la afinación (preservesPitch = true) y permite marcar bucles precisos A–B.
import { esc, toast, $ } from "../store.js";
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
  raf: 0,
  starting: false,
  ui: null,
};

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
  SD.a = null; SD.b = null;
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

function paintAll() {
  if (!SD.ui) return;
  $("#sdName", SD.ui).textContent = SD.name || "Ningún archivo cargado todavía";
  $("#sdLoop", SD.ui).checked = SD.loop;
  $("#sdVol", SD.ui).value = String(SD.vol);
  setRate(SD.rate);
  paintPlayBtn();
  paintPos();
  paintMarkers();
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

  paintAll();
}

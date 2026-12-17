// Looper Profesional de 4 Pistas sincronizado al BPM:
// Grabación por micrófono/interfaz con cuenta regresiva, overdub sincronizado, forma de onda en vivo,
// batería integrada opcional, Mute/Solo/Volumen por pista y exportación real a WAV estéreo.
import { esc, toast, $ } from "../store.js";
import * as A from "../audio.js";
import { sheet } from "./calib.js";

const DRUM_PAT = {
  none:   null,
  rock:   { k: "x.......x.x.....", s: "....x.......x...", h: "x.x.x.x.x.x.x.x." },
  funk:   { k: "x..x..x...x.....", s: "....x..x....x...", h: "xxxxxxxxxxxxxxxx" },
  ballad: { k: "x.........x.....", s: "........x.......", h: "x...x...x...x..." },
  blues:  { k: "x.......x.......", s: "....x.......x...", h: "x.x.x.x.x.x.x.x." },
};

const LP = {
  bpm: 96,
  bars: 4,
  drums: "rock",
  play: false,
  recTrack: -1,
  counting: false,
  t0: 0,
  loopDur: 10,
  timer: null,
  raf: 0,
  step: 0,
  nextStep: 0,
  stream: null,
  mr: null,
  chunks: [],
  ui: null,
  tracks: [
    { name: "Pista 1 · Rítmica", buf: null, vol: .9, mute: false, solo: false, src: null, gain: null },
    { name: "Pista 2 · Armonía / Bajo", buf: null, vol: .9, mute: false, solo: false, src: null, gain: null },
    { name: "Pista 3 · Arpegio / Textura", buf: null, vol: .85, mute: false, solo: false, src: null, gain: null },
    { name: "Pista 4 · Solo / Melodía", buf: null, vol: .9, mute: false, solo: false, src: null, gain: null },
  ],
};

function calcLoopDur() { return (60 / LP.bpm) * 4 * LP.bars; }

function stopSources() {
  LP.tracks.forEach(tr => {
    try { tr.src?.stop(); tr.src?.disconnect(); tr.gain?.disconnect(); } catch (e) {}
    tr.src = null; tr.gain = null;
  });
}

function updateGains() {
  const anySolo = LP.tracks.some(t => t.solo && t.buf);
  const a = A.ctx();
  LP.tracks.forEach(tr => {
    if (!tr.gain || !a) return;
    const on = !tr.mute && (!anySolo || tr.solo);
    tr.gain.gain.setTargetAtTime(on ? tr.vol : 0, a.currentTime, .02);
  });
}

function startTrackSource(tr, when) {
  const a = A.ctx(); if (!a || !tr.buf) return;
  try { tr.src?.stop(); } catch (e) {}
  const src = a.createBufferSource();
  src.buffer = tr.buf;
  src.loop = true;
  src.loopStart = 0;
  src.loopEnd = Math.min(tr.buf.duration, LP.loopDur);
  const g = a.createGain();
  const anySolo = LP.tracks.some(t => t.solo && t.buf);
  g.gain.value = !tr.mute && (!anySolo || tr.solo) ? tr.vol : 0;
  src.connect(g).connect(a.destination);
  src.start(when);
  tr.src = src; tr.gain = g;
}

function stopTransport() {
  LP.play = false; LP.counting = false;
  if (LP.timer) { clearInterval(LP.timer); LP.timer = null; }
  if (LP.raf) { cancelAnimationFrame(LP.raf); LP.raf = 0; }
  if (LP.mr && LP.mr.state === "recording") { try { LP.mr.stop(); } catch (e) {} }
  LP.recTrack = -1;
  stopSources();
  paintControls();
}

function startTransport() {
  const a = A.ctx(); if (!a) return;
  window.dispatchEvent(new Event("riff:stop-audio"));
  window.dispatchEvent(new Event("riff:stop-seq"));
  window.dispatchEvent(new Event("riff:stop-rasgueo"));
  window.dispatchEvent(new Event("riff:stop-cambios"));
  window.dispatchEvent(new Event("riff:stop-tabs"));
  LP.loopDur = calcLoopDur();
  LP.t0 = a.currentTime + .08;
  LP.step = 0;
  LP.nextStep = LP.t0;
  LP.play = true;
  LP.tracks.forEach(tr => { if (tr.buf) startTrackSource(tr, LP.t0); });
  LP.timer = setInterval(drumTick, 25);
  startRaf();
  paintControls();
}

function drumTick() {
  const a = A.ctx(); if (!a || !LP.play) return;
  const pat = DRUM_PAT[LP.drums];
  const stepDur = 60 / LP.bpm / 4;
  while (LP.nextStep < a.currentTime + .12) {
    if (pat) {
      const s = LP.step % 16;
      if (pat.k[s] === "x") A.kick(LP.nextStep, .72);
      if (pat.s[s] === "x") A.snare(LP.nextStep, .66);
      if (pat.h[s] === "x") A.hat(LP.nextStep, s % 4 === 0 ? .55 : .35);
    }
    LP.nextStep += stepDur;
    LP.step = (LP.step + 1) % (LP.bars * 16);
  }
}

async function ensureStream() {
  if (LP.stream) return LP.stream;
  if (!navigator.mediaDevices?.getUserMedia) return null;
  try {
    LP.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    return LP.stream;
  } catch (e) { return null; }
}

async function recordTrack(idx) {
  const a = A.ctx(); if (!a) return;
  if (LP.recTrack >= 0) { toast("Ya hay una pista grabando"); return; }
  const st = await ensureStream();
  if (!st) { toast("No pude abrir el micrófono para grabar el loop"); return; }
  if (typeof MediaRecorder === "undefined") { toast("Este navegador no soporta MediaRecorder"); return; }

  LP.loopDur = calcLoopDur();
  LP.recTrack = idx;
  LP.counting = true;
  paintControls();

  const beat = 60 / LP.bpm;
  const tStart = a.currentTime + .12;
  // Cuenta regresiva de 4 tiempos antes de grabar
  for (let i = 0; i < 4; i++) A.click(i === 0, tStart + i * beat, .9);
  const waitMs = Math.max(50, Math.round((tStart + 4 * beat - a.currentTime) * 1000));

  setTimeout(() => {
    if (LP.recTrack !== idx) return;
    LP.counting = false;
    if (!LP.play) startTransport();
    LP.chunks = [];
    const mr = new MediaRecorder(st);
    LP.mr = mr;
    mr.ondataavailable = e => { if (e.data?.size) LP.chunks.push(e.data); };
    mr.onstop = async () => {
      const blob = new Blob(LP.chunks, { type: mr.mimeType || "audio/webm" });
      LP.recTrack = -1;
      try {
        const ab = await blob.arrayBuffer();
        const decoded = await a.decodeAudioData(ab);
        LP.tracks[idx].buf = decoded;
        if (LP.play) {
          // Sincronizar al ciclo actual del looper
          const elapsed = (a.currentTime - LP.t0) % LP.loopDur;
          const nextCycle = a.currentTime + (LP.loopDur - elapsed);
          startTrackSource(LP.tracks[idx], nextCycle);
        }
        toast(`${LP.tracks[idx].name} grabada ✓`);
      } catch (e) {
        toast("No pude decodificar el audio grabado");
      }
      paintAll();
    };
    mr.start();
    paintControls();
    setTimeout(() => {
      if (mr.state === "recording") mr.stop();
    }, Math.round(LP.loopDur * 1000));
  }, waitMs);
}

function drawWave(cv, buf, progress = -1) {
  if (!cv) return;
  const g = cv.getContext("2d"), w = cv.width, h = cv.height, mid = h / 2;
  g.clearRect(0, 0, w, h);
  g.strokeStyle = "rgba(255,255,255,.1)";
  g.beginPath(); g.moveTo(0, mid); g.lineTo(w, mid); g.stroke();
  if (buf) {
    const ch = buf.getChannelData(0), step = Math.max(1, Math.floor(ch.length / w));
    g.fillStyle = "rgba(242,163,58,.65)";
    for (let x = 0; x < w; x += 2) {
      let peak = 0;
      for (let k = 0; k < step; k++) { const v = Math.abs(ch[x * step + k] || 0); if (v > peak) peak = v; }
      const bh = Math.max(2, peak * (h - 6));
      g.fillRect(x, mid - bh / 2, 1.5, bh);
    }
  }
  if (progress >= 0) {
    const px = progress * w;
    g.fillStyle = "#fff";
    g.fillRect(px - 1, 0, 2, h);
  }
}

function startRaf() {
  if (LP.raf) cancelAnimationFrame(LP.raf);
  const loop = () => {
    if (!LP.ui || !LP.play) { LP.raf = 0; return; }
    const a = A.ctx();
    const prog = a ? (((a.currentTime - LP.t0) % LP.loopDur) + LP.loopDur) % LP.loopDur / LP.loopDur : 0;
    LP.tracks.forEach((tr, i) => drawWave($(`#lpWave${i}`, LP.ui), tr.buf, prog));
    const barEl = $("#lpBarFill", LP.ui);
    if (barEl) barEl.style.width = (prog * 100).toFixed(1) + "%";
    LP.raf = requestAnimationFrame(loop);
  };
  LP.raf = requestAnimationFrame(loop);
}

async function exportWav() {
  const active = LP.tracks.filter(t => t.buf && !t.mute);
  if (!active.length) { toast("Graba al menos una pista antes de exportar"); return; }
  const sr = active[0].buf.sampleRate || 44100;
  const len = Math.max(1, Math.round(LP.loopDur * sr));
  const off = new OfflineAudioContext(2, len, sr);
  const anySolo = active.some(t => t.solo);
  active.forEach(tr => {
    if (anySolo && !tr.solo) return;
    const s = off.createBufferSource(); s.buffer = tr.buf;
    const g = off.createGain(); g.gain.value = tr.vol;
    s.connect(g).connect(off.destination);
    s.start(0);
  });
  const rendered = await off.startRendering();
  const wavBlob = encodeWav(rendered);
  const url = URL.createObjectURL(wavBlob);
  const a = document.createElement("a");
  a.href = url; a.download = `riff-loop-${LP.bpm}bpm.wav`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast("Loop exportado en WAV ✓");
}

function encodeWav(buf) {
  const numCh = buf.numberOfChannels, sr = buf.sampleRate, len = buf.length;
  const dataLen = len * numCh * 2, ab = new ArrayBuffer(44 + dataLen), v = new DataView(ab);
  const str = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + dataLen, true); str(8, "WAVE");
  str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, numCh, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * numCh * 2, true); v.setUint16(32, numCh * 2, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, dataLen, true);
  let pos = 44;
  for (let i = 0; i < len; i++) {
    for (let ch = 0; ch < numCh; ch++) {
      const sample = Math.max(-1, Math.min(1, buf.getChannelData(ch)[i]));
      v.setInt16(pos, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
      pos += 2;
    }
  }
  return new Blob([ab], { type: "audio/wav" });
}

function paintControls() {
  if (!LP.ui) return;
  const pb = $("#lpPlay", LP.ui);
  if (pb) pb.textContent = LP.play ? "■ Detener" : "▶ Reproducir";
  LP.tracks.forEach((tr, i) => {
    const rb = $(`#lpRec${i}`, LP.ui);
    if (rb) {
      const isMe = LP.recTrack === i;
      rb.textContent = isMe ? (LP.counting ? "1-2-3-4…" : "● Grabando") : (tr.buf ? "Regrabar" : "● Grabar");
      rb.classList.toggle("on", isMe);
    }
  });
}

function paintAll() {
  if (!LP.ui) return;
  LP.tracks.forEach((tr, i) => {
    drawWave($(`#lpWave${i}`, LP.ui), tr.buf, -1);
    $(`#lpMute${i}`, LP.ui)?.classList.toggle("on", tr.mute);
    $(`#lpSolo${i}`, LP.ui)?.classList.toggle("on", tr.solo);
    const st = $(`#lpSt${i}`, LP.ui);
    if (st) st.textContent = tr.buf ? `${tr.buf.duration.toFixed(1)} s` : "Vacía";
  });
  paintControls();
}

export function openLooper() {
  const { body } = sheet("Looper Estéreo · 4 Pistas", () => {
    stopTransport();
    LP.ui = null;
  });
  body.closest(".sheet").classList.add("wide");
  LP.ui = body;

  body.innerHTML = `
    <p class="sheet-lead">Graba capas de guitarra sincronizadas al tempo (ritmo, armonía, arpegio y solo) con batería integrada y exporta tu idea en <b>WAV</b>. <b>Usa audífonos</b> para capas limpias.</p>
    <div class="row between" style="gap:8px;flex-wrap:wrap">
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button class="btn primary" id="lpPlay">▶ Reproducir</button>
        <label class="field" style="flex-direction:row;align-items:center;gap:6px">BPM <input type="number" id="lpBpm" min="50" max="180" value="${LP.bpm}" style="width:74px;min-height:38px;padding:4px 8px"></label>
        <select id="lpBars" aria-label="Compases del bucle" style="min-height:38px;padding:4px 8px">
          ${[1, 2, 4, 8].map(n => `<option value="${n}" ${LP.bars === n ? "selected" : ""}>${n} ${n === 1 ? "compás" : "compases"}</option>`).join("")}
        </select>
        <select id="lpDrums" aria-label="Batería guía" style="min-height:38px;padding:4px 8px">
          <option value="rock" ${LP.drums === "rock" ? "selected" : ""}>Batería: Rock</option>
          <option value="funk" ${LP.drums === "funk" ? "selected" : ""}>Batería: Funk</option>
          <option value="ballad" ${LP.drums === "ballad" ? "selected" : ""}>Batería: Balada</option>
          <option value="blues" ${LP.drums === "blues" ? "selected" : ""}>Batería: Blues</option>
          <option value="none" ${LP.drums === "none" ? "selected" : ""}>Sin batería</option>
        </select>
      </div>
      <div class="row" style="gap:6px">
        <button class="btn small" id="lpExport">⬇ Exportar WAV</button>
        <button class="btn small ghost" id="lpClearAll">Limpiar todo</button>
      </div>
    </div>
    <div class="bar"><div id="lpBarFill" style="width:0%"></div></div>
    <div class="lp-tracks">${LP.tracks.map((tr, i) => `
      <div class="lp-track">
        <div class="lp-meta">
          <b>${esc(tr.name)}</b><small class="num note" id="lpSt${i}">Vacía</small>
          <div class="row" style="gap:5px;margin-left:auto">
            <button class="btn small lp-rec" id="lpRec${i}" data-lprec="${i}">● Grabar</button>
            <button class="btn small lp-ms" id="lpMute${i}" data-lpm="${i}" title="Silenciar pista">M</button>
            <button class="btn small lp-ms" id="lpSolo${i}" data-lps="${i}" title="Escuchar solo esta pista">S</button>
            <button class="icon-btn sm" data-lpx="${i}" title="Borrar pista" aria-label="Borrar ${esc(tr.name)}">✕</button>
          </div>
        </div>
        <div class="lp-body">
          <canvas class="lp-wave" id="lpWave${i}" width="460" height="44"></canvas>
          <input type="range" class="lp-vol" data-lpv="${i}" min="0" max="1.2" step="0.05" value="${tr.vol}" aria-label="Volumen ${esc(tr.name)}">
        </div>
      </div>`).join("")}</div>
    <div class="row sheet-foot"><button class="btn primary" data-close>Cerrar</button></div>`;

  $("#lpPlay", body).onclick = () => LP.play ? stopTransport() : startTransport();
  $("#lpBpm", body).onchange = e => { LP.bpm = Math.max(50, Math.min(180, +e.target.value || 96)); e.target.value = LP.bpm; LP.loopDur = calcLoopDur(); if (LP.play) { stopTransport(); startTransport(); } };
  $("#lpBars", body).onchange = e => { LP.bars = +e.target.value; LP.loopDur = calcLoopDur(); if (LP.play) { stopTransport(); startTransport(); } };
  $("#lpDrums", body).onchange = e => { LP.drums = e.target.value; };
  $("#lpExport", body).onclick = exportWav;
  $("#lpClearAll", body).onclick = () => {
    stopTransport();
    LP.tracks.forEach(t => { t.buf = null; t.mute = false; t.solo = false; });
    paintAll();
    toast("Todas las pistas borradas");
  };
  body.querySelectorAll("[data-lprec]").forEach(b => b.onclick = () => recordTrack(+b.dataset.lprec));
  body.querySelectorAll("[data-lpm]").forEach(b => b.onclick = () => { const t = LP.tracks[+b.dataset.lpm]; t.mute = !t.mute; updateGains(); paintAll(); });
  body.querySelectorAll("[data-lps]").forEach(b => b.onclick = () => { const t = LP.tracks[+b.dataset.lps]; t.solo = !t.solo; updateGains(); paintAll(); });
  body.querySelectorAll("[data-lpx]").forEach(b => b.onclick = () => {
    const t = LP.tracks[+b.dataset.lpx];
    try { t.src?.stop(); } catch (e) {}
    t.buf = null; t.src = null; paintAll();
  });
  body.querySelectorAll("[data-lpv]").forEach(inp => inp.oninput = e => { LP.tracks[+inp.dataset.lpv].vol = +e.target.value; updateGains(); });

  paintAll();
}

// Motor de audio: clic, guitarra sintetizada (Karplus-Strong), batería, bajo y micrófono.
let ac = null, master = null, noiseBuf = null;

export function ctx() {
  if (!ac) {
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" });
      master = ac.createDynamicsCompressor(); master.threshold.value = -10; master.ratio.value = 4;
      master.connect(ac.destination);
    } catch (e) { return null; }
  }
  if (ac.state === "suspended") ac.resume();
  return ac;
}
export const now = () => (ac ? ac.currentTime : 0);

export function beep(freq = 880, dur = .06, when = 0, vol = .35, type = "square") {
  const a = ctx(); if (!a) return; const t = when || a.currentTime;
  const o = a.createOscillator(), g = a.createGain(); o.frequency.value = freq; o.type = type;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + .02);
}
export function click(accent, when, vol = 1) {
  beep(accent ? 1500 : 1000, .035, when, (accent ? .5 : .3) * vol);
}
export function chime() { const t = now(); beep(660, .16, t + .01, .3, "triangle"); beep(990, .3, t + .18, .3, "triangle"); }

/* ---- Guitarra sintetizada ---- */
const ksCache = new Map();
const distCache = new Map();
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function distortionCurve(amount = 6) {
  if (distCache.has(amount)) return distCache.get(amount);
  const n = 256, c = new Float32Array(n), norm = Math.tanh(amount) || 1;
  for (let i = 0; i < n; i++) { const x = (i * 2) / n - 1; c[i] = Math.tanh(x * amount) / norm; }
  distCache.set(amount, c);
  return c;
}
function makeToneChain(a, tone, pm, harm, out) {
  let head = out, tail = out;
  const link = node => { tail.connect(node); tail = node; };
  if (harm) {
    const hp = a.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 650;
    head = hp; tail = hp;
  } else if (tone === "crunch" || tone === "limpia") {
    const hp = a.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 90;
    head = hp; tail = hp;
  } else {
    const lp = a.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = pm ? 780 : 3800;
    return { head: lp, tail: lp };
  }
  if (tone === "crunch") {
    const ws = a.createWaveShaper(); ws.curve = distortionCurve(5.5); ws.oversample = "2x";
    const gain = a.createGain(); gain.gain.value = .62;
    link(ws); link(gain);
  }
  const lp = a.createBiquadFilter(); lp.type = "lowpass";
  lp.frequency.value = pm ? (tone === "crunch" ? 1100 : 850) : tone === "crunch" ? 2500 : tone === "limpia" ? 5200 : 3800;
  link(lp);
  return { head, tail };
}
function ksBuffer(midi) {
  if (ksCache.has(midi)) return ksCache.get(midi);
  const a = ctx(), sr = a.sampleRate, len = Math.floor(sr * 2.6), buf = a.createBuffer(1, len, sr), y = buf.getChannelData(0);
  const N = Math.max(2, Math.round(sr / mtof(midi)));
  let prev = 0;
  for (let i = 0; i < N; i++) { const w = Math.random() * 2 - 1; prev = prev * .55 + w * .45; y[i] = prev; }
  const decay = midi < 50 ? .9975 : midi < 60 ? .9965 : .995;
  for (let i = N; i < len; i++) y[i] = decay * .5 * (y[i - N] + y[i - N - 1 < 0 ? 0 : i - N - 1]);
  let peak = 0; for (let i = 0; i < N * 4; i++) peak = Math.max(peak, Math.abs(y[i]));
  if (peak > 0) for (let i = 0; i < len; i++) y[i] /= peak;
  ksCache.set(midi, buf); return buf;
}
export function pluck(midi, when, vol = .35, dur = 2.4, opts = {}) {
  const a = ctx(); if (!a) return; const t = when || a.currentTime;
  const { tone = "acustica", pm = false, bend = 0, slideTo = null, harm = false } = opts || {};
  const d = pm ? Math.min(dur, .22) : dur;
  const s = a.createBufferSource(); s.buffer = ksBuffer(midi);
  if (bend > 0) {
    s.playbackRate.setValueAtTime(1, t + Math.min(.03, d * .15));
    s.playbackRate.linearRampToValueAtTime(Math.pow(2, bend / 12), t + Math.min(d * .55, .25));
  } else if (slideTo != null && slideTo !== midi) {
    s.playbackRate.setValueAtTime(1, t + Math.min(.04, d * .2));
    s.playbackRate.linearRampToValueAtTime(Math.pow(2, (slideTo - midi) / 12), t + Math.min(d * .65, .22));
  }
  const g = a.createGain();
  if (pm) { g.gain.setValueAtTime(vol * .95, t); g.gain.setTargetAtTime(0, t + .04, .035); }
  else { g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(0, t + d * .8, .08); }
  const chain = makeToneChain(a, tone, pm, harm, g);
  s.connect(chain.head);
  if (chain.tail !== g) chain.tail.connect(g);
  g.connect(master); s.start(t); s.stop(t + d + .4);
}
export const TUNING = [40, 45, 50, 55, 59, 64];
export function strum(frets, when, { down = true, gap = .028, vol = .3, dur = 2.4, shift = 0, tone = "acustica" } = {}) {
  const a = ctx(); if (!a) return; const t = when || a.currentTime;
  const notes = [...frets].map((c, i) => c === "x" ? null : TUNING[i] + parseInt(c, 10) + shift).filter(n => n !== null);
  (down ? notes : notes.slice().reverse()).forEach((m, k) => pluck(m, t + k * gap, vol, dur, { tone }));
}

/* ---- Batería y bajo ---- */
function noise() {
  if (noiseBuf) return noiseBuf;
  const a = ctx(), len = a.sampleRate; noiseBuf = a.createBuffer(1, len, a.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; return noiseBuf;
}
export function kick(t, vol = 1) {
  const a = ctx(), o = a.createOscillator(), g = a.createGain();
  o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .12);
  g.gain.setValueAtTime(.9 * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .38);
  o.connect(g).connect(master); o.start(t); o.stop(t + .4);
}
export function snare(t, vol = 1) {
  const a = ctx(), s = a.createBufferSource(); s.buffer = noise();
  const f = a.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 1400;
  const g = a.createGain(); g.gain.setValueAtTime(.45 * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .2);
  s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + .22);
  const o = a.createOscillator(), og = a.createGain(); o.frequency.value = 190;
  og.gain.setValueAtTime(.3 * vol, t); og.gain.exponentialRampToValueAtTime(.001, t + .09);
  o.connect(og).connect(master); o.start(t); o.stop(t + .1);
}
export function hat(t, vol = 1, open = false) {
  const a = ctx(), s = a.createBufferSource(); s.buffer = noise();
  const f = a.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 7500;
  const g = a.createGain(), d = open ? .22 : .045; g.gain.setValueAtTime(.16 * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * .5); s.stop(t + d + .02);
}
export function crash(t, vol = 1) {
  const a = ctx(); if (!a) return;
  const s = a.createBufferSource(); s.buffer = noise();
  const bp = a.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 5200; bp.Q.value = .45;
  const hp = a.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 3200;
  const g = a.createGain(); g.gain.setValueAtTime(.28 * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .85);
  s.connect(bp).connect(hp).connect(g).connect(master); s.start(t, Math.random() * .2); s.stop(t + .9);
}
export function tom(freq = 140, t = 0, vol = 1) {
  const a = ctx(); if (!a) return; const w = t || a.currentTime;
  const o = a.createOscillator(), g = a.createGain();
  o.frequency.setValueAtTime(freq, w); o.frequency.exponentialRampToValueAtTime(freq * .46, w + .16);
  g.gain.setValueAtTime(.65 * vol, w); g.gain.exponentialRampToValueAtTime(.001, w + .24);
  o.connect(g).connect(master); o.start(w); o.stop(w + .26);
}
export function bass(midi, t, dur, vol = 1) {
  const a = ctx(), o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
  o.type = "sawtooth"; o.frequency.value = mtof(midi);
  f.type = "lowpass"; f.frequency.setValueAtTime(950, t); f.frequency.exponentialRampToValueAtTime(260, t + dur); f.Q.value = 2;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.34 * vol, t + .008); g.gain.setTargetAtTime(0, t + dur * .85, .03);
  o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + dur + .2);
}
// Teclado / pad cálido con ligero chorus ochentero para sostener la armonía de la banda
export function pad(midis, t, dur = 1.6, vol = 1) {
  const a = ctx(); if (!a || !midis?.length) return; const w = t || a.currentTime;
  const lp = a.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1350; lp.Q.value = .7;
  const g = a.createGain();
  const perNote = .09 * vol / Math.sqrt(midis.length);
  g.gain.setValueAtTime(.0001, w);
  g.gain.linearRampToValueAtTime(perNote * midis.length, w + Math.min(.09, dur * .25));
  g.gain.setTargetAtTime(.0001, w + dur * .82, .09);
  lp.connect(g).connect(master);
  for (const m of midis.slice(0, 4)) {
    const f0 = mtof(m < 48 ? m + 12 : m > 76 ? m - 12 : m);
    for (const det of [-5, 5]) {
      const o = a.createOscillator();
      o.type = det < 0 ? "triangle" : "sawtooth";
      o.frequency.value = f0; o.detune.value = det;
      const ng = a.createGain(); ng.gain.value = det < 0 ? .65 : .35;
      o.connect(ng).connect(lp);
      o.start(w); o.stop(w + dur + .35);
    }
  }
}
function normBass(m) {
  let b = m || 40;
  while (b > 43) b -= 12;
  while (b < 28) b += 12;
  return b;
}
function walkNote(b, nextRoot, fifth) {
  if (nextRoot == null) return fifth;
  const nb = normBass(nextRoot);
  if (nb === b) return fifth;
  return nb > b ? (nb - 1 >= 28 ? nb - 1 : b + 2) : (nb + 1 <= 45 ? nb + 1 : fifth);
}
// Banda virtual (batería, bajo y teclado opcional) para acompañar secuencias según el estilo del rasgueo
export function playBandSlot(style, rootMidi, stepInBar, spb, when, slotDur, vol = .7, opts = {}) {
  const a = ctx(); if (!a) return;
  const { drums = true, bass: bassOn = true, keys = false, chordMidis = null, nextRoot = null, isSectionStart = false, isFillBar = false } = opts || {};
  const b = normBass(rootMidi);
  const fifth = b + 7 <= 45 ? b + 7 : b - 5;
  const walk = walkNote(b, nextRoot, fifth);
  const beat = Math.floor(stepInBar / spb) % 4, sub = stepInBar % spb;
  const is8th = spb <= 2 || sub % 2 === 0;

  if (keys && chordMidis?.length && beat === 0 && sub === 0) {
    pad(chordMidis, when, slotDur * spb * 3.8, .55 * vol);
  }
  if (drums && isSectionStart && beat === 0 && sub === 0) crash(when, .65 * vol);

  // Redoble (fill) de batería en el 4º tiempo cada 4 compases
  const inFill = drums && isFillBar && beat === 3;
  if (inFill) {
    if (sub === 0) { snare(when, .75 * vol); tom(185, when, .6 * vol); }
    else if (spb >= 2 && sub === Math.floor(spb / 2)) tom(140, when, .68 * vol);
    else if (spb >= 4 && sub === 3) tom(105, when, .72 * vol);
  }

  if (style === "galope") {
    if (sub === 0 || sub === 2 || sub === 3) {
      if (drums && !inFill && (beat === 0 || beat === 2)) kick(when, (sub === 0 ? .88 : .56) * vol);
      if (bassOn) bass(beat === 3 && sub === 3 ? walk : b, when, slotDur * .85, (sub === 0 ? .74 : .54) * vol);
    }
    if (drums && !inFill && (beat === 1 || beat === 3) && sub === 0) snare(when, .78 * vol);
    if (drums && !inFill && is8th) hat(when, .4 * vol, beat === 3 && sub === 0);
    return;
  }
  if (style === "shuffle") {
    if (drums && !inFill) {
      if ((beat === 0 || beat === 2) && sub === 0) kick(when, .82 * vol);
      if ((beat === 1 || beat === 3) && sub === 0) snare(when, .7 * vol);
      if (sub === 0 || sub === 2) hat(when, (sub === 0 ? .45 : .3) * vol);
    }
    if (bassOn) {
      const note = beat === 0 ? b : beat === 1 ? fifth : beat === 2 ? (b + 9 <= 47 ? b + 9 : fifth) : walk;
      if (sub === 0) bass(note, when, slotDur * 1.8, .68 * vol);
      else if (sub === 2) bass(note, when, slotDur * .9, .46 * vol);
    }
    return;
  }
  if (style === "country" || style === "boomchicka") {
    if (drums && !inFill) {
      if ((beat === 0 || beat === 2) && sub === 0) kick(when, .78 * vol);
      if ((beat === 1 || beat === 3) && sub === 0) snare(when, .54 * vol);
      if (is8th) hat(when, (sub === 0 ? .36 : .22) * vol);
    }
    if (bassOn && (beat === 0 || beat === 2) && sub === 0) {
      bass(beat === 0 ? b : (nextRoot != null && nextRoot !== rootMidi ? walk : fifth), when, slotDur * spb * 1.4, .78 * vol);
    }
    return;
  }
  if (style === "reggae" || style === "ska") {
    if (drums && !inFill) {
      if (beat === 2 && sub === 0) { kick(when, .88 * vol); snare(when, .48 * vol); }
      else if (beat === 0 && sub === 0) kick(when, .45 * vol);
      if (is8th) hat(when, (sub === 0 ? .36 : .26) * vol, style === "ska" && sub !== 0);
    }
    if (bassOn) {
      if ((beat === 0 || beat === 2) && sub === 0) bass(b, when, slotDur * spb * 1.2, .78 * vol);
      else if (beat === 3 && is8th && sub !== 0) bass(walk, when, slotDur * .9, .58 * vol);
    }
    return;
  }
  if (style === "funk1" || style === "funk2" || style === "funk3") {
    if (drums && !inFill) {
      if (((beat === 0 || beat === 2) && sub === 0) || (spb === 4 && beat === 1 && sub === 3)) kick(when, .82 * vol);
      if ((beat === 1 || beat === 3) && sub === 0) snare(when, .72 * vol);
      hat(when, (sub === 0 ? .42 : .24) * vol, beat === 3 && sub === spb - 1);
    }
    if (bassOn) {
      if ((beat === 0 || beat === 2) && sub === 0) bass(b, when, slotDur * 1.3, .74 * vol);
      else if (spb === 4 && beat === 1 && sub === 2) bass(b + 12, when, slotDur * .9, .58 * vol);
      else if (beat === 3 && sub === (spb >= 2 ? spb - 1 : 0)) bass(walk, when, slotDur * 1.1, .6 * vol);
    }
    return;
  }
  if (style === "balada") {
    if (drums && !inFill) {
      if ((beat === 0 || beat === 2) && sub === 0) kick(when, .68 * vol);
      if ((beat === 1 || beat === 3) && sub === 0) snare(when, .44 * vol);
      if (is8th) hat(when, .28 * vol, beat === 3 && sub > 0);
    }
    if (bassOn) {
      if (beat === 0 && sub === 0) bass(b, when, slotDur * spb * 1.9, .68 * vol);
      else if (beat === 2 && sub === 0) bass(fifth, when, slotDur * spb * 1.4, .58 * vol);
      else if (beat === 3 && sub === 0 && nextRoot != null && nextRoot !== rootMidi) bass(walk, when, slotDur * spb * .95, .56 * vol);
    }
    return;
  }
  if (style === "rock8" || style === "rapido") {
    if (drums && !inFill) {
      if ((beat === 0 && sub === 0) || (beat === 2 && (sub === 0 || (style === "rock8" && spb === 2 && sub === 1)))) kick(when, .86 * vol);
      if ((beat === 1 || beat === 3) && sub === 0) snare(when, .76 * vol);
      if (is8th) hat(when, .42 * vol, beat === 3 && sub > 0);
    }
    if (bassOn && is8th) {
      const note = beat === 3 && sub > 0 ? walk : (beat === 2 && sub === 0 && style === "rock8" ? b : b);
      bass(note, when, slotDur * (spb === 2 ? .92 : 1.7), (sub === 0 ? .7 : .54) * vol);
    }
    return;
  }
  // pop / negras / predeterminado
  if (drums && !inFill) {
    if ((beat === 0 || beat === 2) && sub === 0) kick(when, .76 * vol);
    if ((beat === 1 || beat === 3) && sub === 0) snare(when, .64 * vol);
    if (is8th) hat(when, .34 * vol);
  }
  if (bassOn) {
    if (beat === 0 && sub === 0) bass(b, when, slotDur * spb * 1.6, .68 * vol);
    else if (beat === 2 && sub === 0) bass(fifth, when, slotDur * spb * 1.2, .6 * vol);
    else if (beat === 3 && sub === 0) bass(walk, when, slotDur * spb * .95, .56 * vol);
  }
}

/* ---- Pantalla encendida mientras practicas ---- */
let wake = null, wakeUsers = 0;
export async function keepAwake(on) {
  wakeUsers = Math.max(0, wakeUsers + (on ? 1 : -1));
  try {
    if (wakeUsers > 0 && !wake && navigator.wakeLock) { wake = await navigator.wakeLock.request("screen"); wake.addEventListener("release", () => wake = null); }
    else if (wakeUsers === 0 && wake) { await wake.release(); wake = null; }
  } catch (e) {}
}

/* ---- Micrófono ---- */
// El umbral de "hay sonido" se adapta solo: baja de inmediato en cuanto hay un momento de silencio
// (así se corrige si al activar el micrófono la guitarra estaba sonando) y sube despacio si el cuarto se vuelve más ruidoso.
const NOISE_CAP = .003, GATE_MIN = .0003;
// echo: cancelación de eco del navegador; resta del micrófono lo que suena por las bocinas (clic, sonido guía)
export const mic = { an: null, src: null, stream: null, tb: null, fb: null, noise: .0005, sens: 2.5, error: "", echo: true };
export const SENS = { alta: 1.8, media: 2.5, baja: 4 };
export function setSensitivity(k) { mic.sens = SENS[k] || SENS.media; }
export function gate() { return Math.max(mic.noise * mic.sens, GATE_MIN); }
function track(rms) {
  if (rms < 1e-6) return;                              // búfer vacío al arrancar
  if (rms < mic.noise) mic.noise = rms;                // silencio: baja de inmediato
  else if (rms < mic.noise * 4) mic.noise *= 1.003;    // ruido de fondo que crece: sube despacio
  mic.noise = Math.min(mic.noise, NOISE_CAP);
}
export async function measureNoise(ms = 1000) {
  const rs = []; const n = Math.max(5, Math.round(ms / 50));
  await new Promise(r => { const t = setInterval(() => { rs.push(rawLevel()); if (rs.length >= n) { clearInterval(t); r(); } }, 50); });
  const v = rs.filter(x => x > 1e-6).sort((x, y) => x - y);
  mic.noise = Math.min(NOISE_CAP, v.length ? v[Math.floor(v.length * .2)] : .0005);
}
// Nivel en una escala de 0 a 1 (de −70 a −10 dBFS) para dibujar el medidor
export const meterPos = rms => Math.max(0, Math.min(1, (20 * Math.log10(Math.max(rms, 1e-7)) + 70) / 60));
export async function micOn() {
  if (mic.an) return true;
  const a = ctx();
  if (!a || !navigator.mediaDevices?.getUserMedia) { mic.error = "Este navegador no permite usar el micrófono."; return false; }
  try {
    const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: mic.echo, noiseSuppression: false, autoGainControl: false } });
    mic.stream = st;
    const src = a.createMediaStreamSource(st); const an = a.createAnalyser(); an.fftSize = 8192; an.smoothingTimeConstant = .35;
    src.connect(an); mic.an = an; mic.src = src; mic.tb = new Float32Array(an.fftSize); mic.fb = new Float32Array(an.frequencyBinCount);
  } catch (e) { mic.error = "Sin permiso para el micrófono. Actívalo en la configuración del navegador para esta página."; return false; }
  await new Promise(r => setTimeout(r, 250));   // deja que el búfer se llene
  await measureNoise(1000);
  return true;
}
function rawLevel() {
  mic.an.getFloatTimeDomainData(mic.tb); let r = 0; const b = mic.tb;
  for (let i = 0; i < b.length; i++) r += b[i] * b[i]; return Math.sqrt(r / b.length);
}
export function level() { const r = rawLevel(); track(r); return r; }
export const norm = v => { let s = 0; for (const x of v) s += x * x; s = Math.sqrt(s) || 1; return Array.from(v, x => x / s); };
// Similitud entre dos cromas comprimiendo la intensidad (raíz cuadrada): así las notas graves muy fuertes
// no dominan y se distinguen mejor acordes que comparten notas, como C, Em y G.
export const cosSim = (a, b) => {
  let s = 0, na = 0, nb = 0;
  for (let i = 0; i < 12; i++) { const x = Math.sqrt(Math.abs(a[i])), y = Math.sqrt(Math.abs(b[i])); s += x * y; na += x * x; nb += y * y; }
  return na && nb ? s / Math.sqrt(na * nb) : 0;
};
export function chroma() {
  const rms = level(); mic.an.getFloatFrequencyData(mic.fb);
  const sr = ac.sampleRate, n = mic.an.fftSize, ch = new Array(12).fill(0);
  for (let k = Math.floor(75 * n / sr); k < Math.ceil(1300 * n / sr); k++) {
    const db = mic.fb[k]; if (!isFinite(db)) continue;
    const p = Math.pow(10, db / 10), m = 69 + 12 * Math.log2((k * sr / n) / 440), rm = Math.round(m), d = Math.abs(m - rm);
    if (d < .4) ch[((rm % 12) + 12) % 12] += p * (1 - d * 2);
  }
  return { rms, chroma: norm(ch), on: rms > gate() };
}
// Detección de tono (NSDF / McLeod) para el afinador y las tabs (minF/maxF en Hz: 65–1000 para el afinador;
// las tabs usan hasta ~1400 Hz para notas agudas de solos y desde 38 Hz para bajo)
export function pitch({ minF = 65, maxF = 1000 } = {}) {
  const rms = level(); if (rms < gate()) return { rms, f: 0, clarity: 0 };
  const sr = ac.sampleRate, b = mic.tb, N = Math.min(b.length, 3072), off = b.length - N;
  const minLag = Math.floor(sr / maxF), maxLag = Math.min(Math.floor(sr / minF), N - 1);
  const nsdf = new Float32Array(maxLag + 2);
  for (let lag = minLag; lag <= maxLag + 1; lag++) {
    let acf = 0, m = 0;
    for (let i = off; i < off + N - lag; i++) { const x = b[i], y = b[i + lag]; acf += x * y; m += x * x + y * y; }
    nsdf[lag] = m ? 2 * acf / m : 0;
  }
  let peaks = [], pos = false, best = -1, bl = 0;
  for (let lag = minLag + 1; lag <= maxLag; lag++) {
    if (nsdf[lag] > 0 && nsdf[lag - 1] <= 0) { pos = true; best = -1; }
    if (pos) {
      if (nsdf[lag] > best) { best = nsdf[lag]; bl = lag; }
      if (nsdf[lag] <= 0 && nsdf[lag - 1] > 0) { peaks.push([bl, best]); pos = false; }
    }
  }
  if (pos && best > 0) peaks.push([bl, best]);
  if (!peaks.length) return { rms, f: 0, clarity: 0 };
  const top = Math.max(...peaks.map(p => p[1]));
  const [L, c] = peaks.find(p => p[1] >= top * .9);
  const y0 = nsdf[L - 1], y1 = nsdf[L], y2 = nsdf[L + 1], den = y0 - 2 * y1 + y2;
  const shift = den ? .5 * (y0 - y2) / den : 0;
  return { rms, f: sr / (L + shift), clarity: c };
}

/* ---- Rasgueo: golpe apagado y detección de golpes por micrófono ---- */
export function chuck(t, vol = .4) {
  const a = ctx(), s = a.createBufferSource(); s.buffer = noise();
  const f = a.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 2200; f.Q.value = .8;
  const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .06);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * .5); s.stop(t + .08);
  const o = a.createOscillator(), og = a.createGain(); o.frequency.value = 140;
  og.gain.setValueAtTime(vol * .5, t); og.gain.exponentialRampToValueAtTime(.001, t + .05);
  o.connect(og).connect(master); o.start(t); o.stop(t + .06);
}
// Detecta el ataque de cada golpe con la energía de alta frecuencia (la diferencia entre muestras),
// comparada con el mínimo de los últimos ~25 ms y la mediana de los últimos ~90 ms.
// Llama cb(tiempo en el reloj de audio). Probado con rasgueos simulados de pop, funk, galope y reggae.
let onsetProc = null;
export function startOnsets(cb) {
  const a = ctx(); if (!a || !mic.src) return false;
  stopOnsets();
  const HOP = 128, LOOK = 8, LONG = 30, REFR = .045, sr = a.sampleRate;
  const hist = []; let prevX = 0, lastT = -1, hfNoise = 1e-3, warm = 0;
  const proc = a.createScriptProcessor(1024, 1, 1);
  proc.onaudioprocess = ev => {
    const x = ev.inputBuffer.getChannelData(0), tEnd = a.currentTime;
    for (let h = 0; h + HOP <= x.length; h += HOP) {
      let e = 0;
      for (let n = h; n < h + HOP; n++) { const d = x[n] - prevX; prevX = x[n]; e += d * d; }
      e /= HOP;
      if (e > 1e-12) { if (e < hfNoise) hfNoise = e; else hfNoise *= 1.0002; }
      if (hist.length >= LONG) {
        const t = tEnd - (x.length - h) / sr;
        let mn = Infinity; for (let k = hist.length - LOOK; k < hist.length; k++) mn = Math.min(mn, hist[k]);
        const md = hist.slice().sort((p, q) => p - q)[hist.length >> 1];
        if (warm > 20 && e > 4 * mn && e > 2 * md && e > 6 * hfNoise * (mic.sens / 2.5) && t - lastT > REFR) { lastT = t; cb(t); }
      }
      hist.push(e); if (hist.length > LONG) hist.shift(); warm++;
    }
  };
  const mute = a.createGain(); mute.gain.value = 0;
  mic.src.connect(proc); proc.connect(mute).connect(a.destination);
  onsetProc = { proc, mute };
  return true;
}
export function stopOnsets() {
  if (!onsetProc) return;
  try { mic.src.disconnect(onsetProc.proc); onsetProc.proc.disconnect(); onsetProc.mute.disconnect(); } catch (e) {}
  onsetProc.proc.onaudioprocess = null; onsetProc = null;
}

/* ---- Eco: que el micrófono no confunda el sonido de la app con tu guitarra ---- */
export async function micRestart() {
  stopOnsets();
  try { mic.stream?.getTracks().forEach(t => t.stop()); mic.src?.disconnect(); } catch (e) {}
  mic.an = null; mic.src = null; mic.stream = null;
  return micOn();
}
// Toca un rasgueo de prueba por las bocinas y mide cuánto llega al micrófono.
// Devuelve la fracción de cuadros en que el micrófono "oyó" la prueba (0 = nada, 1 = todo).
export async function echoTest(frets = "320003") {
  const a = ctx(); if (!a || !mic.an) return null;
  const base = []; for (let i = 0; i < 10; i++) { base.push(level()); await new Promise(r => setTimeout(r, 50)); }
  const t0 = a.currentTime + .1;
  for (let k = 0; k < 6; k++) { strum(frets, t0 + k * .45, { down: k % 2 === 0, vol: .3, dur: .9 }); click(k % 2 === 0, t0 + k * .45 + .22, 1); }
  let on = 0, n = 0;
  await new Promise(r => { const iv = setInterval(() => { const fr = chroma(); n++; if (fr.on) on++; if (a.currentTime > t0 + 2.9) { clearInterval(iv); r(); } }, 50); });
  return n ? on / n : null;
}

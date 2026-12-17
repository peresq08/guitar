// Motor de samples reales (SoundFont FluidR3_GM vía WebAudioFont) para guitarra, bajo, piano eléctrico y batería.
// Descarga y decodifica en segundo plano sin bloquear el AudioContext ni depender de build tools.
import { soundfontUrl } from "./desktop.js";

const INSTRUMENTS = {
  // Prioridad 1: los instrumentos esenciales de guitarra y banda
  acustica: { file: "0250_FluidR3_GM_sf2_file.js", varName: "_tone_0250_FluidR3_GM_sf2_file", prio: 1 },
  crunch:   { file: "0300_FluidR3_GM_sf2_file.js", varName: "_tone_0300_FluidR3_GM_sf2_file", prio: 1 },
  bajo:     { file: "0330_FluidR3_GM_sf2_file.js", varName: "_tone_0330_FluidR3_GM_sf2_file", prio: 1 },
  kick:     { file: "12836_0_FluidR3_GM_sf2_file.js", varName: "_drum_36_0_FluidR3_GM_sf2_file", prio: 1 },
  snare:    { file: "12838_0_FluidR3_GM_sf2_file.js", varName: "_drum_38_0_FluidR3_GM_sf2_file", prio: 1 },
  hat:      { file: "12842_0_FluidR3_GM_sf2_file.js", varName: "_drum_42_0_FluidR3_GM_sf2_file", prio: 1 },
  // Prioridad 2: resto de tonos, platillos, toms y piano eléctrico
  limpia:   { file: "0270_FluidR3_GM_sf2_file.js", varName: "_tone_0270_FluidR3_GM_sf2_file", prio: 2 },
  muted:    { file: "0280_FluidR3_GM_sf2_file.js", varName: "_tone_0280_FluidR3_GM_sf2_file", prio: 2 },
  keys:     { file: "0040_FluidR3_GM_sf2_file.js", varName: "_tone_0040_FluidR3_GM_sf2_file", prio: 2 },
  hatOpen:  { file: "12846_0_FluidR3_GM_sf2_file.js", varName: "_drum_46_0_FluidR3_GM_sf2_file", prio: 2 },
  crash:    { file: "12849_0_FluidR3_GM_sf2_file.js", varName: "_drum_49_0_FluidR3_GM_sf2_file", prio: 2 },
  tomLow:   { file: "12841_0_FluidR3_GM_sf2_file.js", varName: "_drum_41_0_FluidR3_GM_sf2_file", prio: 2 },
  tomMid:   { file: "12845_0_FluidR3_GM_sf2_file.js", varName: "_drum_45_0_FluidR3_GM_sf2_file", prio: 2 },
  tomHigh:  { file: "12848_0_FluidR3_GM_sf2_file.js", varName: "_drum_48_0_FluidR3_GM_sf2_file", prio: 2 },
};

const TOTAL = Object.keys(INSTRUMENTS).length;
const presets = new Map();     // key -> preset.zones ya decodificadas
const loading = new Map();     // key -> Promise
let started = false;
let failedCount = 0;

function emit() {
  const st = studioState();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("riff:audio-state", { detail: st }));
  }
}

export function studioState() {
  const readyCount = presets.size;
  return {
    readyCount,
    total: TOTAL,
    failedCount,
    ready: readyCount >= 6,
    full: readyCount >= TOTAL,
    loading: loading.size > 0 || (started && readyCount + failedCount < TOTAL),
  };
}

export const isReady = key => presets.has(key);

function parsePresetScript(code, varName) {
  const fn = new Function(`${code}\nreturn typeof ${varName} !== "undefined" ? ${varName} : null;`);
  return fn();
}

function decodeBase64(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

async function decodeZone(ac, z) {
  if (z.buffer) return z;
  if (z.file) {
    const ab = decodeBase64(z.file);
    z.buffer = await ac.decodeAudioData(ab);
    z.sampleRate = z.sampleRate || z.buffer.sampleRate || 44100;
    z.originalPitch = z.originalPitch ?? 6000;
    z.coarseTune = z.coarseTune || 0;
    z.fineTune = z.fineTune || 0;
    z.loopStart = z.loopStart || 0;
    z.loopEnd = z.loopEnd || 0;
    delete z.file;
  }
  return z;
}

async function loadOne(ac, key) {
  if (presets.has(key)) return presets.get(key);
  if (loading.has(key)) return loading.get(key);
  const spec = INSTRUMENTS[key];
  if (!spec) return null;
  const p = (async () => {
    try {
      const url = await soundfontUrl(spec.file);
      const res = await fetch(url, { cache: "force-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const code = await res.text();
      const preset = parsePresetScript(code, spec.varName);
      if (!preset?.zones?.length) throw new Error("Sin zonas de audio");
      await Promise.all(preset.zones.map(z => decodeZone(ac, z)));
      presets.set(key, preset);
      emit();
      return preset;
    } catch (e) {
      failedCount++;
      emit();
      return null;
    } finally {
      loading.delete(key);
    }
  })();
  loading.set(key, p);
  return p;
}

export function preloadStudio(ac, onStatus) {
  if (!ac) return Promise.resolve(studioState());
  if (onStatus) onStatus(studioState());
  if (started) return Promise.resolve(studioState());
  started = true;
  emit();
  const entries = Object.entries(INSTRUMENTS);
  const p1 = entries.filter(([, v]) => v.prio === 1).map(([k]) => loadOne(ac, k));
  const p2 = entries.filter(([, v]) => v.prio === 2).map(([k]) => loadOne(ac, k));
  return Promise.all(p1).then(() => Promise.all(p2)).then(() => studioState());
}

function findZone(zones, midi) {
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    if (z.buffer && midi >= (z.keyRangeLow ?? 0) && midi <= (z.keyRangeHigh ?? 127)) return z;
  }
  return zones.find(z => z.buffer) || null;
}

export function playSample(ac, key, midi, when, dur = 1.6, vol = .5, dest, opts = {}) {
  const preset = presets.get(key);
  if (!preset || !ac || !dest) return false;
  const isDrum = key === "kick" || key === "snare" || key === "hat" || key === "hatOpen" || key === "crash" || key.startsWith("tom");
  const z = findZone(preset.zones, midi);
  if (!z?.buffer) return false;

  const { bend = 0, slideTo = null, vib = false, pm = false, harm = false, pan = 0, gainBoost = 1 } = opts || {};
  const t = Math.max(ac.currentTime, when || ac.currentTime);
  const pitchMidi = harm ? midi + 12 : midi;
  const baseDetune = (z.originalPitch ?? 6000) - 100 * (z.coarseTune || 0) - (z.fineTune || 0);
  const rate = Math.pow(2, (100 * pitchMidi - baseDetune) / 1200);

  const src = ac.createBufferSource();
  src.buffer = z.buffer;
  src.playbackRate.setValueAtTime(rate, t);

  if (z.loopStart >= 1 && z.loopStart < z.loopEnd && !isDrum && !pm) {
    src.loop = true;
    src.loopStart = z.loopStart / (z.sampleRate || 44100);
    src.loopEnd = z.loopEnd / (z.sampleRate || 44100);
  }

  // Expresión en tiempo real (bend, slide, vibrato)
  if (!isDrum) {
    if (bend > 0) {
      const b1 = t + Math.min(.04, dur * .15), b2 = t + Math.min(dur * .6, .28);
      src.playbackRate.setValueAtTime(rate, b1);
      src.playbackRate.exponentialRampToValueAtTime(rate * Math.pow(2, bend / 12), b2);
    } else if (slideTo != null && slideTo !== midi) {
      const s1 = t + Math.min(.04, dur * .18), s2 = t + Math.min(dur * .68, .24);
      src.playbackRate.setValueAtTime(rate, s1);
      src.playbackRate.exponentialRampToValueAtTime(rate * Math.pow(2, (slideTo - midi) / 12), s2);
    }
    if (vib && dur > .25) {
      const lfo = ac.createOscillator(), lg = ac.createGain();
      lfo.frequency.value = 5.5;
      lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(22, t + Math.min(.18, dur * .35));
      lfo.connect(lg).connect(src.detune);
      lfo.start(t); lfo.stop(t + dur + .25);
    }
  }

  const g = ac.createGain();
  const v = Math.max(.001, Math.min(1.8, vol * gainBoost));
  const d = pm ? Math.min(dur, .22) : Math.max(.08, dur);

  if (isDrum) {
    const natural = (z.buffer.duration / rate) + .05;
    const dDur = key === "hat" ? Math.min(.18, natural) : key === "hatOpen" ? Math.min(.55, natural) : Math.min(1.8, natural);
    g.gain.setValueAtTime(v, t);
    if (key === "hat" || key === "hatOpen") {
      g.gain.setTargetAtTime(.0001, t + dDur * .65, dDur * .22);
    } else {
      g.gain.setValueAtTime(v, t + Math.max(.02, dDur - .08));
      g.gain.exponentialRampToValueAtTime(.0001, t + dDur);
    }
    let outNode = src;
    if (pan) {
      const pn = ac.createStereoPanner(); pn.pan.value = Math.max(-1, Math.min(1, pan));
      src.connect(g).connect(pn).connect(dest);
    } else {
      outNode.connect(g).connect(dest);
    }
    src.start(t); src.stop(t + dDur + .05);
    return true;
  }

  let stopAt = t + d + .25;
  if (pm) {
    g.gain.setValueAtTime(v * .95, t);
    g.gain.setTargetAtTime(.0001, t + .04, .04);
    stopAt = t + .32;
  } else if (key === "keys") {
    // Piano eléctrico Rhodes: ataque limpio + decaimiento natural inmediato + corte limpio antes del siguiente acorde
    g.gain.setValueAtTime(.0001, t);
    g.gain.linearRampToValueAtTime(v, t + .008);
    g.gain.setTargetAtTime(v * .12, t + .045, Math.min(.55, d * .38));
    g.gain.setTargetAtTime(.0001, t + d * .84, .04);
    stopAt = t + d + .14;
  } else if (key === "acustica" || key === "limpia") {
    // Guitarra acústica / limpia: cuerda pulsada con decaimiento orgánico (evita el efecto de bucle plano)
    g.gain.setValueAtTime(.0001, t);
    g.gain.linearRampToValueAtTime(v, t + .006);
    g.gain.setTargetAtTime(v * .26, t + .05, Math.min(1.05, d * .55));
    g.gain.setTargetAtTime(.0001, t + d * .84, .065);
    stopAt = t + d + .22;
  } else {
    g.gain.setValueAtTime(.0001, t);
    g.gain.linearRampToValueAtTime(v, t + .006);
    g.gain.setTargetAtTime(.0001, t + d * .82, .075);
    stopAt = t + d + .25;
  }

  let tail = g;
  if (pan) {
    const pn = ac.createStereoPanner(); pn.pan.value = Math.max(-1, Math.min(1, pan));
    g.connect(pn); tail = pn;
  }
  tail.connect(dest);

  if (harm) {
    const hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 620;
    src.connect(hp).connect(g);
  } else if (pm && key !== "muted") {
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 980;
    src.connect(lp).connect(g);
  } else {
    src.connect(g);
  }

  src.start(t);
  src.stop(stopAt);
  return true;
}

// Motor de audio de estudio: samples reales FluidR3_GM + buses compartidos + reverb estéreo de sala
// + síntesis física mejorada como respaldo inmediato o seleccionable, batería, bajo, teclado y micrófono.
import { preloadStudio, playSample, studioState, isReady } from "./soundfont.js";

let ac = null, master = null, noiseBuf = null, metalOscReady = false;
let engineMode = (() => { try { return localStorage.getItem("riff-audio-engine") || "studio"; } catch (e) { return "studio"; } })();
let buses = null;

export const AMP_PRESETS = [
  { id: "acustica", label: "Acústica Folk" },
  { id: "limpia", label: "Clean Fender" },
  { id: "chorus", label: "Chorus 80s" },
  { id: "crunch", label: "Crunch Marshall" },
  { id: "metal", label: "High-Gain Metal" },
];

function createRoomIR(a, seconds = .65, decay = 3.2) {
  const sr = a.sampleRate, len = Math.floor(sr * seconds);
  const ir = a.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, decay);
      const early = i < sr * .035 && (i % Math.floor(sr * (.007 + ch * .003)) === 0) ? .6 : 0;
      const w = (Math.random() * 2 - 1) * env * .42 + early * env;
      lp = lp * .58 + w * .42;
      d[i] = lp;
    }
  }
  return ir;
}

function distortionCurve(amount = 4.2) {
  const n = 512, c = new Float32Array(n), norm = Math.tanh(amount * 1.1) || 1;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    // Saturación asimétrica tipo válvulas (genera armónicos pares cálidos)
    c[i] = (x >= 0 ? Math.tanh(x * amount * 1.12) : Math.tanh(x * amount * .88) * .94) / norm;
  }
  return c;
}

export const STUDIO_PRESETS = [
  { id: "studio", name: "Estudio Balanceado", eqLow: 0, eqMid: 0, eqHigh: 1, reverb: .24, reverbOn: true, delayMix: .65, delayFb: .26, master: 1.0, wahOn: false, wahRate: 1.8, tremOn: false, tremRate: 4.5, tremDepth: .45, cabOn: true, tone: "acustica" },
  { id: "warm", name: "Acústica Cálida", eqLow: 2.5, eqMid: 1, eqHigh: -1, reverb: .34, reverbOn: true, delayMix: .35, delayFb: .20, master: 1.0, wahOn: false, wahRate: 1.8, tremOn: false, tremRate: 4.5, tremDepth: .45, cabOn: true, tone: "acustica" },
  { id: "fender", name: "Clean Fender", eqLow: 1, eqMid: -1, eqHigh: 3, reverb: .38, reverbOn: true, delayMix: .55, delayFb: .28, master: 1.0, wahOn: false, wahRate: 1.8, tremOn: false, tremRate: 4.5, tremDepth: .45, cabOn: true, tone: "limpia" },
  { id: "surf", name: "Surf Tremolo", eqLow: 1, eqMid: 0, eqHigh: 3.5, reverb: .48, reverbOn: true, delayMix: .45, delayFb: .24, master: 1.0, wahOn: false, wahRate: 1.8, tremOn: true, tremRate: 5.4, tremDepth: .52, cabOn: true, tone: "limpia" },
  { id: "chorus80", name: "Chorus 80s", eqLow: 0, eqMid: .5, eqHigh: 2.5, reverb: .42, reverbOn: true, delayMix: .72, delayFb: .34, master: 1.0, wahOn: false, wahRate: 1.8, tremOn: false, tremRate: 4.5, tremDepth: .45, cabOn: true, tone: "chorus" },
  { id: "voodoo", name: "Voodoo Wah-Rock", eqLow: 2, eqMid: 3, eqHigh: 2, reverb: .28, reverbOn: true, delayMix: .5, delayFb: .24, master: 1.0, wahOn: true, wahRate: 2.2, tremOn: false, tremRate: 4.5, tremDepth: .45, cabOn: true, tone: "crunch" },
  { id: "marshall", name: "Rock Crunch", eqLow: 2, eqMid: 2.5, eqHigh: 1.5, reverb: .22, reverbOn: true, delayMix: .45, delayFb: .22, master: 1.0, wahOn: false, wahRate: 1.8, tremOn: false, tremRate: 4.5, tremDepth: .45, cabOn: true, tone: "crunch" },
  { id: "metal", name: "Metal Arena 4x12", eqLow: 3.5, eqMid: -3.5, eqHigh: 4, reverb: .18, reverbOn: true, delayMix: .35, delayFb: .20, master: 1.0, wahOn: false, wahRate: 1.8, tremOn: false, tremRate: 4.5, tremDepth: .45, cabOn: true, tone: "metal" },
];
const FX_KEY = "riff-studio-fx";
let studioFx = (() => {
  const base = { ...STUDIO_PRESETS[0] };
  try { return Object.assign(base, JSON.parse(localStorage.getItem(FX_KEY) || "null") || {}); } catch (e) { return base; }
})();

// Respuesta al impulso (IR) física de gabinete 4x12 Celestion + micro SM57 (~26 ms)
function createCabIR(a) {
  const sr = a.sampleRate, len = Math.floor(sr * .026);
  const ir = a.createBuffer(1, len, sr), d = ir.getChannelData(0);
  let lp1 = 0, lp2 = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    // Transiente de cono + resonancia de caja cerrada (115 Hz) + mordida de altavoz (2.1 kHz)
    const env = Math.exp(-t * 175);
    const body = Math.sin(2 * Math.PI * 118 * t) * Math.exp(-t * 120) * .42;
    const cone = Math.sin(2 * Math.PI * 2150 * t) * Math.exp(-t * 420) * .28;
    const early = i === 0 ? 1.0 : (i === Math.floor(sr * .0014) ? -.34 : i === Math.floor(sr * .0028) ? .18 : 0);
    const raw = early + (body + cone + (Math.random() * 2 - 1) * .08) * env;
    // Rolloff natural de altavoz de guitarra (~4.6 kHz)
    lp1 = lp1 * .48 + raw * .52;
    lp2 = lp2 * .35 + lp1 * .65;
    d[i] = lp2;
  }
  let energy = 0; for (let i = 0; i < len; i++) energy += d[i] * d[i];
  const norm = Math.sqrt(energy) || 1;
  for (let i = 0; i < len; i++) d[i] /= norm;
  return ir;
}

function buildBuses(a) {
  master = a.createDynamicsCompressor();
  master.threshold.value = -11; master.knee.value = 12; master.ratio.value = 3.5; master.attack.value = .004; master.release.value = .18;
  const eqLow = a.createBiquadFilter(); eqLow.type = "lowshelf"; eqLow.frequency.value = 110; eqLow.gain.value = studioFx.eqLow || 0;
  const eqMid = a.createBiquadFilter(); eqMid.type = "peaking"; eqMid.frequency.value = 1100; eqMid.Q.value = 1.0; eqMid.gain.value = studioFx.eqMid || 0;
  const eqHigh = a.createBiquadFilter(); eqHigh.type = "highshelf"; eqHigh.frequency.value = 4200; eqHigh.gain.value = studioFx.eqHigh || 0;
  const masterOut = a.createGain(); masterOut.gain.value = studioFx.master ?? 1;
  const analyser = a.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = .78;
  master.connect(eqLow).connect(eqMid).connect(eqHigh).connect(masterOut).connect(analyser).connect(a.destination);

  const roomConv = a.createConvolver();
  roomConv.buffer = createRoomIR(a);
  const roomLp = a.createBiquadFilter(); roomLp.type = "lowpass"; roomLp.frequency.value = 3600;
  const roomGain = a.createGain(); roomGain.gain.value = studioFx.reverbOn === false ? 0 : (studioFx.reverb ?? .24);
  roomConv.connect(roomLp).connect(roomGain).connect(master);

  // Bus global de modulación de guitarras: Auto-Wah (estilo Voodoo) + Tremolo óptico
  const gtrModIn = a.createGain();
  const wahDry = a.createGain(); wahDry.gain.value = studioFx.wahOn ? .28 : 1;
  const wahWet = a.createGain(); wahWet.gain.value = studioFx.wahOn ? 1.15 : 0;
  const wahFilter = a.createBiquadFilter(); wahFilter.type = "bandpass"; wahFilter.frequency.value = 950; wahFilter.Q.value = 4.2;
  const wahLfo = a.createOscillator(); wahLfo.frequency.value = studioFx.wahRate || 1.8;
  const wahDepth = a.createGain(); wahDepth.gain.value = 620;
  wahLfo.connect(wahDepth).connect(wahFilter.frequency); wahLfo.start();

  const tremGain = a.createGain(); tremGain.gain.value = 1;
  const tremLfo = a.createOscillator(); tremLfo.frequency.value = studioFx.tremRate || 4.5;
  const tremDepth = a.createGain(); tremDepth.gain.value = studioFx.tremOn ? (studioFx.tremDepth ?? .45) * .45 : 0;
  tremLfo.connect(tremDepth).connect(tremGain.gain); tremLfo.start();

  gtrModIn.connect(wahDry).connect(tremGain);
  gtrModIn.connect(wahFilter).connect(wahWet).connect(tremGain);
  tremGain.connect(master);

  const sendGtr = (node, roomAmt) => {
    node.connect(gtrModIn);
    const sg = a.createGain(); sg.gain.value = roomAmt;
    node.connect(sg).connect(roomConv);
  };
  const sendRoom = (node, amt) => {
    node.connect(master);
    const sg = a.createGain(); sg.gain.value = amt;
    node.connect(sg).connect(roomConv);
  };

  // Bus Acústica: resonancias cálidas de caja de madera + aire suave
  const busAcustica = a.createGain();
  const acBody = a.createBiquadFilter(); acBody.type = "peaking"; acBody.frequency.value = 112; acBody.Q.value = 1.6; acBody.gain.value = 2.4;
  const acWood = a.createBiquadFilter(); acWood.type = "peaking"; acWood.frequency.value = 235; acWood.Q.value = 1.4; acWood.gain.value = 1.5;
  const acAir = a.createBiquadFilter(); acAir.type = "highshelf"; acAir.frequency.value = 4800; acAir.gain.value = -1.5;
  busAcustica.connect(acBody).connect(acWood).connect(acAir);
  sendGtr(acAir, .26);

  // Bus Eléctrica Limpia: claridad y presencia sin exceso de graves
  const busLimpia = a.createGain();
  const clHp = a.createBiquadFilter(); clHp.type = "highpass"; clHp.frequency.value = 85;
  const clPres = a.createBiquadFilter(); clPres.type = "peaking"; clPres.frequency.value = 2600; clPres.Q.value = 1; clPres.gain.value = 2;
  busLimpia.connect(clHp).connect(clPres);
  sendGtr(clPres, .28);

  // Gabinete 4x12 por convolución (compartido por Crunch y Metal)
  const cabConv = a.createConvolver(); cabConv.buffer = createCabIR(a);
  const cabWet = a.createGain(); cabWet.gain.value = studioFx.cabOn === false ? 0 : .82;
  const cabDry = a.createGain(); cabDry.gain.value = studioFx.cabOn === false ? 1 : .25;
  const cabOut = a.createGain();
  cabConv.connect(cabWet).connect(cabOut);
  const routeCab = (node, roomAmt) => {
    node.connect(cabConv);
    node.connect(cabDry).connect(cabOut);
    sendGtr(cabOut, roomAmt);
  };

  // Bus Eléctrica Crunch compartido: distorsión para DSP + gabinete 4x12 real
  const busCrunchSample = a.createGain();
  const crCabHp = a.createBiquadFilter(); crCabHp.type = "highpass"; crCabHp.frequency.value = 88;
  const crCabMid = a.createBiquadFilter(); crCabMid.type = "peaking"; crCabMid.frequency.value = 1750; crCabMid.Q.value = 1.1; crCabMid.gain.value = 2.6;
  const crCabLp = a.createBiquadFilter(); crCabLp.type = "lowpass"; crCabLp.frequency.value = 4800; crCabLp.Q.value = .9;
  busCrunchSample.connect(crCabHp).connect(crCabMid).connect(crCabLp);
  routeCab(crCabLp, .18);

  // Entrada previa con saturación de válvulas compartida para el modo DSP crunch
  const busCrunchAmp = a.createGain();
  const crDrive = a.createWaveShaper(); crDrive.curve = distortionCurve(5.2); crDrive.oversample = "2x";
  const crTrim = a.createGain(); crTrim.gain.value = .58;
  busCrunchAmp.connect(crDrive).connect(crTrim).connect(busCrunchSample);

  // Bus Chorus 80s estéreo: LFO modulado en 2 retardos opuestos sobre eléctrica limpia
  const busChorus = a.createGain();
  const chHp = a.createBiquadFilter(); chHp.type = "highpass"; chHp.frequency.value = 90;
  const chPres = a.createBiquadFilter(); chPres.type = "peaking"; chPres.frequency.value = 2800; chPres.Q.value = .9; chPres.gain.value = 1.8;
  const chDry = a.createGain(); chDry.gain.value = .74;
  busChorus.connect(chHp).connect(chPres).connect(chDry);
  sendGtr(chDry, .3);
  [[-.68, .016, .65], [.68, .021, .85]].forEach(([panVal, baseMs, rateHz]) => {
    const dl = a.createDelay(.05); dl.delayTime.value = baseMs;
    const lfo = a.createOscillator(), lg = a.createGain();
    lfo.frequency.value = rateHz; lg.gain.value = .0032;
    lfo.connect(lg).connect(dl.delayTime); lfo.start();
    const pn = a.createStereoPanner(); pn.pan.value = panVal;
    const wg = a.createGain(); wg.gain.value = .36;
    chPres.connect(dl).connect(wg).connect(pn);
    sendGtr(pn, .28);
  });

  // Bus High-Gain Metal: más ganancia de válvulas + medios moldeados + gabinete 4x12 IR
  const busMetalSample = a.createGain();
  const mtHp = a.createBiquadFilter(); mtHp.type = "highpass"; mtHp.frequency.value = 96;
  const mtScoop = a.createBiquadFilter(); mtScoop.type = "peaking"; mtScoop.frequency.value = 750; mtScoop.Q.value = 1.1; mtScoop.gain.value = -3.2;
  const mtPres = a.createBiquadFilter(); mtPres.type = "peaking"; mtPres.frequency.value = 2450; mtPres.Q.value = 1.2; mtPres.gain.value = 3.6;
  const mtLp = a.createBiquadFilter(); mtLp.type = "lowpass"; mtLp.frequency.value = 4350; mtLp.Q.value = .95;
  busMetalSample.connect(mtHp).connect(mtScoop).connect(mtPres).connect(mtLp);
  mtLp.connect(cabConv);
  mtLp.connect(cabDry);

  const busMetalAmp = a.createGain();
  const mtDrive = a.createWaveShaper(); mtDrive.curve = distortionCurve(8.4); mtDrive.oversample = "2x";
  const mtTrim = a.createGain(); mtTrim.gain.value = .48;
  busMetalAmp.connect(mtDrive).connect(mtTrim).connect(busMetalSample);

  // Bus Delay rítmico sincronizable al BPM
  const busDelay = a.createGain();
  const delayNode = a.createDelay(2.0); delayNode.delayTime.value = .375;
  const dlyLp = a.createBiquadFilter(); dlyLp.type = "lowpass"; dlyLp.frequency.value = 2600;
  const dlyFb = a.createGain(); dlyFb.gain.value = studioFx.delayFb ?? .28;
  const dlyWet = a.createGain(); dlyWet.gain.value = studioFx.delayMix ?? .72;
  busDelay.connect(delayNode);
  delayNode.connect(dlyLp);
  dlyLp.connect(dlyFb).connect(delayNode);
  dlyLp.connect(dlyWet).connect(master);

  // Bus Bajo eléctrico: peso en graves y definición en medios-graves
  const busBajo = a.createGain();
  const bsLow = a.createBiquadFilter(); bsLow.type = "peaking"; bsLow.frequency.value = 95; bsLow.Q.value = 1.1; bsLow.gain.value = 3;
  const bsLp = a.createBiquadFilter(); bsLp.type = "lowpass"; bsLp.frequency.value = 2600;
  busBajo.connect(bsLow).connect(bsLp).connect(master);

  // Bus Teclado / Piano eléctrico: ligera separación estéreo
  const busKeys = a.createGain();
  const kyPan = a.createStereoPanner(); kyPan.pan.value = .22;
  busKeys.connect(kyPan);
  sendRoom(kyPan, .32);

  // Bus Batería: pegada y ambiente de cuarto
  const busDrums = a.createGain();
  sendRoom(busDrums, .19);

  return {
    acustica: busAcustica,
    limpia: busLimpia,
    chorus: busChorus,
    crunchSample: busCrunchSample,
    crunchAmp: busCrunchAmp,
    metalSample: busMetalSample,
    metalAmp: busMetalAmp,
    delay: busDelay,
    delayNode,
    dlyWet,
    dlyFb,
    roomConv,
    roomGain,
    wahDry,
    wahWet,
    wahLfo,
    tremLfo,
    tremDepth,
    cabWet,
    cabDry,
    eqLow,
    eqMid,
    eqHigh,
    masterOut,
    analyser,
    analyserBuf: new Uint8Array(analyser.frequencyBinCount),
    bajo: busBajo,
    keys: busKeys,
    drums: busDrums,
  };
}

export function getStudioFx() { return { ...studioFx }; }
export function setStudioFx(partial = {}) {
  studioFx = Object.assign({}, studioFx, partial);
  try { localStorage.setItem(FX_KEY, JSON.stringify(studioFx)); } catch (e) {}
  if (ac && buses) {
    const t = ac.currentTime;
    buses.eqLow?.gain.setTargetAtTime(Math.max(-10, Math.min(10, +studioFx.eqLow || 0)), t, .03);
    buses.eqMid?.gain.setTargetAtTime(Math.max(-10, Math.min(10, +studioFx.eqMid || 0)), t, .03);
    buses.eqHigh?.gain.setTargetAtTime(Math.max(-10, Math.min(10, +studioFx.eqHigh || 0)), t, .03);
    buses.masterOut?.gain.setTargetAtTime(Math.max(.2, Math.min(1.4, +studioFx.master || 1)), t, .03);
    buses.roomGain?.gain.setTargetAtTime(studioFx.reverbOn === false ? 0 : Math.max(0, Math.min(.85, +studioFx.reverb || 0)), t, .03);
    buses.dlyWet?.gain.setTargetAtTime(Math.max(0, Math.min(1.2, +studioFx.delayMix || 0)), t, .03);
    buses.dlyFb?.gain.setTargetAtTime(Math.max(0, Math.min(.68, +studioFx.delayFb || 0)), t, .03);
    buses.wahDry?.gain.setTargetAtTime(studioFx.wahOn ? .28 : 1, t, .03);
    buses.wahWet?.gain.setTargetAtTime(studioFx.wahOn ? 1.15 : 0, t, .03);
    buses.wahLfo?.frequency.setTargetAtTime(Math.max(.3, Math.min(6, +studioFx.wahRate || 1.8)), t, .03);
    buses.tremLfo?.frequency.setTargetAtTime(Math.max(1, Math.min(12, +studioFx.tremRate || 4.5)), t, .03);
    buses.tremDepth?.gain.setTargetAtTime(studioFx.tremOn ? Math.max(0, Math.min(.9, +studioFx.tremDepth || .45)) * .45 : 0, t, .03);
    buses.cabWet?.gain.setTargetAtTime(studioFx.cabOn === false ? 0 : .82, t, .03);
    buses.cabDry?.gain.setTargetAtTime(studioFx.cabOn === false ? 1 : .25, t, .03);
  }
  return getStudioFx();
}
export function applyStudioPreset(id) {
  const p = STUDIO_PRESETS.find(x => x.id === id);
  return p ? setStudioFx(p) : getStudioFx();
}
export function getAudioLevels(bars = 24) {
  const out = new Array(bars).fill(0);
  if (!ac || !buses?.analyser || !buses.analyserBuf) return out;
  buses.analyser.getByteFrequencyData(buses.analyserBuf);
  const src = buses.analyserBuf, step = Math.max(1, Math.floor((src.length * .65) / bars));
  for (let i = 0; i < bars; i++) {
    let sum = 0;
    for (let k = 0; k < step; k++) sum += src[Math.min(src.length - 1, i * step + k)];
    out[i] = Math.min(1, (sum / step) / 220);
  }
  return out;
}

/* ---- Monitor de Guitarra en Vivo (interfaz de audio / micrófono con audífonos) ---- */
const liveAmp = { on: false, stream: null, nodes: [], tone: "crunch", drive: 5, level: .7 };
export const isLiveAmpOn = () => liveAmp.on;
export function setLiveAmpParams(opts = {}) {
  Object.assign(liveAmp, opts);
  if (!liveAmp.on || !ac) return;
  const t = ac.currentTime;
  if (liveAmp.shaper) liveAmp.shaper.curve = distortionCurve(liveAmp.tone === "limpia" || liveAmp.tone === "chorus" ? 1.15 : liveAmp.tone === "metal" ? Math.max(4, liveAmp.drive * 1.1) : Math.max(2, liveAmp.drive * .75));
  if (liveAmp.outGain) liveAmp.outGain.gain.setTargetAtTime(Math.max(.05, Math.min(1.3, liveAmp.level)), t, .03);
  if (liveAmp.inGain) liveAmp.inGain.gain.setTargetAtTime(liveAmp.tone === "limpia" || liveAmp.tone === "chorus" ? 1.1 : .8 + liveAmp.drive * .22, t, .03);
}
export async function startLiveAmp(opts = {}) {
  Object.assign(liveAmp, opts);
  stopLiveAmp();
  const a = ctx();
  if (!a || !buses || !navigator.mediaDevices?.getUserMedia) return false;
  try {
    const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const src = a.createMediaStreamSource(st);
    const inGain = a.createGain();
    const shaper = a.createWaveShaper(); shaper.oversample = "2x";
    const hp = a.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 85;
    const lp = a.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = liveAmp.tone === "metal" ? 4300 : 5200;
    const outGain = a.createGain();
    src.connect(inGain).connect(shaper).connect(hp).connect(lp).connect(outGain);
    const dest = liveAmp.tone === "chorus" ? buses.chorus : liveAmp.tone === "metal" ? buses.metalSample : liveAmp.tone === "crunch" ? buses.crunchSample : buses.limpia;
    outGain.connect(dest);
    liveAmp.stream = st;
    liveAmp.inGain = inGain; liveAmp.shaper = shaper; liveAmp.outGain = outGain;
    liveAmp.nodes = [src, inGain, shaper, hp, lp, outGain];
    liveAmp.on = true;
    setLiveAmpParams(opts);
    return true;
  } catch (e) {
    stopLiveAmp();
    return false;
  }
}
export function stopLiveAmp() {
  try { liveAmp.nodes.forEach(n => n.disconnect()); } catch (e) {}
  try { liveAmp.stream?.getTracks().forEach(t => t.stop()); } catch (e) {}
  liveAmp.nodes = []; liveAmp.stream = null; liveAmp.inGain = null; liveAmp.shaper = null; liveAmp.outGain = null; liveAmp.on = false;
}

export function setDelayBpm(bpm = 100, beats = .75) {
  if (!ac || !buses?.delayNode) return;
  const sec = Math.max(.08, Math.min(1.5, (60 / Math.max(40, bpm)) * beats));
  buses.delayNode.delayTime.setTargetAtTime(sec, ac.currentTime, .04);
}

export function ctx() {
  if (!ac) {
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" });
      buses = buildBuses(ac);
      if (engineMode === "studio") preloadStudio(ac);
    } catch (e) { return null; }
  }
  if (ac.state === "suspended") ac.resume();
  return ac;
}
export const now = () => (ac ? ac.currentTime : 0);

export function ensureStudioLoaded(onStatus) {
  const a = ctx();
  return a ? preloadStudio(a, onStatus) : Promise.resolve(studioState());
}
export function setAudioEngine(mode) {
  engineMode = mode === "synth" ? "synth" : "studio";
  try { localStorage.setItem("riff-audio-engine", engineMode); } catch (e) {}
  if (engineMode === "studio" && ac) preloadStudio(ac);
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("riff:audio-state", { detail: audioStatus() }));
}
export const getAudioEngine = () => engineMode;
export function audioStatus() {
  return { mode: engineMode, ...studioState() };
}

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

/* ---- Guitarra: samples reales FluidR3_GM + Karplus-Strong con retardo fraccional ---- */
const ksCache = new Map();
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
let rrCounter = 0;

function ksBuffer(midi, variant = 0) {
  const key = `${midi}:${variant}`;
  if (ksCache.has(key)) return ksCache.get(key);
  const a = ctx(), sr = a.sampleRate, len = Math.floor(sr * 2.7), buf = a.createBuffer(1, len, sr), y = buf.getChannelData(0);
  const exactN = sr / mtof(midi);
  const N = Math.max(2, Math.floor(exactN));
  const frac = exactN - N;
  const combOff = Math.max(1, Math.round(N * (.18 + variant * .05)));
  let prev = 0;
  for (let i = 0; i < N + 2; i++) {
    const w = Math.random() * 2 - 1;
    prev = prev * (.48 + variant * .06) + w * (.52 - variant * .06);
    y[i] = prev;
  }
  // Filtro comb ligero que simula la posición de la púa entre puente y mástil
  for (let i = N + 1; i >= combOff; i--) y[i] -= y[i - combOff] * .45;

  const decay = midi < 48 ? .998 : midi < 60 ? .9968 : .9954;
  for (let i = N + 2; i < len; i++) {
    const a0 = y[i - N], a1 = y[i - N - 1];
    const interp = a0 + (a1 - a0) * frac;
    const lp = .5 * (interp + y[i - N]);
    y[i] = decay * lp;
  }
  let peak = 0; for (let i = 0; i < Math.min(len, N * 5); i++) peak = Math.max(peak, Math.abs(y[i]));
  if (peak > 0) for (let i = 0; i < len; i++) y[i] /= peak;
  ksCache.set(key, buf);
  return buf;
}

function withDelay(a, dest, delay) {
  if (!(delay > 0) || !buses?.delay) return dest;
  const split = a.createGain();
  split.connect(dest);
  const send = a.createGain(); send.gain.value = Math.min(.75, delay);
  split.connect(send).connect(buses.delay);
  return split;
}

export function pluck(midi, when, vol = .35, dur = 2.4, opts = {}) {
  const a = ctx(); if (!a || !buses) return;
  const t = Math.max(a.currentTime, when || a.currentTime);
  const { tone = "acustica", pm = false, bend = 0, slideTo = null, harm = false, vib = false, pan = 0, delay = 0 } = opts || {};

  // 1. Motor de Estudio: usa muestras reales multi-zona de FluidR3_GM a través de los buses con reverb y gabinete
  if (engineMode === "studio") {
    const isCrunch = tone === "crunch" || tone === "metal";
    const isClean = tone === "limpia" || tone === "chorus";
    const sfKey = pm && isReady("muted") ? "muted" : (isCrunch ? "crunch" : isClean ? "limpia" : "acustica");
    const rawDest = tone === "metal" ? buses.metalSample : tone === "crunch" ? buses.crunchSample : tone === "chorus" ? buses.chorus : tone === "limpia" ? buses.limpia : buses.acustica;
    const dest = withDelay(a, rawDest, delay);
    const boost = tone === "metal" ? 1.02 : tone === "crunch" ? 1.05 : tone === "chorus" ? 1.12 : tone === "limpia" ? 1.15 : 1.25;
    if (playSample(a, sfKey, midi, t, dur, vol, dest, { bend, slideTo, vib, pm, harm, pan, gainBoost: boost })) return;
  }

  // 2. Respaldo DSP mejorado: Karplus-Strong fraccional + LFO vibrato + bus compartido
  const d = pm ? Math.min(dur, .22) : dur;
  const variant = (rrCounter++) % 2;
  const s = a.createBufferSource();
  s.buffer = ksBuffer(midi, variant);

  if (bend > 0) {
    s.playbackRate.setValueAtTime(1, t + Math.min(.03, d * .15));
    s.playbackRate.exponentialRampToValueAtTime(Math.pow(2, bend / 12), t + Math.min(d * .55, .26));
  } else if (slideTo != null && slideTo !== midi) {
    s.playbackRate.setValueAtTime(1, t + Math.min(.04, d * .2));
    s.playbackRate.exponentialRampToValueAtTime(Math.pow(2, (slideTo - midi) / 12), t + Math.min(d * .65, .22));
  }
  if (vib && d > .25) {
    const lfo = a.createOscillator(), lg = a.createGain();
    lfo.frequency.value = 5.4; lg.gain.value = 20;
    lfo.connect(lg).connect(s.detune);
    lfo.start(t); lfo.stop(t + d + .3);
  }

  const g = a.createGain();
  if (pm) { g.gain.setValueAtTime(vol * .95, t); g.gain.setTargetAtTime(.0001, t + .04, .035); }
  else { g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(.0001, t + d * .82, .085); }

  const rawDest = tone === "metal" ? buses.metalAmp : tone === "crunch" ? buses.crunchAmp : tone === "chorus" ? buses.chorus : tone === "limpia" ? buses.limpia : buses.acustica;
  const dest = withDelay(a, rawDest, delay);
  let last = g;
  if (pan) { const pn = a.createStereoPanner(); pn.pan.value = pan; g.connect(pn); last = pn; }
  last.connect(dest);

  if (harm) {
    const hp = a.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 650;
    s.connect(hp).connect(g);
  } else if (pm) {
    const lp = a.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = (tone === "crunch" || tone === "metal") ? 1150 : 850;
    s.connect(lp).connect(g);
  } else {
    s.connect(g);
  }
  s.start(t); s.stop(t + d + .4);
}

export const TUNING = [40, 45, 50, 55, 59, 64];
export function strum(frets, when, { down = true, gap = .028, vol = .3, dur = 2.4, shift = 0, tone = "acustica", pan = 0, delay = 0 } = {}) {
  const a = ctx(); if (!a) return; const t = Math.max(a.currentTime, when || a.currentTime);
  const notes = [...frets].map((c, i) => c === "x" ? null : TUNING[i] + parseInt(c, 10) + shift).filter(n => n !== null);
  const g = gap * (.9 + Math.random() * .2);
  (down ? notes : notes.slice().reverse()).forEach((m, k) => {
    const dv = vol * (.94 + Math.random() * .12);
    pluck(m, t + k * g, dv, dur, { tone, pan, delay });
  });
}

/* ---- Batería acústica real + síntesis mejorada ---- */
function noise() {
  if (noiseBuf) return noiseBuf;
  const a = ctx(), len = a.sampleRate; noiseBuf = a.createBuffer(1, len, a.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; return noiseBuf;
}
const humanTime = (a, t, jitter = .003) => Math.max(a.currentTime, (t || a.currentTime) + (Math.random() * 2 - 1) * jitter);
const humanVol = v => v * (.94 + Math.random() * .12);

export function kick(t, vol = 1) {
  const a = ctx(); if (!a || !buses) return;
  const w = humanTime(a, t, .002), v = humanVol(vol);
  if (engineMode === "studio" && playSample(a, "kick", 36, w, 1, v, buses.drums, { gainBoost: .95 })) return;
  // Sub golpe + transiente corto de mazo
  const o = a.createOscillator(), g = a.createGain();
  o.frequency.setValueAtTime(145, w); o.frequency.exponentialRampToValueAtTime(42, w + .11);
  g.gain.setValueAtTime(.92 * v, w); g.gain.exponentialRampToValueAtTime(.001, w + .38);
  o.connect(g).connect(buses.drums); o.start(w); o.stop(w + .4);
  const b = a.createOscillator(), bg = a.createGain();
  b.type = "triangle"; b.frequency.setValueAtTime(2800, w); b.frequency.exponentialRampToValueAtTime(180, w + .018);
  bg.gain.setValueAtTime(.22 * v, w); bg.gain.exponentialRampToValueAtTime(.001, w + .022);
  b.connect(bg).connect(buses.drums); b.start(w); b.stop(w + .03);
}
export function snare(t, vol = 1) {
  const a = ctx(); if (!a || !buses) return;
  const w = humanTime(a, t, .003), v = humanVol(vol);
  if (engineMode === "studio" && playSample(a, "snare", 38, w, 1, v, buses.drums, { gainBoost: .9 })) return;
  const s = a.createBufferSource(); s.buffer = noise();
  const f = a.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 2600 * (.94 + Math.random() * .12); f.Q.value = .65;
  const g = a.createGain(); g.gain.setValueAtTime(.52 * v, w); g.gain.exponentialRampToValueAtTime(.001, w + .21);
  s.connect(f).connect(g).connect(buses.drums); s.start(w, Math.random() * .2); s.stop(w + .23);
  const o = a.createOscillator(), og = a.createGain();
  o.frequency.setValueAtTime(235, w); o.frequency.exponentialRampToValueAtTime(160, w + .08);
  og.gain.setValueAtTime(.34 * v, w); og.gain.exponentialRampToValueAtTime(.001, w + .11);
  o.connect(og).connect(buses.drums); o.start(w); o.stop(w + .12);
}
export function ghostSnare(t, vol = .28) {
  const a = ctx(); if (!a || !buses) return;
  const w = humanTime(a, t, .004), v = humanVol(vol);
  if (engineMode === "studio" && playSample(a, "snare", 38, w, .35, v * .44, buses.drums, { gainBoost: .85 })) return;
  const s = a.createBufferSource(); s.buffer = noise();
  const f = a.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 3100 * (.94 + Math.random() * .12); f.Q.value = .9;
  const g = a.createGain(); g.gain.setValueAtTime(.22 * v, w); g.gain.exponentialRampToValueAtTime(.001, w + .09);
  s.connect(f).connect(g).connect(buses.drums); s.start(w, Math.random() * .3); s.stop(w + .1);
  const o = a.createOscillator(), og = a.createGain();
  o.frequency.setValueAtTime(250, w); o.frequency.exponentialRampToValueAtTime(175, w + .05);
  og.gain.setValueAtTime(.14 * v, w); og.gain.exponentialRampToValueAtTime(.001, w + .06);
  o.connect(og).connect(buses.drums); o.start(w); o.stop(w + .07);
}
function playMetallicSynth(a, w, dur, vol, hpFreq, pan) {
  const s = a.createBufferSource(); s.buffer = noise();
  const hp = a.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = hpFreq;
  const ng = a.createGain(); ng.gain.setValueAtTime(.14 * vol, w); ng.gain.exponentialRampToValueAtTime(.001, w + dur);
  const pn = a.createStereoPanner(); pn.pan.value = pan;
  pn.connect(buses.drums);
  s.connect(hp).connect(ng).connect(pn); s.start(w, Math.random() * .4); s.stop(w + dur + .02);
  // 4 parciales cuadrados inarmónicos (sonido metálico real en lugar de solo siseo)
  const ratios = [263, 400, 421, 587];
  const mg = a.createGain(); mg.gain.setValueAtTime(.035 * vol, w); mg.gain.exponentialRampToValueAtTime(.0005, w + dur * .85);
  const mhp = a.createBiquadFilter(); mhp.type = "highpass"; mhp.frequency.value = 5200;
  mhp.connect(mg).connect(pn);
  ratios.forEach(fq => {
    const o = a.createOscillator(); o.type = "square"; o.frequency.value = fq * 2.1;
    o.connect(mhp); o.start(w); o.stop(w + dur + .02);
  });
}
export function hat(t, vol = 1, open = false) {
  const a = ctx(); if (!a || !buses) return;
  const w = humanTime(a, t, .003), v = humanVol(vol);
  const key = open ? "hatOpen" : "hat", midi = open ? 46 : 42;
  if (engineMode === "studio" && playSample(a, key, midi, w, open ? .5 : .2, v, buses.drums, { pan: .22, gainBoost: .8 })) return;
  playMetallicSynth(a, w, open ? .26 : .055, v, 7200 * (.94 + Math.random() * .12), .22);
}
export function crash(t, vol = 1) {
  const a = ctx(); if (!a || !buses) return;
  const w = humanTime(a, t, .003), v = humanVol(vol);
  if (engineMode === "studio" && playSample(a, "crash", 49, w, 1.6, v, buses.drums, { pan: -.26, gainBoost: .75 })) return;
  playMetallicSynth(a, w, .95, v * 1.15, 3600, -.26);
}
export function sidestick(t, vol = .7) {
  const a = ctx(); if (!a || !buses) return;
  const w = humanTime(a, t, .003), v = humanVol(vol);
  const o = a.createOscillator(), g = a.createGain();
  o.type = "triangle"; o.frequency.setValueAtTime(1180, w); o.frequency.exponentialRampToValueAtTime(420, w + .022);
  g.gain.setValueAtTime(.42 * v, w); g.gain.exponentialRampToValueAtTime(.001, w + .045);
  o.connect(g).connect(buses.drums); o.start(w); o.stop(w + .05);
}
export function ride(t, vol = .7) {
  const a = ctx(); if (!a || !buses) return;
  const w = humanTime(a, t, .003), v = humanVol(vol);
  if (engineMode === "studio" && playSample(a, "hatOpen", 46, w, .45, v * .75, buses.drums, { pan: -.18, gainBoost: .7 })) return;
  playMetallicSynth(a, w, .36, v * .8, 5600, -.18);
}
export function tom(freq = 140, t = 0, vol = 1) {
  const a = ctx(); if (!a || !buses) return;
  const w = humanTime(a, t, .003), v = humanVol(vol);
  const key = freq <= 120 ? "tomLow" : freq <= 165 ? "tomMid" : "tomHigh";
  const midi = key === "tomLow" ? 41 : key === "tomMid" ? 45 : 48;
  const pan = key === "tomLow" ? .28 : key === "tomMid" ? 0 : -.28;
  if (engineMode === "studio" && playSample(a, key, midi, w, .6, v, buses.drums, { pan, gainBoost: .85 })) return;
  const o = a.createOscillator(), g = a.createGain(), pn = a.createStereoPanner();
  o.frequency.setValueAtTime(freq, w); o.frequency.exponentialRampToValueAtTime(freq * .46, w + .16);
  g.gain.setValueAtTime(.65 * v, w); g.gain.exponentialRampToValueAtTime(.001, w + .25);
  pn.pan.value = pan;
  o.connect(g).connect(pn).connect(buses.drums); o.start(w); o.stop(w + .27);
}
export function bass(midi, t, dur, vol = 1) {
  const a = ctx(); if (!a || !buses) return;
  const w = Math.max(a.currentTime, t || a.currentTime);
  if (engineMode === "studio" && playSample(a, "bajo", midi, w, dur, vol, buses.bajo, { gainBoost: .92 })) return;
  // Respaldo físico: sub-seno limpio + armónico de cuerda con filtro dinámico
  const f0 = mtof(midi);
  const sub = a.createOscillator(), sg = a.createGain();
  sub.type = "sine"; sub.frequency.value = f0;
  sg.gain.setValueAtTime(.001, w); sg.gain.linearRampToValueAtTime(.28 * vol, w + .01); sg.gain.setTargetAtTime(.0001, w + dur * .85, .04);
  sub.connect(sg).connect(buses.bajo); sub.start(w); sub.stop(w + dur + .2);

  const o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
  o.type = "sawtooth"; o.frequency.value = f0;
  f.type = "lowpass"; f.frequency.setValueAtTime(820, w); f.frequency.exponentialRampToValueAtTime(210, w + Math.min(dur, .45)); f.Q.value = 1.6;
  g.gain.setValueAtTime(.001, w); g.gain.linearRampToValueAtTime(.22 * vol, w + .007); g.gain.setTargetAtTime(.0001, w + dur * .82, .035);
  o.connect(f).connect(g).connect(buses.bajo); o.start(w); o.stop(w + dur + .2);
}
// Teclado / piano eléctrico (Rhodes FluidR3_GM en modo estudio; FM suave tipo Rhodes como respaldo)
export function pad(midis, t, dur = 1.4, vol = 1) {
  const a = ctx(); if (!a || !buses || !midis?.length) return;
  const w = Math.max(a.currentTime, t || a.currentTime);
  const d = Math.max(.22, Math.min(dur, 1.75));
  const notes = midis.slice(0, 4).map(m => m < 48 ? m + 12 : m > 76 ? m - 12 : m);
  if (engineMode === "studio" && isReady("keys")) {
    const each = (.34 * vol) / Math.sqrt(notes.length);
    let ok = true;
    notes.forEach((m, i) => { if (!playSample(a, "keys", m, w + i * .008, d, each, buses.keys)) ok = false; });
    if (ok) return;
  }
  const lp = a.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2100; lp.Q.value = .6;
  const g = a.createGain();
  const peak = .095 * vol * Math.sqrt(notes.length);
  g.gain.setValueAtTime(.0001, w);
  g.gain.linearRampToValueAtTime(peak, w + .01);
  g.gain.setTargetAtTime(peak * .14, w + .04, Math.min(.5, d * .38));
  g.gain.setTargetAtTime(.0001, w + d * .84, .045);
  lp.connect(g).connect(buses.keys);
  for (const m of notes) {
    const f0 = mtof(m);
    const car = a.createOscillator(), mod = a.createOscillator(), mg = a.createGain();
    car.type = "sine"; car.frequency.value = f0;
    mod.type = "sine"; mod.frequency.value = f0 * 2;
    mg.gain.setValueAtTime(f0 * 1.4, w); mg.gain.exponentialRampToValueAtTime(1, w + .28);
    mod.connect(mg).connect(car.frequency);
    car.connect(lp);
    car.start(w); mod.start(w);
    car.stop(w + d + .14); mod.stop(w + d + .14);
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
  const { drums = true, bass: bassOn = true, keys = false, chordMidis = null, nextRoot = null, isSectionStart = false, isFillBar = false, chordStart = null, chordDur = null, energy = "normal", fillVar = 0 } = opts || {};
  const b = normBass(rootMidi);
  const fifth = b + 7 <= 45 ? b + 7 : b - 5;
  const walk = walkNote(b, nextRoot, fifth);
  const beat = Math.floor(stepInBar / spb) % 4, sub = stepInBar % spb;
  const is8th = spb <= 2 || sub % 2 === 0;
  const vMul = energy === "chorus" ? 1.12 : energy === "verse" ? .84 : 1;
  const dv = vol * vMul;

  if (keys && chordMidis?.length && (chordStart != null ? chordStart : (beat === 0 && sub === 0))) {
    const kDur = chordDur ? Math.min(chordDur * .82, 1.65) : Math.min(slotDur * spb * 2.2, 1.55);
    pad(chordMidis, when, kDur, .42 * dv);
  }
  if (drums && isSectionStart && beat === 0 && sub === 0) crash(when, .68 * dv);

  // Redobles (fills) variados en el 4º tiempo cada 4 compases
  const inFill = drums && isFillBar && beat === 3;
  if (inFill) {
    const fv = Math.abs(fillVar) % 3;
    if (fv === 1) {
      if (sub === 0) snare(when, .72 * dv);
      else if (spb >= 2 && sub === Math.floor(spb / 2)) { snare(when, .76 * dv); tom(165, when, .58 * dv); }
      else if (spb >= 4 && sub === 3) kick(when, .8 * dv);
    } else if (fv === 2) {
      if (sub === 0) tom(185, when, .72 * dv);
      else if (spb >= 2 && sub === Math.floor(spb / 2)) tom(140, when, .74 * dv);
      else if (spb >= 4 && sub === 3) snare(when, .82 * dv);
    } else {
      if (sub === 0) { snare(when, .75 * dv); tom(185, when, .6 * dv); }
      else if (spb >= 2 && sub === Math.floor(spb / 2)) tom(140, when, .68 * dv);
      else if (spb >= 4 && sub === 3) tom(105, when, .72 * dv);
    }
  }
  const cym = (w, cVol, open = false) => energy === "chorus" ? ride(w, cVol * 1.1) : hat(w, cVol, open);
  const sn = (w, sVol) => (energy === "verse" && (style === "balada" || style === "pop")) ? sidestick(w, sVol * 1.1) : snare(w, sVol);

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
      else if ((beat === 1 || beat === 3) && sub === 2) ghostSnare(when, .24 * vol);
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
      else if (spb === 4 && ((beat === 1 && sub === 3) || (beat === 2 && sub === 1))) ghostSnare(when, .3 * vol);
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
      if ((beat === 0 || beat === 2) && sub === 0) kick(when, .68 * dv);
      if ((beat === 1 || beat === 3) && sub === 0) sn(when, .46 * dv);
      if (is8th) cym(when, .28 * dv, beat === 3 && sub > 0);
    }
    if (bassOn) {
      if (beat === 0 && sub === 0) bass(b, when, slotDur * spb * 1.9, .68 * dv);
      else if (beat === 2 && sub === 0) bass(fifth, when, slotDur * spb * 1.4, .58 * dv);
      else if (beat === 3 && sub === 0 && nextRoot != null && nextRoot !== rootMidi) bass(walk, when, slotDur * spb * .95, .56 * dv);
    }
    return;
  }
  if (style === "rock8" || style === "rapido") {
    if (drums && !inFill) {
      if ((beat === 0 && sub === 0) || (beat === 2 && (sub === 0 || (style === "rock8" && spb === 2 && sub === 1)))) kick(when, .86 * dv);
      if ((beat === 1 || beat === 3) && sub === 0) snare(when, .76 * dv);
      else if (style === "rock8" && ((spb === 4 && beat === 2 && sub === 3) || (spb === 2 && beat === 1 && sub === 1))) ghostSnare(when, .24 * dv);
      if (is8th) cym(when, .42 * dv, beat === 3 && sub > 0);
    }
    if (bassOn && is8th) {
      const note = beat === 3 && sub > 0 ? walk : b;
      bass(note, when, slotDur * (spb === 2 ? .92 : 1.7), (sub === 0 ? .7 : .54) * dv);
    }
    return;
  }
  // pop / negras / predeterminado
  if (drums && !inFill) {
    if ((beat === 0 || beat === 2) && sub === 0) kick(when, .76 * dv);
    if ((beat === 1 || beat === 3) && sub === 0) sn(when, .64 * dv);
    if (is8th) cym(when, .34 * dv);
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
const NOISE_CAP = .003, GATE_MIN = .0003;
export const mic = { an: null, src: null, stream: null, tb: null, fb: null, noise: .0005, sens: 2.5, error: "", echo: true };
export const SENS = { alta: 1.8, media: 2.5, baja: 4 };
export function setSensitivity(k) { mic.sens = SENS[k] || SENS.media; }
export function gate() { return Math.max(mic.noise * mic.sens, GATE_MIN); }
function track(rms) {
  if (rms < 1e-6) return;
  if (rms < mic.noise) mic.noise = rms;
  else if (rms < mic.noise * 4) mic.noise *= 1.003;
  mic.noise = Math.min(mic.noise, NOISE_CAP);
}
export async function measureNoise(ms = 1000) {
  const rs = []; const n = Math.max(5, Math.round(ms / 50));
  await new Promise(r => { const t = setInterval(() => { rs.push(rawLevel()); if (rs.length >= n) { clearInterval(t); r(); } }, 50); });
  const v = rs.filter(x => x > 1e-6).sort((x, y) => x - y);
  mic.noise = Math.min(NOISE_CAP, v.length ? v[Math.floor(v.length * .2)] : .0005);
}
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
  await new Promise(r => setTimeout(r, 250));
  await measureNoise(1000);
  return true;
}
function rawLevel() {
  mic.an.getFloatTimeDomainData(mic.tb); let r = 0; const b = mic.tb;
  for (let i = 0; i < b.length; i++) r += b[i] * b[i]; return Math.sqrt(r / b.length);
}
export function level() { const r = rawLevel(); track(r); return r; }
export const norm = v => { let s = 0; for (const x of v) s += x * x; s = Math.sqrt(s) || 1; return Array.from(v, x => x / s); };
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

export async function micRestart() {
  stopOnsets();
  try { mic.stream?.getTracks().forEach(t => t.stop()); mic.src?.disconnect(); } catch (e) {}
  mic.an = null; mic.src = null; mic.stream = null;
  return micOn();
}
export async function echoTest(frets = "320003") {
  const a = ctx(); if (!a || !mic.an) return null;
  const base = []; for (let i = 0; i < 10; i++) { base.push(level()); await new Promise(r => setTimeout(r, 50)); }
  const t0 = a.currentTime + .1;
  for (let k = 0; k < 6; k++) { strum(frets, t0 + k * .45, { down: k % 2 === 0, vol: .3, dur: .9 }); click(k % 2 === 0, t0 + k * .45 + .22, 1); }
  let on = 0, n = 0;
  await new Promise(r => { const iv = setInterval(() => { const fr = chroma(); n++; if (fr.on) on++; if (a.currentTime > t0 + 2.9) { clearInterval(iv); r(); } }, 50); });
  return n ? on / n : null;
}

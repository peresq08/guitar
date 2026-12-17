// Generador de banda de acompañamiento multipista (Batería, Bajo y Guitarra rítmica / Teclado)
// para las tablaturas integradas y las tabs de texto pegadas por el usuario.
import { Q, stdTuning } from "./texto.js";
import { CHORDS, STD } from "../chords.js";
import { LIBRARY } from "../plan.js";

const PC_MAP = { C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11 };
const PC_NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

// [estilo, acompañamiento ("pad" | "crunch" | "limpia" | "acustica" | "none"), progresión por compás separada por "|"]
export const TAB_BAND_SPECS = {
  // Riffs de rock y metal
  "riff-seven-nation": ["rock8", "crunch", "E5:9 C5:3 B5:4 | E5:9 C5:3 B5:4"],
  "riff-smoke": ["rock8", "crunch", "G5:2 Bb5:2 C5:4 | G5:2 Bb5:2 C5:2 G5:2"],
  "riff-you-really-got-me": ["rock8", "crunch", "F5 | F5"],
  "riff-wild-thing": ["rock8", "crunch", "A:2 D:1 E:2 D:3 | A:2 D:1 E:2 D:3"],
  "riff-i-love-rnr": ["rock8", "crunch", "E5:2 A5:2 B5:4 | E5:2 A5:2 B5:4"],
  "riff-should-i-stay": ["rock8", "crunch", "D:2 G:2 D:4 | D:2 G:2 D:4"],
  "riff-eye-tiger": ["rock8", "pad", "C5:3 Bb5:1 C5:3 Bb5:1 | C5:3 G5:1 Ab5:4"],
  "riff-highway-hell": ["rock8", "crunch", "A:3 D/F#:3 G:2 | D/F#:4 A:4"],
  "riff-shook-me": ["rock8", "crunch", "G:4 C:4 | D"],
  "riff-back-in-black": ["rock8", "crunch", "E5:1 D5:1 A5:2 | E5"],
  "riff-whole-lotta": ["rock8", "crunch", "B5:1 D5:1 E5:6 | B5:1 D5:1 E5:6"],
  "riff-breaking-law": ["metal", "crunch", "A5:6 F5:1 G5:1 | A5:4 C5:2 G5:2"],
  "riff-iron-man": ["metal", "crunch", "B5:2 D5:2 E5:4 | G5:5 D5:1 E5:2 | B5:2 D5:2 E5:4"],
  "riff-paranoid": ["metal", "crunch", "E5 | E5"],
  "riff-enter-sandman": ["metal", "pad", "E5 | E5 | E5:4 F5:2 E5:2 | E5:4 F5:2 E5:2"],
  "riff-seek-destroy": ["metal", "crunch", "A5 | A5:6 G5:2"],
  "riff-master-puppets": ["galope", "crunch", "E5:3 D5:1 C#5:1 C5:3 | E5 | E5 | E5:4 D5:2 C#5:2"],
  "riff-trooper": ["galope", "crunch", "E5:4 D5:4 | C5:3 D5:1 E5:4"],
  "riff-fear-dark": ["galope", "pad", "Dm:4 F:2 C:2 | Dm:2 C:2 Dm:4"],
  "riff-crazy-train": ["metal", "crunch", "F#5:4 D5:2 E5:2 | F#5:4 D5:2 E5:2"],
  "riff-livin-prayer": ["rock8", "pad", "Em | Em:4 C:2 D:2"],
  "riff-walk-this-way": ["funk", "crunch", "E7 | E7"],
  "riff-beat-it": ["rock8", "pad", "Em:4 D:4 | Em:4 D:4"],
  "riff-money-nothing": ["rock8", "pad", "G5 | G5"],
  "riff-sunshine": ["rock8", "crunch", "D5 | F5:1 G5:1 D5:2"],
  "riff-come-together": ["shuffle", "pad", "Dm | Dm"],
  "riff-day-tripper": ["rock8", "limpia", "E7 | E7"],
  "riff-sweet-home": ["country", "limpia", "D:3 C:5 | G"],
  "riff-summer-69": ["rock8", "pad", "D | A"],
  "riff-la-bamba": ["latin", "acustica", "C:2 F:3 G:3 | G:4 F:2 C:2"],
  "riff-johnny-b-goode": ["shuffle", "crunch", "Bb | Bb"],
  "riff-sweet-child": ["rock8", "crunch", "D | D | Cadd9 | Cadd9 | G | G | D | D"],

  // Acústicas, arpegios y fingerpicking
  "riff-nothing-else": ["arpegio", "pad", "Em | Em | Em:4 B7:2 | Em:4 C:2"],
  "riff-wish-you": ["balada", "pad", "G | G:2 Em:2"],
  "riff-hurt": ["balada", "pad", "Am:2 C:2 | D:2 Am:2"],
  "riff-hallelujah": ["arpegio", "pad", "C:2 Am:2 | F:2 G:2"],
  "riff-good-riddance": ["pop", "acustica", "G | Cadd9:2 D:2"],
  "riff-simple-man": ["balada", "pad", "C | G:2 Am:2"],
  "riff-more-than-feeling": ["pop", "pad", "D | Cadd9:2 G:2"],
  "riff-hotel-california": ["balada", "pad", "Bm:2 F#:2 | A:2 E:2"],
  "riff-dust-wind": ["arpegio", "pad", "C | C | Am | Am"],
  "riff-landslide": ["arpegio", "pad", "C:2 G/B:2 | Am7:2 G/B:2"],
  "riff-fast-car": ["pop", "pad", "C:2 G:2 | Em:2 D:2"],
  "riff-here-comes-sun": ["pop", "pad", "D:2 G:2 | A7"],
  "riff-blackbird": ["arpegio", "pad", "G:2 G/B:2 | C:2 Em:2"],
  "riff-tears-heaven": ["arpegio", "pad", "A:2 E:2 | F#m:2 E:2"],
  "riff-layla": ["shuffle", "acustica", "Dm | Dm:1 Bb:1 C:1 Dm:1"],
  "riff-stairway": ["arpegio", "pad", "Am:2 E:2 | C:2 D:2 | Fmaj7:2 Am:2"],
  "riff-patience": ["balada", "pad", "C:2 G:2 | A:2 D:2"],
  "riff-knockin-heaven": ["balada", "pad", "G:2 D:2 | Am7:2 C:2"],
  "riff-every-rose": ["balada", "pad", "G:2 Cadd9:2 | G:2 Cadd9:2"],
  "riff-folsom": ["country", "acustica", "E:3 B7:1 | E"],

  // Alternativo, 80s e indie
  "riff-come-as-you-are": ["rock8", "pad", "Em:2 D:2 | Em:2 D:2"],
  "riff-teen-spirit": ["rock8", "crunch", "F5:2 Bb5:2 | Ab5:2 C#5:2 | F5:2 Bb5:2 | Ab5:2 C#5:2"],
  "riff-zombie": ["rock8", "crunch", "Em:2 C:2 | G:2 D:2"],
  "riff-californication": ["pop", "pad", "Am | F"],
  "riff-scar-tissue": ["pop", "limpia", "F:2 C:2 | Dm"],
  "riff-under-bridge": ["balada", "pad", "D | F#"],
  "riff-do-i-wanna-know": ["rock8", "crunch", "Gm:2 Eb:1 Cm:1 | Cm:1 Bb:1 Gm:2"],
  "riff-every-breath": ["pop", "pad", "G | G"],
  "riff-losing-religion": ["pop", "acustica", "F | Am"],
  "riff-wicked-game": ["balada", "pad", "Bm:2 A:2 | E"],

  // Rock en español
  "riff-musica-ligera": ["rock8", "pad", "Bm:2 G:2 | D:2 A:2"],
  "riff-persiana": ["pop", "pad", "D:2 G:2 | C:2 Bm:2"],
  "riff-entre-dos-tierras": ["rock8", "crunch", "Bm:2 F#m:2 | Em:2 G:2"],
  "riff-lamento-boliviano": ["latin", "pad", "Em:2 Bm:2 | Am:2 Em:2"],
  "riff-la-flaca": ["latin", "limpia", "Am:2 E7:2 | Am:2 E7:2"],
  "riff-afuera": ["latin", "limpia", "Bm:2 G:2 | Bm:2 A:2"],
  "riff-temblor": ["latin", "pad", "Am:2 G:2 | F:2 Em:2"],
  "riff-rayando-sol": ["balada", "pad", "G:2 D:2 | Em:2 C:2"],
  "riff-tren-sur": ["latin", "pad", "Am | F"],

  // Melodías y solos clásicos
  "riff-sultans": ["rock8", "limpia", "Gm:2 A7:2 | Dm"],
  "riff-comfortably-numb": ["balada", "pad", "D | A"],
  "riff-paint-it-black": ["rock8", "acustica", "Em:3 B7:1 | Em:3 B7:1"],
  "riff-wonderful-tonight": ["balada", "pad", "G:2 D:2 | C:2 D:2"],
  "riff-wind-change": ["balada", "pad", "F:2 Dm:2 | Dm:2 G:2"],

  // Ejercicios con banda para practicar con musicalidad real
  "ej-penta": ["rock8", "pad", "Am | Am"],
  "ej-arpegios": ["arpegio", "pad", "G | C | D | Em"],
  "ej-riff-e": ["rock8", "crunch", "E5 | A5:2 E5:2"],
  "ej-legato": ["pop", "pad", "Am | Am"],
  "ej-cromatico": ["drums", "none", ""],
  "ej-galope": ["galope", "crunch", "E5 | A5"],
  "ej-blues-turn": ["shuffle", "limpia", "A7 | E7:2 A7:2"],
  "ej-bends": ["balada", "pad", "Em"],
  "ej-spider": ["drums", "none", ""],
  "ej-travis": ["arpegio", "pad", "C | Am"],
  "ej-string-skip": ["rock8", "pad", "Am"],
  "ej-pentas-slide": ["rock8", "crunch", "Am:2 G:2"],
  "ej-hendrix-double": ["balada", "pad", "Em:2 G:2 | Am:2 Em:2"],
  "ej-hendrix-purple": ["rock8", "crunch", "E7 | E7"],
  "ej-sweep-am": ["metal", "crunch", "Am:2 F:2 | G:2 Am:2"],
  "ej-alt-neo": ["metal", "crunch", "Em | Em"],
  "ej-legato-3nps": ["rock8", "pad", "G | Em"],
  "ej-gilmour-bends": ["balada", "pad", "Em | Em"],
  "ej-hybrid-pick": ["country", "acustica", "D | D"],
  "ej-tapping-vh": ["metal", "crunch", "Am | G:2 Am:2"],
};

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
function uniformTuningOffset(tab) {
  const st = stdTuning(tab.cuerdas || 6);
  if (!tab.afin || tab.afin.length !== st.length) return 0;
  const d0 = tab.afin[0] - st[0];
  return tab.afin.every((m, i) => m - st[i] === d0) ? d0 : 0;
}

// Convierte cualquier símbolo de acorde ("E5", "D/F#", "C#5", "Bb", "Gm", "Fmaj7") en { root, midis }
export function chordVoicing(rawName, pitchShift = 0) {
  const clean = String(rawName || "E5").trim();
  const known = CHORDS[clean] || (clean === "F" ? CHORDS["F (mini)"] : null);
  if (known) {
    const midis = [];
    for (let i = 0; i < 6; i++) {
      const f = known.f[i];
      if (f !== "x") midis.push(STD[i] + (+f) + pitchShift);
    }
    const root = normBass(midis[0] ?? (40 + pitchShift));
    return { root, midis: midis.slice(0, 5) };
  }
  const m = clean.match(/^([A-G])(#|b)?([^/]*)(?:\/([A-G])(#|b)?)?$/);
  if (!m) return { root: normBass(40 + pitchShift), midis: [40 + pitchShift, 47 + pitchShift, 52 + pitchShift] };
  const pc = PC_MAP[m[1] + (m[2] || "")] ?? 4;
  const qual = m[3] || "";
  const bassPc = m[4] ? (PC_MAP[m[4] + (m[5] || "")] ?? pc) : pc;
  const root = normBass(28 + ((bassPc - 4 + 12) % 12) + pitchShift);
  const base = 48 + pc + pitchShift;
  let intervals = [0, 4, 7, 12];
  if (qual === "5") intervals = [0, 7, 12];
  else if (/^m(?!aj)/.test(qual)) intervals = qual.includes("7") ? [0, 3, 7, 10] : [0, 3, 7, 12];
  else if (qual.includes("maj7")) intervals = [0, 4, 7, 11];
  else if (qual.includes("7")) intervals = [0, 4, 7, 10];
  else if (qual.includes("sus4")) intervals = [0, 5, 7, 12];
  else if (qual.includes("sus2")) intervals = [0, 2, 7, 12];
  return { root, midis: intervals.map(iv => base + iv) };
}

function parseBarSpec(barStr, s0, s1, shift) {
  const tokens = String(barStr || "").trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  const items = tokens.map(tok => {
    const idx = tok.lastIndexOf(":");
    if (idx > 0 && /^\d+(\.\d+)?$/.test(tok.slice(idx + 1))) {
      return { name: tok.slice(0, idx), w: Math.max(.25, +tok.slice(idx + 1)) };
    }
    return { name: tok, w: 1 };
  });
  const totalW = items.reduce((a, x) => a + x.w, 0) || 1;
  const L = s1 - s0;
  let acc = 0;
  return items.map((it, idx) => {
    const a = s0 + Math.round(L * acc / totalW);
    acc += it.w;
    const b = idx === items.length - 1 ? s1 : s0 + Math.round(L * acc / totalW);
    return { a, b: Math.max(a + 120, b), ...chordVoicing(it.name, shift) };
  });
}

function inferFromTab(tab) {
  const tone = tab.tone || "acustica";
  const bpm = tab.tempo || 95;
  const style = tone === "crunch" ? (bpm >= 145 ? "metal" : "rock8") : (bpm < 80 ? "balada" : "pop");
  const harm = tone === "crunch" ? "crunch" : "pad";
  const barSpecs = tab.compases.map((c, k) => {
    const evs = tab.ev.filter(e => e.c === k);
    if (!evs.length) return "E5";
    const pcs = [];
    for (const e of evs) for (const n of e.n) if (!n[3]?.includes("x")) pcs.push(((n[2] % 12) + 12) % 12);
    if (!pcs.length) return "E5";
    const lowMidi = Math.min(...evs.slice(0, 3).flatMap(e => e.n.filter(n => !n[3]?.includes("x")).map(n => n[2])));
    const rootPc = Number.isFinite(lowMidi) ? ((lowMidi % 12) + 12) % 12 : pcs[0];
    const hasMin = pcs.includes((rootPc + 3) % 12), hasMaj = pcs.includes((rootPc + 4) % 12);
    const rootName = PC_NAMES[rootPc];
    return tone === "crunch" && !hasMaj ? `${rootName}5` : (hasMin && !hasMaj ? `${rootName}m` : rootName);
  });
  return [style, harm, barSpecs.join(" | ")];
}

function specFromLibrary(tab) {
  if (!tab.cancion) return null;
  const song = LIBRARY.find(s => s.titulo.toLowerCase() === tab.cancion.toLowerCase());
  const sq = song?.secuencias?.[0];
  if (!sq) return null;
  const raw = Array.isArray(sq.acordes) ? sq.acordes.join(" ") : String(sq.acordes || "");
  const chords = raw.split(/\s+/).filter(Boolean).map(t => t.split(":")[0]);
  if (!chords.length) return null;
  const cat = song.cat || "";
  const style = cat === "metal" ? "metal" : cat === "country" ? "country" : cat === "folk" ? "arpegio" : cat === "espanol" ? "latin" : (tab.tone === "crunch" ? "rock8" : "pop");
  const harm = tab.tone === "crunch" ? "crunch" : "pad";
  const perBar = [];
  for (let k = 0; k < tab.compases.length; k++) {
    const c1 = chords[(k * 2) % chords.length], c2 = chords[(k * 2 + 1) % chords.length];
    perBar.push(c1 === c2 ? c1 : `${c1}:2 ${c2}:2`);
  }
  return [style, harm, perBar.join(" | ")];
}

export function buildTabBacking(tab) {
  if (!tab?.compases?.length || !tab?.ev?.length) return [];
  const spec = TAB_BAND_SPECS[tab.id] || specFromLibrary(tab) || inferFromTab(tab);
  const [style, harmonyType, progStr] = spec;
  const isDrumsOnly = style === "drums" || !progStr;
  // Si el acorde se definió en formas con cejilla o afinación estándar, desplázalo al tono real de la tab
  const shift = TAB_BAND_SPECS[tab.id] || specFromLibrary(tab) ? uniformTuningOffset(tab) + (tab.capo || 0) : 0;

  const C = tab.compases;
  const barBounds = C.map((c, k) => {
    const s0 = c.s;
    const defLen = c.len || (Q * 4 * (c.n || 4) / (c.d || 4));
    const s1 = k + 1 < C.length ? C[k + 1].s : s0 + defLen;
    return [s0, Math.max(s0 + Q, s1)];
  });

  const barParts = isDrumsOnly ? [] : progStr.split("|").map(s => s.trim()).filter(Boolean);
  const segs = [];
  if (!isDrumsOnly) {
    barBounds.forEach(([s0, s1], k) => {
      const part = barParts[k % barParts.length];
      segs.push(...parseBarSpec(part, s0, s1, shift));
    });
  }
  const segAt = tick => {
    for (let i = 0; i < segs.length; i++) if (tick >= segs[i].a && tick < segs[i].b) return [segs[i], segs[i + 1] || segs[0]];
    return [segs[segs.length - 1], segs[0]];
  };

  const drumEv = [], bassEv = [], harmEv = [];
  const addDrum = (t, ms, d = 240) => { if (ms.length) drumEv.push([t, d, ms]); };
  const addBass = (t, d, m) => bassEv.push([t, Math.max(120, d), [Math.max(24, Math.min(60, Math.round(m)))]]);
  const addHarm = (t, d, ms) => { if (ms?.length) harmEv.push([t, Math.max(180, d), ms.map(m => Math.max(36, Math.min(84, Math.round(m))))]); };

  barBounds.forEach(([s0, s1], k) => {
    const L = s1 - s0;
    const is68 = C[k].n === 6 && C[k].d === 8;
    const isPhraseStart = k === 0 || !!C[k].sec;
    const isPhraseEnd = k === barBounds.length - 1 || (k % 2 === 1 && L >= Q * 3) || !!C[k + 1]?.sec;

    if (is68) {
      const E = Q / 2;
      const nEighths = Math.max(3, Math.round(L / E));
      for (let e = 0; e < nEighths; e++) {
        const et = s0 + e * E;
        if (et >= s1) break;
        const e6 = e % 6;
        const d0 = [42];
        if (isPhraseStart && e === 0 && style !== "balada" && style !== "arpegio") d0.push(49);
        if (e6 === 0) d0.push(36);
        else if (e6 === 3) d0.push(38);
        addDrum(et, d0, E);
        if (isDrumsOnly) continue;
        const [cur, nxt] = segAt(et);
        if (!cur) continue;
        const root = cur.root, fifth = root + 7 <= 45 ? root + 7 : root - 5;
        const walk = walkNote(root, nxt?.root, fifth);
        if (e6 === 0) addBass(et, E * 2.7, root);
        else if (e6 === 3) addBass(et, E * 2.2, e >= nEighths - 3 ? walk : fifth);
      }
      return;
    }

    const nBeats = Math.max(1, Math.round(L / Q));
    for (let b = 0; b < nBeats; b++) {
      const bt = s0 + b * Q;
      if (bt >= s1) break;
      const b4 = b % 4;
      const isLastBeat = b === nBeats - 1 && isPhraseEnd && style !== "arpegio" && style !== "drums";

      // ---------- BATERÍA ----------
      if (style === "arpegio") {
        const d0 = [];
        if (b4 === 0) d0.push(36, 42);
        else if (b4 === 2) d0.push(38, 42);
        else d0.push(42);
        addDrum(bt, d0);
        if (bt + Q / 2 < s1) addDrum(bt + Q / 2, [42]);
      } else if (isLastBeat) {
        // Redoble de cierre de frase con tarola y toms
        addDrum(bt, [38, 48]);
        if (bt + Q / 4 < s1 && (style === "galope" || style === "metal" || style === "funk")) addDrum(bt + Q / 4, [38]);
        if (bt + Q / 2 < s1) addDrum(bt + Q / 2, [45]);
        if (bt + (Q * 3) / 4 < s1) addDrum(bt + (Q * 3) / 4, [41]);
      } else if (style === "galope") {
        const d0 = [42];
        if (isPhraseStart && b === 0) d0.push(49);
        if (b4 === 0 || b4 === 2) d0.push(36);
        if (b4 === 1 || b4 === 3) d0.push(38);
        addDrum(bt, d0);
        if (bt + Q / 2 < s1) addDrum(bt + Q / 2, b4 === 0 || b4 === 2 ? [36, 42] : [42]);
        if (bt + (Q * 3) / 4 < s1 && (b4 === 0 || b4 === 2)) addDrum(bt + (Q * 3) / 4, [36]);
      } else if (style === "shuffle") {
        const trip = Math.round((Q * 2) / 3);
        const d0 = [42];
        if (isPhraseStart && b === 0) d0.push(49);
        if (b4 === 0 || b4 === 2) d0.push(36);
        if (b4 === 1 || b4 === 3) d0.push(38);
        addDrum(bt, d0);
        if (bt + trip < s1) addDrum(bt + trip, b4 === 3 ? [46] : [42]);
      } else if (style === "funk") {
        const d0 = [42];
        if (isPhraseStart && b === 0) d0.push(49);
        if (b4 === 0 || b4 === 2) d0.push(36);
        if (b4 === 1 || b4 === 3) d0.push(38);
        addDrum(bt, d0);
        if (bt + Q / 4 < s1) addDrum(bt + Q / 4, [42]);
        if (bt + Q / 2 < s1) addDrum(bt + Q / 2, b4 === 3 ? [46] : [42]);
        if (bt + (Q * 3) / 4 < s1) addDrum(bt + (Q * 3) / 4, b4 === 1 ? [36, 42] : [42]);
      } else if (style === "latin") {
        const d0 = [42];
        if (isPhraseStart && b === 0) d0.push(49);
        if (b4 === 0 || b4 === 2) d0.push(36);
        if (b4 === 1 || b4 === 3) d0.push(38);
        addDrum(bt, d0);
        if (bt + Q / 2 < s1) addDrum(bt + Q / 2, b4 === 1 ? [36, 42] : b4 === 3 ? [46] : [42]);
      } else if (style === "drums") {
        const d0 = [42];
        if (b4 === 0 || b4 === 2) d0.push(36);
        if (b4 === 1 || b4 === 3) d0.push(38);
        addDrum(bt, d0);
        if (bt + Q / 2 < s1) addDrum(bt + Q / 2, [42]);
      } else {
        // rock8, metal, country, balada, pop
        const d0 = [42];
        if (isPhraseStart && b === 0 && style !== "balada") d0.push(49);
        if (b4 === 0 || b4 === 2) d0.push(36);
        if (b4 === 1 || b4 === 3) d0.push(38);
        addDrum(bt, d0);
        if (bt + Q / 2 < s1) {
          const d2 = [b4 === 3 && (style === "rock8" || style === "metal") ? 46 : 42];
          if ((style === "rock8" || style === "metal") && b4 === 2) d2.push(36);
          addDrum(bt + Q / 2, d2);
        }
      }

      if (isDrumsOnly) continue;

      // ---------- BAJO ----------
      const [cur, nxt] = segAt(bt);
      if (!cur) continue;
      const root = cur.root;
      const fifth = root + 7 <= 45 ? root + 7 : root - 5;
      const walk = walkNote(root, nxt?.root, fifth);

      if (style === "galope") {
        addBass(bt, Q * .46, root);
        if (bt + Q / 2 < s1) addBass(bt + Q / 2, Q * .24, root);
        if (bt + (Q * 3) / 4 < s1) addBass(bt + (Q * 3) / 4, Q * .24, b4 === 3 ? walk : root);
      } else if (style === "rock8" || style === "metal") {
        addBass(bt, Q * .46, root);
        if (bt + Q / 2 < s1) {
          const [c2, n2] = segAt(bt + Q / 2);
          const r2 = c2?.root ?? root;
          const w2 = walkNote(r2, n2?.root, fifth);
          addBass(bt + Q / 2, Q * .46, b4 === 3 ? w2 : r2);
        }
      } else if (style === "shuffle") {
        const trip = Math.round((Q * 2) / 3);
        const sixth = root + 9 <= 47 ? root + 9 : fifth;
        const n1 = b4 === 0 ? root : b4 === 1 ? fifth : b4 === 2 ? sixth : walk;
        addBass(bt, trip * .92, n1);
        if (bt + trip < s1) addBass(bt + trip, (Q - trip) * .9, n1);
      } else if (style === "country") {
        if (b4 === 0 || b4 === 2) addBass(bt, Q * 1.7, b4 === 0 ? root : (b === nBeats - 2 ? walk : fifth));
      } else if (style === "funk") {
        if (b4 === 0 || b4 === 2) addBass(bt, Q * .65, root);
        if (b4 === 1 && bt + Q / 2 < s1) addBass(bt + Q / 2, Q * .42, Math.min(48, root + 12));
        if (b4 === 3 && bt + (Q * 3) / 4 < s1) addBass(bt + (Q * 3) / 4, Q * .3, walk);
      } else if (style === "latin") {
        if (b4 === 0) addBass(bt, Q * 1.35, root);
        if (b4 === 1 && bt + Q / 2 < s1) addBass(bt + Q / 2, Q * 1.3, fifth);
        if (b4 === 3) addBass(bt, Q * .9, walk);
      } else if (style === "arpegio") {
        if (b4 === 0 || bt === cur.a) addBass(bt, Math.min(Q * 2, cur.b - bt), root);
        else if (b4 === 2 && cur.b - bt >= Q) addBass(bt, Q * 1.6, fifth);
      } else {
        // balada, pop
        if (b4 === 0) addBass(bt, Q * 1.8, root);
        else if (b4 === 2) addBass(bt, Q * 1.4, fifth);
        else if (b4 === 3 && bt + Q / 2 < s1) addBass(bt + Q / 2, Q * .48, walk);
      }
    }
  });

  // ---------- ARMONÍA (TECLADO PAD O GUITARRA RÍTMICA) ----------
  if (!isDrumsOnly && harmonyType !== "none") {
    if (harmonyType === "pad") {
      for (const sg of segs) {
        addHarm(sg.a, sg.b - sg.a, sg.midis);
      }
    } else {
      for (const sg of segs) {
        const span = sg.b - sg.a;
        const step = style === "funk" || style === "latin" ? Q : (harmonyType === "crunch" ? Q * 2 : Q);
        for (let t = sg.a, idx = 0; t + 120 < sg.b; t += step, idx++) {
          const hit = (style === "funk" || style === "latin") && idx > 0 ? t + Q / 2 : t;
          if (hit >= sg.b) break;
          const dur = Math.min(sg.b - hit, style === "funk" ? Q * .45 : step * .9);
          addHarm(hit, dur, harmonyType === "crunch" ? sg.midis.slice(0, 3) : sg.midis.slice(0, 4));
          if (span <= Q) break;
        }
      }
    }
  }

  const tracks = [
    { i: 1, nombre: "Batería", tipo: "bateria", vol: style === "arpegio" ? .52 : .84, ev: drumEv },
  ];
  if (bassEv.length) {
    tracks.push({ i: 2, nombre: "Bajo", tipo: "bajo", vol: style === "arpegio" ? .64 : .82, ev: bassEv });
  }
  if (harmEv.length) {
    const isPad = harmonyType === "pad";
    tracks.push({
      i: 3,
      nombre: isPad ? "Teclado / Pad" : (harmonyType === "acustica" ? "Guitarra acústica" : "Guitarra rítmica"),
      tipo: isPad ? "teclado" : "guitarra",
      ...(isPad ? {} : { tone: harmonyType }),
      vol: style === "arpegio" ? .52 : isPad ? .7 : .64,
      ev: harmEv,
    });
  }
  return tracks;
}

export function attachTextTabBacking(tab) {
  if (tab && (!tab.acomp || !tab.acomp.length)) {
    tab.acomp = buildTabBacking(tab);
  }
  return tab;
}

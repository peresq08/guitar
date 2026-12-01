// Huella de cada acorde para la detección por micrófono: la calibrada por ti si existe,
// si no, una teórica a partir de las notas del acorde y sus armónicos principales.
import { CHORDS } from "./chords.js";
import { data } from "./store.js";
import * as A from "./audio.js";

export function shiftChroma(v, shift = 0) {
  const s = ((Math.round(shift) % 12) + 12) % 12;
  if (!s) return v;
  const out = new Array(12);
  for (let i = 0; i < 12; i++) out[(i + s) % 12] = v[i];
  return out;
}
export function theoTemplate(name, shift = 0) {
  const v = new Array(12).fill(0);
  [...CHORDS[name].f].forEach((c, i) => { if (c === "x") return; const m = A.TUNING[i] + +c + shift; v[((m % 12) + 12) % 12] += 1; v[(((m + 7) % 12) + 12) % 12] += .3; v[(((m + 4) % 12) + 12) % 12] += .1; });
  return A.norm(v);
}
export const chordTemplate = (n, shift = 0) => shiftChroma(data.calibracion[n] || theoTemplate(n), shift);
export const LAB_MIN = .55, LAB_DIFF = .04;

// Clasifica un cuadro de audio entre varios acordes candidatos. Devuelve el nombre o null si no es claro.
export function classify(fr, names, shift = 0) {
  if (!fr.on) return null;
  let best = null, b1 = -1, b2 = -1;
  for (const n of names) {
    const s = A.cosSim(fr.chroma, chordTemplate(n, shift));
    if (s > b1) { b2 = b1; b1 = s; best = n; } else if (s > b2) b2 = s;
  }
  return b1 > LAB_MIN && (names.length < 2 || b1 - b2 > LAB_DIFF) ? best : null;
}

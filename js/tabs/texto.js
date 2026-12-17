// Lee tabs de texto (las de "e|---0---3---|" que se copian de cualquier página o documento)
// y las convierte al mismo formato que las importadas de Guitar Pro.
//
// Formato de una tab en Riff:
//   afin: notas MIDI de cada cuerda, de la más aguda (renglón de arriba) a la más grave
//   compases: [{ s: tick de inicio, len?: duración en ticks, n, d: compás, sec?: nombre de sección, bpm? }]
//   ev: [{ c: compás, t: tick, d: duración, n: [[cuerda (0 = la más aguda), traste, midi, marcas], …] }]
// Marcas: h = sigue ligado (hammer/pull), H = llega ligada (no se ataca), / = slide, S = llega con slide,
//         b = bend, x = nota muerta, m = palm mute, ~ = vibrato, * = armónico, g = nota de adorno.
// 960 ticks = una negra (igual que Guitar Pro / alphaTab).

export const Q = 960;
const STD = { 4: [43, 38, 33, 28], 5: [43, 38, 33, 28, 23], 6: [64, 59, 55, 50, 45, 40], 7: [64, 59, 55, 50, 45, 40, 35], 8: [64, 59, 55, 50, 45, 40, 35, 30] };
export const stdTuning = n => STD[n] || STD[6];
const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

// Un renglón de tab: etiqueta opcional (e, B, G, D#, Eb…), barra (|, ||, |:, [) y el resto con guiones y números.
const LINE = /^\s*([A-Ga-g](?:#|b)?)?\s*(?:\|\|?:?|:\||:|\[)?(.*)$/;
const RHYTHM_TICKS = { W: Q * 4, H: Q * 2, Q, E: Q / 2, S: Q / 4, T: Q / 8 };
const TUNING_PRESETS = [
  [/\bdrop\s*c\s*#/i, [63, 58, 54, 49, 44, 37]],
  [/\bdrop\s*c\b/i, [62, 57, 53, 48, 43, 36]],
  [/\bdrop\s*d\b/i, [64, 59, 55, 50, 45, 38]],
  [/\bdadgad\b/i, [62, 57, 55, 50, 45, 38]],
  [/\bopen\s*g\b/i, [62, 59, 55, 50, 43, 38]],
  [/\bopen\s*d\b/i, [62, 57, 54, 50, 45, 38]],
  [/\b(?:eb|d#|half\s*step\s*down|medio\s*tono\s*abajo)\b/i, [63, 58, 54, 49, 44, 39]],
  [/\b(?:d\s*standard|whole\s*step\s*down|un\s*tono\s*abajo)\b/i, [62, 57, 53, 48, 43, 38]],
];

function tabLine(raw) {
  const s = raw.replace(/\t/g, "    ").replace(/[–—]/g, "-");
  const m = s.match(LINE); if (!m) return null;
  const body = m[2] || "";
  const dashes = (body.match(/-/g) || []).length, solid = body.replace(/\s/g, "").length;
  if (dashes < 4 || dashes / Math.max(1, solid) < .4) return null;
  if (!m[1] && !/^\s*(?:\||:|-)/.test(s)) return null;
  // columna donde empieza el contenido: después de la etiqueta y la primera barra
  const start = s.length - body.length;
  return { label: m[1] || null, start, text: s };
}
function pmLine(raw) {
  const s = raw.replace(/\t/g, "    ").replace(/[–—]/g, "-");
  if (!/^\s*(?:P\.?M\.?|[\s.|_-])+$/i.test(s) || !/P\.?M\.?/i.test(s)) return null;
  const segs = [];
  for (const m of s.matchAll(/P\.?M\.?[.\-_=~\s|]*/gi)) {
    const endTrim = m[0].replace(/[\s|]+$/, "");
    segs.push([m.index, m.index + Math.max(2, endTrim.length)]);
  }
  return segs.length ? segs : null;
}
function rhythmLine(raw) {
  const s = raw.replace(/\t/g, "    ");
  if (!/^\s*(?:[WHQEST]\.?|\||\s)+$/.test(s) || !/[WHQEST]/.test(s)) return null;
  const tokens = [];
  for (const m of s.matchAll(/[WHQEST]\.?/g)) {
    const base = RHYTHM_TICKS[m[0][0]];
    if (base) tokens.push({ p: m.index, d: m[0].endsWith(".") ? Math.round(base * 1.5) : base });
  }
  return tokens.length ? tokens : null;
}
function metaLine(raw, meta) {
  const s = raw.trim(); if (!s) return false;
  let hit = false;
  const bm = s.match(/^(?:tempo|bpm)\s*[:=]\s*(\d{2,3})\b/i) || s.match(/^(\d{2,3})\s*bpm\b/i);
  if (bm) { const v = +bm[1]; if (v >= 30 && v <= 280) { meta.tempo = v; hit = true; } }
  const cp = s.match(/^capo\s*[:=]?\s*(\d{1,2})\b/i);
  if (cp) { meta.capo = Math.min(12, +cp[1]); hit = true; }
  const tm = s.match(/^(?:time|meter|comp[aá]s)\s*[:=]\s*(\d{1,2})\s*\/\s*(\d{1,2})\b/i);
  if (tm) { const n = +tm[1], d = +tm[2]; if (n >= 2 && n <= 12 && [2, 4, 8].includes(d)) { meta.meter = [n, d]; hit = true; } }
  const tn = s.match(/^(?:tuning|afinaci[oó]n)\s*[:=]\s*(.+)$/i);
  if (tn) {
    const p = TUNING_PRESETS.find(([re]) => re.test(tn[1]));
    if (p) meta.afin = p[1].slice();
    hit = true;
  }
  return hit;
}
function heading(raw) {
  const s = raw.trim(); if (!s || s.length > 40) return null;
  const m = s.match(/^\[([^\]]{1,30})\]$/) || s.match(/^([A-Za-zÁÉÍÓÚáéíóúñÑ][\w ÁÉÍÓÚáéíóúñÑ'’.\-]{1,28}):?\s*(?:\(.*\))?$/);
  if (!m) return null;
  const t = m[1].trim();
  if (/^(e|b|g|d|a)$/i.test(t)) return null;
  return t;
}
function labelsToTuning(labels, fallback = null) {
  const n = labels.length, ref = fallback && fallback.length === n ? fallback : stdTuning(n);
  if (labels.some(l => !l)) return ref.slice();
  const out = [];
  for (let i = 0; i < n; i++) {
    const l = labels[i], pc = (PC[l[0].toLowerCase()] + (l[1] === "#" ? 1 : l[1] === "b" ? -1 : 0) + 12) % 12;
    let best = null; for (let m = ref[i] - 6; m <= ref[i] + 6; m++) if (((m % 12) + 12) % 12 === pc && (best === null || Math.abs(m - ref[i]) < Math.abs(best - ref[i]))) best = m;
    out.push(best ?? ref[i]);
  }
  // si las etiquetas no bajan de agudo a grave, no son confiables
  for (let i = 1; i < n; i++) if (out[i] >= out[i - 1]) return ref.slice();
  return out;
}

// Devuelve { tab } o { error }
export function parseTextTab(text, { titulo = "", artista = "" } = {}) {
  const lines = String(text || "").replace(/\r/g, "").split("\n");
  const blocks = [], meta = { tempo: null, capo: 0, afin: null, meter: null };
  let cur = null, pendingSec = null, lastText = -10, pendingPm = null, pendingRhythm = null;
  lines.forEach((raw, i) => {
    const L = tabLine(raw);
    if (L) {
      if (!cur) {
        cur = { lines: [], sec: i - lastText <= 3 ? pendingSec : null, pm: pendingPm, rhythm: pendingRhythm };
        blocks.push(cur); pendingSec = null; pendingPm = null; pendingRhythm = null;
      }
      cur.lines.push(L); return;
    }
    const pm = pmLine(raw);
    if (pm) {
      if (cur && !cur.pm) cur.pm = pm;
      else pendingPm = pm;
      cur = null; return;
    }
    cur = null;
    const rh = rhythmLine(raw);
    if (rh) { pendingRhythm = rh; return; }
    if (metaLine(raw, meta)) return;
    const h = heading(raw); if (h) { pendingSec = h; lastText = i; }
  });
  const good = blocks.filter(b => b.lines.length >= 4 && b.lines.length <= 8);
  if (!good.length) return { error: "No encontré renglones de tab. Una tab de texto tiene un renglón por cuerda (6 en guitarra), por ejemplo: e|---0---3---|" };
  // el número de cuerdas más común
  const counts = {}; good.forEach(b => counts[b.lines.length] = (counts[b.lines.length] || 0) + 1);
  const strings = +Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  const use = good.filter(b => b.lines.length === strings);
  const firstLabels = use[0].lines.map(l => l.label);
  const isGenericStd = firstLabels.length === 6 && firstLabels.join("").toLowerCase() === "ebgdae";
  const afin = meta.afin && meta.afin.length === strings && (isGenericStd || firstLabels.some(l => !l)) ? meta.afin.slice() : labelsToTuning(firstLabels, meta.afin);

  const cols = [];       // eventos en columnas globales (sin contar '|' ni el '-' visual inicial)
  const barDefs = [];    // [{ start, w, sec }]
  let base = 0;
  for (const b of use) {
    const rows = b.lines.map(l => l.text.slice(l.start));
    const W = Math.max(...rows.map(r => r.length));
    const pmRanges = b.pm || [];
    const rhTokens = b.rhythm || [];
    const inPm = absCol => pmRanges.some(([a, z]) => absCol >= a - 1 && absCol <= z);
    const durAt = absCol => {
      if (!rhTokens.length) return null;
      let best = null, bd = 3;
      for (const rt of rhTokens) { const d = Math.abs(rt.p - absCol); if (d < bd) { bd = d; best = rt.d; } }
      return best;
    };
    // barras de compás: columnas donde la mayoría de los renglones tienen "|"
    const splits = [-1];
    for (let p = 1; p < W; p++) {
      const bars = rows.filter(r => r[p] === "|").length;
      if (bars >= Math.ceil(rows.length / 2) && rows.some(r => r[p - 1] !== "|" && r[p - 1] !== ":")) splits.push(p);
    }
    if (splits[splits.length - 1] < W - 1) splits.push(W);
    let secUsed = false;
    for (let m = 0; m + 1 < splits.length; m++) {
      let a = splits[m] + 1, z = splits[m + 1];
      while (a < z && rows.every(r => !r[a] || r[a] === "|" || r[a] === ":")) a++;
      while (z > a && rows.every(r => !r[z - 1] || r[z - 1] === "|" || r[z - 1] === ":" || r[z - 1] === " ")) z--;
      if (z - a < 2) continue;
      // En tabs ASCII casi siempre hay un '-' de margen visual justo después de '|'; quitarlo alinea el tiempo 1 con el inicio del compás
      if (z - a > 4 && rows.every(r => (r[a] || "-") === "-")) a++;
      const barW = z - a, barStart = base;
      barDefs.push({ start: barStart, w: barW, sec: !secUsed ? b.sec : null });
      secUsed = true;
      const notes = [];
      rows.forEach((r, s) => {
        const sStart = b.lines[s].start;
        for (let p = a; p < Math.min(z, r.length); p++) {
          const ch = r[p];
          if (/\d/.test(ch) && (p === a || !/\d/.test(r[p - 1] || ""))) {
            let q = p + 1; while (q < Math.min(z, r.length) && /\d/.test(r[q]) && q - p < 2) q++;
            let num = r.slice(p, q);
            if (num.length === 2 && +num > 24) { num = num[0]; q = p + 1; }
            const before = r[p - 1] || "", after = r[q] || "";
            let fl = "";
            if (/[hp]/i.test(before)) fl += "H"; if (/[\/\\s]/.test(before)) fl += "S";
            if (/[hp]/i.test(after)) fl += "h"; if (/[\/\\]/.test(after)) fl += "/";
            if (/b/.test(after)) fl += "b"; if (/~/.test(after)) fl += "~";
            if (before === "<" || before === "*") fl += "*";
            if (before === "(" && after === ")") fl += "g";
            if (inPm(sStart + p)) fl += "m";
            notes.push({ p: p - a, e: q - 1 - a, s, f: +num, fl, dur: durAt(sStart + p) });
            p = q - 1;
          } else if ((ch === "x" || ch === "X") && /[-|:]/.test(r[p - 1] || "-") && /[-|:]/.test(r[p + 1] || "-")) {
            notes.push({ p: p - a, e: p - a, s, f: 0, fl: "x", dur: durAt(sStart + p) });
          }
        }
      });
      notes.sort((u, v) => u.p - v.p || u.s - v.s);
      let ev = null;
      for (const n of notes) {
        if (ev && n.p <= ev.e && !ev.n.some(x => x.s === n.s)) { ev.n.push(n); ev.e = Math.max(ev.e, n.e); if (!ev.dur && n.dur) ev.dur = n.dur; }
        else { ev = { p: barStart + n.p, e: n.e, n: [n], dur: n.dur || null }; ev.p0 = n.p; cols.push(ev); }
      }
      base += barW;
    }
  }
  if (!cols.length) return { error: "Encontré los renglones de la tab pero ningún número de traste." };

  // Ticks: si hay línea de ritmo, usa sus duraciones; si no, la separación más común vale una corchea.
  const gaps = []; for (let i = 1; i < cols.length; i++) { const g = cols[i].p - cols[i - 1].p; if (g > 0 && g < 12) gaps.push(g); }
  gaps.sort((a, b) => a - b);
  const unit = gaps.length ? gaps[gaps.length >> 1] : 2, tpc = (Q / 2) / unit;
  const bars = barDefs.map(d => d.start);
  const mN = meta.meter?.[0] || 4, mD = meta.meter?.[1] || 4;
  const meterBarTicks = Math.round(Q * 4 * mN / mD);
  const compases = barDefs.map(d => ({ s: Math.round(d.start * tpc), len: Math.max(Q, Math.round(d.w * tpc)), n: mN, d: mD, ...(d.sec ? { sec: d.sec } : {}) }));
  const barOf = col => { let k = 0; while (k + 1 < bars.length && bars[k + 1] <= col) k++; return k; };
  const hasExplicit = cols.some(e => e.dur != null);
  let runT = Math.round(cols[0].p * tpc);
  const ev = cols.map((e, i) => {
    const nx = cols[i + 1];
    const d = e.dur ?? (nx ? Math.max(Q / 8, Math.min(Q * 4, (nx.p - e.p) * tpc)) : Q);
    const t = hasExplicit ? runT : Math.round(e.p * tpc);
    if (hasExplicit) runT += d;
    return { c: barOf(e.p), t, d: Math.round(d), n: e.n.map(x => [x.s, x.f, afin[x.s] + (meta.capo || 0) + x.f, x.fl]) };
  });
  if (hasExplicit) {
    // Recalcula el inicio (s) y duración real (len) de cada compás con base en las duraciones explícitas
    compases.forEach((c, k) => {
      const barEvs = ev.filter(e => e.c === k);
      if (barEvs.length) {
        c.s = barEvs[0].t;
        const last = barEvs[barEvs.length - 1];
        c.len = Math.max(meterBarTicks, (last.t + last.d) - c.s);
      } else if (k > 0) {
        c.s = compases[k - 1].s + compases[k - 1].len;
        c.len = meterBarTicks;
      }
    });
    for (let k = 0; k + 1 < compases.length; k++) compases[k].len = Math.max(Q, compases[k + 1].s - compases[k].s);
  }
  // quita compases vacíos al final y renumera
  const used = [...new Set(ev.map(e => e.c))].sort((a, b) => a - b), map = new Map(used.map((c, k) => [c, k]));
  const comp2 = used.map(c => compases[c]);
  ev.forEach(e => e.c = map.get(e.c));
  return {
    tab: {
      fuente: "texto", titulo: titulo || "Tab sin título", artista, pista: strings === 4 ? "Bajo" : "Guitarra",
      afin, cuerdas: strings, ...(meta.capo ? { capo: meta.capo } : {}), tempo: meta.tempo, compases: comp2, ev, notas: ev.reduce((a, e) => a + e.n.length, 0),
    },
  };
}

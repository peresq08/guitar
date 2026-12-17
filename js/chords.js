// Biblioteca de acordes, diagramas y diapasón.
// f: trastes de 6ª a 1ª cuerda (x = no se toca). d: dedos (1 índice … 4 meñique, - sin dedo).
export const CHORDS = {
  // Mayores abiertos
  "C":   { f: "x32010", d: "-32-1-", g: "Mayores" },
  "D":   { f: "xx0232", d: "---132", g: "Mayores" },
  "E":   { f: "022100", d: "-231--", g: "Mayores" },
  "G":   { f: "320003", d: "21---3", g: "Mayores" },
  "A":   { f: "x02220", d: "--123-", g: "Mayores" },
  "F (mini)": { f: "xx3211", d: "--3211", g: "Mayores" },
  "Cadd9": { f: "x32033", d: "-21-34", g: "Mayores" },
  // Menores
  "Am":  { f: "x02210", d: "--231-", g: "Menores" },
  "Em":  { f: "022000", d: "-23---", g: "Menores" },
  "Dm":  { f: "xx0231", d: "---231", g: "Menores" },
  "Em7": { f: "022033", d: "-12-34", g: "Menores" },
  "Am7": { f: "x02010", d: "--2-1-", g: "Menores" },
  "Dm7": { f: "xx0211", d: "---211", g: "Menores" },
  "Bm7": { f: "x24232", d: "-13121", g: "Menores" },
  "F#m7": { f: "242222", d: "131111", g: "Menores" },
  // Séptimas mayores: el sonido suave de los 70
  "Cmaj7": { f: "x32000", d: "-32---", g: "Séptimas y sus" },
  "Fmaj7": { f: "xx3210", d: "--321-", g: "Séptimas y sus" },
  "Gmaj7": { f: "320002", d: "32---1", g: "Séptimas y sus" },
  "Dmaj7": { f: "xx0222", d: "---123", g: "Séptimas y sus" },
  // Séptimas y suspendidos
  "A7":  { f: "x02020", d: "--2-3-", g: "Séptimas y sus" },
  "D7":  { f: "xx0212", d: "---213", g: "Séptimas y sus" },
  "E7":  { f: "020100", d: "-2-1--", g: "Séptimas y sus" },
  "G7":  { f: "320001", d: "32---1", g: "Séptimas y sus" },
  "C7":  { f: "x32310", d: "-3241-", g: "Séptimas y sus" },
  "B7":  { f: "x21202", d: "-213-4", g: "Séptimas y sus" },
  "Asus2": { f: "x02200", d: "--12--", g: "Séptimas y sus" },
  "Asus4": { f: "x02230", d: "--123-", g: "Séptimas y sus" },
  "A7sus4": { f: "x02030", d: "--1-2-", g: "Séptimas y sus" },
  "Dsus2": { f: "xx0230", d: "---13-", g: "Séptimas y sus" },
  "Dsus4": { f: "xx0233", d: "---134", g: "Séptimas y sus" },
  // Inversiones (bajo alterno)
  "D/F#": { f: "200232", d: "1--243", g: "Inversiones" },
  "G/B":  { f: "x20033", d: "-1--34", g: "Inversiones" },
  "C/G":  { f: "332010", d: "342-1-", g: "Inversiones" },
  "Am/G": { f: "302210", d: "4-231-", g: "Inversiones" },
  // Power chords
  "E5":  { f: "022xxx", d: "-12---", g: "Power chords" },
  "A5":  { f: "x022xx", d: "--12--", g: "Power chords" },
  "D5":  { f: "xx023x", d: "---12-", g: "Power chords" },
  "F#5": { f: "244xxx", d: "134---", g: "Power chords" },
  "G5":  { f: "355xxx", d: "134---", g: "Power chords" },
  "B5":  { f: "x244xx", d: "-134--", g: "Power chords" },
  "C5":  { f: "x355xx", d: "-134--", g: "Power chords" },
  "Bb5": { f: "x133xx", d: "-134--", g: "Power chords" },
  "F5":  { f: "133xxx", d: "134---", g: "Power chords" },
  "Ab5": { f: "466xxx", d: "134---", g: "Power chords" },
  "C#5": { f: "x466xx", d: "-134--", g: "Power chords" },
  "Eb5": { f: "x688xx", d: "-134--", g: "Power chords" },
  // Cejilla
  "F":   { f: "133211", d: "134211", g: "Cejilla" },
  "Fm":  { f: "133111", d: "134111", g: "Cejilla" },
  "Bm":  { f: "x24432", d: "-13421", g: "Cejilla" },
  "B":   { f: "x24442", d: "-13331", g: "Cejilla" },
  "Bb":  { f: "x13331", d: "-13331", g: "Cejilla" },
  "Gm":  { f: "355333", d: "134111", g: "Cejilla" },
  "Cm":  { f: "x35543", d: "-13421", g: "Cejilla" },
  "F#m": { f: "244222", d: "134111", g: "Cejilla" },
  "F#":  { f: "244322", d: "134211", g: "Cejilla" },
  "F#7": { f: "242322", d: "131211", g: "Cejilla" },
  "C#m": { f: "x46654", d: "-13421", g: "Cejilla" },
  "G#m": { f: "466444", d: "134111", g: "Cejilla" },
  "Ab":  { f: "466544", d: "134211", g: "Cejilla" },
  "Eb":  { f: "x68886", d: "-13331", g: "Cejilla" },
};
export const GROUPS = ["Mayores", "Menores", "Séptimas y sus", "Inversiones", "Power chords", "Cejilla"];

export function diagram(name, { large = false, button = false, anchors = null } = {}) {
  const c = CHORDS[name]; if (!c) return "";
  const anchorSet = anchors ? new Set(anchors) : null;
  const f = [...c.f].map(ch => ch === "x" ? -1 : +ch), fin = [...(c.d || "------")];
  const pressed = f.filter(v => v > 0), max = Math.max(0, ...pressed), min = pressed.length ? Math.min(...pressed) : 1;
  const base = max > 4 ? min : 1;
  const x0 = 13, dx = 11, y0 = 22, dy = 14, W = 78, H = 96;
  let g = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Acorde ${name}">`;
  if (base === 1) g += `<rect x="${x0 - 1}" y="${y0 - 3}" width="${dx * 5 + 2}" height="3.2" fill="var(--ink)"/>`;
  else g += `<text x="${x0 + dx * 5 + 4}" y="${y0 + 10}" font-size="8" fill="var(--muted)" font-family="JetBrains Mono,monospace">${base}fr</text>`;
  for (let i = 0; i <= 5; i++) g += `<line x1="${x0}" x2="${x0 + dx * 5}" y1="${y0 + i * dy}" y2="${y0 + i * dy}" stroke="var(--line)" stroke-width="1.2"/>`;
  for (let i = 0; i < 6; i++) g += `<line x1="${x0 + i * dx}" x2="${x0 + i * dx}" y1="${y0}" y2="${y0 + 5 * dy}" stroke="var(--muted)" stroke-width="${1.6 - i * .15}"/>`;
  // Cejilla: dedo 1 en el traste más bajo sobre varias cuerdas
  const bars = f.map((v, i) => (fin[i] === "1" && v === min && v > 0) ? i : -1).filter(i => i >= 0);
  if (bars.length >= 2) {
    const r = min - base + 1, a = bars[0], b = bars[bars.length - 1];
    const barFill = anchorSet && bars.every(i => anchorSet.has(i)) ? "var(--good)" : "var(--accent)";
    g += `<rect x="${x0 + a * dx - 4.5}" y="${y0 + (r - .5) * dy - 4.5}" width="${(b - a) * dx + 9}" height="9" rx="4.5" fill="${barFill}"/>`;
  }
  f.forEach((v, i) => {
    const x = x0 + i * dx;
    if (v < 0) g += `<text x="${x}" y="${y0 - 7}" font-size="8.5" text-anchor="middle" fill="var(--muted)" font-family="Barlow,sans-serif">✕</text>`;
    else if (v === 0) g += `<circle cx="${x}" cy="${y0 - 9}" r="3" fill="none" stroke="var(--muted)" stroke-width="1.2"/>`;
    else {
      const r = v - base + 1, cy = y0 + (r - .5) * dy;
      const fill = anchorSet?.has(i) ? "var(--good)" : "var(--accent)";
      if (!(bars.length >= 2 && bars.includes(i))) g += `<circle cx="${x}" cy="${cy}" r="4.6" fill="${fill}"/>`;
      if (fin[i] && fin[i] !== "-" && !(bars.length >= 2 && bars.includes(i) && i !== bars[0]))
        g += `<text x="${x}" y="${cy + 2.6}" font-size="7" font-weight="700" text-anchor="middle" fill="var(--accent-ink)" font-family="Barlow,sans-serif">${fin[i]}</text>`;
    }
  });
  g += `</svg>`;
  const tag = button ? "button" : "div";
  return `<${tag} class="chord${large ? " lg" : ""}" ${button ? `type="button" data-chord="${name}"` : ""}><b>${name}</b>${g}</${tag}>`;
}

// Analiza la transición entre dos acordes para detectar dedos ancla y dedos guía deslizantes
export function analyzeTransition(nameA, nameB) {
  const a = CHORDS[nameA], b = CHORDS[nameB];
  const anchorsA = new Set(), anchorsB = new Set(), anchors = [], guides = [];
  if (!a || !b) return { anchorsA, anchorsB, guides, tip: "" };
  const fa = [...a.f], da = [...(a.d || "------")], fb = [...b.f], db = [...(b.d || "------")];
  for (let i = 0; i < 6; i++) {
    const va = fa[i] === "x" ? -1 : +fa[i], vb = fb[i] === "x" ? -1 : +fb[i];
    if (va > 0 && vb > 0 && da[i] !== "-" && da[i] === db[i]) {
      if (va === vb) {
        anchorsA.add(i); anchorsB.add(i);
        anchors.push({ s: i, fret: va, finger: da[i] });
      } else {
        guides.push({ s: i, from: va, to: vb, finger: da[i] });
      }
    }
  }
  const sLabel = i => `${6 - i}ª cuerda`;
  let tip = "";
  if (anchors.length === 1) {
    const x = anchors[0];
    tip = `Dedo ancla: deja fijo el dedo ${x.finger} (${sLabel(x.s)}, traste ${x.fret}) al cambiar entre ${nameA} y ${nameB}.`;
  } else if (anchors.length > 1) {
    const list = anchors.map(x => `${x.finger} (${sLabel(x.s)})`).join(" y ");
    tip = `Dedos ancla: no despegues los dedos ${list}; pivota el resto alrededor de ellos.`;
  } else if (guides.length) {
    const x = guides[0];
    tip = `Dedo guía: desliza el dedo ${x.finger} sobre la ${sLabel(x.s)} (traste ${x.from} ↔ ${x.to}) sin despegarlo del todo.`;
  } else if ((a.d || "").slice(0, 5) === (b.d || "").slice(1) || (b.d || "").slice(0, 5) === (a.d || "").slice(1)) {
    tip = `Misma forma desplazada una cuerda entre ${nameA} y ${nameB}: mueve los dedos juntos en bloque.`;
  } else {
    const bi = fb.findIndex((x, k) => +x > 0 && db[k] !== "-");
    tip = bi >= 0
      ? `Sin dedo común: aterriza primero el dedo ${db[bi]} en la ${sLabel(bi)} (traste ${fb[bi]}) de ${nameB} y arma el resto detrás.`
      : `Sin dedo común: prepara la forma de ${nameB} en el aire antes de caer al tiempo.`;
  }
  return { anchorsA, anchorsB, guides, tip };
}

/* ---- Teoría ---- */
export const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const NOTES_ES = ["Do", "Do#", "Re", "Re#", "Mi", "Fa", "Fa#", "Sol", "Sol#", "La", "La#", "Si"];
export const STD = [40, 45, 50, 55, 59, 64];
export const STRING_NAMES = ["E", "A", "D", "G", "B", "e"];
export function chordRootMidi(name) {
  const c = CHORDS[name]; if (!c) return 40;
  const i = [...c.f].findIndex(ch => ch !== "x");
  if (i < 0) return 40;
  let m = STD[i] + +c.f[i] - 12;
  while (m < 28) m += 12;
  while (m > 43) m -= 12;
  return m;
}

/* ---- Escalas, intervalos, identificador de acordes y transposición ---- */
export const IV_NAMES = ["R", "b2", "2", "b3", "3", "4", "b5", "5", "b6", "6", "b7", "7"];
export const SCALES_ALL = {
  pm:        { name: "Pentatónica menor", n: "Pentatónica menor", iv: [0, 3, 5, 7, 10], minor: true, tip: "La base de casi todos los solos de rock y blues. Empieza por la caja que inicia en la tónica sobre la 6ª cuerda." },
  blues:     { name: "Escala de blues", n: "Escala de blues", iv: [0, 3, 5, 6, 7, 10], minor: true, tip: "La pentatónica menor más la 'blue note' (b5). Úsala de paso para darle sabor blusero." },
  pM:        { name: "Pentatónica mayor", n: "Pentatónica mayor", iv: [0, 2, 4, 7, 9], minor: false, tip: "Suena luminosa, pop y country; ideal sobre progresiones mayores." },
  mayor:     { name: "Mayor (Jónica)", n: "Mayor (Jónica)", iv: [0, 2, 4, 5, 7, 9, 11], minor: false, tip: "La escala madre de la música occidental: melodías brillantes y coros pop." },
  menor:     { name: "Menor natural (Eólica)", n: "Menor natural (Eólica)", iv: [0, 2, 3, 5, 7, 8, 10], minor: true, tip: "La escala clásica del rock melódico y el heavy metal (Iron Maiden, Metallica)." },
  dorica:    { name: "Dórica (rock / funk)", n: "Dórica (rock / funk)", iv: [0, 2, 3, 5, 7, 9, 10], minor: true, tip: "Menor con 6ª mayor: el sonido de Santana, Pink Floyd y el funk." },
  mixolidia: { name: "Mixolidia (blues-rock)", n: "Mixolidia (blues-rock)", iv: [0, 2, 4, 5, 7, 9, 10], minor: false, tip: "Mayor con b7: perfecta sobre acordes dominantes (A7, D7, AC/DC, Sweet Home Alabama)." },
  armonica:  { name: "Menor armónica (neoclásica)", n: "Menor armónica (neoclásica)", iv: [0, 2, 3, 5, 7, 8, 11], minor: true, tip: "Tensión dramática y exótica muy usada en metal neoclásico y flamenco." },
};

const PC_LOOKUP = { C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11 };
const PREFERRED_ROOT = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

export function transposeChord(name, semis = 0) {
  if (!name || !semis) return name;
  const mini = name === "F (mini)";
  const clean = mini ? "F" : name;
  const m = clean.match(/^([A-G])(#|b)?([^/]*)(?:\/([A-G])(#|b)?)?$/);
  if (!m) return name;
  const r0 = PC_LOOKUP[m[1] + (m[2] || "")];
  if (r0 == null) return name;
  const nr = (r0 + semis % 12 + 12) % 12;
  const qual = m[3] || "";
  const rootName = PREFERRED_ROOT[nr];
  let bassStr = "";
  if (m[4]) {
    const b0 = PC_LOOKUP[m[4] + (m[5] || "")];
    if (b0 != null) bassStr = "/" + PREFERRED_ROOT[(b0 + semis % 12 + 12) % 12];
  }
  const cand = rootName + qual + bassStr;
  if (CHORDS[cand]) return cand;
  const altMap = { "C#": "Db", "Eb": "D#", "F#": "Gb", "Ab": "G#", "Bb": "A#" };
  const alt = (altMap[rootName] || rootName) + qual + bassStr;
  if (CHORDS[alt]) return alt;
  if (cand === "F" && CHORDS["F (mini)"]) return "F (mini)";
  return cand;
}

const EASY_OPEN = new Set(["C", "G", "D", "A", "E", "Am", "Em", "Dm", "Cadd9", "Em7", "Am7", "Dm7", "D7", "A7", "E7", "G7", "Cmaj7", "Fmaj7", "Gmaj7", "Dmaj7", "F (mini)", "Dsus2", "Dsus4", "Asus2", "Asus4"]);
export function findBestCapo(chordNames = []) {
  const list = chordNames.filter(Boolean);
  if (!list.length) return { capo: 0, easyCount: 0, total: 0, transposed: [] };
  let best = null;
  for (let capo = 0; capo <= 9; capo++) {
    const tr = list.map(c => transposeChord(c, -capo));
    let easyCount = 0, score = 0;
    for (const c of tr) {
      if (EASY_OPEN.has(c)) { easyCount++; score += 10; }
      else if (CHORDS[c]) score += 2;
    }
    // Prefiere capo más bajo en empate
    score -= capo * .35;
    if (!best || score > best.score) best = { capo, easyCount, total: list.length, transposed: tr, score };
  }
  return best;
}

const CHORD_FORMS = [
  { suf: "", qual: "Mayor", iv: [0, 4, 7] },
  { suf: "m", qual: "Menor", iv: [0, 3, 7] },
  { suf: "5", qual: "Power chord", iv: [0, 7] },
  { suf: "7", qual: "Séptima dominante", iv: [0, 4, 7, 10] },
  { suf: "m7", qual: "Menor 7ª", iv: [0, 3, 7, 10] },
  { suf: "maj7", qual: "Mayor 7ª", iv: [0, 4, 7, 11] },
  { suf: "sus2", qual: "Suspendido 2ª", iv: [0, 2, 7] },
  { suf: "sus4", qual: "Suspendido 4ª", iv: [0, 5, 7] },
  { suf: "add9", qual: "Mayor add9", iv: [0, 2, 4, 7] },
  { suf: "dim", qual: "Disminuido", iv: [0, 3, 6] },
  { suf: "aug", qual: "Aumentado", iv: [0, 4, 8] },
];
export function identifyChord(midisOrPcs = []) {
  const nums = midisOrPcs.filter(x => typeof x === "number" && isFinite(x));
  if (nums.length < 2) return [];
  const bassPc = ((Math.min(...nums) % 12) + 12) % 12;
  const pcs = [...new Set(nums.map(m => ((m % 12) + 12) % 12))];
  if (pcs.length < 2) return [];
  const res = [];
  for (let root = 0; root < 12; root++) {
    if (!pcs.includes(root)) continue;
    const rel = new Set(pcs.map(p => (p - root + 12) % 12));
    for (const f of CHORD_FORMS) {
      let hits = 0;
      for (const iv of f.iv) if (rel.has(iv)) hits++;
      const missing = f.iv.length - hits;
      const extra = rel.size - hits;
      if (missing > 1 || (f.iv.length === 2 && (missing > 0 || extra > 0))) continue;
      let score = hits * 3 - missing * 2.5 - extra * 2;
      if (missing === 0 && extra === 0) score += 5;
      if (root === bassPc) score += 2.2;
      const rn = PREFERRED_ROOT[root];
      const inv = root !== bassPc ? "/" + PREFERRED_ROOT[bassPc] : "";
      res.push({ name: rn + f.suf + inv, baseName: rn + f.suf, quality: f.qual, notes: pcs.map(p => NOTES[p]), score });
    }
  }
  const seen = new Set();
  return res.sort((a, b) => b.score - a.score).filter(x => { if (seen.has(x.name)) return false; seen.add(x.name); return true; }).slice(0, 3);
}

// Pentatónica menor (caja 1) o escala completa en el diapasón (interactivo al clic vía data-midi)
export function fretboard({ root = 4, intervals = [0, 3, 5, 7, 10], from = 0, to = 12, highlight = null, played = null, playedCls = "", mode = "notes" } = {}) {
  const frets = to - from, W = 520, H = 150, L = 26, R = 10, T = 18, B = 26;
  const fw = (W - L - R) / (frets + 1), sh = (H - T - B) / 5;
  const pcs = new Set(intervals.map(i => (root + i) % 12));
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Escala en el diapasón">`;
  for (let k = 0; k <= frets + 1; k++) {
    const x = L + k * fw;
    s += `<line x1="${x}" x2="${x}" y1="${T}" y2="${T + 5 * sh}" stroke="${k === 1 && from === 0 ? "var(--ink)" : "var(--line)"}" stroke-width="${k === 1 && from === 0 ? 3 : 1.2}"/>`;
  }
  for (let k = 0; k <= frets; k++) {
    const n = from + k, x = L + (k + .5) * fw;
    if ([3, 5, 7, 9, 15, 17].includes(n)) s += `<circle cx="${x}" cy="${T + 2.5 * sh}" r="4" fill="var(--line)"/>`;
    if (n === 12) { s += `<circle cx="${x}" cy="${T + 1.5 * sh}" r="4" fill="var(--line)"/><circle cx="${x}" cy="${T + 3.5 * sh}" r="4" fill="var(--line)"/>`; }
    s += `<text x="${x}" y="${H - 8}" font-size="10" text-anchor="middle" fill="var(--muted)" font-family="JetBrains Mono,monospace">${n}</text>`;
  }
  for (let st = 0; st < 6; st++) {
    const y = T + (5 - st) * sh;
    s += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="var(--muted)" stroke-width="${1 + (5 - st) * .25}"/>`;
    s += `<text x="${L - 12}" y="${y + 4}" font-size="10" text-anchor="middle" fill="var(--muted)" font-family="Barlow,sans-serif">${STRING_NAMES[st]}</text>`;
    for (let k = 0; k <= frets; k++) {
      const n = from + k, midi = STD[st] + n, pc = midi % 12; if (!pcs.has(pc)) continue;
      const x = L + (k + .5) * fw, isRoot = pc === root % 12, hl = highlight && highlight.has(pc);
      const lbl = mode === "intervals" ? IV_NAMES[(pc - root + 12) % 12] : NOTES[pc];
      s += `<g class="fb-note" data-midi="${midi}" tabindex="0" role="button" aria-label="${NOTES[pc]} traste ${n}"><circle cx="${x}" cy="${y}" r="9" fill="${isRoot ? "var(--accent)" : hl ? "var(--good)" : "var(--panel)"}" stroke="${isRoot ? "var(--accent)" : hl ? "var(--good)" : "var(--ink)"}" stroke-width="1.5"/><text x="${x}" y="${y + 3.5}" font-size="${lbl.length > 2 ? 7.5 : 8.8}" font-weight="700" text-anchor="middle" fill="${isRoot || hl ? "var(--accent-ink)" : "var(--ink)"}" font-family="Barlow,sans-serif">${lbl}</text></g>`;
    }
    // la nota que acabas de tocar (por micrófono), en todas las posiciones donde suena igual
    if (played != null) for (let k = 0; k <= frets; k++) {
      if (STD[st] + from + k !== played) continue;
      const x = L + (k + .5) * fw, col = playedCls === "tone" ? "#41d184" : playedCls === "scale" ? "#5fb4ff" : "#ff5c4f";
      s += `<circle cx="${x}" cy="${y}" r="13" fill="none" stroke="${col}" stroke-width="3" style="filter:drop-shadow(0 0 6px ${col})"/>`;
      if (!pcs.has((STD[st] + from + k) % 12)) s += `<text x="${x}" y="${y + 3.5}" font-size="9" font-weight="700" text-anchor="middle" fill="${col}" font-family="Barlow,sans-serif">${NOTES[played % 12]}</text>`;
    }
  }
  return s + `</svg>`;
}

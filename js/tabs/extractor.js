// Extractor inteligente de páginas de acordes y tablaturas (Ultimate Guitar, LaCuerda, Songsterr o texto libre).
// Analiza el texto pegado o recuperado de URLs públicas abiertas y extrae:
//   - metadatos (título, artista, bpm, capo, afinación)
//   - secciones de acordes sobre letra normalizadas a CHORDS (reportando simplificaciones)
//   - bloques de tablatura ASCII usando parseTextTab
import { CHORDS } from "../chords.js";
import { parseTextTab } from "./texto.js";

const CHORD_TOKEN = /^([A-G])(#|b)?(maj7|maj9|maj|min7|min|dim7|dim|aug|sus4|sus2|sus|add9|add11|add|m7b5|m7|m9|m6|m11|m|7sus4|7|9|11|13|6|5)?(?:\/([A-G])(#|b)?)?$/;
const ENHARM = { "A#": "Bb", "Db": "C#", "D#": "Eb", "Gb": "F#", "G#": "Ab" };
const SECTION_RE = /^\s*(?:\[(?:Intro|Verse|Estrofa|Pre-Chorus|Pre-Coro|Precoro|Chorus|Coro|Estribillo|Bridge|Puente|Solo|Outro|Cierre|Instrumental|Interlude|Refrain|Riff|Verso)[^\]]{0,24}\]|(?:Intro|Verse|Estrofa|Pre-Chorus|Pre-Coro|Chorus|Coro|Estribillo|Bridge|Puente|Solo|Outro|Cierre|Riff|Verso)(?:\s+\d+)?\s*:?)\s*$/i;
const NOISE_RE = /^(?:strumming|tuning|capo|key|bpm|tempo|difficulty|report bad tab|chords used|how to play|comments|favorit|print|transpose|autoscroll|simplify|tonebridge|official|pro|tab\s+by|submitted|last edit|www\.|https?:\/\/)/i;
const LYRIC_WORDS = new Set(["a", "I", "Am", "In", "Be", "Do", "Me", "My", "No", "So", "To", "Go", "By", "El", "La", "De", "En", "Es", "Mi", "Si"]);

const normRoot = (r, acc) => {
  const full = r + (acc || "");
  return ENHARM[full] || full;
};

export function normalizeChordName(raw) {
  const clean = String(raw || "").trim().replace(/^[(\[]+|[)\],.;:]+$/g, "");
  if (!clean) return null;
  if (CHORDS[clean]) return { chord: clean, simplified: false };
  if (clean === "F") return { chord: "F", simplified: false };

  const m = clean.match(CHORD_TOKEN);
  if (!m) return null;
  const root = normRoot(m[1], m[2]);
  const qual = m[3] || "";
  const bass = m[4] ? normRoot(m[4], m[5]) : null;

  // Intenta coincidencia directa con bajo alterno
  if (bass) {
    const withBass = `${root}${qual.startsWith("m") && !qual.startsWith("maj") ? "m" : ""}/${bass}`;
    if (CHORDS[withBass]) return { chord: withBass, simplified: withBass !== clean };
  }

  // Candidatos por calidad manteniendo la función armónica (mayor, menor, 7, maj7, sus, 5)
  const isMin = /^m(?!aj)/.test(qual) || qual.startsWith("min");
  const candidates = [];
  if (qual === "5") candidates.push(`${root}5`, root);
  else if (qual.includes("7sus4")) candidates.push(`${root}7sus4`, `${root}sus4`, `${root}7`, root);
  else if (qual.includes("sus4")) candidates.push(`${root}sus4`, root);
  else if (qual.includes("sus2")) candidates.push(`${root}sus2`, root);
  else if (qual.includes("maj7") || qual.includes("maj9")) candidates.push(`${root}maj7`, root);
  else if (isMin && qual.includes("7")) candidates.push(`${root}m7`, `${root}m`);
  else if (isMin) candidates.push(`${root}m`, `${root}m7`);
  else if (qual.includes("add9")) candidates.push(`${root}add9`, root);
  else if (qual.includes("7") || qual.includes("9") || qual.includes("11") || qual.includes("13")) candidates.push(`${root}7`, root);
  else if (qual.includes("dim")) candidates.push(`${root}m`, root);
  else candidates.push(root);

  if (root === "F" && !isMin && !qual.includes("maj7")) candidates.push("F (mini)");

  for (const c of candidates) {
    if (CHORDS[c]) return { chord: c, simplified: c !== clean && !(clean === "F" && c === "F") };
  }
  return null;
}

function tokenizeChordLine(line) {
  const s = line.replace(/[|•·]/g, " ").trim();
  if (!s || s.length > 140) return null;
  if (/^\s*[A-Ga-g][#b]?\s*\|/.test(line)) return null; // línea de tablatura
  const rawTokens = s.split(/\s+/).filter(Boolean).filter(t => !/^x\d+$/i.test(t) && t !== "%" && t !== "/");
  if (!rawTokens.length) return null;

  let chordCount = 0;
  const parsed = [];
  for (const tok of rawTokens) {
    const clean = tok.replace(/^[(\[]+|[)\],.;:]+$/g, "");
    const m = clean.match(CHORD_TOKEN);
    if (m) {
      // Evita falsos positivos con pronombres/palabras cortas si toda la línea tiene palabras normales
      const n = normalizeChordName(clean);
      if (n) { chordCount++; parsed.push({ raw: clean, ...n }); continue; }
    }
    if (clean.length > 6 || /[áéíóúñ¿¡?!"]/i.test(clean)) return null;
  }
  if (!chordCount) return null;
  // Si todos los tokens son palabras comunes ("A", "I", "Am", "No") y hay palabras no-acorde mezcladas, no es línea de acordes
  const ratio = chordCount / rawTokens.length;
  if (ratio < .68) return null;
  if (chordCount === 1 && rawTokens.length === 1 && LYRIC_WORDS.has(parsed[0].raw) && parsed[0].raw.length === 1 && rawTokens[0] !== "G" && rawTokens[0] !== "C" && rawTokens[0] !== "D") {
    return null;
  }
  return parsed;
}

function mapSecName(raw) {
  const s = raw.replace(/[\[\]:]/g, "").trim().toLowerCase();
  if (/intro/.test(s)) return "intro";
  if (/pre[\s-]*(chorus|coro)/.test(s)) return "pre-coro";
  if (/chorus|coro|estribillo|refrain/.test(s)) return "coro";
  if (/bridge|puente|interlude/.test(s)) return "puente";
  if (/solo/.test(s)) return "solo";
  if (/outro|cierre|final/.test(s)) return "cierre";
  if (/riff/.test(s)) return "riff";
  return "estrofa";
}

function cleanWebNoise(rawText) {
  return String(rawText || "")
    .replace(/\r/g, "")
    .split("\n")
    .filter(l => {
      const t = l.trim();
      if (!t) return true;
      if (/^https?:\/\/\S+$/i.test(t)) return false;
      if (/^(?:Subscribe|Sign in|Log in|Create account|Download PDF|Chords diagrams|Standard tuning|Tablatura|Cifrado|Verificada)/i.test(t)) return false;
      return true;
    });
}

function compressRun(chords) {
  // Evita secuencias absurdamente largas manteniendo progresiones reales (hasta 16 acordes por sección)
  const out = [];
  for (const c of chords) {
    if (out.length && out[out.length - 1] === c) continue;
    out.push(c);
  }
  return out.slice(0, 16);
}

export function extractFromWebText(rawText, { fallbackTitle = "", fallbackArtist = "" } = {}) {
  const lines = cleanWebNoise(rawText);
  let titulo = fallbackTitle.trim();
  let artista = fallbackArtist.trim();
  let bpm = null;
  let capo = 0;

  // 1. Extraer metadatos básicos
  for (let i = 0; i < Math.min(lines.length, 40); i++) {
    const t = lines[i].trim();
    if (!t) continue;
    const mTitleBy = t.match(/^(.{2,60}?)\s+(?:chords|tabs?|acordes)\s+by\s+(.{2,50})$/i);
    if (mTitleBy && !titulo) { titulo = mTitleBy[1].trim(); artista = artista || mTitleBy[2].trim(); }
    const mDash = t.match(/^(.{2,45}?)\s+[–—-]\s+(.{2,55}?)(?:\s+(?:chords|tab|acordes))?$/i);
    if (mDash && !titulo && i < 6 && !/^\s*[A-G]/.test(t)) {
      artista = artista || mDash[1].trim();
      titulo = mDash[2].trim();
    }
    const mb = t.match(/\b(\d{2,3})\s*bpm\b/i) || t.match(/^(?:tempo|bpm)\s*[:=]\s*(\d{2,3})\b/i);
    if (mb && !bpm) { const v = +mb[1]; if (v >= 40 && v <= 240) bpm = v; }
    const mc = t.match(/\bcapo\s*[:=]?\s*(?:traste\s*|fret\s*|#)?\s*(\d{1,2})(?:st|nd|rd|th|o|º)?\b/i);
    if (mc) capo = Math.min(12, +mc[1]);
    const ma = t.match(/^(?:artista|artist|by|banda)\s*[:=]\s*(.+)$/i);
    if (ma && !artista) artista = ma[1].trim().slice(0, 50);
    const mt = t.match(/^(?:t[ií]tulo|title|canci[oó]n|song)\s*[:=]\s*(.+)$/i);
    if (mt && !titulo) titulo = mt[1].trim().slice(0, 60);
  }

  // 2. Intentar extraer tablatura ASCII si la página contiene bloques de tab
  const tabRes = parseTextTab(lines.join("\n"), { titulo: titulo || "Tab extraída", artista });
  const tab = tabRes && tabRes.tab ? tabRes.tab : null;
  if (tab && !bpm && tab.tempo) bpm = tab.tempo;
  if (tab && !capo && tab.capo) capo = tab.capo;

  // 3. Extraer secciones y acordes de hojas "chords over lyrics"
  const sections = [];
  let curSec = "estrofa";
  let curChords = [];
  const simplified = new Set();

  const flush = () => {
    const uniq = compressRun(curChords);
    if (uniq.length >= 2) {
      // Evita duplicar la misma sección idéntica (p. ej. Coro 1, Coro 2)
      const dup = sections.find(s => s.nombre === curSec || s.acordes.join(" ") === uniq.join(" "));
      if (!dup) sections.push({ nombre: curSec, acordes: uniq });
    }
    curChords = [];
  };

  for (const raw of lines) {
    const t = raw.trim();
    if (!t || NOISE_RE.test(t)) continue;
    if (SECTION_RE.test(t)) {
      flush();
      curSec = mapSecName(t);
      continue;
    }
    const parsed = tokenizeChordLine(raw);
    if (parsed) {
      for (const item of parsed) {
        curChords.push(item.chord);
        if (item.simplified) simplified.add(`${item.raw} → ${item.chord}`);
      }
    }
  }
  flush();

  // Deduplicar nombres de secciones
  const seenNames = new Map();
  for (const s of sections) {
    const n = (seenNames.get(s.nombre) || 0) + 1;
    seenNames.set(s.nombre, n);
    if (n > 1) s.nombre = `${s.nombre} ${n}`;
  }

  const allChords = [...new Set(sections.flatMap(s => s.acordes))];
  return {
    titulo: titulo || "Canción importada",
    artista: artista || "",
    bpm: bpm || 90,
    capo,
    secciones: sections,
    allChords,
    simplificados: [...simplified],
    tab,
  };
}

export function searchLinks(query) {
  const q = encodeURIComponent(String(query || "").trim() || "guitar chords tab");
  return [
    { name: "Songsterr (Tabs + Guitar Pro)", url: `https://www.songsterr.com/?pattern=${q}` },
    { name: "Ultimate Guitar (Acordes y Tabs)", url: `https://www.ultimate-guitar.com/search.php?search_type=title&value=${q}` },
    { name: "LaCuerda (Rock en español)", url: `https://acordes.lacuerda.net/busca.php?exp=${q}` },
  ];
}

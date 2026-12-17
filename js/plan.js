// Camino de aprendizaje: niveles, metas y la rutina que se arma según tu nivel.
import { data, bestFor, streak, bestStreak, save, tabs } from "./store.js";

// Metas: auto() devuelve true cuando los datos ya demuestran que se cumplió.
export const LEVELS = [
  {
    id: 1, name: "Fundamentos", lema: "Cuatro acordes y un rasgueo parejo",
    chords: ["G", "C", "D", "Em"], pair: ["G", "C"], power: false,
    goals: [
      { id: "l1-acordes", t: "Tocar G, C, D y Em con todas las cuerdas limpias" },
      { id: "l1-cambio", t: "30 cambios G ↔ C en un minuto", auto: () => bestFor("G ↔ C") >= 30, prog: () => [bestFor("G ↔ C"), 30] },
      { id: "l1-rasgueo", t: "Rasgueo Pop básico limpio a 70 BPM", auto: () => rasgueoBest("pop") >= 70, prog: () => [rasgueoBest("pop"), 70] },
      { id: "l1-cancion", t: "Tocar una canción completa de principio a fin" },
    ],
  },
  {
    id: 2, name: "Acordes abiertos", lema: "Todo el vocabulario de las canciones populares",
    chords: ["Am", "E", "Dm", "A", "F (mini)"], pair: ["Am", "E"], power: false,
    goals: [
      { id: "l2-acordes", t: "Tocar Am, E, Dm, A y F (mini) limpios" },
      { id: "l2-cambio", t: "40 cambios Am ↔ E en un minuto", auto: () => bestFor("Am ↔ E") >= 40, prog: () => [bestFor("Am ↔ E"), 40] },
      { id: "l2-cambio2", t: "30 cambios C ↔ F (mini) en un minuto", auto: () => bestFor("C ↔ F (mini)") >= 30, prog: () => [bestFor("C ↔ F (mini)"), 30] },
      { id: "l2-racha", t: "Practicar 7 días seguidos", auto: () => bestStreak() >= 7, prog: () => [Math.max(streak(), bestStreak()), 7] },
      { id: "l2-cancion", t: "Every Rose Has Its Thorn completa con la grabación" },
    ],
  },
  {
    id: 3, name: "Rock y power chords", lema: "Distorsión, palm mute y riffs",
    chords: ["E5", "A5", "G5", "D5"], pair: ["E5", "A5"], power: true,
    goals: [
      { id: "l3-power", t: "Power chords E5, A5, G5 y D5 sin que suenen cuerdas de más" },
      { id: "l3-cambio", t: "50 cambios E5 ↔ A5 en un minuto", auto: () => bestFor("E5 ↔ A5") >= 50, prog: () => [bestFor("E5 ↔ A5"), 50] },
      { id: "l3-palm", t: "Corcheas abajo con palm mute limpias a 100 BPM", auto: () => rasgueoBest("rapido") >= 100, prog: () => [rasgueoBest("rapido"), 100] },
      { id: "l3-riff", t: "Riff de Breaking the Law a velocidad original" },
      { id: "l3-bib", t: "Riff de Back in Black con sus silencios" },
    ],
  },
  {
    id: 4, name: "Pentatónica y solos", lema: "La escala de casi todos los solos de rock",
    chords: ["Em", "Am", "A5", "E5"], pair: ["Am", "Em"], power: true, scale: true,
    goals: [
      { id: "l4-caja", t: "Pentatónica menor caja 1 en La (traste 5), subiendo y bajando a 80 BPM en corcheas" },
      { id: "l4-jam", t: "Improvisar 3 minutos sobre una pista de Jam sin detenerte", auto: () => (data.jams || []).some(s => s.min >= 3) },
      { id: "l4-tec", t: "Bends de un tono afinados y vibrato controlado" },
      { id: "l4-solo", t: "Aprender un solo corto (por ejemplo, el de Breaking the Law)" },
    ],
  },
  {
    id: 5, name: "Cejilla", lema: "Acordes en cualquier lugar del mástil",
    chords: ["F", "Bm", "B", "F#m"], pair: ["C", "F"], power: false,
    goals: [
      { id: "l5-f", t: "F con cejilla completa, las seis cuerdas limpias" },
      { id: "l5-cambio", t: "30 cambios C ↔ F en un minuto", auto: () => bestFor("C ↔ F") >= 30, prog: () => [bestFor("C ↔ F"), 30] },
      { id: "l5-bm", t: "Bm limpio y cambio G ↔ Bm fluido" },
      { id: "l5-cancion", t: "Summer of '69 completa" },
    ],
  },
  {
    id: 6, name: "Repertorio", lema: "Canciones completas, de principio a fin",
    chords: ["G", "Bm", "C", "D"], pair: ["G", "Bm"], power: false,
    goals: [
      { id: "l6-cambio", t: "30 cambios G ↔ Bm en un minuto", auto: () => bestFor("G ↔ Bm") >= 30, prog: () => [bestFor("G ↔ Bm"), 30] },
      { id: "l6-sec", t: "Una secuencia de canción al 90 % limpia a 100 BPM o más", auto: () => seqBest() >= 100, prog: () => [seqBest(), 100] },
      { id: "l6-dom", t: "Marcar 3 canciones como dominadas", auto: () => dominadas() >= 3, prog: () => [dominadas(), 3] },
      { id: "l6-country", t: "Rasgueo Country: bajo y rasgueo limpio a 90 BPM", auto: () => rasgueoBest("country") >= 90, prog: () => [rasgueoBest("country"), 90] },
      { id: "l6-graba", t: "Grabarte tocando una canción completa y escucharte" },
    ],
  },
  {
    id: 7, name: "Tabs y riffs", lema: "Leer tablatura y tocar los riffs tal como son",
    chords: ["E5", "G5", "A5", "C5"], pair: ["G5", "C5"], power: true,
    goals: [
      { id: "l7-import", t: "Importar una tab de Guitar Pro o de texto", auto: () => tabs.length >= 1, prog: () => [tabs.length, 1] },
      { id: "l7-secciones", t: "Completar 5 secciones de tabs en modo Aprender", auto: () => tabSections() >= 5, prog: () => [tabSections(), 5] },
      { id: "l7-tempo", t: "Una sección de tab al 90 % con tempo a velocidad original", auto: () => tabTempoBest() >= 100, prog: () => [tabTempoBest(), 100] },
      { id: "l7-mastil", t: "Mástil: 15 notas por minuto en las cuerdas 6 y 5", auto: () => mastilBest(c => c.startsWith("01-")) >= 15, prog: () => [Math.floor(mastilBest(c => c.startsWith("01-"))), 15] },
      { id: "l7-galope", t: "Galope limpio a 120 BPM", auto: () => rasgueoBest("galope") >= 120, prog: () => [rasgueoBest("galope"), 120] },
    ],
  },
  {
    id: 8, name: "Músico completo", lema: "Constancia, oído y soltura en todo el mástil",
    chords: ["F", "Bm", "C#m", "G#m"], pair: ["F", "Bm"], power: false, scale: true,
    goals: [
      { id: "l8-racha", t: "Practicar 30 días seguidos", auto: () => bestStreak() >= 30, prog: () => [Math.max(streak(), bestStreak()), 30] },
      { id: "l8-horas", t: "Acumular 50 horas de práctica", auto: () => totalMin() >= 3000, prog: () => [Math.floor(totalMin() / 60), 50] },
      { id: "l8-jam", t: "Jam con micrófono: 85 % de las notas dentro de la escala", auto: () => jamBestPct() >= 85, prog: () => [jamBestPct(), 85] },
      { id: "l8-mastil", t: "Mástil: las 6 cuerdas hasta el traste 12 a 10 notas por minuto", auto: () => mastilBest(c => c.startsWith("012345-12")) >= 10, prog: () => [Math.floor(mastilBest(c => c.startsWith("012345-12"))), 10] },
      { id: "l8-dom", t: "Marcar 10 canciones como dominadas", auto: () => dominadas() >= 10, prog: () => [dominadas(), 10] },
      { id: "l8-solo", t: "Tocar un solo completo de una canción que te guste" },
    ],
  },
];

/* ---------- Datos para las metas automáticas ---------- */
const totalMin = () => (data.sesiones || []).reduce((a, s) => a + (s.min || 0), 0);
const diasPracticados = () => new Set((data.sesiones || []).map(s => s.t.slice(0, 10))).size;
const dominadas = () => (data.canciones || []).filter(s => s.estado === "dominada").length;
const cancionesEn = () => (data.canciones || []).filter(s => s.estado === "practicando" || s.estado === "dominada").length;
// Mejor tempo de una ronda de secuencia con al menos 90 % de cambios limpios
const seqBest = (f = () => true) => (data.secuencias || []).filter(f).reduce((m, q) => Math.max(m, ...(q.hist || []).filter(h => h.ratio >= .9).map(h => h.bpm)), 0);
const seqLimpias = () => (data.secuencias || []).filter(q => (q.hist || []).some(h => h.ratio >= .9)).length;
const seqRondas = () => (data.secuencias || []).reduce((a, q) => a + (q.hist || []).length, 0);
const rasgPats = min => Object.values(((data.rasgueos || {}).prog) || {}).filter(g => (g.best || 0) >= min).length;
const paresCon = n => new Set((data.intentos || []).filter(x => x.n >= n && !(x.parcial && (x.min || 1) < 1)).map(x => x.par)).size;
const retos = () => (data.intentos || []).length;
const bestAny = () => (data.intentos || []).filter(x => !(x.parcial && (x.min || 1) < 1)).reduce((m, x) => Math.max(m, x.n), 0);
const tp = () => Object.values(data.tabsProg || {});
const tabSections = () => tp().reduce((a, p) => a + Object.entries(p).filter(([k, v]) => /^b\d+-\d+$/.test(k) && v && v.med != null).length, 0);
const tabTempoBest = () => tp().reduce((m, p) => Math.max(m, ...Object.values(p.tempo || {}).filter(r => r.pct >= .9).map(r => Math.round(r.vel * 100))), 0);
const tabPasadas = () => tp().reduce((a, p) => a + Object.values(p.tempo || {}).reduce((b, r) => b + (r.pasadas || 0), 0), 0);
const mastilBest = (f = () => true) => Object.entries((data.mastil || {}).best || {}).filter(([k]) => f(k)).reduce((m, [, v]) => Math.max(m, v), 0);
const jamMin = () => (data.jams || []).reduce((a, j) => a + (j.min || 0), 0);
const jamBestPct = () => (data.jams || []).reduce((m, j) => Math.max(m, j.pct || 0), 0);
const jamEstilos = () => new Set((data.jams || []).map(j => j.estilo)).size;
const propios = () => Object.keys(data.acordesPropios || {}).length;
const limpios = () => Object.keys(data.acordesLimpios || {}).length;
const oidoOk = () => (data.oido || {}).aciertos || 0;
const grabaciones = () => data.grabaciones || 0;
const metroMin = () => (data.sesiones || []).filter(s => s.tipo === "metro").reduce((a, s) => a + s.min, 0);

// Metas extra: no bloquean los niveles; se van marcando solas con lo que practicas.
const G = (id, area, t, val, meta, unidad = "") => ({ id: "x-" + id, area, t, auto: () => val() >= meta, prog: () => [Math.floor(val()), meta], unidad });
export const EXTRA_AREAS = { constancia: "Constancia", cambios: "Cambios de acordes", ritmo: "Rasgueo y ritmo", secuencias: "Secuencias", tabs: "Tabs", mastil: "Mástil", jam: "Jam e improvisación", repertorio: "Repertorio", oido: "Oído y técnica", creatividad: "Grabaciones y acordes propios" };
export const EXTRA_GOALS = [
  G("dias3", "constancia", "Practicar 3 días seguidos", () => Math.max(streak(), bestStreak()), 3),
  G("dias14", "constancia", "Racha de 14 días", () => Math.max(streak(), bestStreak()), 14),
  G("dias60", "constancia", "Racha de 60 días", () => Math.max(streak(), bestStreak()), 60),
  G("dias100", "constancia", "Racha de 100 días", () => Math.max(streak(), bestStreak()), 100),
  G("total10", "constancia", "Practicar en 10 días distintos", diasPracticados, 10),
  G("total50", "constancia", "Practicar en 50 días distintos", diasPracticados, 50),
  G("horas5", "constancia", "5 horas de práctica en total", () => totalMin() / 60, 5),
  G("horas20", "constancia", "20 horas de práctica en total", () => totalMin() / 60, 20),
  G("horas100", "constancia", "100 horas de práctica en total", () => totalMin() / 60, 100),
  G("metro", "constancia", "60 minutos tocando con el metrónomo", metroMin, 60),

  G("retos10", "cambios", "Hacer 10 retos de cambios", retos, 10),
  G("retos100", "cambios", "Hacer 100 retos de cambios", retos, 100),
  G("pares5", "cambios", "5 pares distintos con 30 cambios o más", () => paresCon(30), 5),
  G("pares10", "cambios", "10 pares distintos con 30 cambios o más", () => paresCon(30), 10),
  G("c60", "cambios", "60 cambios en un minuto (cualquier par)", bestAny, 60),
  G("c80", "cambios", "80 cambios en un minuto (cualquier par)", bestAny, 80),
  G("dc", "cambios", "40 cambios D ↔ C en un minuto", () => bestFor("D ↔ C") || bestFor("C ↔ D"), 40),
  G("fbb", "cambios", "25 cambios F ↔ Bb en un minuto", () => bestFor("F ↔ Bb") || bestFor("Bb ↔ F"), 25),

  G("rasg3", "ritmo", "3 patrones de rasgueo limpios a 80 BPM", () => rasgPats(80), 3),
  G("rasg6", "ritmo", "6 patrones de rasgueo limpios a 90 BPM", () => rasgPats(90), 6),
  G("balada", "ritmo", "Balada limpia a 80 BPM", () => rasgueoBest("balada"), 80),
  G("rock8", "ritmo", "Rock en corcheas limpio a 120 BPM", () => rasgueoBest("rock8"), 120),
  G("boom", "ritmo", "Boom-chicka limpio a 110 BPM", () => rasgueoBest("boomchicka"), 110),
  G("shuffle", "ritmo", "Shuffle de blues limpio a 90 BPM", () => rasgueoBest("shuffle"), 90),
  G("funk", "ritmo", "Funk 1 limpio a 80 BPM", () => rasgueoBest("funk1"), 80),
  G("rapido", "ritmo", "Corcheas abajo limpias a 140 BPM", () => rasgueoBest("rapido"), 140),

  G("seq1", "secuencias", "Terminar 10 rondas de secuencias", seqRondas, 10),
  G("seq100", "secuencias", "Terminar 100 rondas de secuencias", seqRondas, 100),
  G("seqL3", "secuencias", "3 secuencias distintas al 90 % limpias", seqLimpias, 3),
  G("seqL10", "secuencias", "10 secuencias distintas al 90 % limpias", seqLimpias, 10),
  G("seq80", "secuencias", "Una secuencia al 90 % a 80 BPM", () => seqBest(), 80),
  G("seq130", "secuencias", "Una secuencia al 90 % a 130 BPM", () => seqBest(), 130),

  G("tab1", "tabs", "Completar tu primera sección en modo Aprender", tabSections, 1),
  G("tab20", "tabs", "Completar 20 secciones en modo Aprender", tabSections, 20),
  G("tabs5", "tabs", "Tener 5 tabs importadas", () => tabs.length, 5),
  G("tabT", "tabs", "Una sección al 90 % con tempo al 70 % de velocidad", tabTempoBest, 70),
  G("tabP", "tabs", "25 pasadas completas con tempo", tabPasadas, 25),

  G("ms5", "mastil", "Mástil: 5 notas por minuto", () => mastilBest(), 5),
  G("ms20", "mastil", "Mástil: 20 notas por minuto", () => mastilBest(), 20),
  G("ms6", "mastil", "Mástil: encontrar notas en las 6 cuerdas a 8 por minuto", () => mastilBest(k => k.startsWith("012345")), 8),
  G("ms30", "mastil", "Mástil: 30 notas por minuto", () => mastilBest(), 30),

  G("jam10", "jam", "10 minutos de Jam en total", jamMin, 10),
  G("jam60", "jam", "60 minutos de Jam en total", jamMin, 60),
  G("jamE", "jam", "Improvisar en 5 estilos distintos", jamEstilos, 5),
  G("jam70", "jam", "Jam con micrófono: 70 % de notas en la escala", jamBestPct, 70),

  G("rep5", "repertorio", "Tener 5 canciones en práctica o dominadas", cancionesEn, 5),
  G("dom1", "repertorio", "Dominar tu primera canción", dominadas, 1),
  G("dom5", "repertorio", "Dominar 5 canciones", dominadas, 5),
  G("dom20", "repertorio", "Dominar 20 canciones", dominadas, 20),

  G("limpios5", "oido", "Pasar el escáner limpio en 5 acordes", limpios, 5),
  G("limpios15", "oido", "Pasar el escáner limpio en 15 acordes", limpios, 15),
  G("oido20", "oido", "20 aciertos en el entrenador de oído", oidoOk, 20),
  G("oido50", "oido", "50 aciertos en el entrenador de oído", oidoOk, 50),

  G("rec1", "creatividad", "Hacer tu primera grabación", grabaciones, 1),
  G("rec10", "creatividad", "Hacer 10 grabaciones", grabaciones, 10),
  G("ac1", "creatividad", "Crear tu primer acorde", propios, 1),
  G("ac5", "creatividad", "Crear 5 acordes propios", propios, 5),
];
export const extraProgress = () => { const d = EXTRA_GOALS.filter(g => g.auto()).length; return [d, EXTRA_GOALS.length]; };

const rasgueoBest = id => ((data.rasgueos || {}).prog || {})[id]?.best || 0;
export const goalDone = g => !!data.metas[g.id] || (g.auto ? g.auto() : false);
export function toggleGoal(id) { if (data.metas[id]) delete data.metas[id]; else data.metas[id] = new Date().toISOString(); save(); }
export function currentLevel() { return LEVELS.find(l => !l.goals.every(goalDone)) || LEVELS[LEVELS.length - 1]; }
export function levelProgress(l) { const d = l.goals.filter(goalDone).length; return [d, l.goals.length]; }
export function nextGoal(l = currentLevel()) { return l.goals.find(g => !goalDone(g)); }

/* ---- Repertorio inicial ---- */
export const SEED_SONGS = [
  { titulo: "Every Rose Has Its Thorn", artista: "Poison", nivel: 1, bpm: 68, tip: "G, Cadd9 y D. Cambios sin pausa y rasgueo suave." },
  { titulo: "Here I Go Again", artista: "Whitesnake", nivel: 2, bpm: 90, tip: "Acordes abiertos con ritmo constante; toca junto a la grabación." },
  { titulo: "Patience", artista: "Guns N' Roses", nivel: 2, bpm: 120, tip: "Dinámica: suave en estrofas, fuerte en el coro." },
  { titulo: "Summer of '69", artista: "Bryan Adams", nivel: 5, bpm: 139, tip: "Te presenta el Bm con cejilla; usa la versión parcial al inicio." },
  { titulo: "Breaking the Law", artista: "Judas Priest", nivel: 3, bpm: 164, tip: "Riff en Mi menor con palm mute. Empieza a 100 BPM." },
  { titulo: "Back in Black", artista: "AC/DC", nivel: 3, bpm: 94, tip: "E5, D5 y A5; los silencios son parte del riff." },
  { titulo: "Livin' on a Prayer", artista: "Bon Jovi", nivel: 3, bpm: 123, tip: "Riff en Em con palm mute y coro con power chords." },
  { titulo: "Seek & Destroy", artista: "Metallica", nivel: 3, bpm: 140, tip: "Palm mute rápido; usa el metrónomo progresivo." },
  { titulo: "Every Breath You Take", artista: "The Police", nivel: 4, bpm: 117, tip: "Arpegios con estiramientos de dedos." },
  { titulo: "Sweet Child O' Mine", artista: "Guns N' Roses", nivel: 4, bpm: 125, tip: "Intro de arpegios cruzando cuerdas; meta de largo plazo." },
];
// Biblioteca de canciones: progresiones conocidas, marcadas como simplificadas o aproximadas cuando lo son.
// El tempo es el aproximado de la grabación original. "rasgueo" apunta a un patrón del entrenador de rasgueo.
export const LIBRARY = [
  { titulo: "Every Rose Has Its Thorn", artista: "Poison", anio: 1988, nivel: 1, bpm: 68, rasgueo: "balada", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "G Cadd9 G Cadd9 D Cadd9 G G" }, { nombre: "coro", acordes: "G Cadd9 G Cadd9 Em D C D" }], estructura: ["estrofa (simplificada)", "coro"] },
  { titulo: "Here I Go Again", artista: "Whitesnake", anio: 1987, nivel: 2, bpm: 90, rasgueo: "rock8", secuencias: [{ nombre: "estrofa", acordes: "G D C D" }, { nombre: "coro", acordes: "G C D C" }], estructura: ["estrofa", "coro"] },
  { titulo: "Patience", artista: "Guns N' Roses", anio: 1988, nivel: 2, bpm: 120, rasgueo: "balada", secuencias: [{ nombre: "estrofa", acordes: "C G A D" }, { nombre: "coro", acordes: "C G C Em C G D D" }], estructura: ["estrofa", "coro"] },
  { titulo: "Summer of '69", artista: "Bryan Adams", anio: 1984, nivel: 5, bpm: 139, rasgueo: "rock8", secuencias: [{ nombre: "estrofa", acordes: "D A" }, { nombre: "coro", acordes: "Bm A D G" }], estructura: ["estrofa", "coro"] },
  { titulo: "Breaking the Law", artista: "Judas Priest", anio: 1980, nivel: 3, bpm: 164, rasgueo: "rapido", secuencias: [{ nombre: "estrofa (power chords)", acordes: "A5 C5 G5 A5" }, { nombre: "coro", acordes: "F5 G5 A5 A5" }], estructura: ["estrofa (power chords)", "coro"] },
  { titulo: "Back in Black", artista: "AC/DC", anio: 1980, nivel: 3, bpm: 94, rasgueo: "rock8", secuencias: [{ nombre: "riff (simplificado)", acordes: "E5:2 D5:1 A5:1" }, { nombre: "coro", acordes: "A5 E5 B5 A5 B5" }, { nombre: "puente", acordes: "G5 D5 A5 G5 D5 A5" }], estructura: ["riff (simplificado)", "coro", "puente"] },
  { titulo: "Livin' on a Prayer", artista: "Bon Jovi", anio: 1986, nivel: 3, bpm: 123, rasgueo: "rapido", secuencias: [{ nombre: "estrofa", acordes: "Em:8 C:4 D:4" }, { nombre: "coro", acordes: "Em C D G C D Em Em" }], estructura: ["estrofa", "coro"] },
  { titulo: "Seek & Destroy", artista: "Metallica", anio: 1983, nivel: 3, bpm: 140, rasgueo: "galope", secuencias: [{ nombre: "estrofa (power chords)", acordes: "A5 G5 F5 E5" }, { nombre: "coro", acordes: "E5 G5 A5 A5" }], estructura: ["estrofa (power chords)", "coro"] },
  { titulo: "Every Breath You Take", artista: "The Police", anio: 1983, nivel: 4, bpm: 117, rasgueo: "pop", secuencias: [{ nombre: "estrofa", acordes: "G Em C D" }, { nombre: "puente", acordes: "C G A7 D" }], estructura: ["estrofa", "puente"] },
  { titulo: "Sweet Child O' Mine", artista: "Guns N' Roses", anio: 1987, nivel: 4, bpm: 125, capo: -1, rasgueo: "rock8", secuencias: [{ nombre: "estrofa", acordes: "D C G D" }, { nombre: "coro", acordes: "A C D D" }], estructura: ["estrofa", "coro"] },
  { titulo: "Don't Stop Believin'", artista: "Journey", anio: 1981, nivel: 5, bpm: 119, rasgueo: "pop", tip: "Cuatro acordes con cejilla en B, C#m y G#m. Si cuesta, empieza con el cambio E → B.", secuencias: [{ nombre: "estrofa", acordes: "E B C#m A E B G#m A" }, { nombre: "coro", acordes: "E B C#m A" }], estructura: ["estrofa", "coro"] },
  { titulo: "With or Without You", artista: "U2", anio: 1987, nivel: 5, bpm: 110, rasgueo: "rock8", tip: "Los mismos cuatro acordes toda la canción: perfecta para afianzar Bm.", secuencias: [{ nombre: "toda la canción", acordes: "D A Bm G" }] },
  { titulo: "Knockin' on Heaven's Door", artista: "Guns N' Roses", anio: 1991, nivel: 2, bpm: 68, rasgueo: "balada", tip: "Dos frases casi iguales: la estrofa cierra en Am7 y el coro en C.", secuencias: [{ nombre: "estrofa", acordes: "G:2 D:2 Am7:4 G:2 D:2 C:4" }, { nombre: "coro", acordes: "G:2 D:2 Am:4 G:2 D:2 C:4" }], estructura: ["estrofa", "coro"] },
  { titulo: "Zombie", artista: "The Cranberries", anio: 1994, nivel: 1, bpm: 84, rasgueo: "rock8", tip: "Versión simplificada: C en lugar de Cmaj7 y D en lugar de D/F#.", secuencias: [{ nombre: "toda la canción (simplificada)", acordes: "Em C G D" }, { nombre: "toda la canción (original)", acordes: "Em Cmaj7 G D/F#" }], estructura: ["toda la canción (original)"] },
  { titulo: "Creep", artista: "Radiohead", anio: 1992, nivel: 5, bpm: 92, rasgueo: "rock8", tip: "B y Cm con cejilla. Suave y arpegiada en la estrofa; pesada en el coro.", secuencias: [{ nombre: "estrofa", acordes: "G:8 B:8 C:8 Cm:8" }, { nombre: "coro", acordes: "G B C Cm" }], estructura: ["estrofa", "coro"] },
  { titulo: "Hotel California", artista: "Eagles", anio: 1976, nivel: 5, bpm: 74, rasgueo: "pop", tip: "Ocho acordes con varias cejillas; practícala por mitades.", secuencias: [{ nombre: "estrofa", acordes: "Bm F# A E G D Em F#" }, { nombre: "coro", acordes: "G D F# Bm G D Em F#" }], estructura: ["estrofa", "coro"] },
  { titulo: "Stand by Me", artista: "Ben E. King", anio: 1961, nivel: 5, bpm: 118, rasgueo: "pop", tip: "La progresión más clásica: A, F#m, D y E.", secuencias: [{ nombre: "estrofa", acordes: "A:8 F#m:8 D:4 E:4 A:8" }] },
  { titulo: "Sweet Home Alabama", artista: "Lynyrd Skynyrd", anio: 1974, nivel: 1, bpm: 98, rasgueo: "rock8", tip: "D, C y G toda la canción; en la grabación es un riff con esos acordes.", secuencias: [{ nombre: "toda la canción", acordes: "D:2 C:2 G:4" }] },
  { titulo: "I Love Rock 'n' Roll", artista: "Joan Jett & the Blackhearts", anio: 1981, nivel: 3, bpm: 94, rasgueo: "rock8", tip: "Power chords con golpes firmes y paradas secas.", secuencias: [{ nombre: "estrofa", acordes: "E5:8 A5:4 B5:4" }, { nombre: "pre-coro", acordes: "A5:4 B5:4 E5:4 B5:4" }, { nombre: "coro (simplificado)", acordes: "E5 A5 B5 B5" }], estructura: ["estrofa", "pre-coro", "coro (simplificado)"] },
  { titulo: "Smoke on the Water", artista: "Deep Purple", anio: 1972, nivel: 3, bpm: 112, rasgueo: "rock8", tip: "El riff más famoso del rock, más la estrofa en G5/F5 y el coro en C5/Ab5.", secuencias: [{ nombre: "riff (aprox.)", acordes: "G5:1 Bb5:1 C5:2 G5:1 Bb5:1 C#5:1 C5:1 G5:1 Bb5:1 C5:2 Bb5:1 G5:3" }, { nombre: "estrofa", acordes: "G5:6 F5:2 G5:8" }, { nombre: "coro", acordes: "C5:4 Ab5:4 G5:8" }], estructura: ["riff (aprox.)", "estrofa", "coro"] },
  { titulo: "Iron Man", artista: "Black Sabbath", anio: 1970, nivel: 3, bpm: 76, rasgueo: "rock8", tip: "Riff lento y pesado con power chords; ideal para practicar cambios por el mástil.", secuencias: [{ nombre: "riff (aprox.)", acordes: "B5:2 D5:2 E5:4 G5:1 F#5:1 G5:1 F#5:1 G5:1 F#5:1 D5:2 E5:4" }, { nombre: "estrofa", acordes: "B5:2 D5:2 E5:4" }, { nombre: "puente", acordes: "E5:4 D5:4 B5:8" }], estructura: ["riff (aprox.)", "estrofa", "puente"] },
  { titulo: "Should I Stay or Should I Go", artista: "The Clash", anio: 1982, nivel: 1, bpm: 113, rasgueo: "rock8", tip: "D y G con ataque punk; la estrofa sube a G y F (mini) como un blues de rock.", secuencias: [{ nombre: "riff", acordes: "D:2 G:2 D:4" }, { nombre: "estrofa", acordes: "D:2 G:2 D:4 G:2 F (mini):2 G:4 D:2 G:2 D:4 A:4 D:2 G:2 D:4" }], estructura: ["riff", "estrofa"] },
  { titulo: "Wonderful Tonight", artista: "Eric Clapton", anio: 1977, nivel: 1, bpm: 96, rasgueo: "balada", tip: "Balada lenta con G, D y C; el coro suma D/F# y Em.", secuencias: [{ nombre: "estrofa", acordes: "G D C D" }, { nombre: "coro", acordes: "C D G D/F# Em C D G" }, { nombre: "puente", acordes: "C D G D/F# Em C D D" }], estructura: ["estrofa", "coro", "puente"] },
  { titulo: "Have You Ever Seen the Rain", artista: "Creedence Clearwater Revival", anio: 1970, nivel: 2, bpm: 116, rasgueo: "pop", tip: "El coro es una buena práctica para F (mini).", secuencias: [{ nombre: "estrofa", acordes: "C C G C" }, { nombre: "coro", acordes: "F (mini) G C Am F (mini) G C:8" }], estructura: ["estrofa", "coro"] },
  { titulo: "Brown Eyed Girl", artista: "Van Morrison", anio: 1967, nivel: 1, bpm: 150, rasgueo: "pop", tip: "G, C y D a buen ritmo.", secuencias: [{ nombre: "estrofa", acordes: "G C G D" }, { nombre: "coro", acordes: "C D G Em C D G D" }], estructura: ["estrofa", "coro"] },
  { titulo: "Get Lucky", artista: "Daft Punk ft. Pharrell Williams", anio: 2013, nivel: 5, bpm: 116, rasgueo: "funk1", tip: "Guitarra funk en semicorcheas con la mano siempre en movimiento.", secuencias: [{ nombre: "toda la canción", acordes: "Bm D F#m E" }] },
  // Segunda tanda: rock, grunge, metal y clásicas para tocar con amigos
  { titulo: "Wonderwall", artista: "Oasis", anio: 1995, nivel: 2, bpm: 87, capo: 2, rasgueo: "pop", tip: "Capo en el traste 2. En la original usa A7sus4; la simplificada usa A7.", secuencias: [{ nombre: "estrofa (original)", acordes: "Em7 G Dsus4 A7sus4" }, { nombre: "estrofa (simplificada)", acordes: "Em7 G Dsus4 A7" }, { nombre: "coro", acordes: "Cadd9 Em7 G Em7" }], estructura: ["estrofa (original)", "coro"] },
  { titulo: "Boulevard of Broken Dreams", artista: "Green Day", anio: 2004, nivel: 2, bpm: 83, rasgueo: "rock8", tip: "Cuatro acordes con un rasgueo firme y parejo.", secuencias: [{ nombre: "estrofa", acordes: "Em G D A" }, { nombre: "coro", acordes: "C G D Em" }], estructura: ["estrofa", "coro"] },
  { titulo: "Good Riddance (Time of Your Life)", artista: "Green Day", anio: 1997, nivel: 1, bpm: 95, rasgueo: "pop", tip: "G, Cadd9 y D: los dedos 3 y 4 se quedan fijos entre los tres acordes.", secuencias: [{ nombre: "estrofa", acordes: "G G Cadd9 D" }, { nombre: "coro", acordes: "Em G Em G Em D G G" }], estructura: ["estrofa", "coro"] },
  { titulo: "Smells Like Teen Spirit", artista: "Nirvana", anio: 1991, nivel: 3, bpm: 117, rasgueo: "rock8", tip: "Cuatro power chords en el riff, más el pre-coro y el puente disonante.", secuencias: [{ nombre: "riff", acordes: "F5 Bb5 Ab5 C#5" }, { nombre: "pre-coro", acordes: "F5:2 F#5:2 F5:2 F#5:2" }, { nombre: "puente", acordes: "F5:2 E5:1 F5:1 F#5:4" }], estructura: ["riff", "pre-coro", "riff", "puente"] },
  { titulo: "Paranoid", artista: "Black Sabbath", anio: 1970, nivel: 3, bpm: 163, rasgueo: "rapido", tip: "Corcheas abajo con palm mute sobre E5, D5 y puente con C5.", secuencias: [{ nombre: "riff (aprox.)", acordes: "E5:4 D5:1 G5:1 D5:1 E5:1" }, { nombre: "estrofa", acordes: "E5:8 D5:4 E5:4" }, { nombre: "puente", acordes: "E5:8 C5:4 D5:4" }], estructura: ["riff (aprox.)", "estrofa", "puente"] },
  { titulo: "You Really Got Me", artista: "The Kinks", anio: 1964, nivel: 3, bpm: 136, rasgueo: "rock8", tip: "El riff es F5 y G5; luego la canción sube a G5/A5 y a C5/D5.", secuencias: [{ nombre: "riff", acordes: "F5 G5" }, { nombre: "coro", acordes: "G5 A5" }, { nombre: "subida y solo", acordes: "C5 D5" }], estructura: ["riff", "coro", "subida y solo"] },
  { titulo: "Rockin' in the Free World", artista: "Neil Young", anio: 1989, nivel: 1, bpm: 125, rasgueo: "rock8", tip: "Em, D y C con fuerza: ideal para el rasgueo de rock.", secuencias: [{ nombre: "estrofa", acordes: "Em D C C" }, { nombre: "coro", acordes: "G D C Em" }], estructura: ["estrofa", "coro"] },
  { titulo: "Losing My Religion", artista: "R.E.M.", anio: 1991, nivel: 2, bpm: 125, rasgueo: "pop", tip: "Am y Em se alternan en la estrofa; intro y coro usan F (mini), Dm, G y Am.", secuencias: [{ nombre: "intro y coro", acordes: "F (mini) Dm G Am F (mini) Dm G G" }, { nombre: "estrofa", acordes: "Am Em Am Em Am Em Dm G" }, { nombre: "puente", acordes: "Am G F (mini) G" }], estructura: ["intro y coro", "estrofa", "intro y coro", "puente"] },
  { titulo: "Wish You Were Here", artista: "Pink Floyd", anio: 1975, nivel: 2, bpm: 60, rasgueo: "pop", tip: "La intro alterna Em7 y G; la estrofa original incluye los bajos alternos D/F# y Am/G.", secuencias: [{ nombre: "intro", acordes: "Em7 G Em7 G Em7 A7sus4 Em7 A7sus4 G" }, { nombre: "estrofa (original)", acordes: "C D/F# Am/G G D/F# C Am G" }, { nombre: "estrofa (simplificada)", acordes: "C D Am G D C Am G" }], estructura: ["intro", "estrofa (original)"] },
  { titulo: "Let It Be", artista: "The Beatles", anio: 1970, nivel: 2, bpm: 72, rasgueo: "balada", tip: "La progresión pop clásica, con F (mini) para no usar cejilla.", secuencias: [{ nombre: "estrofa", acordes: "C G Am F (mini) C G F (mini) C" }, { nombre: "coro", acordes: "Am G F (mini) C C G F (mini) C" }], estructura: ["estrofa", "coro"] },
  { titulo: "Twist and Shout", artista: "The Beatles", anio: 1963, nivel: 2, bpm: 124, rasgueo: "rock8", tip: "D, G y A una y otra vez, con energía.", secuencias: [{ nombre: "toda la canción", acordes: "D G A A" }] },
  { titulo: "No Woman, No Cry", artista: "Bob Marley & The Wailers", anio: 1974, nivel: 2, bpm: 78, rasgueo: "reggae", tip: "Golpe corto en 2 y 4: el silencio entre golpes es lo que da el estilo.", secuencias: [{ nombre: "toda la canción", acordes: "C G Am F (mini) C F (mini) C G" }] },
  { titulo: "Riptide", artista: "Vance Joy", anio: 2014, nivel: 2, bpm: 102, capo: 1, rasgueo: "pop", tip: "Capo en el traste 1. Am, G y C en toda la canción; el puente agrega F (mini).", secuencias: [{ nombre: "estrofa y coro", acordes: "Am G C C" }, { nombre: "puente", acordes: "Am G C F (mini)" }], estructura: ["estrofa y coro", "puente"] },
  { titulo: "Wild Thing", artista: "The Troggs", anio: 1966, nivel: 2, bpm: 105, rasgueo: "rock8", tip: "A, D y E en el coro; paradas de G y A en la estrofa.", secuencias: [{ nombre: "riff", acordes: "A D E D" }, { nombre: "estrofa", acordes: "G:2 A:2 G:2 A:2" }], estructura: ["riff", "estrofa"] },
  { titulo: "Louie Louie", artista: "The Kingsmen", anio: 1963, nivel: 2, bpm: 120, rasgueo: "rock8", tip: "El riff 1-2-3, 1-2 sobre A, D y Em.", secuencias: [{ nombre: "riff (simplificado)", acordes: "A D Em D" }] },
  { titulo: "La Bamba", artista: "Ritchie Valens", anio: 1958, nivel: 2, bpm: 150, rasgueo: "pop", tip: "C, F y G rápido; usa F (mini).", secuencias: [{ nombre: "toda la canción", acordes: "C F (mini) G G" }] },
  { titulo: "Bad Moon Rising", artista: "Creedence Clearwater Revival", anio: 1969, nivel: 2, bpm: 90, rasgueo: "rock8", tip: "D, A y G con rasgueo de country-rock.", secuencias: [{ nombre: "estrofa", acordes: "D:4 A:2 G:2 D:4" }, { nombre: "coro", acordes: "G G D D A G D D" }], estructura: ["estrofa", "coro"] },
  { titulo: "Heart of Gold", artista: "Neil Young", anio: 1972, nivel: 1, bpm: 85, rasgueo: "pop", tip: "Acústica y sencilla: Em, C, D y G.", secuencias: [{ nombre: "estrofa", acordes: "Em C D G" }, { nombre: "coro", acordes: "Em G C G" }], estructura: ["estrofa", "coro"] },
  { titulo: "Take Me Home, Country Roads", artista: "John Denver", anio: 1971, nivel: 1, bpm: 82, rasgueo: "country", tip: "La de fogata por excelencia.", secuencias: [{ nombre: "estrofa", acordes: "G Em D C G" }, { nombre: "coro", acordes: "G D Em C G D C G" }], estructura: ["estrofa", "coro"] },
  // Fáciles: dos a cuatro acordes abiertos
  { titulo: "Love Me Do", artista: "The Beatles", anio: 1962, nivel: 1, bpm: 148, rasgueo: "rock8", tip: "Solo G y C en la estrofa; el puente abre en D.", secuencias: [{ nombre: "estrofa", acordes: "G C G C G C G G" }, { nombre: "puente", acordes: "D:8 C:4 G:4 D:8 C:4 G:4" }], estructura: ["estrofa", "puente"] },
  { titulo: "Blowin' in the Wind", artista: "Bob Dylan", anio: 1963, nivel: 1, bpm: 88, rasgueo: "pop", tip: "G, C y D a ritmo tranquilo; el coro mete Em.", secuencias: [{ nombre: "estrofa", acordes: "G C D G G C G G" }, { nombre: "coro", acordes: "C D G Em C D G G" }], estructura: ["estrofa", "coro"] },
  { titulo: "Leaving on a Jet Plane", artista: "John Denver", anio: 1969, nivel: 1, bpm: 86, rasgueo: "pop", tip: "G, C y D con rasgueo suave de folk; D7 prepara la vuelta.", secuencias: [{ nombre: "estrofa", acordes: "G C G C G C D D" }, { nombre: "coro", acordes: "G C G C G C D D7" }], estructura: ["estrofa", "coro"] },
  { titulo: "Perfect", artista: "Ed Sheeran", anio: 2017, nivel: 1, bpm: 63, capo: 1, rasgueo: "balada", tip: "G, Em, C y D, lenta. Capo en el traste 1 para tocar en el tono original.", secuencias: [{ nombre: "estrofa", acordes: "G Em C D" }, { nombre: "coro", acordes: "Em C G D" }], estructura: ["estrofa", "coro"] },
  { titulo: "Hallelujah", artista: "Leonard Cohen", anio: 1984, nivel: 2, bpm: 56, rasgueo: "balada", tip: "C, Am, F (mini) y G. Lenta, para afianzar el F.", secuencias: [{ nombre: "estrofa", acordes: "C Am C Am F (mini) G C G" }, { nombre: "coro", acordes: "F (mini) Am F (mini) C G C G" }], estructura: ["estrofa", "coro"] },
  { titulo: "Imagine", artista: "John Lennon", anio: 1971, nivel: 2, bpm: 75, rasgueo: "balada", tip: "Estrofa en C, Cmaj7 y F (mini); el coro cierra con E7.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "C Cmaj7 F (mini) F (mini)" }, { nombre: "pre-coro", acordes: "F (mini) Am Dm F (mini) G G7" }, { nombre: "coro", acordes: "F (mini) G C E7 F (mini) G C C" }], estructura: ["estrofa (simplificada)", "pre-coro", "coro"] },
  // Intermedias: cejillas, séptimas y rasgueos con más trabajo
  { titulo: "Despacito", artista: "Luis Fonsi ft. Daddy Yankee", anio: 2017, nivel: 5, bpm: 89, rasgueo: "pop", tip: "Bm, G, D y A toda la canción: excelente para dominar Bm.", secuencias: [{ nombre: "toda la canción", acordes: "Bm G D A" }] },
  { titulo: "Someone Like You", artista: "Adele", anio: 2011, nivel: 5, bpm: 67, rasgueo: "balada", tip: "A, E, F#m y D en estrofa y coro; pre-coro y puente con Bm.", secuencias: [{ nombre: "estrofa y coro", acordes: "A E F#m D" }, { nombre: "pre-coro", acordes: "E:4 F#m:4 D:8" }, { nombre: "puente", acordes: "Bm E F#m D" }], estructura: ["estrofa y coro", "pre-coro", "estrofa y coro", "puente"] },
  { titulo: "Californication", artista: "Red Hot Chili Peppers", anio: 1999, nivel: 5, bpm: 96, rasgueo: "rock8", tip: "La estrofa es Am y F con cejilla; pre-coro en Dm y Am; coro en C, G, Dm y Am.", secuencias: [{ nombre: "estrofa", acordes: "Am:8 F:8" }, { nombre: "pre-coro", acordes: "Dm:8 Am:8" }, { nombre: "coro", acordes: "C G Dm Am" }], estructura: ["estrofa", "pre-coro", "coro"] },
  { titulo: "More Than Words", artista: "Extreme", anio: 1990, nivel: 4, bpm: 92, rasgueo: "funk2", tip: "Rasgueo percusivo con golpes apagados: ideal después de Funk 2.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "G Cadd9 Am7 C D Dsus4" }, { nombre: "coro", acordes: "G Cadd9 G D/F# Em7 Am7 D G" }], estructura: ["estrofa (simplificada)", "coro"] },
  { titulo: "Hey There Delilah", artista: "Plain White T's", anio: 2006, nivel: 5, bpm: 104, rasgueo: "pop", tip: "D y F#m se alternan en la estrofa; D y Bm en el coro.", secuencias: [{ nombre: "estrofa", acordes: "D F#m D F#m Bm G A Bm" }, { nombre: "coro", acordes: "D Bm D Bm G A D A" }], estructura: ["estrofa", "coro"] },
  // Country clásico y moderno
  { titulo: "Folsom Prison Blues", artista: "Johnny Cash", anio: 1955, nivel: 2, bpm: 104, rasgueo: "boomchicka", tip: "El ritmo de tren: bajo y golpe. E, A y B7.", secuencias: [{ nombre: "estrofa", acordes: "E:8 A:4 E:4 B7:4 E:4" }] },
  { titulo: "Ring of Fire", artista: "Johnny Cash", anio: 1963, nivel: 1, bpm: 105, rasgueo: "boomchicka", tip: "G, C y D con bajo alternado y rasgueo de mariachi-country.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "G C G G D G" }, { nombre: "coro", acordes: "D C G D C G G" }], estructura: ["estrofa (simplificada)", "coro"] },
  { titulo: "Jambalaya (On the Bayou)", artista: "Hank Williams", anio: 1952, nivel: 2, bpm: 100, rasgueo: "country", tip: "Solo dos acordes: C y G7. Perfecta para soltar el bajo y rasgueo.", secuencias: [{ nombre: "toda la canción", acordes: "C:8 G7:8 G7:8 C:8" }] },
  { titulo: "Jolene", artista: "Dolly Parton", anio: 1973, nivel: 2, bpm: 110, rasgueo: "pop", tip: "Am, C, G y Em. En la grabación es un arpegio rápido; aquí, rasgueado.", secuencias: [{ nombre: "estrofa", acordes: "Am C G Am G Em Am Am" }] },
  { titulo: "Achy Breaky Heart", artista: "Billy Ray Cyrus", anio: 1992, nivel: 2, bpm: 120, rasgueo: "country", tip: "A y E toda la canción.", secuencias: [{ nombre: "estrofa", acordes: "A:8 E:8 E:8 A:8" }] },
  { titulo: "Wagon Wheel", artista: "Old Crow Medicine Show", anio: 2004, nivel: 1, bpm: 76, rasgueo: "country", tip: "G, D, Em y C: la de fogata del country moderno.", secuencias: [{ nombre: "toda la canción", acordes: "G D Em C G D C C" }] },
  { titulo: "Tennessee Whiskey", artista: "Chris Stapleton", anio: 2015, nivel: 5, bpm: 48, rasgueo: "balada", tip: "Solo A y Bm, muy lento y con sentimiento: buena para afianzar Bm.", secuencias: [{ nombre: "toda la canción", acordes: "A:6 Bm:6" }] },
  { titulo: "Uptown Funk", artista: "Mark Ronson ft. Bruno Mars", anio: 2014, nivel: 2, bpm: 115, rasgueo: "funk2", tip: "Dos acordes con golpes cortos y apagados.", secuencias: [{ nombre: "riff (simplificado)", acordes: "Dm7 G7" }] },
  // Tercera tanda: country y americana, pop y rock de los 80 (guitarras con chorus) y rock en español.
  // Progresiones revisadas contra hojas de acordes públicas; las marcadas "simplificada" cambian algún acorde por uno más fácil.
  { titulo: "Jersey Giant", artista: "Tyler Childers", anio: 2017, nivel: 1, bpm: 80, rasgueo: "country", cat: "country", tip: "G, D, Am y C toda la canción; el puente pasa por A.", secuencias: [{ nombre: "estrofa", acordes: "G D Am C" }, { nombre: "puente", acordes: "A C A D" }] },
  { titulo: "Shake the Frost", artista: "Tyler Childers", anio: 2017, nivel: 2, bpm: 82, capo: 2, rasgueo: "balada", cat: "country", tip: "Capo en el traste 2, con formas de Am, C, G y F (mini). La original usa bajos que caminan entre acordes.", secuencias: [{ nombre: "estrofa", acordes: "Am:4 C:4 G:4 F (mini):2 C:2" }, { nombre: "coro", acordes: "F (mini) G C G Am C G C" }], estructura: ["estrofa", "coro"] },
  { titulo: "Feathered Indians", artista: "Tyler Childers", anio: 2017, nivel: 2, bpm: 120, rasgueo: "country", cat: "country", tip: "D, A y G en la estrofa; el coro mete Bm (usa la versión parcial si aún no tienes la cejilla).", secuencias: [{ nombre: "estrofa", acordes: "D A G G" }, { nombre: "coro", acordes: "G Bm A G" }], estructura: ["estrofa", "coro"] },
  { titulo: "Broken Window Serenade", artista: "Whiskey Myers", anio: 2011, nivel: 1, bpm: 70, rasgueo: "balada", cat: "country", tip: "Solo Cadd9 y Em: los dedos 3 y 4 se quedan fijos en la 1ª y 2ª cuerda.", secuencias: [{ nombre: "toda la canción", acordes: "Cadd9:4 Em:4" }] },
  { titulo: "Stone", artista: "Whiskey Myers", anio: 2016, nivel: 2, bpm: 72, rasgueo: "balada", cat: "country", tip: "Am, F y C en la estrofa; el coro suma G. Usa F (mini).", secuencias: [{ nombre: "estrofa", acordes: "Am F (mini) C C" }, { nombre: "coro", acordes: "F (mini) C G Am" }], estructura: ["estrofa", "coro"] },
  { titulo: "Something in the Orange", artista: "Zach Bryan", anio: 2022, nivel: 1, bpm: 64, rasgueo: "balada", cat: "country", tip: "Em, G, D/F# y Cadd9. En la grabación el D lleva bajo en F# (6ª cuerda, traste 2).", secuencias: [{ nombre: "estrofa", acordes: "Em G D/F# Em" }, { nombre: "coro", acordes: "Cadd9 G D/F# Em" }], estructura: ["estrofa", "coro"] },
  { titulo: "Cover Me Up", artista: "Jason Isbell", anio: 2013, nivel: 5, bpm: 70, rasgueo: "balada", cat: "country", tip: "E y A con C#m y F#m (cejilla) en las frases que suben.", secuencias: [{ nombre: "estrofa", acordes: "E A E E C#m A E E" }, { nombre: "coro", acordes: "E A E E F#m A C#m E" }], estructura: ["estrofa", "coro"] },
  { titulo: "Boot Scootin' Boogie", artista: "Brooks & Dunn", anio: 1992, nivel: 2, bpm: 140, rasgueo: "shuffle", cat: "country", tip: "Shuffle de honky-tonk en E con A y B; el G es un paso rápido de regreso a E.", secuencias: [{ nombre: "estrofa (aprox.)", acordes: "E:8 A:4 E:4 B:2 A:2 G:2 E:2" }] },
  { titulo: "Neon Moon", artista: "Brooks & Dunn", anio: 1992, nivel: 2, bpm: 100, rasgueo: "country", cat: "country", tip: "A, D y E7: balada de honky-tonk para soltar el rasgueo.", secuencias: [{ nombre: "estrofa", acordes: "A D A D A E7 A A" }, { nombre: "coro", acordes: "D E D E D E A A" }], estructura: ["estrofa", "coro"] },
  { titulo: "Friends in Low Places", artista: "Garth Brooks", anio: 1990, nivel: 5, bpm: 80, rasgueo: "country", cat: "country", tip: "Estrofa y coro simplificado en A, Bm y E.", secuencias: [{ nombre: "estrofa", acordes: "A:8 Bm:8 E:8 A:8" }, { nombre: "coro (simplificado)", acordes: "A:8 Bm:4 E:4 A:4 A7:4 Bm:4 E:4" }], estructura: ["estrofa", "coro (simplificado)"] },
  { titulo: "Chattahoochee", artista: "Alan Jackson", anio: 1993, nivel: 2, bpm: 112, rasgueo: "boomchicka", cat: "country", tip: "C y G con bajo y rasgueo; el pre-coro pasa por F (mini) y D.", secuencias: [{ nombre: "pre-coro", acordes: "F (mini) C G C F (mini) D G G" }, { nombre: "coro", acordes: "C G C G C:8" }], estructura: ["pre-coro", "coro"] },
  { titulo: "Amarillo by Morning", artista: "George Strait", anio: 1982, nivel: 5, bpm: 90, rasgueo: "country", cat: "country", tip: "Vals en 3/4: cuenta 1-2-3 por acorde. Lleva F#m y Bm con cejilla.", secuencias: [{ nombre: "estrofa", acordes: "D:3 F#m:3 G:3 D:3 F#m:3 G:3 A7:6" }, { nombre: "coro", acordes: "G:3 A7:3 D:3 Bm:3 G:3 A7:3 D:6" }], estructura: ["estrofa", "coro"] },
  { titulo: "Sex on Fire", artista: "Kings of Leon", anio: 2008, nivel: 5, bpm: 153, rasgueo: "rock8", cat: "alt", tip: "E y C#m (cejilla) en corcheas; el coro agrega A.", secuencias: [{ nombre: "estrofa", acordes: "E:8 C#m:8" }, { nombre: "coro", acordes: "E C#m A A" }], estructura: ["estrofa", "coro"] },
  { titulo: "Use Somebody", artista: "Kings of Leon", anio: 2008, nivel: 3, bpm: 137, rasgueo: "rock8", cat: "alt", tip: "Power chords C5, E5, F5 y A5 en corcheas parejas.", secuencias: [{ nombre: "toda la canción", acordes: "C5 E5 F5 A5" }] },
  { titulo: "Time After Time", artista: "Cyndi Lauper", anio: 1984, nivel: 2, bpm: 130, rasgueo: "balada", cat: "rock80", tip: "Usa F (mini). En la grabación la guitarra arpegia con chorus; tócala suave.", secuencias: [{ nombre: "intro", acordes: "F (mini) G Em F (mini)" }, { nombre: "coro", acordes: "G Am F (mini) G C:8" }], estructura: ["intro", "coro"] },
  { titulo: "Just Like Heaven", artista: "The Cure", anio: 1987, nivel: 5, bpm: 150, rasgueo: "pop", cat: "rock80", tip: "A, E, Bm y D; el riff con chorus va encima de estos acordes.", secuencias: [{ nombre: "estrofa", acordes: "A E Bm D" }, { nombre: "coro", acordes: "F#m G F#m G D E" }], estructura: ["estrofa", "coro"] },
  { titulo: "Boys Don't Cry", artista: "The Cure", anio: 1979, nivel: 5, bpm: 160, rasgueo: "rock8", cat: "rock80", tip: "A, Bm, C#m y D subiendo por el mástil, y de regreso.", secuencias: [{ nombre: "estrofa", acordes: "A Bm C#m D" }, { nombre: "coro", acordes: "D C#m Bm A" }], estructura: ["estrofa", "coro"] },
  { titulo: "Friday I'm in Love", artista: "The Cure", anio: 1992, nivel: 5, bpm: 136, capo: -1, rasgueo: "pop", cat: "rock80", tip: "La grabación está medio tono abajo; en afinación estándar suena medio tono más agudo.", secuencias: [{ nombre: "estrofa", acordes: "D G D A Bm G D A" }, { nombre: "coro", acordes: "G A Bm G D A" }], estructura: ["estrofa", "coro"] },
  { titulo: "Down Under", artista: "Men at Work", anio: 1981, nivel: 5, bpm: 108, rasgueo: "ska", cat: "rock80", tip: "Bm, A y G con el golpe a contratiempo.", secuencias: [{ nombre: "estrofa", acordes: "Bm A Bm G A" }, { nombre: "coro", acordes: "D A Bm G A" }], estructura: ["estrofa", "coro"] },
  { titulo: "Don't Dream It's Over", artista: "Crowded House", anio: 1986, nivel: 5, bpm: 82, capo: 1, rasgueo: "balada", cat: "rock80", tip: "Capo en el traste 1. Simplificada: D en lugar de D9.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "D Bm G F#" }, { nombre: "coro", acordes: "G A D Bm" }], estructura: ["estrofa (simplificada)", "coro"] },
  { titulo: "There Is a Light That Never Goes Out", artista: "The Smiths", anio: 1986, nivel: 2, bpm: 135, rasgueo: "pop", cat: "rock80", tip: "Am, F, C y G con F (mini). El original lleva Am/G (bajo en G).", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "Am F (mini) C G" }, { nombre: "coro", acordes: "C Am F (mini) G" }] },
  { titulo: "Never Tear Us Apart", artista: "INXS", anio: 1987, nivel: 2, bpm: 98, rasgueo: "balada", cat: "rock80", tip: "Lenta, en 6/8: Am, F (mini), Dm y Em.", secuencias: [{ nombre: "estrofa", acordes: "Am F (mini) Dm F (mini)" }, { nombre: "coro", acordes: "C F (mini) C F (mini) G" }] },
  { titulo: "Don't You (Forget About Me)", artista: "Simple Minds", anio: 1985, nivel: 2, bpm: 112, rasgueo: "rock8", cat: "rock80", tip: "E, D y A toda la canción.", secuencias: [{ nombre: "toda la canción", acordes: "E D A D" }] },
  { titulo: "Sunday Bloody Sunday", artista: "U2", anio: 1983, nivel: 5, bpm: 102, rasgueo: "rock8", cat: "rock80", tip: "Bm, D y G en la estrofa; el coro abre en G, D, A y Bm.", secuencias: [{ nombre: "estrofa", acordes: "Bm D G G" }, { nombre: "coro", acordes: "G D A Bm" }], estructura: ["estrofa", "coro"] },
  { titulo: "Lucha de gigantes", artista: "Nacha Pop", anio: 1987, nivel: 5, bpm: 125, rasgueo: "pop", cat: "espanol", tip: "G, A, D y Em; la parte central agrega Bm y F#m.", secuencias: [{ nombre: "estrofa", acordes: "G A D Em" }, { nombre: "parte central", acordes: "Bm F#m G F#m Em" }] },
  { titulo: "De música ligera", artista: "Soda Stereo", anio: 1990, nivel: 5, bpm: 130, rasgueo: "rock8", cat: "espanol", tip: "Bm, G, D y A toda la canción: guitarra con chorus al estilo Cerati.", secuencias: [{ nombre: "toda la canción", acordes: "Bm G D A" }] },
  { titulo: "Persiana americana", artista: "Soda Stereo", anio: 1986, nivel: 5, bpm: 120, rasgueo: "rock8", cat: "espanol", tip: "Estrofa con D, G, C y Bm; el coro vuelve a G, D, Em y C.", secuencias: [{ nombre: "estrofa", acordes: "D G D G C Bm" }, { nombre: "coro", acordes: "G D Em C" }], estructura: ["estrofa", "coro"] },
  { titulo: "Lamento boliviano", artista: "Enanitos Verdes", anio: 1994, nivel: 5, bpm: 95, rasgueo: "pop", cat: "espanol", tip: "Em, Bm, Am y B7.", secuencias: [{ nombre: "estrofa", acordes: "Em Bm Am Em" }, { nombre: "coro", acordes: "Em Bm Am Am Em B7" }] },
  { titulo: "Devuélveme a mi chica", artista: "Hombres G", anio: 1985, nivel: 5, bpm: 150, rasgueo: "rock8", cat: "espanol", tip: "Estrofa en Am y Dm; el coro sube con Bb y F con cejilla.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "Am Dm Am Dm" }, { nombre: "coro", acordes: "Bb F Bb F Bb F G A" }] },
  { titulo: "Tren al sur", artista: "Los Prisioneros", anio: 1990, nivel: 2, bpm: 125, rasgueo: "rock8", cat: "espanol", tip: "Am y F casi toda la canción; usa F (mini).", secuencias: [{ nombre: "estrofa", acordes: "Am F (mini)" }, { nombre: "segunda parte", acordes: "G C Am Em F (mini) G" }] },
  { titulo: "Entre dos tierras", artista: "Héroes del Silencio", anio: 1990, nivel: 5, bpm: 120, rasgueo: "rock8", cat: "espanol", tip: "Bm, F#m, Em y G; el estribillo cambia a D.", secuencias: [{ nombre: "estrofa", acordes: "Bm F#m Em G" }, { nombre: "estribillo", acordes: "Bm D G Bm" }] },
  { titulo: "La célula que explota", artista: "Caifanes", anio: 1990, nivel: 5, bpm: 90, rasgueo: "pop", cat: "espanol", tip: "F#m, G, A y Bm en la estrofa; el coro explota en D, A, Bm y G.", secuencias: [{ nombre: "estrofa", acordes: "F#m G F#m G A Bm A Bm" }, { nombre: "coro", acordes: "D A Bm G D A G A" }], estructura: ["estrofa", "coro"] },
  // Cuarta tanda
  { titulo: "Lady May", artista: "Tyler Childers", anio: 2017, nivel: 2, bpm: 72, rasgueo: "balada", cat: "country", tip: "Simplificada: C, F (mini), G y Am.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "C F (mini) C F (mini) C Am C C" }, { nombre: "coro", acordes: "F (mini) C G Am F (mini) C G C" }], estructura: ["estrofa (simplificada)", "coro"] },
  { titulo: "Nose on the Grindstone", artista: "Tyler Childers", anio: 2017, nivel: 2, bpm: 76, rasgueo: "balada", cat: "country", tip: "Dm, F, C y G; usa F (mini).", secuencias: [{ nombre: "estrofa", acordes: "Dm F (mini) C G" }, { nombre: "coro", acordes: "F (mini) C G Dm" }] },
  { titulo: "Follow You to Virgie", artista: "Tyler Childers", anio: 2019, nivel: 1, bpm: 92, rasgueo: "country", tip: "G y C casi toda la canción; D y D7 cierran el coro.", secuencias: [{ nombre: "estrofa", acordes: "G C G C" }, { nombre: "coro", acordes: "G C G C G C D D7" }] },
  { titulo: "Heading South", artista: "Zach Bryan", anio: 2019, nivel: 2, bpm: 84, rasgueo: "pop", cat: "country", tip: "Am, F (mini), C y G toda la canción, con mucha fuerza en el rasgueo.", secuencias: [{ nombre: "toda la canción", acordes: "Am F (mini) C G" }] },
  { titulo: "My Maria", artista: "Brooks & Dunn", anio: 1996, nivel: 1, bpm: 124, rasgueo: "rock8", cat: "country", tip: "D, A y G en la estrofa; el coro sube con Bm, G, D y A.", secuencias: [{ nombre: "estrofa", acordes: "D A G G" }, { nombre: "coro", acordes: "Bm G D A" }], estructura: ["estrofa", "coro"] },
  { titulo: "The Dance", artista: "Garth Brooks", anio: 1990, nivel: 5, bpm: 66, rasgueo: "balada", cat: "country", tip: "G, C, D y Em en la estrofa; el coro mete Bm. Simplificada: Bm en lugar de Bm7.", secuencias: [{ nombre: "estrofa", acordes: "G C G C C D G D" }, { nombre: "coro (simplificado)", acordes: "C D Bm C D G" }], estructura: ["estrofa", "coro (simplificado)"] },
  { titulo: "Remember When", artista: "Alan Jackson", anio: 2003, nivel: 1, bpm: 70, rasgueo: "balada", cat: "country", tip: "G, Em7, Cadd9 y D: formas que comparten dedos.", secuencias: [{ nombre: "estrofa", acordes: "G Em7 Cadd9 D" }, { nombre: "coro", acordes: "Cadd9 G Cadd9 D Em7 D Cadd9 D" }], estructura: ["estrofa", "coro"] },
  { titulo: "Fast Car", artista: "Luke Combs", anio: 2023, nivel: 1, bpm: 104, capo: 2, rasgueo: "pop", cat: "country", tip: "Capo en el traste 2 (versión de Tracy Chapman). El riff original es un arpegio sobre C, G, Em y D.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "C G Em D" }, { nombre: "coro", acordes: "D C G Em D C Em D" }], estructura: ["estrofa (simplificada)", "coro"] },
  { titulo: "Starting Over", artista: "Chris Stapleton", anio: 2020, nivel: 1, bpm: 92, rasgueo: "country", tip: "G, C y D en la estrofa; el coro pasa por Em.", secuencias: [{ nombre: "estrofa", acordes: "G C D C" }, { nombre: "coro", acordes: "Em D G C D G D G" }], estructura: ["estrofa", "coro"] },
  { titulo: "Ballad of a Southern Man", artista: "Whiskey Myers", anio: 2008, nivel: 1, bpm: 80, rasgueo: "balada", cat: "country", tip: "G, D, C y Em: acordes abiertos con aire sureño.", secuencias: [{ nombre: "estrofa", acordes: "G D C G Em D C G" }] },
  { titulo: "Under the Milky Way", artista: "The Church", anio: 1988, nivel: 2, bpm: 80, rasgueo: "balada", cat: "rock80", tip: "Simplificada: Am, F (mini) y G en lugar de Am7sus4 y Fmaj7. Guitarra de 12 cuerdas con chorus en la grabación.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "Am Am F (mini) G" }, { nombre: "coro", acordes: "G F (mini) G F (mini)" }], estructura: ["estrofa (simplificada)", "coro"] },
  { titulo: "Everybody Wants to Rule the World", artista: "Tears for Fears", anio: 1985, nivel: 5, bpm: 112, rasgueo: "pop", cat: "rock80", tip: "Simplificada: D y G en lugar de Dmaj7 y G/D. El coro sube con Em, F#m, G y A.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "D G D G" }, { nombre: "coro", acordes: "Em F#m G A" }], estructura: ["estrofa (simplificada)", "coro"] },
  { titulo: "I Still Haven't Found What I'm Looking For", artista: "U2", anio: 1987, nivel: 1, bpm: 101, capo: 2, rasgueo: "pop", cat: "rock80", tip: "Capo en el traste 2. G y Cadd9 en la estrofa; D, Cadd9 y G en el coro.", secuencias: [{ nombre: "estrofa", acordes: "G:8 Cadd9:4 G:4" }, { nombre: "coro", acordes: "D Cadd9 G G" }], estructura: ["estrofa", "coro"] },
  { titulo: "Where the Streets Have No Name", artista: "U2", anio: 1987, nivel: 5, bpm: 126, rasgueo: "rapido", cat: "rock80", tip: "D, G, Bm y A; la guitarra de The Edge es un arpegio con eco.", secuencias: [{ nombre: "intro", acordes: "D G D G Bm A" }, { nombre: "coro", acordes: "D D G G Bm A D D" }] },
  { titulo: "Pictures of You", artista: "The Cure", anio: 1989, nivel: 5, bpm: 128, rasgueo: "pop", cat: "rock80", tip: "D, A, Bm y G en la estrofa; el puente invierte a Bm, G, D y A.", secuencias: [{ nombre: "estrofa", acordes: "D A Bm G A D" }, { nombre: "puente", acordes: "Bm G D A" }], estructura: ["estrofa", "puente"] },
  { titulo: "Jessie's Girl", artista: "Rick Springfield", anio: 1981, nivel: 5, bpm: 132, rasgueo: "rock8", cat: "rock80", tip: "A y D en la estrofa; el coro alterna E y D y cierra con Bm.", secuencias: [{ nombre: "estrofa", acordes: "A D A D" }, { nombre: "coro (simplificado)", acordes: "E D E D E D Bm A" }], estructura: ["estrofa", "coro (simplificado)"] },
  { titulo: "Africa", artista: "Toto", anio: 1982, nivel: 5, bpm: 93, rasgueo: "pop", cat: "rock80", tip: "Estrofa en B, E, G#m y F#; coro himno en F#m, D, A y E.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "B E G#m F# E G#m C#m G#m" }, { nombre: "coro", acordes: "F#m D A E" }], estructura: ["estrofa (simplificada)", "coro"] },
  { titulo: "Cuando pase el temblor", artista: "Soda Stereo", anio: 1985, nivel: 2, bpm: 110, rasgueo: "reggae", cat: "espanol", tip: "Am, G, F (mini) y Em con aire reggae-andino; el coro abre en C y G.", secuencias: [{ nombre: "intro y estrofa", acordes: "Am G F (mini) Em" }, { nombre: "coro", acordes: "C G C G Bm Em C D" }], estructura: ["intro y estrofa", "coro"] },
  { titulo: "En la ciudad de la furia", artista: "Soda Stereo", anio: 1988, nivel: 5, bpm: 96, rasgueo: "rock8", cat: "espanol", tip: "Bm, Em y E; el coro usa F# (en la grabación, F#7).", secuencias: [{ nombre: "estrofa", acordes: "Bm Em E E" }, { nombre: "coro (simplificado)", acordes: "Bm Em F# F# G A Bm Bm" }] },
  { titulo: "Venezia", artista: "Hombres G", anio: 1985, nivel: 1, bpm: 150, rasgueo: "rock8", cat: "espanol", tip: "Em, G y D; el estribillo pasa por Am y C.", secuencias: [{ nombre: "estrofa", acordes: "Em G D Em" }, { nombre: "estribillo", acordes: "G D Am C" }] },
  { titulo: "En algún lugar", artista: "Duncan Dhu", anio: 1987, nivel: 2, bpm: 140, rasgueo: "pop", cat: "espanol", tip: "G, Em, C y D; el coro agrega F (mini) y Dsus4.", secuencias: [{ nombre: "estrofa", acordes: "G Em C D" }, { nombre: "coro", acordes: "C D C D G Em C F (mini) Dsus4 D" }] },
  { titulo: "Déjame", artista: "Los Secretos", anio: 1981, nivel: 5, bpm: 150, rasgueo: "rock8", cat: "espanol", tip: "Dm, Am, Bb, F y C; el coro cambia a D, F#m, G y A (en la grabación, F#m7).", secuencias: [{ nombre: "estrofa", acordes: "Dm Am Bb F C" }, { nombre: "coro (simplificado)", acordes: "D F#m G A" }] },
  { titulo: "La chispa adecuada", artista: "Héroes del Silencio", anio: 1993, nivel: 5, bpm: 76, rasgueo: "balada", cat: "espanol", tip: "En Dm, con Gm y Bb (cejilla) y A7.", secuencias: [{ nombre: "estrofa", acordes: "Dm Gm Dm Gm F A7 Dm C Bb A7" }, { nombre: "estribillo", acordes: "Dm Am Dm Am Bb Dm Gm Dm" }] },
  // Quinta tanda: rock suave de los 70 (Eagles, America, Fleetwood Mac), clásicos de radio y pop-rock de los 90
  { titulo: "Take It Easy", artista: "Eagles", anio: 1972, nivel: 1, bpm: 138, rasgueo: "country", cat: "rock70", tip: "G, C y D con rasgueo de country-rock; el coro pasa por Em, Am y D.", secuencias: [{ nombre: "estrofa", acordes: "G G D C G D C G" }, { nombre: "coro", acordes: "Em C G G Am C Em D" }] },
  { titulo: "Peaceful Easy Feeling", artista: "Eagles", anio: 1972, nivel: 2, bpm: 88, rasgueo: "country", cat: "rock70", tip: "D y G con A7; el coro agrega Em.", secuencias: [{ nombre: "estrofa", acordes: "D G D G D G A7 A7" }, { nombre: "coro", acordes: "G D G Em A7 D D D" }] },
  { titulo: "Lyin' Eyes", artista: "Eagles", anio: 1975, nivel: 2, bpm: 120, rasgueo: "country", cat: "rock70", tip: "G, Gmaj7, C, Am y D. Coro simplificado sin el Bm y el A del original.", secuencias: [{ nombre: "estrofa", acordes: "G Gmaj7 C Am D G Gmaj7 C Am C G G" }, { nombre: "coro (simplificado)", acordes: "G C G Em Am D G G7 C C Am D G G" }] },
  { titulo: "Tequila Sunrise", artista: "Eagles", anio: 1973, nivel: 2, bpm: 90, rasgueo: "country", cat: "rock70", tip: "G, D, Am y D7; la segunda parte baja a Em y C.", secuencias: [{ nombre: "estrofa", acordes: "G G D Am D7" }, { nombre: "segunda parte", acordes: "Em C Em Am D7" }] },
  { titulo: "Already Gone", artista: "Eagles", anio: 1974, nivel: 1, bpm: 120, rasgueo: "rock8", cat: "rock70", tip: "G, D y C con energía de rock.", secuencias: [{ nombre: "estrofa", acordes: "G D C C G D C C" }, { nombre: "coro", acordes: "G D C G D C" }] },
  { titulo: "A Horse with No Name", artista: "America", anio: 1971, nivel: 1, bpm: 122, rasgueo: "pop", cat: "rock70", tip: "Simplificada a Em y D. La original alterna Em con un D con notas agregadas (D6/9) y bajo en F#.", secuencias: [{ nombre: "toda la canción (simplificada)", acordes: "Em:4 D:4" }] },
  { titulo: "Ventura Highway", artista: "America", anio: 1972, nivel: 5, bpm: 124, rasgueo: "pop", cat: "rock70", tip: "Dmaj7 y Gmaj7 en la estrofa; el coro pasa por F#m7 (cejilla) y Em7.", secuencias: [{ nombre: "estrofa", acordes: "Dmaj7 Gmaj7" }, { nombre: "coro", acordes: "Dmaj7 Gmaj7 Dmaj7 F#m7 Em7 F#m7 Em7 F#m7 Gmaj7" }] },
  { titulo: "Sister Golden Hair", artista: "America", anio: 1975, nivel: 5, bpm: 128, rasgueo: "pop", cat: "rock70", tip: "E, G#m y A con cejillas en F#m, C#m y B.", secuencias: [{ nombre: "estrofa", acordes: "E G#m A E G#m A F#m C#m B A" }, { nombre: "coro", acordes: "A E B E C#m A E E" }], estructura: ["estrofa", "coro"] },
  { titulo: "Tin Man", artista: "America", anio: 1974, nivel: 2, bpm: 96, rasgueo: "balada", cat: "rock70", tip: "Gmaj7 y Cmaj7, con Am7. Simplificada: D en lugar de C/D y Am7 en lugar de Am9.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "Gmaj7 Cmaj7 Gmaj7 Cmaj7 Am7 Gmaj7 Am7 Gmaj7" }, { nombre: "coro (simplificado)", acordes: "D D Gmaj7 Cmaj7" }] },
  { titulo: "Dreams", artista: "Fleetwood Mac", anio: 1977, nivel: 2, bpm: 120, rasgueo: "pop", cat: "rock70", tip: "Solo F (mini) y G en la estrofa; el coro alterna G y Am.", secuencias: [{ nombre: "estrofa", acordes: "F (mini) G" }, { nombre: "coro", acordes: "G Am G Am" }] },
  { titulo: "Landslide", artista: "Fleetwood Mac", anio: 1975, nivel: 1, bpm: 80, capo: 3, rasgueo: "balada", cat: "rock70", tip: "Capo en el traste 3. En la grabación es arpegio con G/B y D/F#.", secuencias: [{ nombre: "estrofa (original)", acordes: "C G/B Am G/B" }, { nombre: "estrofa (simplificada)", acordes: "C G Am G" }, { nombre: "coro", acordes: "G D/F# Em C G Am D D" }], estructura: ["estrofa (original)", "coro"] },
  { titulo: "Go Your Own Way", artista: "Fleetwood Mac", anio: 1977, nivel: 5, bpm: 135, rasgueo: "rock8", cat: "rock70", tip: "F, C y Bb con cejilla; el coro con Dm, Bb y C.", secuencias: [{ nombre: "estrofa", acordes: "F C Bb F" }, { nombre: "coro", acordes: "Dm Bb C C" }], estructura: ["estrofa", "coro"] },
  { titulo: "The Joker", artista: "Steve Miller Band", anio: 1973, nivel: 1, bpm: 108, rasgueo: "pop", cat: "rock70", tip: "G, C y D relajados, casi toda la canción.", secuencias: [{ nombre: "toda la canción", acordes: "G C D C" }] },
  { titulo: "More Than a Feeling", artista: "Boston", anio: 1976, nivel: 1, bpm: 108, rasgueo: "rock8", cat: "rock70", tip: "Arpegio de D, Dsus4 y Cadd9 en la estrofa; coro con G, Cadd9, Em y D.", secuencias: [{ nombre: "estrofa", acordes: "D Dsus4 D Cadd9 G" }, { nombre: "coro", acordes: "G Cadd9 Em D" }], estructura: ["estrofa", "coro"] },
  { titulo: "Simple Man", artista: "Lynyrd Skynyrd", anio: 1973, nivel: 1, bpm: 120, capo: -1, rasgueo: "balada", cat: "rock70", tip: "C, G y Am en arpegio. La grabación está medio tono abajo.", secuencias: [{ nombre: "toda la canción", acordes: "C G Am Am" }] },
  { titulo: "Old Time Rock and Roll", artista: "Bob Seger", anio: 1978, nivel: 1, bpm: 120, rasgueo: "rock8", cat: "rock70", tip: "A, D y E: rock and roll de tres acordes.", secuencias: [{ nombre: "toda la canción", acordes: "A D E A" }] },
  { titulo: "Night Moves", artista: "Bob Seger", anio: 1976, nivel: 2, bpm: 100, capo: 1, rasgueo: "pop", cat: "rock70", tip: "Capo en el traste 1. G, F (mini), C; el coro con D, Em y C.", secuencias: [{ nombre: "estrofa", acordes: "G F (mini) C F (mini)" }, { nombre: "coro", acordes: "D Em D C" }], estructura: ["estrofa", "coro"] },
  { titulo: "Free Fallin'", artista: "Tom Petty", anio: 1989, nivel: 1, bpm: 84, capo: 3, rasgueo: "pop", cat: "rock80", tip: "Capo en el traste 3. D, Dsus4 y A toda la canción.", secuencias: [{ nombre: "toda la canción", acordes: "D Dsus4 D A" }] },
  { titulo: "Learning to Fly", artista: "Tom Petty", anio: 1991, nivel: 2, bpm: 116, rasgueo: "pop", cat: "rock90", tip: "F (mini), C, Am y G toda la canción.", secuencias: [{ nombre: "toda la canción", acordes: "F (mini) C Am G" }] },
  { titulo: "What's Up", artista: "4 Non Blondes", anio: 1992, nivel: 1, bpm: 126, capo: 2, rasgueo: "pop", cat: "rock90", tip: "G, Am y C con capo en el traste 2 (o A, Bm y D sin capo).", secuencias: [{ nombre: "toda la canción", acordes: "G Am C G" }] },
  { titulo: "Save Tonight", artista: "Eagle-Eye Cherry", anio: 1997, nivel: 2, bpm: 120, rasgueo: "rock8", cat: "rock90", tip: "Am, F (mini), C y G toda la canción.", secuencias: [{ nombre: "toda la canción", acordes: "Am F (mini) C G" }] },
  { titulo: "Don't Look Back in Anger", artista: "Oasis", anio: 1995, nivel: 2, bpm: 82, rasgueo: "pop", cat: "rock90", tip: "C, G, Am, E7 y F (mini); el pre-coro usa el clásico paso de F a Fm.", secuencias: [{ nombre: "estrofa", acordes: "C G Am E7 F (mini) G C Am G" }, { nombre: "pre-coro", acordes: "F (mini) Fm C C F (mini) Fm C G" }, { nombre: "coro", acordes: "C G Am E7 F (mini) G C C" }], estructura: ["estrofa", "pre-coro", "coro"] },
  { titulo: "Mr. Jones", artista: "Counting Crows", anio: 1993, nivel: 2, bpm: 140, rasgueo: "pop", cat: "rock90", tip: "Am, F (mini), Dm y G; el coro sube a C.", secuencias: [{ nombre: "estrofa", acordes: "Am F (mini) Dm G" }, { nombre: "coro", acordes: "C F (mini) G G" }], estructura: ["estrofa", "coro"] },
  { titulo: "Hey Jealousy", artista: "Gin Blossoms", anio: 1992, nivel: 5, bpm: 120, rasgueo: "rock8", cat: "rock90", tip: "D, E y F#m (cejilla); la segunda parte alterna A y D.", secuencias: [{ nombre: "estrofa", acordes: "D E F#m E" }, { nombre: "segunda parte", acordes: "A D A D" }], estructura: ["estrofa", "segunda parte"] },
  { titulo: "No Rain", artista: "Blind Melon", anio: 1992, nivel: 1, bpm: 148, rasgueo: "pop", cat: "rock90", tip: "E, D, A y G con aire acústico; el coro alterna E y D.", secuencias: [{ nombre: "estrofa", acordes: "E D A G" }, { nombre: "coro", acordes: "E D E D" }], estructura: ["estrofa", "coro"] },
  // Tanda 5: más 70s, 80s, 90s, country y rock en español (acordes de hojas públicas de e-chords; "simplificada" cuando se cambia un acorde por uno más fácil)
  { titulo: "Desperado", artista: "Eagles", anio: 1973, nivel: 3, bpm: 60, rasgueo: "balada", cat: "rock70", tip: "Balada lenta: el paso de C a Cm es el color de la canción.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "G G7 C Cm G Em A7 D7" }, { nombre: "puente", acordes: "Em Bm C G Am C D D7" }], estructura: ["estrofa (simplificada)", "puente"] },
  { titulo: "Dust in the Wind", artista: "Kansas", anio: 1977, nivel: 3, bpm: 94, rasgueo: "balada", cat: "rock70", tip: "Intro con figuras de C y Asus2/Asus4; estrofa y coro con bajo en D/F#.", secuencias: [{ nombre: "intro", acordes: "C Cmaj7 Cadd9 C Asus2 Asus4 Am Asus2" }, { nombre: "estrofa (simplificada)", acordes: "C G Am G Dm7 Am" }, { nombre: "coro", acordes: "D/F# G Am Am D/F# G Am G" }], estructura: ["intro", "estrofa (simplificada)", "coro"] },
  { titulo: "Free Bird", artista: "Lynyrd Skynyrd", anio: 1973, nivel: 4, bpm: 72, rasgueo: "balada", cat: "clasico", tip: "La parte lenta usa F con cejilla; la base del solo es G, Bb y C.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "G D Em F C D" }, { nombre: "base del solo", acordes: "G Bb C C" }], estructura: ["estrofa (simplificada)", "base del solo"] },
  { titulo: "Margaritaville", artista: "Jimmy Buffett", anio: 1977, nivel: 1, bpm: 126, rasgueo: "country", cat: "folk", tip: "D y A en la estrofa; el coro suma G y un D7.", secuencias: [{ nombre: "estrofa", acordes: "D D D A A A A D" }, { nombre: "coro", acordes: "G A D D7 G A D D7" }], estructura: ["estrofa", "coro"] },
  { titulo: "Sandman", artista: "America", anio: 1971, nivel: 2, bpm: 122, rasgueo: "rock8", cat: "rock70", tip: "Bajada Am, G, F, Em con rasgueo insistente; el F va en versión mini.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "Am G F(mini) Em" }, { nombre: "puente", acordes: "Am D G Am" }], estructura: ["estrofa (simplificada)", "puente"] },
  { titulo: "Wanted Dead or Alive", artista: "Bon Jovi", anio: 1986, nivel: 2, bpm: 75, rasgueo: "balada", cat: "metal", tip: "Acústica de 12 cuerdas en la grabación. D, C y G con mucho aire.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "D D C G C G" }, { nombre: "coro (simplificada)", acordes: "C G F(mini) D" }], estructura: ["estrofa (simplificada)", "coro (simplificada)"] },
  { titulo: "Wind of Change", artista: "Scorpions", anio: 1990, nivel: 2, bpm: 76, rasgueo: "balada", cat: "metal", tip: "C y Dm alternados; el coro sube con G y cierra en Am, F y G.", secuencias: [{ nombre: "estrofa", acordes: "C Dm C Dm Am G" }, { nombre: "coro (simplificada)", acordes: "C G Dm G C G Dm G Am F(mini) G G" }], estructura: ["estrofa", "coro (simplificada)"] },
  { titulo: "Eye of the Tiger", artista: "Survivor", anio: 1982, nivel: 3, bpm: 109, rasgueo: "rapido", cat: "rock80", tip: "Estrofa y coro con power chords y palm mute ochentero.", secuencias: [{ nombre: "estrofa (power chords)", acordes: "C5 Ab5 Bb5 C5" }, { nombre: "coro", acordes: "F5 Eb5 Ab5 C5 Bb5 Ab5" }], estructura: ["estrofa (power chords)", "coro"] },
  { titulo: "Mad World", artista: "Tears for Fears", anio: 1982, nivel: 2, bpm: 92, rasgueo: "pop", cat: "rock80", tip: "Am, C, G y D en la estrofa; el coro repite Am, C y D.", secuencias: [{ nombre: "estrofa", acordes: "Am C G D" }, { nombre: "coro", acordes: "Am C D D" }], estructura: ["estrofa", "coro"] },
  { titulo: "Nothing Else Matters", artista: "Metallica", anio: 1991, nivel: 2, bpm: 69, rasgueo: "balada", cat: "metal", tip: "Arpegio en Em con cuerdas al aire; el coro usa C, Am y D.", secuencias: [{ nombre: "estrofa", acordes: "Em D C Em D C" }, { nombre: "coro", acordes: "C Am D D C Am D Em" }], estructura: ["estrofa", "coro"] },
  { titulo: "Tears in Heaven", artista: "Eric Clapton", anio: 1992, nivel: 4, bpm: 80, rasgueo: "balada", cat: "pop", tip: "Arpegio suave en A, E y F#m; coro en F#m/C#m y puente en C y G.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "A E F#m D A E" }, { nombre: "coro", acordes: "F#m C#m D A E E" }, { nombre: "puente", acordes: "C G Am D G D Em D" }], estructura: ["estrofa (simplificada)", "coro", "puente"] },
  { titulo: "Breakfast at Tiffany's", artista: "Deep Blue Something", anio: 1995, nivel: 1, bpm: 112, rasgueo: "pop", cat: "rock90", tip: "Solo D, G y A. Ideal para rasgueo parejo.", secuencias: [{ nombre: "estrofa", acordes: "D G A A" }, { nombre: "coro", acordes: "D A G G" }], estructura: ["estrofa", "coro"] },
  { titulo: "Torn", artista: "Natalie Imbruglia", anio: 1997, nivel: 5, bpm: 96, rasgueo: "pop", cat: "pop", tip: "En Fa: F y Bb con cejilla. Si cuesta, usa capo y tócala en otra tonalidad.", secuencias: [{ nombre: "estrofa", acordes: "F Am Bb F Am Bb Dm C" }, { nombre: "coro", acordes: "F C Dm Bb" }], estructura: ["estrofa", "coro"] },
  { titulo: "Linger", artista: "The Cranberries", anio: 1993, nivel: 2, bpm: 95, rasgueo: "balada", cat: "rock90", tip: "D, A, C y G en arpegio lento; el puente entra en Am7.", secuencias: [{ nombre: "estrofa y coro", acordes: "D A C G" }, { nombre: "puente", acordes: "Am7 C G D" }], estructura: ["estrofa y coro", "puente"] },
  { titulo: "Kryptonite", artista: "3 Doors Down", anio: 2000, nivel: 3, bpm: 99, rasgueo: "rock8", cat: "rock90", tip: "Arpegio de Bm, G y A en la estrofa; el coro entra fuerte con F#m y E.", secuencias: [{ nombre: "estrofa", acordes: "Bm G A A" }, { nombre: "coro", acordes: "Bm G A F#m Bm G A E" }], estructura: ["estrofa", "coro"] },
  { titulo: "Burn, Burn, Burn", artista: "Zach Bryan", anio: 2022, nivel: 2, bpm: 96, rasgueo: "country", cat: "country", tip: "C, Am y G en la estrofa; el coro arranca en Am.", secuencias: [{ nombre: "estrofa", acordes: "C Am G C" }, { nombre: "coro (simplificada)", acordes: "Am F(mini) C G" }], estructura: ["estrofa", "coro (simplificada)"] },
  { titulo: "Broken Halos", artista: "Chris Stapleton", anio: 2017, nivel: 1, bpm: 76, rasgueo: "country", cat: "country", tip: "G, Cadd9 y Em7: casi no mueves los dedos 3 y 4.", secuencias: [{ nombre: "estrofa", acordes: "G Cadd9 G Em7" }] },
  { titulo: "Harlan Road", artista: "Tyler Childers", anio: 2011, nivel: 2, bpm: 132, rasgueo: "country", cat: "country", tip: "E, C y Dm con aire de bluegrass.", secuencias: [{ nombre: "estrofa", acordes: "E C Dm E" }] },
  { titulo: "Purgatory", artista: "Tyler Childers", anio: 2017, nivel: 1, bpm: 136, rasgueo: "country", cat: "country", tip: "C, G y D con bajo alternado; muy buena para el rasgueo country.", secuencias: [{ nombre: "estrofa", acordes: "C G C G D C G G" }] },
  { titulo: "Bury My Bones", artista: "Whiskey Myers", anio: 2014, nivel: 1, bpm: 76, rasgueo: "balada", cat: "country", tip: "Em, D/F#, G y D: también puedes tocar D simple en lugar de D/F#.", secuencias: [{ nombre: "estrofa (original)", acordes: "Em D/F# G D" }, { nombre: "estrofa (simplificada)", acordes: "Em D G D" }] },
  { titulo: "Early Morning Shakes", artista: "Whiskey Myers", anio: 2014, nivel: 2, bpm: 112, rasgueo: "rock8", cat: "country", tip: "E, G y A con distorsión sureña.", secuencias: [{ nombre: "estrofa", acordes: "E G A E" }] },
  { titulo: "Dogwood", artista: "Whiskey Myers", anio: 2016, nivel: 1, bpm: 78, rasgueo: "balada", cat: "country", tip: "Em, C, G y D todo el tema: perfecta para arpegiar.", secuencias: [{ nombre: "estrofa", acordes: "Em C G D" }] },
  { titulo: "Rayando el sol", artista: "Maná", anio: 1990, nivel: 3, bpm: 108, rasgueo: "pop", cat: "espanol", tip: "G, C y D en la estrofa; el coro pasa por Bm.", secuencias: [{ nombre: "estrofa", acordes: "G C D C" }, { nombre: "coro", acordes: "G D Em C G Bm C D" }], estructura: ["estrofa", "coro"] },
  { titulo: "Oye mi amor", artista: "Maná", anio: 1992, nivel: 3, bpm: 132, rasgueo: "rock8", cat: "espanol", tip: "Estrofa Bm y A; el coro gira en D, A, Bm y G.", secuencias: [{ nombre: "estrofa", acordes: "Bm A Bm Bm" }, { nombre: "coro", acordes: "D A Bm G" }], estructura: ["estrofa", "coro"] },
  { titulo: "Afuera", artista: "Caifanes", anio: 1994, nivel: 4, bpm: 124, rasgueo: "rock8", cat: "espanol", tip: "En Si menor: Bm, Em y E; cierra con G, A y Bm.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "Bm Em E Bm" }, { nombre: "cierre", acordes: "G A Bm Bm" }], estructura: ["estrofa (simplificada)", "cierre"] },
  { titulo: "Flaca", artista: "Andrés Calamaro", anio: 1997, nivel: 2, bpm: 94, rasgueo: "balada", cat: "espanol", tip: "G, B7, Em y C; el B7 es el cambio a cuidar.", secuencias: [{ nombre: "estrofa", acordes: "G B7 Em C G D7 G D7" }] },
  { titulo: "Té para tres", artista: "Soda Stereo", anio: 1990, nivel: 2, bpm: 84, rasgueo: "balada", cat: "espanol", tip: "Arpegio suave entre D y Em7.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "D Em7 D Em7 G A Em7 D" }] },
  { titulo: "Eres", artista: "Café Tacvba", anio: 2003, nivel: 2, bpm: 100, rasgueo: "balada", cat: "espanol", tip: "Am, C y E7; el coro suma F.", secuencias: [{ nombre: "estrofa", acordes: "Am C E E7" }, { nombre: "coro (simplificada)", acordes: "Am C F(mini) E7" }], estructura: ["estrofa", "coro (simplificada)"] },
  // Tanda 6: clásicos de guitarra, hard rock, metal, indie y rock en español
  { titulo: "Enter Sandman", artista: "Metallica", anio: 1991, nivel: 3, bpm: 123, rasgueo: "rapido", cat: "metal", tip: "Riff en Em con palm mute y power chords pesados en el coro.", secuencias: [{ nombre: "riff", acordes: "E5:4 F5:2 E5:2" }, { nombre: "coro", acordes: "F#5 G5 E5 E5" }], estructura: ["riff", "coro"] },
  { titulo: "Highway to Hell", artista: "AC/DC", anio: 1979, nivel: 2, bpm: 116, rasgueo: "rock8", cat: "metal", tip: "El riff de A, D/F# y G con silencios marcados entre golpes.", secuencias: [{ nombre: "estrofa", acordes: "A:4 D/F#:2 G:2 D/F#:2 G:2 D/F#:2 A:4" }, { nombre: "coro", acordes: "A D G D" }], estructura: ["estrofa", "coro"] },
  { titulo: "You Shook Me All Night Long", artista: "AC/DC", anio: 1980, nivel: 2, bpm: 127, rasgueo: "rock8", cat: "metal", tip: "G, C y D con ataque firme y acordes bien abiertos.", secuencias: [{ nombre: "estrofa", acordes: "G C G C D G D G" }, { nombre: "coro", acordes: "G C G D C G D G" }], estructura: ["estrofa", "coro"] },
  { titulo: "Crazy Train", artista: "Ozzy Osbourne", anio: 1980, nivel: 3, bpm: 138, rasgueo: "rapido", cat: "metal", tip: "Power chords en Fa# menor para acompañar el riff; coro en La mayor.", secuencias: [{ nombre: "riff", acordes: "F#5 A5 E5 D5" }, { nombre: "coro", acordes: "A E D E" }], estructura: ["riff", "coro"] },
  { titulo: "The Trooper", artista: "Iron Maiden", anio: 1983, nivel: 3, bpm: 160, rasgueo: "galope", cat: "metal", tip: "Galope en Mi menor con power chords; empieza a 100 BPM.", secuencias: [{ nombre: "riff", acordes: "E5 D5 C5 D5" }, { nombre: "coro", acordes: "E5 C5 D5 E5" }], estructura: ["riff", "coro"] },
  { titulo: "Fear of the Dark", artista: "Iron Maiden", anio: 1992, nivel: 3, bpm: 140, rasgueo: "galope", cat: "metal", tip: "Intro melódica en Re menor; la parte rápida galopa en D5, Bb5 y C5.", secuencias: [{ nombre: "intro", acordes: "Dm Bb C Dm" }, { nombre: "coro", acordes: "D5 Bb5 C5 D5" }], estructura: ["intro", "coro"] },
  { titulo: "Whole Lotta Love", artista: "Led Zeppelin", anio: 1969, nivel: 3, bpm: 89, rasgueo: "rock8", cat: "clasico", tip: "Riff en Mi con power chords D5 y E5; deja sonar con fuerza.", secuencias: [{ nombre: "riff", acordes: "E5 D5 E5 E5" }, { nombre: "coro", acordes: "E5:8 D5:4 E5:4" }], estructura: ["riff", "coro"] },
  { titulo: "Stairway to Heaven", artista: "Led Zeppelin", anio: 1971, nivel: 4, bpm: 82, rasgueo: "balada", cat: "clasico", tip: "Arpegio clásico bajando por La menor; la sección final sube con Am, G y F.", secuencias: [{ nombre: "intro (simplificada)", acordes: "Am E C D Fmaj7 G Am Am" }, { nombre: "final", acordes: "Am G F (mini) G" }], estructura: ["intro (simplificada)", "final"] },
  { titulo: "Walk This Way", artista: "Aerosmith", anio: 1975, nivel: 3, bpm: 109, rasgueo: "funk2", cat: "clasico", tip: "Groove de rock-funk sobre C7 y riff en Mi.", secuencias: [{ nombre: "estrofa", acordes: "C7:4 C7:4" }, { nombre: "coro", acordes: "E5 A5 C5 E5" }], estructura: ["estrofa", "coro"] },
  { titulo: "Dream On", artista: "Aerosmith", anio: 1973, nivel: 5, bpm: 80, rasgueo: "balada", cat: "clasico", tip: "Fm, Eb y Ab con cejilla; el final explota con power chords.", secuencias: [{ nombre: "estrofa", acordes: "Fm Eb Ab Eb" }, { nombre: "final", acordes: "F5 Eb5 Ab5 Bb5 C5 C5" }], estructura: ["estrofa", "final"] },
  { titulo: "Come Together", artista: "The Beatles", anio: 1969, nivel: 2, bpm: 82, rasgueo: "rock8", cat: "clasico", tip: "Dm pesado en la estrofa y bajada de Bm, A y G en el coro.", secuencias: [{ nombre: "estrofa", acordes: "Dm:8 A7:4 G7:4" }, { nombre: "coro", acordes: "Bm A G A" }], estructura: ["estrofa", "coro"] },
  { titulo: "Blackbird", artista: "The Beatles", anio: 1968, nivel: 2, bpm: 94, rasgueo: "balada", cat: "folk", tip: "Original en fingerpicking sobre G, Am, G/B y C.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "G Am G/B G C D Em Eb" }, { nombre: "coro", acordes: "F (mini) Em Dm C Bb C G G" }], estructura: ["estrofa (simplificada)", "coro"] },
  { titulo: "Here Comes the Sun", artista: "The Beatles", anio: 1969, nivel: 2, bpm: 129, capo: 7, rasgueo: "pop", cat: "clasico", tip: "Capo en el traste 7 con formas de D, G y A7.", secuencias: [{ nombre: "estrofa", acordes: "D D G A7" }, { nombre: "coro", acordes: "D G A7 D" }], estructura: ["estrofa", "coro"] },
  { titulo: "Day Tripper", artista: "The Beatles", anio: 1965, nivel: 2, bpm: 138, rasgueo: "rock8", cat: "clasico", tip: "Blues-rock sobre E7 y A7; el coro pasa por F#7 y C#m.", secuencias: [{ nombre: "estrofa", acordes: "E7:8 A7:4 E7:4" }, { nombre: "coro", acordes: "F#7 A G#m C#m B B" }], estructura: ["estrofa", "coro"] },
  { titulo: "Sultans of Swing", artista: "Dire Straits", anio: 1978, nivel: 5, bpm: 148, rasgueo: "rock8", cat: "clasico", tip: "Dm, C, Bb y A7 con ataque ágil y limpio.", secuencias: [{ nombre: "estrofa", acordes: "Dm C Bb A7" }, { nombre: "coro", acordes: "F C Bb Dm Bb C Dm Dm" }], estructura: ["estrofa", "coro"] },
  { titulo: "Comfortably Numb", artista: "Pink Floyd", anio: 1979, nivel: 5, bpm: 63, rasgueo: "balada", cat: "rock70", tip: "Estrofa oscura en Bm; el coro abre luminoso en D, A, C y G.", secuencias: [{ nombre: "estrofa", acordes: "Bm A G Em Bm" }, { nombre: "coro", acordes: "D A D A C G C G" }], estructura: ["estrofa", "coro"] },
  { titulo: "Another Brick in the Wall (Pt. 2)", artista: "Pink Floyd", anio: 1979, nivel: 5, bpm: 104, rasgueo: "funk2", cat: "rock70", tip: "Groove disco-rock en Dm con golpes apagados y coro en F, C y Dm.", secuencias: [{ nombre: "estrofa", acordes: "Dm:8 G:4 Dm:4" }, { nombre: "coro", acordes: "F C Dm Dm" }], estructura: ["estrofa", "coro"] },
  { titulo: "Sunshine of Your Love", artista: "Cream", anio: 1967, nivel: 3, bpm: 114, rasgueo: "rock8", cat: "clasico", tip: "Blues pesado en Re con power chords D5, G5 y A5.", secuencias: [{ nombre: "estrofa", acordes: "D5:8 G5:4 D5:4" }, { nombre: "coro", acordes: "A5 G5 D5 A5" }], estructura: ["estrofa", "coro"] },
  { titulo: "Layla (Unplugged)", artista: "Eric Clapton", anio: 1992, nivel: 5, bpm: 95, rasgueo: "shuffle", cat: "clasico", tip: "Riff acústico en Dm, Bb y C; la estrofa cambia a C#m.", secuencias: [{ nombre: "riff", acordes: "Dm Bb C Dm" }, { nombre: "estrofa", acordes: "C#m G#m C#m C D E A F#m Bm E A" }], estructura: ["riff", "estrofa"] },
  { titulo: "Paint It Black", artista: "The Rolling Stones", anio: 1966, nivel: 2, bpm: 159, rasgueo: "rock8", cat: "clasico", tip: "Em y B7 marcados en la estrofa; el coro sube por G, D y A.", secuencias: [{ nombre: "estrofa", acordes: "Em B7 Em B7" }, { nombre: "coro", acordes: "Em D G D Em D G A B7 B7" }], estructura: ["estrofa", "coro"] },
  { titulo: "Sympathy for the Devil", artista: "The Rolling Stones", anio: 1968, nivel: 2, bpm: 116, rasgueo: "rock8", cat: "clasico", tip: "E, D, A y E con ritmo sincopado constante.", secuencias: [{ nombre: "estrofa", acordes: "E D A E" }, { nombre: "coro", acordes: "B B E E" }], estructura: ["estrofa", "coro"] },
  { titulo: "Come As You Are", artista: "Nirvana", anio: 1991, nivel: 3, bpm: 120, rasgueo: "rock8", cat: "alt", tip: "Riff hipnótico sobre Em y D; la grabación está un tono abajo.", secuencias: [{ nombre: "estrofa", acordes: "Em D Em D" }, { nombre: "coro", acordes: "G Bb G Bb" }], estructura: ["estrofa", "coro"] },
  { titulo: "About a Girl", artista: "Nirvana", anio: 1989, nivel: 3, bpm: 132, rasgueo: "rock8", cat: "alt", tip: "Em y G en la estrofa; power chords C#5, Ab5 y F#5 en el coro.", secuencias: [{ nombre: "estrofa", acordes: "Em G Em G" }, { nombre: "coro", acordes: "C#5 Ab5 F#5 C#5 Ab5 F#5 E A C C" }], estructura: ["estrofa", "coro"] },
  { titulo: "Seven Nation Army", artista: "The White Stripes", anio: 2003, nivel: 3, bpm: 124, rasgueo: "rock8", cat: "alt", tip: "El riff clásico en Mi menor llevado a power chords, con pre-coro en G5 y A5.", secuencias: [{ nombre: "riff", acordes: "E5:4 G5:2 E5:2 D5:2 C5:4 B5:4" }, { nombre: "pre-coro", acordes: "G5:4 A5:4" }, { nombre: "coro", acordes: "E5:4 G5:2 E5:2 D5:2 C5:2 D5:2 C5:2 B5:4" }], estructura: ["riff", "pre-coro", "coro"] },
  { titulo: "Everlong", artista: "Foo Fighters", anio: 1997, nivel: 5, bpm: 158, rasgueo: "rapido", cat: "alt", tip: "Corcheas rápidas y constantes; el original va en Drop D.", secuencias: [{ nombre: "estrofa (simplificada)", acordes: "D Bm7 G Bm7" }, { nombre: "coro", acordes: "B5 G5 D5 A5" }], estructura: ["estrofa (simplificada)", "coro"] },
  { titulo: "Under the Bridge", artista: "Red Hot Chili Peppers", anio: 1991, nivel: 5, bpm: 84, rasgueo: "balada", cat: "alt", tip: "Cejillas limpias en E, B, C#m y G#m.", secuencias: [{ nombre: "estrofa", acordes: "E B C#m G#m A E B C#m A" }, { nombre: "coro", acordes: "F#m E B F#m" }], estructura: ["estrofa", "coro"] },
  { titulo: "Scar Tissue", artista: "Red Hot Chili Peppers", anio: 1999, nivel: 2, bpm: 89, rasgueo: "pop", cat: "alt", tip: "F (mini), C y Dm con rasgueo relajado.", secuencias: [{ nombre: "estrofa", acordes: "F (mini) C Dm Dm" }, { nombre: "coro", acordes: "F (mini) C Dm C" }], estructura: ["estrofa", "coro"] },
  { titulo: "Basket Case", artista: "Green Day", anio: 1994, nivel: 3, bpm: 170, rasgueo: "rapido", cat: "alt", tip: "Corcheas abajo a toda velocidad con power chords; empieza lento.", secuencias: [{ nombre: "estrofa", acordes: "Eb5 Bb5 C5 G5 Ab5 Eb5 Bb5 Bb5" }, { nombre: "coro", acordes: "Ab5 Bb5 Eb5 Eb5" }], estructura: ["estrofa", "coro"] },
  { titulo: "Say It Ain't So", artista: "Weezer", anio: 1994, nivel: 5, bpm: 76, rasgueo: "rock8", cat: "alt", tip: "Alterna arpegio suave en la estrofa y distorsión en el coro.", secuencias: [{ nombre: "estrofa", acordes: "C#m G#m A E" }, { nombre: "coro", acordes: "C#m G#m A E" }] },
  { titulo: "Yellow", artista: "Coldplay", anio: 2000, nivel: 5, bpm: 87, rasgueo: "rock8", cat: "alt", tip: "B, F# y E con mucha energía en las corcheas.", secuencias: [{ nombre: "estrofa", acordes: "B F# E B" }, { nombre: "coro", acordes: "E G#m F# E" }], estructura: ["estrofa", "coro"] },
  { titulo: "Fix You", artista: "Coldplay", anio: 2005, nivel: 2, bpm: 69, capo: 3, rasgueo: "balada", cat: "pop", tip: "Capo en el traste 3. C, Em, Am7 y G suaves al inicio.", secuencias: [{ nombre: "estrofa", acordes: "C Em Am7 G" }, { nombre: "coro", acordes: "F (mini) C G F (mini) C G" }], estructura: ["estrofa", "coro"] },
  { titulo: "Viva la Vida", artista: "Coldplay", anio: 2008, nivel: 2, bpm: 138, capo: 1, rasgueo: "pop", cat: "pop", tip: "Capo en el traste 1. Cuatro acordes abiertos toda la canción.", secuencias: [{ nombre: "toda la canción", acordes: "C D G Em" }] },
  { titulo: "Chasing Cars", artista: "Snow Patrol", anio: 2006, nivel: 1, bpm: 104, rasgueo: "rock8", cat: "alt", tip: "A, E y D toda la canción; perfecta para trabajar la dinámica.", secuencias: [{ nombre: "toda la canción", acordes: "A E D A" }] },
  { titulo: "La flaca", artista: "Jarabe de Palo", anio: 1996, nivel: 5, bpm: 92, rasgueo: "pop", cat: "espanol", tip: "Am, E7 y F en clave de rumba-rock.", secuencias: [{ nombre: "estrofa", acordes: "Am E7 Am E7 F C Dm E7" }, { nombre: "coro", acordes: "Am E7 F E7" }], estructura: ["estrofa", "coro"] },
  { titulo: "Mariposa traicionera", artista: "Maná", anio: 2002, nivel: 2, bpm: 116, rasgueo: "pop", cat: "espanol", tip: "Dm, G, C y Am en la estrofa; usa F (mini) en el coro.", secuencias: [{ nombre: "estrofa", acordes: "Dm G C Am" }, { nombre: "coro", acordes: "F (mini) G C Am Dm G C C" }], estructura: ["estrofa", "coro"] },
  { titulo: "Clavado en un bar", artista: "Maná", anio: 1997, nivel: 5, bpm: 128, rasgueo: "rock8", cat: "espanol", tip: "Bm y F# en la estrofa; coro abierto en Bm, G, D y A.", secuencias: [{ nombre: "estrofa", acordes: "Bm A G F#" }, { nombre: "coro", acordes: "Bm G D A" }], estructura: ["estrofa", "coro"] },
  { titulo: "El duelo", artista: "La Ley", anio: 1995, nivel: 2, bpm: 112, rasgueo: "rock8", cat: "espanol", tip: "Am, F (mini), C y G con aire de rock noventero.", secuencias: [{ nombre: "estrofa", acordes: "Am F (mini) C G" }, { nombre: "coro", acordes: "C G Am F (mini)" }], estructura: ["estrofa", "coro"] },
  { titulo: "No dejes que...", artista: "Caifanes", anio: 1992, nivel: 2, bpm: 124, rasgueo: "rock8", cat: "espanol", tip: "D, G y A con mucha fuerza; el coro mete Bm.", secuencias: [{ nombre: "estrofa", acordes: "D G A D" }, { nombre: "coro", acordes: "G A D Bm" }], estructura: ["estrofa", "coro"] },
  { titulo: "Mil horas", artista: "Los Abuelos de la Nada", anio: 1983, nivel: 2, bpm: 112, rasgueo: "reggae", cat: "espanol", tip: "Golpe reggae en Am, Em, F (mini) y G.", secuencias: [{ nombre: "estrofa", acordes: "Am Em F (mini) G" }, { nombre: "coro", acordes: "C G Am Em F (mini) G C G" }], estructura: ["estrofa", "coro"] },
  { titulo: "Matador", artista: "Los Fabulosos Cadillacs", anio: 1993, nivel: 2, bpm: 112, rasgueo: "ska", cat: "espanol", tip: "Contratiempo ska rápido sobre Am, Dm y E7.", secuencias: [{ nombre: "estrofa", acordes: "Am Dm E7 Am" }, { nombre: "coro", acordes: "Am G F (mini) E7" }], estructura: ["estrofa", "coro"] },
  { titulo: "Bolero falaz", artista: "Aterciopelados", anio: 1995, nivel: 2, bpm: 116, rasgueo: "pop", cat: "espanol", tip: "Am, F (mini), Dm y E7 con sabor latino.", secuencias: [{ nombre: "estrofa", acordes: "Am F (mini) Dm E7" }, { nombre: "coro", acordes: "C G Dm E7" }], estructura: ["estrofa", "coro"] },
  { titulo: "Labios rotos", artista: "Zoé", anio: 2011, nivel: 1, bpm: 112, rasgueo: "pop", cat: "espanol", tip: "G, Em, C y D con rasgueo suave y parejo.", secuencias: [{ nombre: "estrofa", acordes: "G Em C D" }, { nombre: "coro", acordes: "C D G Em" }], estructura: ["estrofa", "coro"] },
  { titulo: "Hurt", artista: "Johnny Cash", anio: 2002, nivel: 2, bpm: 92, rasgueo: "balada", cat: "country", tip: "Versión de Nine Inch Nails: Am, C y D suaves; el coro crece con G y F (mini).", secuencias: [{ nombre: "estrofa", acordes: "Am C D Am" }, { nombre: "coro", acordes: "G Am F (mini) C G Am F (mini) G" }], estructura: ["estrofa", "coro"] },
  { titulo: "Wicked Game", artista: "Chris Isaak", anio: 1989, nivel: 5, bpm: 112, rasgueo: "balada", cat: "rock80", tip: "Solo tres acordes toda la canción: Bm, A y E.", secuencias: [{ nombre: "toda la canción", acordes: "Bm A E E" }] },
  { titulo: "One Horse Town", artista: "Blackberry Smoke", anio: 2012, nivel: 2, bpm: 74, rasgueo: "balada", cat: "country", tip: "Am, F (mini), C y G con aire sureño.", secuencias: [{ nombre: "estrofa", acordes: "Am F (mini) C G" }, { nombre: "coro", acordes: "C G Am F (mini)" }], estructura: ["estrofa", "coro"] },
  { titulo: "Whiskey Lullaby", artista: "Brad Paisley", anio: 2003, nivel: 5, bpm: 68, rasgueo: "balada", cat: "country", tip: "Balada en 6/8 con Bm, G, D y A.", secuencias: [{ nombre: "estrofa", acordes: "Bm G D A" }, { nombre: "coro", acordes: "G D A Bm" }], estructura: ["estrofa", "coro"] },
  { titulo: "Master of Puppets", artista: "Metallica", anio: 1986, nivel: 4, bpm: 212, rasgueo: "rapido", cat: "metal", tip: "Todo con golpes hacia abajo (downpicking) y palm mute preciso. Empieza al 50% de velocidad.", secuencias: [{ nombre: "intro", acordes: "E5:4 D5:1 C#5:1 C5:2" }, { nombre: "coro", acordes: "G5 A5 E5 E5" }], estructura: ["intro", "coro"] },
  { titulo: "Beat It", artista: "Michael Jackson", anio: 1982, nivel: 3, bpm: 138, rasgueo: "rock8", cat: "rock80", tip: "Riff de Steve Lukather en Mi menor y power chords E5, D5 y C5.", secuencias: [{ nombre: "estrofa", acordes: "E5 D5 E5 D5" }, { nombre: "coro", acordes: "E5 D5 C5 D5" }], estructura: ["estrofa", "coro"] },
  { titulo: "Money for Nothing", artista: "Dire Straits", anio: 1985, nivel: 3, bpm: 134, rasgueo: "rock8", cat: "rock80", tip: "Mark Knopfler lo toca con pulgar e índice sin púa para darle ataque seco.", secuencias: [{ nombre: "riff", acordes: "G5:8 C5:4 G5:4" }, { nombre: "puente", acordes: "Bb5 F5 C5 G5" }], estructura: ["riff", "puente"] },
  { titulo: "Johnny B. Goode", artista: "Chuck Berry", anio: 1958, nivel: 4, bpm: 168, rasgueo: "rock8", cat: "clasico", tip: "Blues de 12 compases en Si bemol a ritmo de rock & roll.", secuencias: [{ nombre: "blues 12 compases", acordes: "Bb Bb Bb Bb Eb Eb Bb Bb F Eb Bb Bb" }] },
  { titulo: "Do I Wanna Know?", artista: "Arctic Monkeys", anio: 2013, nivel: 3, bpm: 85, rasgueo: "rock8", cat: "alt", tip: "Groove lento y pesado en Sol menor; el riff lleva la canción completa.", secuencias: [{ nombre: "estrofa", acordes: "Gm Eb Cm Gm" }, { nombre: "coro", acordes: "Eb Cm D7 Gm" }], estructura: ["estrofa", "coro"] },
];
// Categorías y dificultad para ordenar el repertorio
export const CATS = {
  rock80: "Pop y rock de los 80", rock70: "Rock suave de los 70", rock90: "Pop y rock de los 90", espanol: "Rock en español", country: "Country y americana", metal: "Hard rock y metal",
  clasico: "Rock clásico", alt: "Alternativo, grunge e indie", pop: "Pop y baladas", folk: "Folk y fogata", reggae: "Reggae y funk", otras: "Otras",
};
const CAT_OF = {
  metal: ["Every Rose Has Its Thorn", "Here I Go Again", "Patience", "Breaking the Law", "Back in Black", "Livin' on a Prayer", "Seek & Destroy", "Sweet Child O' Mine", "Knockin' on Heaven's Door", "Paranoid", "Iron Man"],
  rock80: ["Summer of '69", "Every Breath You Take", "Don't Stop Believin'", "With or Without You", "I Love Rock 'n' Roll", "Should I Stay or Should I Go", "Rockin' in the Free World"],
  rock70: ["Hotel California"],
  rock90: ["Zombie", "Wonderwall", "Losing My Religion", "Good Riddance (Time of Your Life)", "More Than Words"],
  clasico: ["Sweet Home Alabama", "Smoke on the Water", "You Really Got Me", "Wild Thing", "Louie Louie", "La Bamba", "Twist and Shout", "Let It Be", "Love Me Do", "Brown Eyed Girl", "Bad Moon Rising", "Have You Ever Seen the Rain", "Wonderful Tonight", "Imagine", "Stand by Me", "Wish You Were Here"],
  alt: ["Zombie", "Creep", "Wonderwall", "Boulevard of Broken Dreams", "Good Riddance (Time of Your Life)", "Smells Like Teen Spirit", "Losing My Religion", "Californication", "More Than Words"],
  pop: ["Perfect", "Someone Like You", "Despacito", "Hey There Delilah", "Riptide"],
  folk: ["Blowin' in the Wind", "Leaving on a Jet Plane", "Heart of Gold", "Hallelujah"],
  country: ["Follow You to Virgie", "Starting Over", "Folsom Prison Blues", "Ring of Fire", "Jambalaya (On the Bayou)", "Jolene", "Achy Breaky Heart", "Wagon Wheel", "Tennessee Whiskey", "Take Me Home, Country Roads"],
  reggae: ["No Woman, No Cry", "Get Lucky", "Uptown Funk"],
};
LIBRARY.forEach(L => { if (!L.cat) L.cat = Object.keys(CAT_OF).find(k => CAT_OF[k].includes(L.titulo)) || "otras"; });
// Dificultad a partir del nivel del camino: 1–2 fácil (acordes abiertos), 3–4 intermedia (power chords, arpegios), 5 avanzada (cejilla)
export const difficulty = nivel => (nivel || 1) <= 2 ? "facil" : nivel <= 4 ? "intermedia" : "avanzada";
export const DIFF = { facil: "Fácil", intermedia: "Intermedia", avanzada: "Avanzada" };
export function ensureSongs() {
  let changed = false;
  if (!Array.isArray(data.canciones)) {
    data.canciones = SEED_SONGS.map((s, i) => ({ id: "s" + i, titulo: s.titulo, artista: s.artista, nivel: s.nivel, bpmMeta: s.bpm, tip: s.tip, estado: "pendiente", notas: "" }));
    changed = true;
  }
  // Registro de lo que ya se agregó, para no duplicar ni volver a agregar lo que hayas borrado
  if (!data.agregado) { data.agregado = { canciones: SEED_SONGS.map(s => s.titulo), secuencias: [] }; changed = true; }
  LIBRARY.forEach((L, i) => {
    let song = data.canciones.find(s => s.titulo === L.titulo);
    if (!song && !data.agregado.canciones.includes(L.titulo) && L.nivel) {
      song = { id: "b" + i, titulo: L.titulo, artista: L.artista, nivel: L.nivel, bpmMeta: L.bpm, tip: L.tip, cat: L.cat, estado: "pendiente", notas: "" };
      data.canciones.push(song); changed = true;
    }
    if (!data.agregado.canciones.includes(L.titulo)) { data.agregado.canciones.push(L.titulo); changed = true; }
    if (song) {
      if (L.anio && !song.anio) { song.anio = L.anio; changed = true; }
      if (L.bpm && !song.bpmMeta) { song.bpmMeta = L.bpm; changed = true; }
      if (L.capo != null && song.capo == null) { song.capo = L.capo; changed = true; }
      if (L.rasgueo && song.rasgueo !== L.rasgueo) { song.rasgueo = L.rasgueo; changed = true; }
      if (L.cat && song.cat !== L.cat) { song.cat = L.cat; changed = true; }
      if (L.tip && !song.tip) { song.tip = L.tip; changed = true; }
    }
  });
  if (changed) save();
}
export function songOfDay(l = currentLevel()) {
  const songs = data.canciones || [];
  const practicing = songs.filter(s => s.estado === "practicando");
  const pool = practicing.length ? practicing : songs.filter(s => s.estado !== "dominada" && (s.nivel || 1) <= l.id);
  const list = pool.length ? pool : songs;
  if (!list.length) return null;
  const d = new Date(), k = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
  return list[k % list.length];
}

/* ---- Rutina ---- */
// Lo que más te cuesta según tus datos: el cambio de acordes con más fallos en Secuencias,
// el compás de una tab donde más te atoras y el patrón de rasgueo que aún no sale parejo.
export function weakSpots() {
  const out = [], now = Date.now(), recent = t => t && now - new Date(t).getTime() < 21 * 864e5;
  // Cambios de acordes
  const agg = {};
  for (const q of data.secuencias || []) for (const [k, v] of Object.entries(q.fallos || {})) { const a = agg[k] || (agg[k] = [0, 0]); a[0] += v[0]; a[1] += v[1]; }
  const pairs = Object.entries(agg).filter(([, v]) => v[1] >= 4 && v[0] / v[1] < .8).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]);
  if (pairs.length) {
    const [k, v] = pairs[0], [A, B] = k.split("→");
    out.push({ n: "Tu cambio más difícil", w: 4, weak: true, tip: `${A} → ${B}: ${Math.round(v[0] / v[1] * 100)}% limpios en ${v[1]} intentos dentro de tus secuencias. Practícalo solo con el clic; el tempo sube cuando salga limpio.`, tool: "cambios", pair: [A, B], mode: "guia" });
  }
  // Tabs
  const tb = Object.entries(data.tabsProg || {}).filter(([, p]) => p.dificil && recent(p.dificil.t)).sort((a, b) => b[1].dificil.t - a[1].dificil.t)[0];
  if (tb) {
    const [key, p] = tb, d = p.dificil, [id, pi] = key.split("#"), tab = tabs.find(t => t.id === id), exists = id.startsWith("ej-") || id.startsWith("riff-") || !!tab;
    const pista = pi != null && tab?.pistas ? tab.pistas.find(x => x.i === +pi)?.nombre : null;
    if (exists) out.push({ n: "Compás difícil", w: 4, weak: true, tip: `${d.titulo || "Tu tab"}${pista ? ` (${pista})` : ""}: el compás ${d.a + 1} es donde más ${d.por === "tempo" ? "fallas con tempo" : "te tardas"}. Apréndelo nota por nota y luego vuelve a tocar la sección completa.`, tool: "tabs", tabId: id, tabPista: pi != null ? +pi : null, tabSel: { a: d.a, b: d.b }, tabMode: "aprender" });
  }
  // Rasgueo
  const rp = Object.entries(data.rasgueos?.prog || {}).map(([id, g]) => ({ id, g, last: (g.hist || [])[(g.hist || []).length - 1] }))
    .filter(x => x.last && recent(x.last.t) && x.last.score != null && (x.last.score < 90 || !x.last.limpio)).sort((a, b) => new Date(b.last.t) - new Date(a.last.t))[0];
  if (rp) out.push({ n: "Ritmo pendiente", w: 4, weak: true, tip: `${rp.g.nombre || "Tu patrón"}: la última ronda fue a ${rp.last.bpm} BPM con ${rp.last.score}% de golpes a tiempo. ${rp.g.tip || "Repite a ese tempo hasta que salga parejo."}`, tool: "rasgueo", pattern: rp.id });
  return out.slice(0, 2);
}

export const SRS_DAYS = [3, 7, 14, 30];
export function isDueReview(song, now = Date.now()) {
  if (!song || (song.estado !== "practicando" && song.estado !== "dominada") || !song.ultimoRepaso) return false;
  const days = (now - new Date(song.ultimoRepaso).getTime()) / 864e5;
  const wait = SRS_DAYS[Math.min(song.repasos || 0, SRS_DAYS.length - 1)];
  return days >= wait;
}
export function dueReviews(now = Date.now()) {
  return (data.canciones || [])
    .filter(s => isDueReview(s, now))
    .sort((a, b) => new Date(a.ultimoRepaso).getTime() - new Date(b.ultimoRepaso).getTime());
}
export function markReviewed(songId) {
  const s = (data.canciones || []).find(x => x.id === songId);
  if (!s) return;
  s.ultimoRepaso = new Date().toISOString();
  s.repasos = (s.repasos || 0) + 1;
  save();
}

export function buildRoutine(total = data.ajustes.rutinaMin || 30, l = currentLevel()) {
  const song = songOfDay(l);
  const due = dueReviews();
  const pair = l.pair.join(" ↔ ");
  const blocks = [
    { n: "Calentamiento", w: 3, tip: l.scale
        ? "Pentatónica menor caja 1 en La (traste 5), subiendo y bajando con púa alternada. Empieza a 60 BPM."
        : "Ejercicio cromático 1-2-3-4 en cada cuerda, trastes 1 al 4 y de regreso. Lento, limpio y con púa alternada.", tool: l.scale ? null : "metro" },
    ...weakSpots(),
    { n: "Acordes del nivel", w: weakSpots().length ? 3 : 5, tip: "Arma cada acorde, toca cuerda por cuerda y corrige las que suenen apagadas. Luego cuatro rasgueos de cada uno.", chords: l.chords },
    bestFor(pair)
      ? { n: "Cambios con tempo", w: 5, tip: `Dos o tres rondas de ${pair} con el clic. El tempo sube solo cuando tus cambios salen limpios. Récord actual: ${bestFor(pair)}.`, tool: "cambios", pair: l.pair, mode: "guia" }
      : { n: "Cambios en un minuto", w: 5, tip: `Haz un reto libre con ${pair} para medir tu punto de partida; luego el entrenador con clic ajustará el tempo por ti.`, tool: "cambios", pair: l.pair, mode: "libre" },
    l.scale
      ? { n: "Improvisación", w: 7, tip: "Abre Jam, elige Rock en Mi menor o Blues en La e improvisa con la pentatónica. Busca frases cortas y deja silencios.", tool: "jam" }
      : l.power
        ? { n: "Power chords y palm mute", w: 7, tip: "Corcheas abajo con palm mute en E5, G5 y A5 en el entrenador de rasgueo. Cuando salga parejo, prueba el galope.", chords: ["E5", "G5", "A5"], tool: "rasgueo", pattern: "rapido" }
        : { n: "Ritmo", w: 7, tip: l.id === 1 ? "Patrón Pop básico en el entrenador de rasgueo. Mantén el brazo en movimiento aunque no toques las cuerdas." : "Un patrón de rasgueo con los acordes del nivel. Cuando el Pop básico salga limpio, prueba Rock en corcheas o Funk 1.", tool: "rasgueo", pattern: l.id === 1 ? "pop" : "rock8" },
    ...(due.length ? [{ n: "Repaso de repertorio", w: 4, review: true, song: due[0] }] : []),
    { n: "Canción del día", w: 10, song },
  ];
  const W = blocks.reduce((a, b) => a + b.w, 0);
  let acc = 0;
  blocks.forEach((b, i) => {
    b.min = i === blocks.length - 1 ? Math.max(1, total - acc) : Math.max(1, Math.round(b.w / W * total));
    acc += b.min;
  });
  return blocks;
}

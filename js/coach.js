// Motor de inteligencia de práctica: Radar de 6 habilidades, Rango/XP, 8 insignias y Coach Diario 1-clic.
import { data, streak, bestStreak, esc } from "./store.js";
import { currentLevel } from "./plan.js";

const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, Math.round(v)));

export function skillRadar() {
  const cleanChords = Object.keys(data.acordesLimpios || {}).length;
  const calChords = Object.keys(data.calibracion || {}).length;
  const domSongs = (data.canciones || []).filter(s => s.estado === "dominada").length;
  const acordes = clamp(cleanChords * 7 + calChords * 3 + domSongs * 10);

  const attempts = data.intentos || [];
  const maxCpm = attempts.reduce((m, x) => Math.max(m, x.n || 0), 0);
  const pairs = new Set(attempts.map(x => x.par)).size;
  const cambios = clamp((maxCpm / 60) * 75 + Math.min(25, pairs * 4));

  const rgProg = Object.values(data.rasgueos?.prog || {});
  const rgPracticed = rgProg.filter(x => (x.hist?.length || 0) > 0 || x.best > 0).length;
  const rgBest = rgProg.reduce((m, x) => Math.max(m, x.best || 0), 0);
  const ritmo = clamp(rgPracticed * 12 + Math.min(40, (rgBest / 130) * 40));

  const tabEntries = Object.values(data.tabsProg || {});
  const tabsActive = tabEntries.filter(p => p.tempo && Object.keys(p.tempo).length || Object.keys(p).some(k => k.startsWith("b"))).length;
  const tabBestPct = tabEntries.reduce((m, p) => {
    const vals = Object.values(p.tempo || {});
    return Math.max(m, ...vals.map(v => Math.round((v.pct || 0) * 100)));
  }, 0);
  const tabs = clamp(tabsActive * 14 + Math.round(tabBestPct * .45));

  const earOk = data.oido?.ok || data.oido?.total || 0;
  const mastilOk = Object.keys(data.mastil || {}).length;
  const oido = clamp(earOk * 4 + mastilOk * 8);

  const jamMin = (data.jams || []).reduce((s, j) => s + (j.min || 0), 0);
  const jamBest = (data.jams || []).reduce((m, j) => Math.max(m, j.pct || 0), 0);
  const jam = clamp(jamMin * 3 + Math.round(jamBest * .4));

  const items = [
    { key: "acordes", label: "Acordes", value: acordes },
    { key: "cambios", label: "Cambios", value: cambios },
    { key: "ritmo", label: "Ritmo", value: ritmo },
    { key: "tabs", label: "Tabs", value: tabs },
    { key: "oido", label: "Mástil/Oído", value: oido },
    { key: "jam", label: "Jam", value: jam },
  ];
  const avg = Math.round(items.reduce((s, x) => s + x.value, 0) / items.length);
  return { items, avg };
}

export function renderRadarSVG(radar = skillRadar()) {
  const items = radar.items, N = items.length;
  const cx = 140, cy = 122, R = 82;
  const pt = (i, frac) => {
    const ang = -Math.PI / 2 + (i * Math.PI * 2) / N;
    return [cx + Math.cos(ang) * R * frac, cy + Math.sin(ang) * R * frac];
  };
  let s = `<svg class="radar-svg" viewBox="0 0 280 248" role="img" aria-label="Radar de 6 habilidades de guitarra">`;
  for (const ring of [.25, .5, .75, 1]) {
    const poly = items.map((_, i) => pt(i, ring).map(n => n.toFixed(1)).join(",")).join(" ");
    s += `<polygon points="${poly}" fill="none" stroke="var(--line)" stroke-width="${ring === 1 ? 1.4 : 1}" opacity="${ring === 1 ? .9 : .6}"/>`;
  }
  for (let i = 0; i < N; i++) {
    const [x, y] = pt(i, 1);
    s += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--line)" opacity=".6"/>`;
  }
  const vals = items.map((it, i) => pt(i, Math.max(.08, it.value / 100)));
  s += `<polygon points="${vals.map(p => p.map(n => n.toFixed(1)).join(",")).join(" ")}" fill="rgba(227,166,60,.28)" stroke="var(--accent)" stroke-width="2.2" stroke-linejoin="round"/>`;
  vals.forEach(([x, y]) => {
    s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.8" fill="var(--accent)" stroke="var(--panel)" stroke-width="1.5"/>`;
  });
  items.forEach((it, i) => {
    const [lx, ly] = pt(i, 1.24);
    const anchor = Math.abs(lx - cx) < 10 ? "middle" : lx > cx ? "start" : "end";
    s += `<text x="${lx.toFixed(1)}" y="${(ly - 2).toFixed(1)}" text-anchor="${anchor}" font-size="10.5" font-weight="700" fill="var(--ink)" font-family="Barlow,sans-serif">${esc(it.label)}</text>`;
    s += `<text x="${lx.toFixed(1)}" y="${(ly + 10).toFixed(1)}" text-anchor="${anchor}" font-size="9.5" font-weight="700" fill="var(--accent)" font-family="JetBrains Mono,monospace">${it.value}</text>`;
  });
  return s + `</svg>`;
}

const RANKS = [
  { name: "Aprendiz", min: 0 },
  { name: "Acústico", min: 300 },
  { name: "Rítmico", min: 900 },
  { name: "Guitarrista", min: 2000 },
  { name: "Solista", min: 4000 },
  { name: "Virtuoso", min: 7500 },
];

export function guitaristProfile() {
  const totalMin = (data.sesiones || []).reduce((s, x) => s + (x.min || 0), 0);
  const attempts = data.intentos || [];
  const maxCpm = attempts.reduce((m, x) => Math.max(m, x.n || 0), 0);
  const cleanCount = Object.keys(data.acordesLimpios || {}).length;
  const domSongs = (data.canciones || []).filter(s => s.estado === "dominada").length;
  const tabsCount = Object.keys(data.tabsProg || {}).length;
  const rgCount = Object.values(data.rasgueos?.prog || {}).filter(x => (x.hist?.length || 0) > 0 || x.best > 0).length;
  const jamMin = (data.jams || []).reduce((s, j) => s + (j.min || 0), 0);
  const bestSt = bestStreak();

  const xp = Math.round(totalMin * 10 + attempts.length * 15 + cleanCount * 40 + domSongs * 120 + tabsCount * 35 + bestSt * 25 + jamMin * 12);
  let rIdx = 0;
  for (let i = 0; i < RANKS.length; i++) if (xp >= RANKS[i].min) rIdx = i;
  const rank = RANKS[rIdx], nextRank = RANKS[rIdx + 1] || null;
  const pct = nextRank ? clamp(((xp - rank.min) / (nextRank.min - rank.min)) * 100) : 100;

  const badges = [
    { id: "first", icon: "🎸", name: "Primera sesión", desc: "Completa tu primera práctica", done: (data.sesiones || []).length >= 1 },
    { id: "streak7", icon: "🔥", name: "Racha de fuego", desc: "7 días seguidos tocando", done: bestSt >= 7 },
    { id: "clean5", icon: "✨", name: "Dedos limpios", desc: "5 acordes verificados limpios", done: cleanCount >= 5 },
    { id: "cpm40", icon: "⚡", name: "Velocidad 40+", desc: "40 cambios/min en un par", done: maxCpm >= 40 },
    { id: "groove3", icon: "🥁", name: "Groove sólido", desc: "3 patrones de rasgueo practicados", done: rgCount >= 3 },
    { id: "tabs3", icon: "🎼", name: "Riff Hunter", desc: "3 riffs o tabs practicadas", done: tabsCount >= 3 },
    { id: "jam10", icon: "🎙️", name: "Improvisador", desc: "10 min acumulados en Jam", done: jamMin >= 10 },
    { id: "songs3", icon: "🏆", name: "Repertorio vivo", desc: "3 canciones dominadas", done: domSongs >= 3 },
  ];
  return { xp, rank: rank.name, nextRank: nextRank ? nextRank.name : null, nextXp: nextRank ? nextRank.min : xp, pct, streak: streak(), badges, badgesDone: badges.filter(b => b.done).length };
}

export function dailyCoachAction() {
  // 1. Si hay un compás difícil guardado en Tabs
  for (const [id, p] of Object.entries(data.tabsProg || {})) {
    if (p?.dificil && !id.includes("#")) {
      return {
        title: `Aísla el compás ${p.dificil.a + 1} de ${p.dificil.titulo || "tu tab"}`,
        reason: "Tus últimas rondas muestran que ese compás es el cuello de botella actual. Practícalo 3 min al 60% con Rampa.",
        cta: "Atacar ese compás",
        view: "practicar",
        opts: { tab: "tabs", tabId: id, tabSel: { a: p.dificil.a, b: p.dificil.b }, tabMode: "tempo" },
      };
    }
  }
  // 2. Peor cambio en secuencias
  let worst = null;
  for (const q of (data.secuencias || [])) {
    for (const [k, v] of Object.entries(q.fallos || {})) {
      if (v[1] >= 3 && v[0] / v[1] < .75) {
        const ratio = v[0] / v[1];
        if (!worst || ratio < worst.ratio) worst = { k, ratio, ok: v[0], tot: v[1] };
      }
    }
  }
  if (worst) {
    const [a, b] = worst.k.split("→");
    return {
      title: `Refuerza el cambio ${a} ↔ ${b}`,
      reason: `Llevas ${Math.round(worst.ratio * 100)}% limpios (${worst.ok}/${worst.tot}) en tus canciones. 2 minutos con banda lo destraban.`,
      cta: `Practicar ${a} ↔ ${b}`,
      view: "practicar",
      opts: { tab: "cambios", pair: [a, b], mode: "guia" },
    };
  }
  // 3. Pilar más bajo del radar
  const radar = skillRadar();
  const weakest = radar.items.slice().sort((a, b) => a.value - b.value)[0];
  const lvl = currentLevel();
  const map = {
    acordes: { title: "Limpia 1 acorde cuerda por cuerda", reason: "Tu pilar de Acordes tiene el mayor margen de mejora hoy. Escanea un acorde para eliminar trasteos.", cta: "Abrir Acordes", view: "acordes", opts: {} },
    cambios: { title: "Reto de 1 min de Cambios con Banda", reason: `Sube tu velocidad de cambio en el Nivel ${lvl.id} usando el modo Con clic + Banda.`, cta: "Ir a Cambios", view: "practicar", opts: { tab: "cambios", mode: "guia" } },
    ritmo: { title: "5 min de groove en Rasgueo + Banda", reason: "Mantener la mano derecha en péndulo sobre batería y bajo solidifica tu pulso inmediatamente.", cta: "Ir a Rasgueo", view: "practicar", opts: { tab: "rasgueo" } },
    tabs: { title: "Domina un riff con Rampa automática", reason: "Sube de 60% a 100% en Tabs con guías de púa (↓/↑) y dedos (1–4).", cta: "Abrir Tabs", view: "practicar", opts: { tab: "tabs" } },
    oido: { title: "Entrena tu oído musical (3 min)", reason: "Reconocer intervalos y acordes de oído acelera sacar canciones sin depender de tabs.", cta: "Abrir Oído", view: "practicar", opts: { tab: "oido" } },
    jam: { title: "Improvisa 5 min con Escucha y repite", reason: "Imitar frases cortas en Jam sobre una pista desarrolla tu fraseo y oído en el mástil.", cta: "Abrir Jam", view: "practicar", opts: { tab: "jam" } },
  };
  return map[weakest.key] || map.cambios;
}

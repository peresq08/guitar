// Academia Maestra · Nivel Hendrix:
// 1) Sistema CAGED, Tríadas (1-2-3) y Adornos/Dobles cuerdas estilo Hendrix en 15 trastes interactivos
// 2) Círculo de Quintas interactivo + Laboratorio de Armonía + envío directo a Jam
// 3) Laboratorio de Bends & Vibrato en vivo con medidor de precisión en cents por micrófono
import { esc, toast, $ } from "../store.js";
import { CHORDS, NOTES, NOTES_ES, STD, STRING_NAMES, transposeChord } from "../chords.js";
import * as A from "../audio.js";
import { sheet, close as closeSheet } from "./calib.js";

const COF_MAJOR = [
  { pc: 0, name: "C", rel: "Am" }, { pc: 7, name: "G", rel: "Em" }, { pc: 2, name: "D", rel: "Bm" },
  { pc: 9, name: "A", rel: "F#m" }, { pc: 4, name: "E", rel: "C#m" }, { pc: 11, name: "B", rel: "G#m" },
  { pc: 6, name: "F#", rel: "Ebm" }, { pc: 1, name: "Db", rel: "Bbm" }, { pc: 8, name: "Ab", rel: "Fm" },
  { pc: 3, name: "Eb", rel: "Cm" }, { pc: 10, name: "Bb", rel: "Gm" }, { pc: 5, name: "F", rel: "Dm" },
];
const PREF = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const CAGED_SHAPES = [
  { id: "C", label: "Forma C", off: -3, span: 4, tip: "Tónica en 5ª y 2ª cuerda. Clave para adornos en 3ª y 2ª cuerda estilo Wind Cries Mary." },
  { id: "A", label: "Forma A", off: 0, span: 4, tip: "Tónica en 5ª y 3ª cuerda. Dobles cuerdas rápidas de 4ª/6ª en las cuerdas centrales (estilo Little Wing)." },
  { id: "G", label: "Forma G", off: 2, span: 4, tip: "Tónica en 6ª, 3ª y 1ª cuerda. Conecta directo con la caja 1 de la pentatónica mayor/menor." },
  { id: "E", label: "Forma E", off: 5, span: 4, tip: "La forma reina de Hendrix: pulgar en 6ª cuerda y dedos libres para hammer-ons en 2ª, 3ª y 4ª cuerda." },
  { id: "D", label: "Forma D", off: 7, span: 4, tip: "Tríada aguda brillante en cuerdas 1–4. Ideal para cortes rítmicos funk-rock y arpegios agudos." },
];

const ST = {
  tab: "caged",
  key: 4,         // E por defecto (el tono favorito de Hendrix)
  qual: "M",      // "M" | "m"
  shape: "all",   // "all" | "C" | "A" | "G" | "E" | "D"
  hendrix: true,
  cofIdx: 1,      // G mayor / Em por defecto
  bendTarget: 200, // +200 cents (1 tono completo)
  bendStr: 3,      // índice STD: 3 = G (3ª cuerda), 4 = B (2ª), 5 = e (1ª)
  bendFret: 7,
  bendRun: false,
  bendIv: null,
  bendPts: [],
  bendHits: 0,
  bendHeld: 0,
};

function stopBendLab() {
  ST.bendRun = false;
  if (ST.bendIv) { clearInterval(ST.bendIv); ST.bendIv = null; }
}

function shapeWindow(keyPc, shapeId) {
  if (shapeId === "all") return [0, 15];
  // Ancla de la forma A en 5ª cuerda (A = 9)
  const aRootFret = (keyPc - 9 + 12) % 12;
  const spec = CAGED_SHAPES.find(x => x.id === shapeId) || CAGED_SHAPES[3];
  let lo = aRootFret + spec.off;
  while (lo < 0) lo += 12;
  if (lo > 11) lo -= 12;
  return [Math.max(0, lo), Math.min(15, lo + spec.span)];
}

function renderCagedNeck() {
  const from = 0, to = 15, W = 620, H = 166, L = 28, R = 10, T = 20, B = 26;
  const fw = (W - L - R) / (to - from + 1), sh = (H - T - B) / 5;
  const third = ST.qual === "m" ? 3 : 4;
  const chordSet = new Set([0, third, 7]);
  const hendrixSet = ST.qual === "m" ? new Set([2, 5, 10]) : new Set([2, 5, 9]);
  const [winLo, winHi] = shapeWindow(ST.key, ST.shape);

  let s = `<svg class="caged-neck" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sistema CAGED en 15 trastes">`;
  if (ST.shape !== "all") {
    const x1 = L + winLo * fw, x2 = L + (winHi + 1) * fw;
    s += `<rect x="${x1}" y="${T - 6}" width="${x2 - x1}" height="${5 * sh + 12}" rx="8" fill="rgba(242,163,58,.11)" stroke="rgba(242,163,58,.45)" stroke-dasharray="4 3"/>`;
  }
  for (let k = 0; k <= to + 1; k++) {
    const x = L + k * fw;
    s += `<line x1="${x}" x2="${x}" y1="${T}" y2="${T + 5 * sh}" stroke="${k === 1 ? "var(--ink)" : "var(--line)"}" stroke-width="${k === 1 ? 3 : 1.1}"/>`;
  }
  for (let n = 0; n <= to; n++) {
    const x = L + (n + .5) * fw;
    if ([3, 5, 7, 9, 15].includes(n)) s += `<circle cx="${x}" cy="${T + 2.5 * sh}" r="3.6" fill="var(--line)"/>`;
    if (n === 12) { s += `<circle cx="${x}" cy="${T + 1.5 * sh}" r="3.6" fill="var(--line)"/><circle cx="${x}" cy="${T + 3.5 * sh}" r="3.6" fill="var(--line)"/>`; }
    s += `<text x="${x}" y="${H - 8}" font-size="9.5" text-anchor="middle" fill="var(--muted)" font-family="JetBrains Mono,monospace">${n}</text>`;
  }
  for (let st = 0; st < 6; st++) {
    const y = T + (5 - st) * sh;
    s += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="var(--muted)" stroke-width="${1 + (5 - st) * .25}"/>`;
    s += `<text x="${L - 13}" y="${y + 3.5}" font-size="10" text-anchor="middle" fill="var(--muted)" font-family="Barlow,sans-serif">${STRING_NAMES[st]}</text>`;
    for (let n = 0; n <= to; n++) {
      const midi = STD[st] + n, pc = midi % 12, rel = (pc - ST.key + 12) % 12;
      const inChord = chordSet.has(rel), inHen = ST.hendrix && hendrixSet.has(rel);
      if (!inChord && !inHen) continue;
      const inWin = ST.shape === "all" || (n >= winLo && n <= winHi);
      const x = L + (n + .5) * fw;
      const op = inWin ? 1 : .24;
      if (inChord) {
        const fill = rel === 0 ? "#f2a33a" : rel === third ? "#41d184" : "#4ea6ff";
        const lbl = rel === 0 ? "R" : rel === third ? (ST.qual === "m" ? "b3" : "3") : "5";
        s += `<g class="fb-note" data-midi="${midi}" opacity="${op}"><circle cx="${x}" cy="${y}" r="8.6" fill="${fill}" stroke="rgba(0,0,0,.35)" stroke-width="1.2"/><text x="${x}" y="${y + 3.3}" font-size="8.6" font-weight="800" text-anchor="middle" fill="#13161b" font-family="Barlow,sans-serif">${lbl}</text></g>`;
      } else {
        const lbl = rel === 2 ? "9" : rel === 5 ? "11" : rel === 10 ? "b7" : "13";
        s += `<g class="fb-note" data-midi="${midi}" opacity="${inWin ? .92 : .18}"><circle cx="${x}" cy="${y}" r="7.8" fill="rgba(180,120,255,.18)" stroke="#c18bff" stroke-width="1.5" stroke-dasharray="2.5 2"/><text x="${x}" y="${y + 3}" font-size="7.6" font-weight="700" text-anchor="middle" fill="#e5ccff" font-family="JetBrains Mono,monospace">${lbl}</text></g>`;
      }
    }
  }
  return s + `</svg>`;
}

function triadsTop3(keyPc, qual) {
  const third = qual === "m" ? 3 : 4;
  const targets = [
    { name: "Fundamental (R–3–5)", pcs: [keyPc, (keyPc + third) % 12, (keyPc + 7) % 12] },
    { name: "1ª Inversión (3–5–R)", pcs: [(keyPc + third) % 12, (keyPc + 7) % 12, keyPc] },
    { name: "2ª Inversión (5–R–3)", pcs: [(keyPc + 7) % 12, keyPc, (keyPc + third) % 12] },
  ];
  // Cuerdas 3ª (G=55), 2ª (B=59), 1ª (e=64)
  return targets.map(t => {
    const f3 = (t.pcs[0] - (55 % 12) + 12) % 12;
    let f2 = (t.pcs[1] - (59 % 12) + 12) % 12;
    while (f2 < f3 - 2) f2 += 12;
    if (f2 > f3 + 3) f2 -= 12;
    let f1 = (t.pcs[2] - (64 % 12) + 12) % 12;
    while (f1 < Math.min(f3, f2) - 2) f1 += 12;
    if (f1 > Math.max(f3, f2) + 3) f1 -= 12;
    const minF = Math.min(f3, f2, f1);
    const shift = minF < 0 ? 12 : 0;
    const frets = [f3 + shift, f2 + shift, f1 + shift];
    const midis = [55 + frets[0], 59 + frets[1], 64 + frets[2]];
    return { name: t.name, frets, midis };
  });
}

function diatonicOf(pc) {
  const specs = [
    { rom: "I", semi: 0, suf: "", fn: "Tónica (casa)" },
    { rom: "ii", semi: 2, suf: "m", fn: "Subdominante menor" },
    { rom: "iii", semi: 4, suf: "m", fn: "Mediante" },
    { rom: "IV", semi: 5, suf: "", fn: "Subdominante" },
    { rom: "V", semi: 7, suf: "", fn: "Dominante (tensión)" },
    { rom: "vi", semi: 9, suf: "m", fn: "Relativa menor" },
    { rom: "vii°", semi: 11, suf: "m", fn: "Sensible (o V/3ª)" },
  ];
  return specs.map(x => {
    const r = (pc + x.semi) % 12;
    const name = PREF[r] + x.suf;
    const playable = CHORDS[name] ? name : transposeChord(name, 0);
    return { ...x, name, playable, pc: r };
  });
}

function renderCircleSVG() {
  const cx = 135, cy = 135, rOut = 118, rMid = 80, rIn = 46;
  const active = ST.cofIdx;
  const neighbors = new Set([active, (active + 1) % 12, (active + 11) % 12]);
  let s = `<svg class="cof-svg" viewBox="0 0 270 270" role="img" aria-label="Círculo de Quintas interactivo">`;
  for (let i = 0; i < 12; i++) {
    const a0 = (-90 + i * 30 - 15) * Math.PI / 180;
    const a1 = (-90 + i * 30 + 15) * Math.PI / 180;
    const am = (-90 + i * 30) * Math.PI / 180;
    const arcPath = (r1, r2) => {
      const x1 = cx + r2 * Math.cos(a0), y1 = cy + r2 * Math.sin(a0);
      const x2 = cx + r2 * Math.cos(a1), y2 = cy + r2 * Math.sin(a1);
      const x3 = cx + r1 * Math.cos(a1), y3 = cy + r1 * Math.sin(a1);
      const x4 = cx + r1 * Math.cos(a0), y4 = cy + r1 * Math.sin(a0);
      return `M${x1.toFixed(1)},${y1.toFixed(1)} A${r2},${r2} 0 0,1 ${x2.toFixed(1)},${y2.toFixed(1)} L${x3.toFixed(1)},${y3.toFixed(1)} A${r1},${r1} 0 0,0 ${x4.toFixed(1)},${y4.toFixed(1)} Z`;
    };
    const isSel = i === active, isNb = neighbors.has(i);
    const fillOut = isSel ? "var(--accent)" : isNb ? "rgba(242,163,58,.22)" : "var(--panel2)";
    const fillIn = isSel ? "rgba(65,209,132,.35)" : isNb ? "rgba(65,209,132,.14)" : "rgba(255,255,255,.03)";
    const txOut = cx + ((rOut + rMid) / 2) * Math.cos(am), tyOut = cy + ((rOut + rMid) / 2) * Math.sin(am);
    const txIn = cx + ((rMid + rIn) / 2) * Math.cos(am), tyIn = cy + ((rMid + rIn) / 2) * Math.sin(am);
    s += `<g class="cof-slice" data-cof="${i}" role="button" tabindex="0" aria-label="Tonalidad ${COF_MAJOR[i].name} mayor">
      <path d="${arcPath(rMid, rOut)}" fill="${fillOut}" stroke="var(--line)" stroke-width="1.2"/>
      <text x="${txOut.toFixed(1)}" y="${(tyOut + 4).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="800" fill="${isSel ? "var(--accent-ink)" : "var(--ink)"}" font-family="Barlow,sans-serif">${COF_MAJOR[i].name}</text>
      <path d="${arcPath(rIn, rMid)}" fill="${fillIn}" stroke="var(--line)" stroke-width="1"/>
      <text x="${txIn.toFixed(1)}" y="${(tyIn + 3.5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${isSel ? "var(--good)" : "var(--muted)"}" font-family="JetBrains Mono,monospace">${COF_MAJOR[i].rel}</text>
    </g>`;
  }
  s += `<circle cx="${cx}" cy="${cy}" r="${rIn - 2}" fill="var(--panel)" stroke="var(--line)"/>`;
  s += `<text x="${cx}" y="${cy - 3}" text-anchor="middle" font-size="15" font-weight="800" fill="var(--accent)" font-family="var(--display)">${COF_MAJOR[active].name}</text>`;
  s += `<text x="${cx}" y="${cy + 13}" text-anchor="middle" font-size="9.5" fill="var(--muted)" font-family="JetBrains Mono,monospace">${COF_MAJOR[active].rel}</text>`;
  return s + `</svg>`;
}

function playChordSafe(name, when = 0, tone = "chorus") {
  if (CHORDS[name]) { A.strum(CHORDS[name].f, when, { vol: .28, dur: 1.4, tone }); return; }
  const m = name.match(/^([A-G])(#|b)?(m)?/);
  const pc = m ? NOTES.indexOf(m[1]) + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) : 0;
  const r = 48 + ((pc + 12) % 12), t3 = m?.[3] ? 3 : 4;
  [r, r + t3, r + 7, r + 12].forEach((n, k) => A.pluck(n, (when || A.now()) + k * .02, .28, 1.3, { tone }));
}

export function openMastery(initialTab = "caged") {
  ST.tab = ["caged", "armonia", "bends"].includes(initialTab) ? initialTab : "caged";
  const { body } = sheet("Academia Maestra · Nivel Hendrix", () => stopBendLab());
  body.closest(".sheet").classList.add("wide");

  const render = () => {
    stopBendLab();
    body.innerHTML = `
      <div class="seg ms-tabs" role="tablist" aria-label="Laboratorios de la Academia Maestra">
        <button role="tab" data-mtab="caged" aria-selected="${ST.tab === "caged"}">CAGED & Hendrix</button>
        <button role="tab" data-mtab="armonia" aria-selected="${ST.tab === "armonia"}">Círculo de Quintas</button>
        <button role="tab" data-mtab="bends" aria-selected="${ST.tab === "bends"}">Bends & Vibrato</button>
      </div>
      <div id="msBody" class="stack" style="gap:12px"></div>
      <div class="row sheet-foot"><button class="btn primary" data-close>Cerrar</button></div>`;

    body.querySelectorAll("[data-mtab]").forEach(b => b.onclick = () => { ST.tab = b.dataset.mtab; render(); });
    const box = $("#msBody", body);
    if (ST.tab === "caged") mountCaged(box);
    else if (ST.tab === "armonia") mountHarmony(box);
    else mountBends(box);
  };

  function mountCaged(box) {
    const spec = CAGED_SHAPES.find(x => x.id === ST.shape);
    const triads = triadsTop3(ST.key, ST.qual);
    box.innerHTML = `
      <div class="caged-bar">
        <select id="cgKey" aria-label="Tono">${NOTES.map((n, i) => `<option value="${i}" ${i === ST.key ? "selected" : ""}>Tono: ${n} (${NOTES_ES[i]})</option>`).join("")}</select>
        <div class="seg" role="radiogroup" style="flex:0 0 auto">
          <button role="radio" data-cq="M" aria-checked="${ST.qual === "M"}">Mayor</button>
          <button role="radio" data-cq="m" aria-checked="${ST.qual === "m"}">Menor</button>
        </div>
        <div class="seg" role="radiogroup" style="flex:1 1 260px">
          <button role="radio" data-cs="all" aria-checked="${ST.shape === "all"}">Todas</button>
          ${CAGED_SHAPES.map(x => `<button role="radio" data-cs="${x.id}" aria-checked="${ST.shape === x.id}">${x.id}</button>`).join("")}
        </div>
        <label class="chip-toggle"><input type="checkbox" id="cgHen" ${ST.hendrix ? "checked" : ""}> Adornos Hendrix</label>
      </div>
      <div class="caged-legend">
        <span><i style="background:#f2a33a"></i> Tónica (R)</span>
        <span><i style="background:#41d184"></i> Tercera (${ST.qual === "m" ? "b3" : "3"})</span>
        <span><i style="background:#4ea6ff"></i> Quinta (5)</span>
        ${ST.hendrix ? `<span><i style="background:#c18bff"></i> Adornos Hendrix (hammer-on / dobles cuerdas)</span>` : ""}
      </div>
      <div class="fret-wrap" id="cgNeck">${renderCagedNeck()}</div>
      <div class="row between" style="gap:8px;flex-wrap:wrap">
        <p class="note" style="flex:1;min-width:220px">${spec ? esc(spec.tip) : `Mapa completo de ${NOTES[ST.key]}${ST.qual === "m" ? "m" : ""} en 5 formas conectadas. Haz clic en cualquier nota para escucharla.`}</p>
        <div class="row" style="gap:6px">
          <button class="btn small" id="cgPlayShape">▶ Escuchar forma</button>
          <button class="btn small primary" id="cgPlayHen">▶ Adorno Hendrix</button>
        </div>
      </div>
      <div class="label">Tríadas en cuerdas 1–2–3 (el secreto de Little Wing y los solos melódicos)</div>
      <div class="triad-grid">${triads.map((tr, i) => `
        <button type="button" class="triad-card" data-triad="${i}">
          <b>${esc(tr.name)}</b>
          <span class="num">3ª: ${tr.frets[0]} · 2ª: ${tr.frets[1]} · 1ª: ${tr.frets[2]}</span>
          <small>Clic para escuchar ▶</small>
        </button>`).join("")}</div>`;

    $("#cgKey", box).onchange = e => { ST.key = +e.target.value; mountCaged(box); };
    box.querySelectorAll("[data-cq]").forEach(b => b.onclick = () => { ST.qual = b.dataset.cq; mountCaged(box); });
    box.querySelectorAll("[data-cs]").forEach(b => b.onclick = () => { ST.shape = b.dataset.cs; mountCaged(box); });
    $("#cgHen", box).onchange = e => { ST.hendrix = e.target.checked; mountCaged(box); };
    $("#cgNeck", box).onclick = e => {
      const g = e.target.closest(".fb-note[data-midi]"); if (!g) return;
      A.pluck(+g.dataset.midi, 0, .4, 1.35, { tone: "limpia", delay: .18 });
      g.classList.add("pop"); setTimeout(() => g.classList.remove("pop"), 240);
    };
    $("#cgPlayShape", box).onclick = () => {
      const a = A.ctx(); if (!a) return;
      const [lo, hi] = shapeWindow(ST.key, ST.shape === "all" ? "E" : ST.shape);
      const third = ST.qual === "m" ? 3 : 4, set = new Set([0, third, 7]);
      const notes = [];
      for (let st = 0; st < 6; st++) {
        for (let f = lo; f <= hi; f++) {
          const m = STD[st] + f;
          if (set.has((m - ST.key + 12) % 12)) { notes.push(m); break; }
        }
      }
      const t0 = a.currentTime + .04;
      notes.forEach((m, k) => A.pluck(m, t0 + k * .08, .34, 1.6, { tone: "limpia", delay: .15 }));
    };
    $("#cgPlayHen", box).onclick = () => {
      const a = A.ctx(); if (!a) return;
      A.setDelayBpm(84, .75);
      const base = 52 + ((ST.key - 4 + 12) % 12), third = ST.qual === "m" ? 3 : 4, t0 = a.currentTime + .04;
      // Motivo clásico de dobles cuerdas estilo Hendrix (3ª+5ª → hammer a 4ª+6ª → vuelta → resolución a tónica+3ª)
      const pairs = [
        [[base + third, base + 7], 0, .38],
        [[base + 5, base + 9], .22, .38],
        [[base + third, base + 7], .48, .42],
        [[base, base + third], .82, 1.2],
      ];
      pairs.forEach(([ms, dt, d]) => ms.forEach(m => A.pluck(m, t0 + dt, .32, d, { tone: "limpia", delay: .28, vib: dt > .7 })));
    };
    box.querySelectorAll("[data-triad]").forEach(b => b.onclick = () => {
      const tr = triads[+b.dataset.triad], a = A.ctx(); if (!a || !tr) return;
      const t0 = a.currentTime + .03;
      tr.midis.forEach((m, k) => A.pluck(m, t0 + k * .045, .36, 1.4, { tone: "limpia", delay: .16 }));
    });
  }

  function mountHarmony(box) {
    const cur = COF_MAJOR[ST.cofIdx];
    const chords = diatonicOf(cur.pc);
    const cAt = i => chords[i].playable;
    const bVII = transposeChord(PREF[(cur.pc + 10) % 12], 0);
    const progs = [
      { name: "Pop / Rock clásico (I – V – vi – IV)", ch: [cAt(0), cAt(4), cAt(5), cAt(3)] },
      { name: "Blues / Rock & Roll (I – IV – V – I)", ch: [cAt(0), cAt(3), cAt(4), cAt(0)] },
      { name: "Balada épica (vi – IV – I – V)", ch: [cAt(5), cAt(3), cAt(0), cAt(4)] },
      { name: "Estilo Hendrix Watchtower (vi – V – IV – V)", ch: [cAt(5), cAt(4), cAt(3), cAt(4)] },
      { name: "Mixolidio Sweet Child / Hey Joe (I – bVII – IV – I)", ch: [cAt(0), bVII, cAt(3), cAt(0)] },
      { name: "Jazz / Neo-Soul (ii – V – I – vi)", ch: [cAt(1), cAt(4), cAt(0), cAt(5)] },
    ];

    box.innerHTML = `
      <div class="cof-layout">
        <div class="cof-left" id="cofWrap">${renderCircleSVG()}</div>
        <div class="cof-right stack" style="gap:10px">
          <div class="label">Familia de acordes en ${esc(cur.name)} mayor / ${esc(cur.rel)} (clic para escuchar)</div>
          <div class="cof-chords">${chords.map(c => `<button type="button" class="cof-chord" data-cplay="${esc(c.playable)}"><small>${c.rom}</small><b>${esc(c.name)}</b><span>${esc(c.fn)}</span></button>`).join("")}</div>
          <div class="label">Progresiones listas para tocar o improvisar en ${esc(cur.name)}</div>
          <div class="cof-progs">${progs.map((p, i) => `
            <div class="cof-prog">
              <div><b>${esc(p.name)}</b><span class="num note">${esc(p.ch.join("  –  "))}</span></div>
              <div class="row" style="gap:6px;flex-wrap:nowrap">
                <button class="btn small" data-pplay="${i}">▶</button>
                <button class="btn small primary" data-pjam="${i}">🎸 Llevar a Jam</button>
              </div>
            </div>`).join("")}</div>
        </div>
      </div>`;

    $("#cofWrap", box).onclick = e => {
      const g = e.target.closest("[data-cof]"); if (!g) return;
      ST.cofIdx = +g.dataset.cof;
      mountHarmony(box);
      playChordSafe(diatonicOf(COF_MAJOR[ST.cofIdx].pc)[0].playable, 0, "chorus");
    };
    box.querySelectorAll("[data-cplay]").forEach(b => b.onclick = () => playChordSafe(b.dataset.cplay, 0, "chorus"));
    box.querySelectorAll("[data-pplay]").forEach(b => b.onclick = () => {
      const p = progs[+b.dataset.pplay], a = A.ctx(); if (!a) return;
      const t0 = a.currentTime + .04;
      p.ch.forEach((ch, k) => playChordSafe(ch, t0 + k * 1.05, "chorus"));
    });
    box.querySelectorAll("[data-pjam]").forEach(b => b.onclick = () => {
      const p = progs[+b.dataset.pjam];
      closeSheet();
      window.dispatchEvent(new CustomEvent("riff:go", { detail: { view: "practicar", opts: { tab: "jam", jamProg: p.ch, jamTitle: `${p.name} (${cur.name})` } } }));
    });
  }

  function mountBends(box) {
    const baseMidi = STD[ST.bendStr] + ST.bendFret;
    const targetSemi = ST.bendTarget / 100;
    const baseName = NOTES[baseMidi % 12], targetName = NOTES[(baseMidi + targetSemi) % 12];
    box.innerHTML = `
      <p class="note">El secreto de <b>Hendrix, Gilmour y B.B. King</b>: clavar el bend en la afinación exacta sin pasarse ni quedarse corto. Toca la nota base y estira la cuerda hasta entrar en la zona verde.</p>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <select id="bnTarget" aria-label="Distancia del bend">
          <option value="100" ${ST.bendTarget === 100 ? "selected" : ""}>½ tono (+100 cents)</option>
          <option value="200" ${ST.bendTarget === 200 ? "selected" : ""}>1 tono (+200 cents · Hendrix/Gilmour)</option>
          <option value="300" ${ST.bendTarget === 300 ? "selected" : ""}>1½ tonos (+300 cents · SRV/Albert King)</option>
        </select>
        <select id="bnStr" aria-label="Cuerda">
          <option value="5" ${ST.bendStr === 5 ? "selected" : ""}>1ª cuerda (e)</option>
          <option value="4" ${ST.bendStr === 4 ? "selected" : ""}>2ª cuerda (B)</option>
          <option value="3" ${ST.bendStr === 3 ? "selected" : ""}>3ª cuerda (G)</option>
        </select>
        <select id="bnFret" aria-label="Traste base">${[5, 7, 8, 9, 10, 12, 14, 15].map(f => `<option value="${f}" ${ST.bendFret === f ? "selected" : ""}>Traste ${f}</option>`).join("")}</select>
        <button class="btn small" id="bnRef">▶ Escuchar ${baseName} → ${targetName}</button>
        <button class="btn small primary" id="bnStart">${ST.bendRun ? "Detener medidor" : "🎤 Activar medidor"}</button>
      </div>
      <div class="bend-readout">
        <div><span class="label">Meta</span><b id="bnGoalTxt">${baseName} → ${targetName} (+${ST.bendTarget}¢)</b></div>
        <div><span class="label">En vivo</span><b class="num" id="bnLiveTxt">–</b></div>
        <div><span class="label">Clavados</span><b class="num" id="bnHits">${ST.bendHits}</b></div>
      </div>
      <canvas id="msBendCv" class="bend-cv" width="580" height="150" aria-label="Gráfica de afinación del bend en tiempo real"></canvas>
      <p class="note" id="bnHint">Consejo: apoya 2 o 3 dedos detrás del dedo que hace el bend y gira la muñeca como abriendo una llave, nunca empujes solo con los dedos.</p>`;

    const drawBend = () => {
      const cv = $("#msBendCv", box); if (!cv) return;
      const g = cv.getContext("2d"), w = cv.width, h = cv.height;
      const maxC = 340, minC = -30, Y = c => h - 14 - ((c - minC) / (maxC - minC)) * (h - 28);
      g.clearRect(0, 0, w, h);
      // Zona verde objetivo (target ± 12 cents)
      const yTop = Y(ST.bendTarget + 12), yBot = Y(ST.bendTarget - 12);
      g.fillStyle = "rgba(65,209,132,.18)"; g.fillRect(0, yTop, w, yBot - yTop);
      g.strokeStyle = "rgba(65,209,132,.85)"; g.setLineDash([4, 4]);
      g.beginPath(); g.moveTo(0, Y(ST.bendTarget)); g.lineTo(w, Y(ST.bendTarget)); g.stroke(); g.setLineDash([]);
      // Línea base 0 cents
      g.strokeStyle = "rgba(255,255,255,.2)";
      g.beginPath(); g.moveTo(0, Y(0)); g.lineTo(w, Y(0)); g.stroke();
      g.font = "600 10px JetBrains Mono,monospace"; g.fillStyle = "rgba(255,255,255,.45)";
      g.fillText("Base 0¢", 8, Y(0) - 4);
      g.fillStyle = "#41d184"; g.fillText(`Meta +${ST.bendTarget}¢`, 8, yTop - 4);
      // Curva en vivo
      if (ST.bendPts.length > 1) {
        g.lineWidth = 2.6; g.lineJoin = "round"; g.beginPath();
        ST.bendPts.forEach((c, i) => {
          const x = (i / 89) * w, y = Y(Math.max(minC, Math.min(maxC, c)));
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        });
        const last = ST.bendPts[ST.bendPts.length - 1];
        g.strokeStyle = Math.abs(last - ST.bendTarget) <= 12 ? "#41d184" : last > ST.bendTarget + 12 ? "#ff6a4a" : "#f2a33a";
        g.stroke();
      }
    };
    drawBend();

    $("#bnTarget", box).onchange = e => { ST.bendTarget = +e.target.value; ST.bendPts = []; mountBends(box); };
    $("#bnStr", box).onchange = e => { ST.bendStr = +e.target.value; ST.bendPts = []; mountBends(box); };
    $("#bnFret", box).onchange = e => { ST.bendFret = +e.target.value; ST.bendPts = []; mountBends(box); };
    $("#bnRef", box).onclick = () => {
      const a = A.ctx(); if (!a) return;
      A.pluck(baseMidi, a.currentTime + .04, .4, 1.6, { tone: "crunch", bend: targetSemi, vib: true, delay: .2 });
    };
    $("#bnStart", box).onclick = async () => {
      if (ST.bendRun) { stopBendLab(); $("#bnStart", box).textContent = "🎤 Activar medidor"; return; }
      if (!(await A.micOn())) { toast(A.mic.error || "Sin micrófono"); return; }
      ST.bendRun = true; ST.bendPts = []; ST.bendHeld = 0;
      $("#bnStart", box).textContent = "Detener medidor";
      ST.bendIv = setInterval(() => {
        if (!ST.bendRun) return;
        const p = A.pitch({ minF: 120, maxF: 1500 });
        if (!p.f || p.clarity < .78) return;
        const midi = 69 + 12 * Math.log2(p.f / 440);
        const cents = Math.round((midi - baseMidi) * 100);
        if (cents < -60 || cents > 420) return;
        ST.bendPts.push(cents); if (ST.bendPts.length > 90) ST.bendPts.shift();
        const diff = cents - ST.bendTarget;
        const inZone = Math.abs(diff) <= 12;
        const lbl = $("#bnLiveTxt", box);
        if (lbl) {
          lbl.textContent = `${cents >= 0 ? "+" : ""}${cents}¢ ${inZone ? "· ¡Clavado!" : diff > 12 ? "· Te pasaste" : cents > 25 ? "· Sube un poco" : "· Base"}`;
          lbl.style.color = inZone ? "var(--good)" : diff > 12 ? "var(--led)" : "var(--accent)";
        }
        if (inZone) {
          ST.bendHeld++;
          if (ST.bendHeld === 8) {
            ST.bendHits++;
            if ($("#bnHits", box)) $("#bnHits", box).textContent = String(ST.bendHits);
            A.chime();
          }
        } else ST.bendHeld = 0;
        drawBend();
      }, 38);
    };
  }

  render();
}

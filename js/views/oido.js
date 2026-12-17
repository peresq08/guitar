// Entrenador de oído aplicado a la guitarra:
// 1) Cualidad de acordes (Mayor, Menor, 7ª, Power chord)
// 2) Intervalos en trastes (con referencia musical)
// 3) Progresiones reales de canciones
import { data, save, esc, toast, practiceStart, practiceEnd, $ } from "../store.js";
import { CHORDS, NOTES, fretboard } from "../chords.js";
import * as A from "../audio.js";
import { Feedback, swapText } from "../ui/highway.js";

let el, fb;
const O = { mode: "calidad", q: null, answered: false, streak: 0, sessionOk: 0, sessionTot: 0, started: false, micIv: null, micOn: false, melPos: 0, hintLvl: 0 };

const QUALITIES = [
  { id: "M", label: "Mayor", suffix: "", hint: "Sonido abierto, estable y luminoso." },
  { id: "m", label: "Menor", suffix: "m", hint: "Tercera menor: suena melancólico u oscuro." },
  { id: "7", label: "Séptima (7)", suffix: "7", hint: "Tensión bluesera que pide resolver." },
  { id: "5", label: "Power chord (5)", suffix: "5", hint: "Solo tónica y 5ª: neutro, potente y rockero." },
];
const ROOTS = ["C", "D", "E", "G", "A", "B", "F#"];

const INTERVALS = [
  { id: "2M", label: "2ª mayor", semi: 2, hint: "2 trastes adelante · inicio de Happy Birthday." },
  { id: "3m", label: "3ª menor", semi: 3, hint: "3 trastes adelante · tono triste, primer salto de Smoke on the Water." },
  { id: "3M", label: "3ª mayor", semi: 4, hint: "4 trastes adelante · tono alegre de tríada mayor." },
  { id: "4J", label: "4ª justa", semi: 5, hint: "5 trastes (misma nota que la cuerda de abajo) · marcha nupcial." },
  { id: "5J", label: "5ª justa", semi: 7, hint: "7 trastes · la distancia de un power chord o Star Wars." },
  { id: "8J", label: "Octava", semi: 12, hint: "12 trastes · misma nota más aguda (Over the Rainbow)." },
];

const PROGS = [
  { id: "1564", label: "I – V – vi – IV", desc: "Pop y rock clásico (Let It Be, With or Without You, Wagon Wheel)", sets: [["G", "D", "Em", "C"], ["C", "G", "Am", "F"]] },
  { id: "1451", label: "I – IV – V – I", desc: "Rock & roll, folk y blues básico (Twist and Shout, Wild Thing, La Bamba)", sets: [["A", "D", "E", "A"], ["G", "C", "D", "G"]] },
  { id: "6415", label: "vi – IV – I – V", desc: "Balada y rock moderno (Save Tonight, Zombie, Despacito)", sets: [["Am", "F", "C", "G"], ["Em", "C", "G", "D"]] },
  { id: "1645", label: "I – vi – IV – V", desc: "Clásico de balada y años 50 (Stand by Me, Every Breath You Take, Perfect)", sets: [["G", "Em", "C", "D"], ["A", "F#m", "D", "E"]] },
  { id: "andaluza", label: "i – VII – VI – V", desc: "Cadencia andaluza y rock menor (Hit the Road Jack, Cuando pase el temblor)", sets: [["Am", "G", "F", "E"], ["Em", "D", "C", "B7"]] },
  { id: "1741", label: "I – bVII – IV – I", desc: "Rock clásico y sureño (Sweet Home Alabama, Sweet Child O' Mine)", sets: [["D", "C", "G", "D"], ["A", "G", "D", "A"]] },
];

const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const stats = () => (data.oido = data.oido || { aciertos: 0, intentos: 0, mejorRacha: 0 });

function makeQuestion(mode) {
  if (mode === "calidad") {
    const r = pick(ROOTS), q = pick(QUALITIES);
    const chord = r + q.suffix;
    return {
      mode,
      answer: q.id,
      prompt: `Escucha este acorde (${r}…)`,
      reveal: `${chord} (${q.label})`,
      explain: q.hint,
      options: QUALITIES.map(x => ({ id: x.id, label: x.label })),
      play: () => A.strum(CHORDS[chord].f, 0, { vol: .32, dur: 2.0, tone: q.id === "5" ? "crunch" : "acustica" }),
    };
  }
  if (mode === "intervalos") {
    const base = 45 + Math.floor(Math.random() * 13);
    const iv = pick(INTERVALS);
    return {
      mode,
      answer: iv.id,
      prompt: `¿Qué distancia hay desde ${NOTES[base % 12]}?`,
      reveal: `${iv.label} (${NOTES[base % 12]} → ${NOTES[(base + iv.semi) % 12]})`,
      explain: iv.hint,
      options: INTERVALS.map(x => ({ id: x.id, label: x.label })),
      play: () => {
        const a = A.ctx(); if (!a) return;
        const t = a.currentTime + .04;
        A.pluck(base, t, .36, 1.1);
        A.pluck(base + iv.semi, t + .55, .36, 1.3);
      },
    };
  }
  if (mode === "melodia") {
    // Frase musical de 4 notas en pentatónica de La menor (Caja 1, trastes 5–8) para sacar de oído en la guitarra
    const pool = [57, 60, 62, 64, 67, 69]; // A3, C4, D4, E4, G4, A4
    const seq = [57];
    for (let k = 1; k < 4; k++) seq.push(pick(pool.filter(m => m !== seq[k - 1])));
    return {
      mode,
      seq,
      answer: "melodia",
      prompt: "Saca esta melodía de 4 notas en tu guitarra (La menor, trastes 5–8)",
      reveal: seq.map(m => NOTES[m % 12]).join(" – "),
      explain: "Sacar frases cortas de oído sin mirar la tab es la forma más rápida de conectar tu oído con el mástil.",
      options: [],
      play: () => {
        const a = A.ctx(); if (!a) return;
        const t = a.currentTime + .05;
        seq.forEach((m, k) => A.pluck(m, t + k * .48, .38, .9, { tone: "limpia" }));
      },
    };
  }
  const pr = pick(PROGS);
  const chords = pick(pr.sets);
  return {
    mode,
    answer: pr.id,
    prompt: "Identifica esta progresión de 4 acordes",
    reveal: `${pr.label} (${chords.join(" – ")})`,
    explain: pr.desc,
    options: PROGS.map(x => ({ id: x.id, label: x.label })),
    play: () => {
      const a = A.ctx(); if (!a) return;
      const t = a.currentTime + .05;
      chords.forEach((c, k) => A.strum(CHORDS[c].f, t + k * .95, { vol: .28, dur: 1.1 }));
    },
  };
}

export function mountOido(container) {
  el = container;
  el.innerHTML = `
  <div class="cols" style="--cols:minmax(0,1.5fr) minmax(0,1fr)">
  <div class="col">
  <div class="panel deck-panel screen">
   <div class="deck">
    <div class="deck-top">
      <div class="seg" role="radiogroup" id="oiMode" aria-label="Tipo de ejercicio de oído" style="flex:1">
        <button role="radio" data-om="calidad">Cualidad</button>
        <button role="radio" data-om="intervalos">Intervalos</button>
        <button role="radio" data-om="progresiones">Progresiones</button>
        <button role="radio" data-om="melodia">Sacar melodía</button>
      </div>
    </div>
    <div class="stage dstage" id="oiStage" aria-live="polite" style="min-height:145px">
      <div class="meta">
        <span class="lab" id="oiLab">Entrenador de oído</span>
        <div class="now"><span class="chordnow" id="oiTitle" style="font-size:2.6rem">?</span></div>
        <span class="sub" id="oiSub">Pulsa Escuchar y elige lo que oyes.</span>
      </div>
    </div>
    <div id="oiMelBox" class="stack" style="gap:8px" hidden>
      <div class="row between" style="gap:8px;flex-wrap:wrap">
        <span class="note" id="oiMelProg">Nota 1 de 4</span>
        <div class="row" style="gap:6px">
          <button class="btn small" id="oiMelHint">💡 Pista</button>
          <button class="btn small" id="oiMelMic">🎤 Escuchar mi guitarra</button>
        </div>
      </div>
      <div class="fret-wrap" id="oiMelFret"></div>
    </div>
    <div class="ear-opts" id="oiOpts"></div>
    <div class="deck-ctl">
      <button class="btn" id="oiPlay" data-primary>▶ Escuchar</button>
      <button class="btn primary" id="oiNext">Siguiente</button>
    </div>
   </div>
  </div>
  </div>
  <div class="col">
  <div class="panel" id="oiStats"></div>
  <div class="panel">
    <div class="label">Por qué acelera tu aprendizaje</div>
    <p class="note">Reconocer si un acorde es mayor, menor o séptima, medir saltos de trastes de oído y distinguir las progresiones clásicas te permite sacar canciones sin depender siempre de una tablatura.</p>
  </div>
  </div>
  </div>`;
  fb = new Feedback($("#oiStage", el));
  el.querySelectorAll("[data-om]").forEach(b => b.onclick = () => {
    O.mode = b.dataset.om;
    nextQuestion(false);
  });
  $("#oiPlay", el).onclick = () => {
    if (!O.q) O.q = makeQuestion(O.mode);
    if (!O.started) { O.started = true; practiceStart("oido"); }
    O.q.play();
  };
  $("#oiNext", el).onclick = () => nextQuestion(true);
  $("#oiMelHint", el).onclick = () => {
    if (!O.q || O.q.mode !== "melodia") return;
    O.hintLvl = Math.min(2, O.hintLvl + 1);
    render();
  };
  $("#oiMelMic", el).onclick = toggleMelMic;
  $("#oiMelFret", el).onclick = e => {
    const g = e.target.closest(".fb-note[data-midi]"); if (!g || O.answered) return;
    const m = +g.dataset.midi;
    A.pluck(m, 0, .38, .9, { tone: "limpia" });
    checkMelNote(m);
  };
  nextQuestion(false);
}

function stopMelMic() {
  O.micOn = false;
  if (O.micIv) { clearInterval(O.micIv); O.micIv = null; }
  const b = el && $("#oiMelMic", el);
  if (b) { b.textContent = "🎤 Escuchar mi guitarra"; b.classList.remove("primary"); }
}
async function toggleMelMic() {
  if (O.micOn) { stopMelMic(); return; }
  if (!(await A.micOn())) { toast(A.mic.error || "Sin micrófono"); return; }
  O.micOn = true;
  const b = $("#oiMelMic", el);
  b.textContent = "🎤 Escuchando…"; b.classList.add("primary");
  let lastHit = 0;
  O.micIv = setInterval(() => {
    if (!O.micOn || O.answered || O.q?.mode !== "melodia") return;
    if (performance.now() - lastHit < 420) return;
    const p = A.pitch({ minF: 80, maxF: 1200 });
    if (!p.f || p.clarity < .82) return;
    const midi = Math.round(69 + 12 * Math.log2(p.f / 440));
    const target = O.q.seq[O.melPos];
    if (Math.abs((midi % 12) - (target % 12)) === 0) {
      lastHit = performance.now();
      checkMelNote(target);
    }
  }, 55);
}
function checkMelNote(midi) {
  if (O.answered || !O.q || O.q.mode !== "melodia") return;
  const target = O.q.seq[O.melPos];
  if ((midi % 12) === (target % 12)) {
    O.melPos++;
    fb.show("ok");
    if (O.melPos >= O.q.seq.length) {
      stopMelMic();
      answer("melodia");
    } else render();
  } else {
    fb.show("wrong");
    toast(`Tocaste ${NOTES[midi % 12]} — vuelve a escuchar la frase`);
  }
}

export function stopOido() {
  stopMelMic();
  if (O.started) { O.started = false; practiceEnd("oido"); }
}

function nextQuestion(autoplay) {
  stopMelMic();
  O.q = makeQuestion(O.mode);
  O.answered = false;
  O.melPos = 0;
  O.hintLvl = 0;
  fb?.reset();
  render();
  if (autoplay) {
    if (!O.started) { O.started = true; practiceStart("oido"); }
    O.q.play();
  }
}

function answer(optId) {
  if (O.answered || !O.q) return;
  O.answered = true;
  if (!O.started) { O.started = true; practiceStart("oido"); }
  const ok = optId === O.q.answer;
  const st = stats();
  st.intentos++;
  O.sessionTot++;
  if (ok) {
    st.aciertos++;
    O.sessionOk++;
    O.streak++;
    st.mejorRacha = Math.max(st.mejorRacha || 0, O.streak);
    fb.show("ok");
  } else {
    O.streak = 0;
    fb.show("wrong");
  }
  save();
  render(optId);
}

function render(chosen = null) {
  if (!el || !O.q) return;
  el.querySelectorAll("[data-om]").forEach(b => b.setAttribute("aria-checked", b.dataset.om === O.mode));
  $("#oiLab", el).textContent = O.answered ? (chosen === O.q.answer ? "¡Correcto!" : "Casi…") : O.q.prompt;
  swapText($("#oiTitle", el), O.answered ? O.q.reveal : "?");
  $("#oiSub", el).textContent = O.answered ? O.q.explain : "Escucha con atención y elige la respuesta.";
  $("#oiPlay", el).textContent = "▶ Repetir";
  $("#oiPlay", el).toggleAttribute("data-primary", !O.answered);
  $("#oiNext", el).toggleAttribute("data-primary", O.answered);

  const isMel = O.q.mode === "melodia";
  $("#oiMelBox", el).hidden = !isMel;
  $("#oiOpts", el).hidden = isMel;
  if (isMel) {
    const seq = O.q.seq;
    const solved = seq.slice(0, O.melPos).map(m => NOTES[m % 12]).join(" – ");
    const dots = seq.map((m, i) => i < O.melPos ? NOTES[m % 12] : (O.hintLvl >= 2 || (O.hintLvl === 1 && i === O.melPos) ? `(${NOTES[m % 12]})` : "?")).join("  ·  ");
    swapText($("#oiTitle", el), O.answered ? O.q.reveal : dots);
    $("#oiSub", el).textContent = O.answered ? O.q.explain : "Toca cada nota en tu guitarra (con micrófono) o haz clic en el diapasón.";
    $("#oiMelProg", el).textContent = O.answered ? "¡Frase completa sacada de oído!" : `Encontradas ${O.melPos} de ${seq.length}${solved ? " (" + solved + ")" : ""}`;
    const hl = O.hintLvl >= 1 && !O.answered ? new Set([seq[O.melPos] % 12]) : null;
    $("#oiMelFret", el).innerHTML = fretboard({ root: 9, intervals: [0, 3, 5, 7, 10], from: 4, to: 9, highlight: hl });
  } else {
    const box = $("#oiOpts", el);
    box.innerHTML = O.q.options.map(o => {
      const cls = !O.answered ? "" : o.id === O.q.answer ? "ok" : o.id === chosen ? "wrong" : "";
      return `<button class="btn ear-opt ${cls}" data-ans="${esc(o.id)}" ${O.answered ? "disabled" : ""}>${esc(o.label)}</button>`;
    }).join("");
    box.querySelectorAll("[data-ans]").forEach(b => b.onclick = () => answer(b.dataset.ans));
  }

  const st = stats(), pct = st.intentos ? Math.round(st.aciertos / st.intentos * 100) : 0;
  $("#oiStats", el).innerHTML = `
    <div class="row between"><div class="label">Tu oído</div><span class="chip acc">Racha: ${O.streak}</span></div>
    <div class="stats" style="grid-template-columns:repeat(3,minmax(0,1fr))">
      <div class="stat"><b>${st.aciertos}</b><span>aciertos</span></div>
      <div class="stat"><b>${st.intentos ? pct + "%" : "—"}</b><span>precisión</span></div>
      <div class="stat"><b>${st.mejorRacha || 0}</b><span>mejor racha</span></div>
    </div>
    ${O.sessionTot ? `<p class="note">En esta sesión: ${O.sessionOk} de ${O.sessionTot} correctas.</p>` : `<p class="note">Meta sugerida: 5 minutos diarios antes de tocar canciones.</p>`}`;
}

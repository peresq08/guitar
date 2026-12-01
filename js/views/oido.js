// Entrenador de oído aplicado a la guitarra:
// 1) Cualidad de acordes (Mayor, Menor, 7ª, Power chord)
// 2) Intervalos en trastes (con referencia musical)
// 3) Progresiones reales de canciones
import { data, save, esc, practiceStart, practiceEnd, $ } from "../store.js";
import { CHORDS, NOTES } from "../chords.js";
import * as A from "../audio.js";
import { Feedback, swapText } from "../ui/highway.js";

let el, fb;
const O = { mode: "calidad", q: null, answered: false, streak: 0, sessionOk: 0, sessionTot: 0, started: false };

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
      </div>
    </div>
    <div class="stage dstage" id="oiStage" aria-live="polite" style="min-height:145px">
      <div class="meta">
        <span class="lab" id="oiLab">Entrenador de oído</span>
        <div class="now"><span class="chordnow" id="oiTitle" style="font-size:2.6rem">?</span></div>
        <span class="sub" id="oiSub">Pulsa Escuchar y elige lo que oyes.</span>
      </div>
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
  nextQuestion(false);
}

export function stopOido() {
  if (O.started) { O.started = false; practiceEnd("oido"); }
}

function nextQuestion(autoplay) {
  O.q = makeQuestion(O.mode);
  O.answered = false;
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

  const box = $("#oiOpts", el);
  box.innerHTML = O.q.options.map(o => {
    const cls = !O.answered ? "" : o.id === O.q.answer ? "ok" : o.id === chosen ? "wrong" : "";
    return `<button class="btn ear-opt ${cls}" data-ans="${esc(o.id)}" ${O.answered ? "disabled" : ""}>${esc(o.label)}</button>`;
  }).join("");
  box.querySelectorAll("[data-ans]").forEach(b => b.onclick = () => answer(b.dataset.ans));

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

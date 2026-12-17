// Cursos Guiados Progresivos (4 rutas · 24 lecciones: de Cero hasta el Método Hendrix y Virtuosismo).
// Cada lección abre exactamente la herramienta, tab, pista de Jam o laboratorio correspondiente.
import { data, save, toast, esc, $ } from "./store.js";
import { sheet, close as closeSheet } from "./ui/calib.js";

export const COURSES = [
  {
    id: "cero",
    title: "Curso 1 · De Cero a tus Primeras Canciones",
    level: "Principiante",
    desc: "Afinación, acordes abiertos sin trasteo, cambios con dedo ancla, rasgueo pop y tu primer riff.",
    lessons: [
      { id: "c1-1", name: "Afina tu guitarra y calibra el oído", tip: "Usa el afinador con las 6 cuerdas al aire hasta iluminar todas en verde.", action: { view: "afinador" } },
      { id: "c1-2", name: "Acordes limpios: Em, Am, C, G y D", tip: "Escanea cuerda por cuerda en Acordes para eliminar zumbidos.", action: { view: "acordes", opts: { chord: "Em" } } },
      { id: "c1-3", name: "Cambios rápidos con dedo ancla (Am ↔ C)", tip: "Deja fijos los dedos 1 y 2; mueve solo el anular. Activa Banda en Con clic.", action: { view: "practicar", opts: { tab: "cambios", pair: ["Am", "C"], mode: "guia" } } },
      { id: "c1-4", name: "Rasgueo Pop básico con péndulo continuo", tip: "Mantén la mano derecha bajando y subiendo sin parar sobre batería y bajo.", action: { view: "practicar", opts: { tab: "rasgueo", pattern: "pop" } } },
      { id: "c1-5", name: "Tu primera canción completa en Secuencias", tip: "Toca con banda multipista y tempo automático desde 65 BPM.", action: { view: "practicar", opts: { tab: "secuencia" } } },
      { id: "c1-6", name: "Tu primer riff clásico: Seven Nation Army", tip: "Aprende nota por nota y luego sube la velocidad con Con tempo.", action: { view: "practicar", opts: { tab: "tabs", tabId: "riff-seven-nation" } } },
    ],
  },
  {
    id: "ritmo",
    title: "Curso 2 · Guitarra Rítmica y Groove de Estudio",
    level: "Intermedio",
    desc: "Domina la cejilla, grooves funk y blues shuffle, palm-mute metalero y transposición con capo.",
    lessons: [
      { id: "c2-1", name: "Cejilla limpia sin dolor: F y Bm", tip: "Usa el costado del índice cerca del traste y revisa cuerda por cuerda.", action: { view: "acordes", opts: { chord: "F" } } },
      { id: "c2-2", name: "Funk en semicorcheas y golpes apagados (chuck)", tip: "Activa Banda en Rasgueo para sentir las ghost notes en la tarola.", action: { view: "practicar", opts: { tab: "rasgueo", pattern: "funk2" } } },
      { id: "c2-3", name: "Shuffle de blues con swing real", tip: "Piensa en tresillos largo-corto ('tum-ta, tum-ta') junto al bajo boogie.", action: { view: "practicar", opts: { tab: "rasgueo", pattern: "shuffle" } } },
      { id: "c2-4", name: "Galope heavy metal con Palm Mute", tip: "Apoya la palma justo en el puente y mantén la muñeca relajada.", action: { view: "practicar", opts: { tab: "rasgueo", pattern: "galope" } } },
      { id: "c2-5", name: "Simplificar cualquier canción con Capo fácil", tip: "Prueba el botón ✨ Capo fácil en Secuencias para eliminar cejillas.", action: { view: "practicar", opts: { tab: "secuencia" } } },
      { id: "c2-6", name: "Riff de rock con púa alterna: Back in Black", tip: "Activa el Mástil en vivo (15 trastes) y Rampa de 70% a 100%.", action: { view: "practicar", opts: { tab: "tabs", tabId: "riff-back-in-black", tabMode: "tempo" } } },
    ],
  },
  {
    id: "hendrix",
    title: "Curso 3 · El Método Hendrix: CAGED, Dobles Cuerdas y Expresión",
    level: "Avanzado",
    desc: "Mapea todo el mástil, adorna acordes como en Little Wing, clava tus bends y toca sobre los cambios.",
    lessons: [
      { id: "c3-1", name: "Las 5 formas CAGED conectadas en 15 trastes", tip: "Explora C, A, G, E y D en Mi y observa dónde cae cada tónica y 3ª.", action: { tool: "mastery", arg: "caged" } },
      { id: "c3-2", name: "Tríadas en cuerdas 1–2–3 y adornos Hendrix", tip: "Escucha las 3 inversiones y los hammer-ons de 9ª/11ª/13ª en Academia.", action: { tool: "mastery", arg: "caged" } },
      { id: "c3-3", name: "Masterclass: Dobles cuerdas estilo Little Wing", tip: "Aprende las ornamentaciones sobre Em – G – Am – Em en Tabs.", action: { view: "practicar", opts: { tab: "tabs", tabId: "ej-hendrix-double" } } },
      { id: "c3-4", name: "Masterclass: Acorde Hendrix (E7#9) y groove", tip: "Mezcla acordes agresivos con respuestas rápidas en pentatónica.", action: { view: "practicar", opts: { tab: "tabs", tabId: "ej-hendrix-purple" } } },
      { id: "c3-5", name: "Bends exactos a +200 cents (Hendrix / Gilmour)", tip: "Usa el medidor en vivo por micrófono hasta clavar 5 bends seguidos.", action: { tool: "mastery", arg: "bends" } },
      { id: "c3-6", name: "Improvisar sobre cambios en Jam (Little Wing)", tip: "Activa 'Solo arpegio del acorde' y 'Escucha y repite' en Jam.", action: { view: "practicar", opts: { tab: "jam" } } },
    ],
  },
  {
    id: "virtuoso",
    title: "Curso 4 · Virtuosismo, Velocidad y Composición",
    level: "Pro",
    desc: "Alternate picking neoclásico, legato fluido, sweep picking, tapping, armonía y tu propia música.",
    lessons: [
      { id: "c4-1", name: "Alternate Picking neoclásico con Rampa 60→100%", tip: "Enfócate en movimientos mínimos de púa ↓/↑ y sube +5% cada 2 vueltas.", action: { view: "practicar", opts: { tab: "tabs", tabId: "ej-alt-neo", tabMode: "tempo" } } },
      { id: "c4-2", name: "Legato fluido (3 notas por cuerda)", tip: "Consigue que los hammer-ons y pull-offs suenen al mismo volumen que la púa.", action: { view: "practicar", opts: { tab: "tabs", tabId: "ej-legato-3nps" } } },
      { id: "c4-3", name: "Sweep Picking: arpegios barridos Am – F – G", tip: "Un solo movimiento fluido de púa hacia abajo y arriba sin que se encimen notas.", action: { view: "practicar", opts: { tab: "tabs", tabId: "ej-sweep-am" } } },
      { id: "c4-4", name: "Tapping a dos manos (estilo Van Halen)", tip: "Mantén las cuerdas vecinas silenciadas con la palma derecha.", action: { view: "practicar", opts: { tab: "tabs", tabId: "ej-tapping-vh" } } },
      { id: "c4-5", name: "Círculo de Quintas: arma tus progresiones", tip: "Elige una tonalidad, prueba progresiones y llévalas directo a Jam.", action: { tool: "mastery", arg: "armonia" } },
      { id: "c4-6", name: "Compón y graba tu propia pista (Looper + Tabs)", tip: "Escribe un riff en el Compositor y graba 4 capas en el Looper Estéreo.", action: { tool: "looper" } },
    ],
  },
];

const doneMap = () => (data.cursos = data.cursos || {});
export function courseProgress(c) {
  const m = doneMap();
  const done = c.lessons.filter(l => m[l.id]).length;
  return { done, total: c.lessons.length, pct: Math.round((done / c.lessons.length) * 100) };
}
export function totalCourseProgress() {
  const m = doneMap();
  const all = COURSES.flatMap(c => c.lessons);
  const done = all.filter(l => m[l.id]).length;
  return { done, total: all.length };
}

function launchLesson(lesson) {
  const a = lesson.action || {};
  if (a.tool) {
    window.dispatchEvent(new CustomEvent("riff:open-tool", { detail: { tool: a.tool, arg: a.arg } }));
    return;
  }
  if (a.view) {
    window.dispatchEvent(new CustomEvent("riff:go", { detail: { view: a.view, opts: a.opts || {} } }));
  }
}

export function openCourses(focusId = null) {
  let activeId = focusId || COURSES[0].id;
  const { body } = sheet("Cursos Guiados · De Cero a Hendrix", () => {});
  body.closest(".sheet").classList.add("wide");

  const render = () => {
    const c = COURSES.find(x => x.id === activeId) || COURSES[0];
    const m = doneMap(), pr = courseProgress(c);
    body.innerHTML = `
      <div class="cr-tabs">${COURSES.map(x => {
        const p = courseProgress(x);
        return `<button type="button" class="cr-tab ${x.id === c.id ? "on" : ""}" data-cid="${x.id}">
          <small>${esc(x.level)}</small><b>${esc(x.title.replace(/^Curso \d+ · /, ""))}</b>
          <span class="num">${p.done}/${p.total}</span>
        </button>`;
      }).join("")}</div>
      <div class="panel" style="gap:8px">
        <div class="row between"><h3>${esc(c.title)}</h3><span class="chip ${pr.done === pr.total ? "good" : "acc"}">${pr.done}/${pr.total} completadas (${pr.pct}%)</span></div>
        <p class="note">${esc(c.desc)}</p>
        <div class="bar ${pr.done === pr.total ? "good" : ""}"><div style="width:${pr.pct}%"></div></div>
      </div>
      <ol class="cr-list">${c.lessons.map((l, i) => {
        const ok = !!m[l.id];
        return `<li class="cr-item ${ok ? "done" : ""}">
          <button type="button" class="check ${ok ? "on" : ""}" data-ldone="${l.id}" aria-label="Marcar lección completada">${ok ? `<svg viewBox="0 0 16 16"><path d="M3 8.5l3 3 7-7"/></svg>` : ""}</button>
          <div class="cr-info"><b>${i + 1}. ${esc(l.name)}</b><small>${esc(l.tip)}</small></div>
          <button type="button" class="btn small primary" data-lgo="${l.id}">▶ Practicar</button>
        </li>`;
      }).join("")}</ol>
      <div class="row sheet-foot"><button class="btn primary" data-close>Cerrar</button></div>`;

    body.querySelectorAll("[data-cid]").forEach(b => b.onclick = () => { activeId = b.dataset.cid; render(); });
    body.querySelectorAll("[data-ldone]").forEach(b => b.onclick = () => {
      const id = b.dataset.ldone;
      if (m[id]) delete m[id]; else m[id] = new Date().toISOString();
      save(); render();
      if (m[id]) toast("Lección completada ✓");
    });
    body.querySelectorAll("[data-lgo]").forEach(b => b.onclick = () => {
      const l = c.lessons.find(x => x.id === b.dataset.lgo); if (!l) return;
      closeSheet();
      launchLesson(l);
    });
  };
  render();
}

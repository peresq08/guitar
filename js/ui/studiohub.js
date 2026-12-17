// Lanzador unificado de herramientas del Estudio (acceso en 1 clic desde cualquier vista + atajos de teclado).
import { esc } from "../store.js";
import { sheet, close as closeSheet } from "./calib.js";

const TOOLS = [
  { id: "mastery", arg: "caged", icon: "🎸", key: "A", title: "Academia Maestra (Nivel Hendrix)", desc: "Sistema CAGED en 15 trastes, tríadas, Círculo de Quintas y medidor de Bends en vivo." },
  { id: "licks", icon: "🔥", key: "K", title: "30 Licks Legendarios", desc: "Frases de Hendrix, B.B. King, SRV, Gilmour, Slash, Metallica y Funk transponibles a 12 tonos." },
  { id: "pedalboard", icon: "🎛️", key: "P", title: "Pedalera & Rack de Estudio", desc: "EQ 3 bandas, Reverb, Delay BPM, Auto-Wah Voodoo, Tremolo, Cab 4×12 IR y Ampli en Vivo." },
  { id: "looper", icon: "🔁", key: "L", title: "Looper Estéreo · 4 Pistas", desc: "Graba capas sincronizadas con batería guía, forma de onda en vivo y exportación a WAV." },
  { id: "composer", icon: "✍️", key: "E", title: "Compositor de Tabs & Riffs", desc: "Escribe riffs en cuadrícula visual de 6 cuerdas con técnicas, genera ideas y practícalos." },
  { id: "slowdowner", icon: "🎧", key: "W", title: "Audio A–B (Slowdowner Pro)", desc: "Suelta cualquier MP3/WAV, baja la velocidad sin desafinar, enfoca la guitarra y marca loops." },
  { id: "courses", icon: "🎓", key: "C", title: "Cursos Guiados (De Cero a Hendrix)", desc: "4 rutas progresivas con 24 lecciones paso a paso desde tu primer acorde hasta virtuosismo." },
];

export function openStudioHub() {
  const { body } = sheet("Estudio Riff · Herramientas Maestras", () => {});
  body.closest(".sheet").classList.add("wide");
  body.innerHTML = `
    <p class="sheet-lead">Todas las herramientas de estudio en un solo lugar. También puedes abrirlas en cualquier momento con su atajo de teclado.</p>
    <div class="hub-grid">${TOOLS.map(t => `
      <button type="button" class="hub-card" data-htool="${t.id}" data-harg="${esc(t.arg || "")}">
        <div class="row between"><span class="hub-ic">${t.icon}</span><kbd>${t.key}</kbd></div>
        <b>${esc(t.title)}</b>
        <small>${esc(t.desc)}</small>
      </button>`).join("")}</div>
    <div class="row sheet-foot"><button class="btn primary" data-close>Cerrar</button></div>`;

  body.querySelectorAll("[data-htool]").forEach(b => b.onclick = () => {
    const tool = b.dataset.htool, arg = b.dataset.harg || null;
    closeSheet();
    window.dispatchEvent(new CustomEvent("riff:open-tool", { detail: { tool, arg } }));
  });
}

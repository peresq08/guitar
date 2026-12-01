// Escáner de limpieza cuerda por cuerda: verifica con el micrófono que cada cuerda activa de un acorde
// suene limpia y afinada (sin trastear ni quedar apagada).
import { data, save, toast, esc, $ } from "../store.js";
import { CHORDS, STD, STRING_NAMES, NOTES, diagram } from "../chords.js";
import * as A from "../audio.js";
import { sheet } from "./calib.js";

export function openChordScan(chordName, { onDone } = {}) {
  const c = CHORDS[chordName];
  if (!c) return;
  let iv = null, running = false, pauseUntil = 0;
  const cleanup = () => {
    clearInterval(iv); iv = null; running = false;
    A.keepAwake(false);
  };
  const { body, state } = sheet(`Limpieza: ${chordName}`, cleanup);
  const rows = [...c.f].map((ch, i) => {
    const active = ch !== "x";
    const targetMidi = active ? STD[i] + +ch : null;
    const note = active ? NOTES[((targetMidi % 12) + 12) % 12] : "✕";
    return {
      i,
      sNum: 6 - i,
      sName: STRING_NAMES[i],
      fret: ch,
      active,
      targetMidi,
      note,
      status: active ? "wait" : "mute",
    };
  });
  const firstActive = rows.findIndex(r => r.active);
  let curIdx = firstActive, hits = 0, badFrames = 0, muddyFrames = 0, finished = false;
  if (curIdx >= 0) rows[curIdx].status = "cur";

  body.innerHTML = `
    <div class="scan-head">
      ${diagram(chordName)}
      <div class="stack" style="flex:1;min-width:180px">
        <p class="sheet-lead" style="margin:0">Arma <b>${esc(chordName)}</b> y toca cuerda por cuerda (de la 6ª a la 1ª) sin mover la mano. La app verifica que ninguna suene apagada ni trasteando.</p>
        <div class="scan-say" id="scSay">Pulsa <b>Empezar escáner</b> para revisar cuerda por cuerda.</div>
        <div class="bar lvlbar"><div id="scLvl" class="lvl"></div><i id="scGate"></i></div>
      </div>
    </div>
    <ul class="scan-list" id="scList"></ul>
    <div class="row sheet-foot">
      <button class="btn small" id="scHear">🔊 Escuchar cuerda</button>
      <button class="btn small" id="scSkip" hidden>Saltar cuerda</button>
      <button class="btn primary" id="scStart" style="margin-left:auto">Empezar escáner</button>
    </div>`;

  const paintList = () => {
    const list = $("#scList", body);
    if (!list) return;
    list.innerHTML = rows.map(r => {
      const tag = r.status === "mute" ? "No se toca (✕)"
        : r.status === "ok" ? "Limpia ✓"
        : r.status === "cur" ? (running ? "Toca esta ahora…" : "Siguiente")
        : r.status === "warn" ? "Apagada / revisar"
        : "Pendiente";
      return `<li class="scan-row ${r.status}">
        <span class="scan-str">${r.sNum}ª · ${esc(r.sName)}</span>
        <span class="scan-fret">${r.active ? (r.fret === "0" ? "al aire" : `traste ${r.fret}`) : "✕"} <b>${r.active ? esc(r.note) : ""}</b></span>
        <span class="scan-st">${tag}</span>
      </li>`;
    }).join("");
  };

  const advance = (ok = true) => {
    if (curIdx < 0) return;
    rows[curIdx].status = ok ? "ok" : "warn";
    hits = 0; badFrames = 0; muddyFrames = 0;
    const next = rows.findIndex((r, idx) => idx > curIdx && r.active && r.status !== "ok");
    if (next < 0) {
      const anyMissed = rows.some(r => r.active && r.status !== "ok");
      cleanup();
      finished = true;
      $("#scStart", body).textContent = "Repetir escáner";
      $("#scSkip", body).hidden = true;
      if (!anyMissed) {
        data.acordesLimpios = data.acordesLimpios || {};
        data.acordesLimpios[chordName] = Date.now();
        save();
        A.chime();
        $("#scSay", body).innerHTML = `<b style="color:var(--good)">¡${esc(chordName)} suena completamente limpio!</b> Todas las cuerdas activas pasaron la revisión.`;
        toast(`¡${chordName} marcado como limpio!`);
        onDone?.(true);
      } else {
        $("#scSay", body).textContent = "Revisión terminada. Repite el escáner para completar todas las cuerdas.";
      }
      paintList();
      return;
    }
    curIdx = next;
    rows[curIdx].status = "cur";
    pauseUntil = performance.now() + 280;
    $("#scSay", body).innerHTML = `Bien. Ahora toca la <b>${rows[curIdx].sNum}ª cuerda (${rows[curIdx].sName})</b> — ${rows[curIdx].fret === "0" ? "al aire" : "traste " + rows[curIdx].fret} (${rows[curIdx].note}).`;
    paintList();
  };

  const resetRows = () => {
    rows.forEach(r => { r.status = r.active ? "wait" : "mute"; });
    curIdx = firstActive;
    if (curIdx >= 0) rows[curIdx].status = "cur";
    hits = 0; badFrames = 0; muddyFrames = 0; finished = false;
    paintList();
  };

  const tick = () => {
    if (!running || state.cancelled || curIdx < 0) return;
    const lvl = A.level();
    const lvEl = $("#scLvl", body), gtEl = $("#scGate", body);
    if (lvEl) lvEl.style.width = Math.round(A.meterPos(lvl) * 100) + "%";
    if (gtEl) gtEl.style.left = Math.round(A.meterPos(A.gate()) * 100) + "%";
    if (performance.now() < pauseUntil) return;

    const row = rows[curIdx];
    const p = A.pitch({ minF: 65, maxF: 1100 });
    if (p.f && p.clarity >= .74) {
      const a4 = data.ajustes.a4 || 440;
      const midi = 69 + 12 * Math.log2(p.f / a4);
      const diff = Math.abs(midi - row.targetMidi);
      if (diff < .48) {
        hits++; badFrames = 0; muddyFrames = 0;
        if (hits >= 3) advance(true);
      } else if (diff >= .8) {
        hits = Math.max(0, hits - 1);
        const prevRow = rows.slice(0, curIdx).reverse().find(r => r.active);
        const ringingPrev = prevRow && Math.abs(midi - prevRow.targetMidi) < .55;
        if (!ringingPrev) {
          badFrames++;
          if (badFrames >= 6) {
            const heardNote = NOTES[((Math.round(midi) % 12) + 12) % 12];
            $("#scSay", body).textContent = `Escucho ${heardNote} en vez de ${row.note}: revisa que estés tocando la ${row.sNum}ª cuerda en el ${row.fret === "0" ? "aire" : "traste " + row.fret}.`;
          }
        }
      }
    } else if (lvl > A.gate() * 1.3) {
      muddyFrames++;
      if (muddyFrames >= 9) {
        $("#scSay", body).textContent = `La ${row.sNum}ª cuerda suena apagada o trasteando: acerca el dedo al traste y arquea la falange sin rozar las demás.`;
      }
    }
  };

  const toggle = async () => {
    if (running) {
      cleanup();
      $("#scStart", body).textContent = "Reanudar";
      $("#scSkip", body).hidden = true;
      $("#scSay", body).textContent = "Escáner en pausa.";
      return;
    }
    if (finished) resetRows();
    const startBtn = $("#scStart", body);
    startBtn.disabled = true;
    $("#scSay", body).textContent = "Silencia las cuerdas un segundo mientras mido el ruido…";
    const ok = await A.micOn();
    startBtn.disabled = false;
    if (!ok) {
      $("#scSay", body).textContent = A.mic.error || "No se pudo activar el micrófono.";
      return;
    }
    running = true;
    pauseUntil = performance.now() + 120;
    A.keepAwake(true);
    startBtn.textContent = "Detener";
    $("#scSkip", body).hidden = false;
    if (curIdx >= 0) $("#scSay", body).innerHTML = `Toca la <b>${rows[curIdx].sNum}ª cuerda (${rows[curIdx].sName})</b> — ${rows[curIdx].fret === "0" ? "al aire" : "traste " + rows[curIdx].fret} (${rows[curIdx].note}).`;
    paintList();
    clearInterval(iv);
    iv = setInterval(tick, 55);
  };

  $("#scStart", body).onclick = toggle;
  $("#scSkip", body).onclick = () => { if (running) advance(false); };
  $("#scHear", body).onclick = () => {
    const r = curIdx >= 0 ? rows[curIdx] : rows.find(x => x.active);
    if (r) A.pluck(r.targetMidi, 0, .42, 1.4);
  };
  paintList();
}

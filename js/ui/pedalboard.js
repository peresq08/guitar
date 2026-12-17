// Pedalera y Rack de Estudio en tiempo real: EQ maestro de 3 bandas, Reverb de sala,
// Delay estéreo, 6 presets de estudio, analizador de espectro en vivo y monitor de guitarra real.
import { esc, toast, $ } from "../store.js";
import * as A from "../audio.js";
import { sheet } from "./calib.js";

let raf = 0;

function playSampleRiff(tone) {
  const a = A.ctx(); if (!a) return;
  A.setDelayBpm(104, .75);
  const t0 = a.currentTime + .04;
  if (tone === "metal" || tone === "crunch") {
    const seq = [[40, 0, true], [47, 0, true], [40, .2, true], [43, .4, false], [45, .6, false], [47, .8, false], [52, 1.05, false]];
    seq.forEach(([m, dt, pm]) => A.pluck(m, t0 + dt, .36, .65, { tone, pm, delay: pm ? 0 : .22 }));
  } else {
    const seq = [40, 47, 52, 56, 59, 64, 59, 56];
    seq.forEach((m, i) => A.pluck(m, t0 + i * .16, .34, 1.3, { tone, delay: tone === "chorus" || tone === "limpia" ? .28 : .1 }));
  }
}

export function openPedalboard() {
  const fx0 = A.getStudioFx();
  let previewTone = fx0.tone || "acustica";
  let liveCfg = { tone: "crunch", drive: 5, level: .7 };

  const { body } = sheet("Pedalera y Rack de Estudio", () => {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  });
  body.closest(".sheet").classList.add("wide");

  body.innerHTML = `
    <div class="pb-top">
      <canvas id="pbViz" class="pb-viz" width="640" height="58" aria-label="Analizador de espectro en vivo"></canvas>
      <div class="row between" style="gap:8px;flex-wrap:wrap">
        <div class="pb-presets" id="pbPresets">${A.STUDIO_PRESETS.map(p => `<button class="btn small ${fx0.id === p.id ? "primary" : ""}" data-pre="${p.id}">${esc(p.name)}</button>`).join("")}</div>
        <button class="btn small" id="pbTest">▶ Probar tono</button>
      </div>
    </div>
    <div class="pb-grid">
      <div class="pb-pedal eq">
        <div class="pb-head"><span class="pb-led on"></span><b>AMP EQ MAESTRO</b><small>3 bandas</small></div>
        <label class="pb-knob"><span>Bajos</span><input type="range" id="pbLow" min="-8" max="8" step="0.5" value="${fx0.eqLow}"><b id="pbLowV">${fx0.eqLow} dB</b></label>
        <label class="pb-knob"><span>Medios</span><input type="range" id="pbMid" min="-8" max="8" step="0.5" value="${fx0.eqMid}"><b id="pbMidV">${fx0.eqMid} dB</b></label>
        <label class="pb-knob"><span>Agudos</span><input type="range" id="pbHigh" min="-8" max="8" step="0.5" value="${fx0.eqHigh}"><b id="pbHighV">${fx0.eqHigh} dB</b></label>
        <label class="pb-knob"><span>Master</span><input type="range" id="pbMaster" min="0.3" max="1.3" step="0.05" value="${fx0.master ?? 1}"><b id="pbMasterV">${Math.round((fx0.master ?? 1) * 100)}%</b></label>
      </div>

      <div class="pb-pedal rev">
        <div class="pb-head"><span class="pb-led ${fx0.reverbOn !== false ? "on" : ""}" id="pbRevLed"></span><b>REVERB SALA</b><label class="switch" style="margin-left:auto;font-size:.8rem"><input type="checkbox" id="pbRevOn" ${fx0.reverbOn !== false ? "checked" : ""}> ON</label></div>
        <label class="pb-knob"><span>Ambiente</span><input type="range" id="pbRev" min="0" max="0.85" step="0.02" value="${fx0.reverb ?? .24}"><b id="pbRevV">${Math.round((fx0.reverb ?? .24) * 100)}%</b></label>
        <p class="note">Simula un cuarto acústico real alrededor de las guitarras, el piano y la batería.</p>
      </div>

      <div class="pb-pedal dly">
        <div class="pb-head"><span class="pb-led ${(fx0.delayMix ?? .65) > .02 ? "on" : ""}" id="pbDlyLed"></span><b>DELAY ESTÉREO</b><small>Sync BPM</small></div>
        <label class="pb-knob"><span>Mezcla</span><input type="range" id="pbDlyMix" min="0" max="1" step="0.05" value="${fx0.delayMix ?? .65}"><b id="pbDlyMixV">${Math.round((fx0.delayMix ?? .65) * 100)}%</b></label>
        <label class="pb-knob"><span>Repeticiones</span><input type="range" id="pbDlyFb" min="0" max="0.65" step="0.05" value="${fx0.delayFb ?? .26}"><b id="pbDlyFbV">${Math.round((fx0.delayFb ?? .26) * 100)}%</b></label>
        <p class="note">Se sincroniza automáticamente al tempo en Jam y en los punteos solistas.</p>
      </div>

      <div class="pb-pedal wah">
        <div class="pb-head"><span class="pb-led ${fx0.wahOn ? "on" : ""}" id="pbWahLed"></span><b>AUTO-WAH VOODOO</b><label class="switch" style="margin-left:auto;font-size:.8rem"><input type="checkbox" id="pbWahOn" ${fx0.wahOn ? "checked" : ""}> ON</label></div>
        <label class="pb-knob"><span>Velocidad</span><input type="range" id="pbWahRate" min="0.4" max="5" step="0.2" value="${fx0.wahRate ?? 1.8}"><b id="pbWahRateV">${(fx0.wahRate ?? 1.8).toFixed(1)} Hz</b></label>
        <p class="note">Filtro resonante estilo Hendrix / funk sobre todas las guitarras.</p>
      </div>

      <div class="pb-pedal trem">
        <div class="pb-head"><span class="pb-led ${fx0.tremOn ? "on" : ""}" id="pbTremLed"></span><b>TREMOLO + CAB 4×12</b><label class="switch" style="margin-left:auto;font-size:.8rem"><input type="checkbox" id="pbTremOn" ${fx0.tremOn ? "checked" : ""}> ON</label></div>
        <label class="pb-knob"><span>Pulso</span><input type="range" id="pbTremRate" min="1.5" max="10" step="0.3" value="${fx0.tremRate ?? 4.5}"><b id="pbTremRateV">${(fx0.tremRate ?? 4.5).toFixed(1)} Hz</b></label>
        <label class="pb-knob"><span>Profundidad</span><input type="range" id="pbTremDepth" min="0.1" max="0.9" step="0.05" value="${fx0.tremDepth ?? .45}"><b id="pbTremDepthV">${Math.round((fx0.tremDepth ?? .45) * 100)}%</b></label>
        <label class="switch" style="font-size:.82rem"><input type="checkbox" id="pbCabOn" ${fx0.cabOn !== false ? "checked" : ""}> Gabinete 4×12 IR (convolución Celestion/SM57)</label>
      </div>

      <div class="pb-pedal live">
        <div class="pb-head"><span class="pb-led ${A.isLiveAmpOn() ? "on" : ""}" id="pbLiveLed"></span><b>AMPLI EN VIVO</b><small>Guitarra real</small></div>
        <p class="note">Escucha tu guitarra eléctrica o interfaz pasando por los efectos. <b>Usa audífonos</b> para evitar acople.</p>
        <div class="row" style="gap:6px">
          <button class="btn small ${A.isLiveAmpOn() ? "primary" : ""}" id="pbLiveToggle">${A.isLiveAmpOn() ? "Apagar ampli" : "Encender ampli"}</button>
          <select id="pbLiveTone" aria-label="Tono del ampli en vivo" style="flex:1;min-height:36px;padding:4px 8px">
            <option value="limpia">Clean Fender</option>
            <option value="chorus">Chorus 80s</option>
            <option value="crunch" selected>Crunch Marshall</option>
            <option value="metal">High-Gain Metal</option>
          </select>
        </div>
        <label class="pb-knob"><span>Drive</span><input type="range" id="pbLiveDrive" min="1" max="10" step="0.5" value="${liveCfg.drive}"><b id="pbLiveDriveV">${liveCfg.drive}</b></label>
        <label class="pb-knob"><span>Nivel</span><input type="range" id="pbLiveLvl" min="0.1" max="1.2" step="0.05" value="${liveCfg.level}"><b id="pbLiveLvlV">${Math.round(liveCfg.level * 100)}%</b></label>
      </div>
    </div>
    <div class="row between sheet-foot">
      <button class="btn small ghost" id="pbReset">Restablecer estudio</button>
      <button class="btn primary" data-close>Listo</button>
    </div>`;

  const syncUi = fx => {
    $("#pbLow", body).value = fx.eqLow; $("#pbLowV", body).textContent = `${fx.eqLow > 0 ? "+" : ""}${fx.eqLow} dB`;
    $("#pbMid", body).value = fx.eqMid; $("#pbMidV", body).textContent = `${fx.eqMid > 0 ? "+" : ""}${fx.eqMid} dB`;
    $("#pbHigh", body).value = fx.eqHigh; $("#pbHighV", body).textContent = `${fx.eqHigh > 0 ? "+" : ""}${fx.eqHigh} dB`;
    $("#pbMaster", body).value = fx.master ?? 1; $("#pbMasterV", body).textContent = `${Math.round((fx.master ?? 1) * 100)}%`;
    $("#pbRevOn", body).checked = fx.reverbOn !== false;
    $("#pbRevLed", body).classList.toggle("on", fx.reverbOn !== false);
    $("#pbRev", body).value = fx.reverb ?? .24; $("#pbRevV", body).textContent = `${Math.round((fx.reverb ?? .24) * 100)}%`;
    $("#pbDlyMix", body).value = fx.delayMix ?? .65; $("#pbDlyMixV", body).textContent = `${Math.round((fx.delayMix ?? .65) * 100)}%`;
    $("#pbDlyLed", body).classList.toggle("on", (fx.delayMix ?? .65) > .02);
    $("#pbDlyFb", body).value = fx.delayFb ?? .26; $("#pbDlyFbV", body).textContent = `${Math.round((fx.delayFb ?? .26) * 100)}%`;
    $("#pbWahOn", body).checked = !!fx.wahOn; $("#pbWahLed", body).classList.toggle("on", !!fx.wahOn);
    $("#pbWahRate", body).value = fx.wahRate ?? 1.8; $("#pbWahRateV", body).textContent = `${(fx.wahRate ?? 1.8).toFixed(1)} Hz`;
    $("#pbTremOn", body).checked = !!fx.tremOn; $("#pbTremLed", body).classList.toggle("on", !!fx.tremOn);
    $("#pbTremRate", body).value = fx.tremRate ?? 4.5; $("#pbTremRateV", body).textContent = `${(fx.tremRate ?? 4.5).toFixed(1)} Hz`;
    $("#pbTremDepth", body).value = fx.tremDepth ?? .45; $("#pbTremDepthV", body).textContent = `${Math.round((fx.tremDepth ?? .45) * 100)}%`;
    $("#pbCabOn", body).checked = fx.cabOn !== false;
    body.querySelectorAll("[data-pre]").forEach(b => b.classList.toggle("primary", b.dataset.pre === fx.id));
  };

  body.querySelectorAll("[data-pre]").forEach(b => b.onclick = () => {
    const fx = A.applyStudioPreset(b.dataset.pre);
    previewTone = fx.tone || "acustica";
    syncUi(fx);
    playSampleRiff(previewTone);
  });
  $("#pbTest", body).onclick = () => playSampleRiff(previewTone);
  $("#pbReset", body).onclick = () => { const fx = A.applyStudioPreset("studio"); previewTone = fx.tone; syncUi(fx); toast("Rack restablecido a Estudio Balanceado"); };

  const bindFx = (id, key, fmt) => {
    $(id, body).oninput = e => {
      const val = e.target.type === "checkbox" ? e.target.checked : +e.target.value;
      const fx = A.setStudioFx({ id: "custom", [key]: val });
      syncUi(fx);
      if (fmt) fmt(fx);
    };
  };
  bindFx("#pbLow", "eqLow");
  bindFx("#pbMid", "eqMid");
  bindFx("#pbHigh", "eqHigh");
  bindFx("#pbMaster", "master");
  bindFx("#pbRevOn", "reverbOn");
  bindFx("#pbRev", "reverb");
  bindFx("#pbDlyMix", "delayMix");
  bindFx("#pbDlyFb", "delayFb");
  bindFx("#pbWahOn", "wahOn");
  bindFx("#pbWahRate", "wahRate");
  bindFx("#pbTremOn", "tremOn");
  bindFx("#pbTremRate", "tremRate");
  bindFx("#pbTremDepth", "tremDepth");
  bindFx("#pbCabOn", "cabOn");

  const paintLive = () => {
    const on = A.isLiveAmpOn();
    $("#pbLiveLed", body).classList.toggle("on", on);
    const btn = $("#pbLiveToggle", body);
    btn.textContent = on ? "Apagar ampli" : "Encender ampli";
    btn.classList.toggle("primary", on);
  };
  $("#pbLiveToggle", body).onclick = async () => {
    if (A.isLiveAmpOn()) { A.stopLiveAmp(); paintLive(); toast("Ampli en vivo apagado"); return; }
    const ok = await A.startLiveAmp(liveCfg);
    paintLive();
    toast(ok ? "Ampli en vivo encendido (usa audífonos)" : "No pude abrir la entrada de audio/micrófono");
  };
  $("#pbLiveTone", body).onchange = e => {
    liveCfg.tone = e.target.value;
    if (A.isLiveAmpOn()) A.startLiveAmp(liveCfg).then(paintLive);
  };
  $("#pbLiveDrive", body).oninput = e => {
    liveCfg.drive = +e.target.value; $("#pbLiveDriveV", body).textContent = String(liveCfg.drive);
    A.setLiveAmpParams(liveCfg);
  };
  $("#pbLiveLvl", body).oninput = e => {
    liveCfg.level = +e.target.value; $("#pbLiveLvlV", body).textContent = Math.round(liveCfg.level * 100) + "%";
    A.setLiveAmpParams(liveCfg);
  };

  // Visualizador de espectro en tiempo real
  const cv = $("#pbViz", body), g = cv.getContext("2d");
  const drawViz = () => {
    const w = cv.width, h = cv.height, lv = A.getAudioLevels(32);
    g.clearRect(0, 0, w, h);
    const bw = w / lv.length;
    for (let i = 0; i < lv.length; i++) {
      const v = Math.max(.05, lv[i]), bh = v * (h - 10);
      const grad = g.createLinearGradient(0, h - bh, 0, h);
      grad.addColorStop(0, v > .78 ? "#ff6a4a" : "#f2a33a");
      grad.addColorStop(1, "rgba(242,163,58,.18)");
      g.fillStyle = grad;
      g.fillRect(i * bw + 2, h - bh - 4, Math.max(2, bw - 5), bh);
    }
    raf = requestAnimationFrame(drawViz);
  };
  raf = requestAnimationFrame(drawViz);
  syncUi(fx0);
}

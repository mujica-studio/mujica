// Mujica Piano Studio — Real-Time Piano Voicing & Multi-Piano Floating Console
// Inspired by Native Instruments The Grandeur / NOIRE.
// Talks directly to MujicaPianoSynth.setPianoParam(id, val) & setProgram(ch, bank, prog)
// with zero audio dropouts and automatic localStorage persistence.

const STORAGE_KEY = "mujica_piano_studio_v1";

export const PIANO_MODELS = [
  { prog: 0, label: "Acoustic Grand", short: "Grand", preset: 0 },
  { prog: 1, label: "Bright Acoustic", short: "Bright", preset: 1 },
  { prog: 2, label: "Electric Grand", short: "E-Grand", preset: 3 },
  { prog: 3, label: "Honky-Tonk", short: "Honky", preset: 4 },
];

export const PIANO_PRESETS = [
  { id: 0, name: "Concert", values: [62, 80, 32, 55, 65, 45] },
  { id: 1, name: "Bright", values: [86, 95, 34, 50, 72, 42] },
  { id: 2, name: "Pure", values: [18, 45, 40, 65, 58, 55] },
  { id: 3, name: "Studio", values: [56, 65, 12, 38, 52, 60] },
  { id: 4, name: "Honky", values: [72, 75, 22, 45, 60, 65] },
];

export const PIANO_SLIDERS = [
  { id: 1, label: "Color", lo: "Warm", hi: "Bright" },
  { id: 2, label: "Lid", lo: "Closed", hi: "Open" },
  { id: 3, label: "Reverb", lo: "Dry", hi: "Hall" },
  { id: 4, label: "Resonance", lo: "Subtle", hi: "Lush" },
  { id: 5, label: "Dynamics", lo: "Soft", hi: "Wide" },
  { id: 6, label: "Mechanics", lo: "Clean", hi: "Felt" },
];

export const TOUCH_CURVES = [
  { id: "soft", label: "Soft" },
  { id: "normal", label: "Normal" },
  { id: "hard", label: "Hard" },
];

function clamp(v, lo, hi) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return lo;
  return n < lo ? lo : n > hi ? hi : n;
}

function normalizeTouchCurve(c) {
  return c === "soft" || c === "hard" ? c : "normal";
}

function loadState() {
  const def = {
    model: 0,
    preset: 0,
    values: PIANO_PRESETS[0].values.slice(),
    touchCurve: "normal",
    touchSens: 50,
    outputGain: 100,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw);
    const model = clamp(parsed.model ?? 0, 0, 3);
    const preset = clamp(parsed.preset ?? 0, 0, 4);
    const base = PIANO_PRESETS[preset].values;
    const values = Array.isArray(parsed.values) && parsed.values.length === 6
      ? parsed.values.map((v, i) => clamp(v ?? base[i], 0, 100))
      : base.slice();
    const touchCurve = normalizeTouchCurve(parsed.touchCurve);
    const touchSens = clamp(parsed.touchSens ?? 50, 0, 100);
    const outputGain = clamp(parsed.outputGain ?? 100, 50, 200);
    return { model, preset, values, touchCurve, touchSens, outputGain };
  } catch {
    return def;
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

function injectStyles() {
  if (document.getElementById("mujica-piano-studio-css")) return;
  const style = document.createElement("style");
  style.id = "mujica-piano-studio-css";
  style.textContent = `
#ps-wrap{position:fixed;right:14px;bottom:14px;z-index:30;font:500 11.5px/1.35 system-ui,-apple-system,Segoe UI,sans-serif;color:#E4E7EC;user-select:none;-webkit-user-select:none}
#ps-fab{display:inline-flex;align-items:center;gap:7px;padding:7px 12px;border-radius:999px;background:rgba(24,28,34,.92);border:1px solid #3A4250;color:#E4E7EC;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.45);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);transition:border-color .15s,background .15s,transform .12s;font:600 11.5px/1 system-ui,-apple-system,sans-serif}
#ps-fab:hover{border-color:#58A6FF;background:rgba(32,38,48,.96)}
#ps-fab:active{transform:scale(.97)}
#ps-fab .dot{width:7px;height:7px;border-radius:50%;background:#3FB950;box-shadow:0 0 8px rgba(63,185,80,.75)}
#ps-fab .sub{color:#9BA4B4;font-weight:500;font-size:10.5px}
#ps-panel{position:absolute;right:0;bottom:42px;width:294px;max-width:calc(100vw - 28px);background:rgba(20,23,29,.95);border:1px solid #343B47;border-radius:10px;padding:12px 13px 11px;box-shadow:0 16px 44px rgba(0,0,0,.62);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);display:none}
#ps-panel.open{display:block}
.ps-hd{display:flex;align-items:center;justify-content:space-between;margin-bottom:9px}
.ps-title{display:flex;align-items:center;gap:6px;font-weight:700;font-size:12px;letter-spacing:.03em;color:#F0F4F8}
.ps-badge{font-size:9.5px;font-weight:600;padding:1px 6px;border-radius:999px;background:rgba(63,185,80,.16);color:#56D364;border:1px solid rgba(63,185,80,.3)}
.ps-actions{display:flex;gap:5px}
.ps-btn{background:#1D222A;border:1px solid #343B47;color:#C8D0DC;border-radius:4px;padding:3px 7px;font:600 10px/1.2 system-ui,sans-serif;cursor:pointer;transition:border-color .12s,color .12s,background .12s}
.ps-btn:hover{border-color:#58A6FF;color:#FFF;background:#262D38}
.ps-sec{font-size:9.5px;font-weight:700;letter-spacing:.06em;color:#7D8796;margin:8px 0 5px;text-transform:uppercase}
.ps-grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
.ps-grid4{display:grid;grid-template-columns:repeat(2,1fr);gap:4px}
.ps-grid5{display:grid;grid-template-columns:repeat(5,1fr);gap:4px}
.ps-pill{background:#1A1E25;border:1px solid #2E3440;color:#AEB7C5;border-radius:5px;padding:5px 4px;text-align:center;font:600 10.5px/1.15 system-ui,sans-serif;cursor:pointer;transition:all .12s}
.ps-pill:hover{border-color:#4A5568;color:#E4E7EC}
.ps-pill.on{background:rgba(63,185,80,.18);border-color:#3FB950;color:#7EE787}
.ps-pill.model.on{background:rgba(88,166,255,.18);border-color:#58A6FF;color:#93C5FD}
.ps-sliders{display:flex;flex-direction:column;gap:7px;margin-top:6px}
.ps-row{display:flex;flex-direction:column;gap:2px}
.ps-row-top{display:flex;justify-content:space-between;align-items:baseline;font-size:10.5px}
.ps-row-lbl{font-weight:600;color:#D8DEE9}
.ps-row-hint{font-size:9.5px;color:#7D8796;margin-left:5px}
.ps-row-val{font-variant-numeric:tabular-nums;font-weight:700;color:#7EE787;min-width:24px;text-align:right}
.ps-range{-webkit-appearance:none;appearance:none;width:100%;height:5px;border-radius:999px;background:#2A303B;outline:none;cursor:pointer}
.ps-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:13px;height:13px;border-radius:50%;background:#E6EDF3;border:2px solid #3FB950;box-shadow:0 1px 4px rgba(0,0,0,.5);cursor:pointer}
.ps-range::-moz-range-thumb{width:13px;height:13px;border-radius:50%;background:#E6EDF3;border:2px solid #3FB950;box-shadow:0 1px 4px rgba(0,0,0,.5);cursor:pointer}
`;
  document.head.appendChild(style);
}

export function attachPianoStudio(synth, { midi = null, showToast } = {}) {
  if (typeof document === "undefined" || !synth) return null;
  injectStyles();

  const state = loadState();
  const getMidi = () => midi || synth.midiBridge || null;
  const applyMidiAndGain = () => {
    const m = getMidi();
    if (m && typeof m.setTouchCurve === "function") m.setTouchCurve(state.touchCurve);
    if (m && typeof m.setTouchSensitivity === "function") m.setTouchSensitivity(state.touchSens);
    if (typeof synth.setOutputGain === "function") synth.setOutputGain(state.outputGain / 100);
  };
  const applyAllToSynth = () => {
    synth.setProgram(0, 0, state.model);
    synth.setPianoParam(0, state.preset);
    for (let i = 0; i < 6; i++) {
      synth.setPianoParam(i + 1, state.values[i]);
    }
    applyMidiAndGain();
  };
  applyAllToSynth();

  const wrap = document.createElement("div");
  wrap.id = "ps-wrap";

  const panel = document.createElement("div");
  panel.id = "ps-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Piano Studio Controls");

  const fab = document.createElement("button");
  fab.id = "ps-fab";
  fab.type = "button";
  const updateFab = () => {
    const m = PIANO_MODELS[state.model] || PIANO_MODELS[0];
    const p = PIANO_PRESETS[state.preset] || PIANO_PRESETS[0];
    fab.innerHTML = `<span class="dot"></span><span>Piano Studio</span><span class="sub">${m.short} · ${p.name}</span>`;
  };
  updateFab();

  // Header
  const hd = document.createElement("div");
  hd.className = "ps-hd";
  hd.innerHTML = `<div class="ps-title">PIANO STUDIO <span class="ps-badge">Steinway B</span></div>`;
  const actions = document.createElement("div");
  actions.className = "ps-actions";

  const auditionBtn = document.createElement("button");
  auditionBtn.className = "ps-btn";
  auditionBtn.type = "button";
  auditionBtn.textContent = "▶ Preview";
  auditionBtn.title = "Play a Cmaj9 audition arpeggio";
  let auditionTimers = [];
  auditionBtn.addEventListener("click", () => {
    for (const id of auditionTimers) clearTimeout(id);
    auditionTimers = [];
    synth.ensure();
    const notes = [48, 55, 60, 64, 67, 71, 74];
    synth.controlChange(0, 64, 127);
    notes.forEach((n, idx) => {
      auditionTimers.push(setTimeout(() => synth.noteOn(n, 74 + idx * 4, 0), idx * 95));
      auditionTimers.push(setTimeout(() => synth.noteOff(n, 0), idx * 95 + 1500));
    });
    auditionTimers.push(setTimeout(() => synth.controlChange(0, 64, 0), 2300));
  });

  const resetBtn = document.createElement("button");
  resetBtn.className = "ps-btn";
  resetBtn.type = "button";
  resetBtn.textContent = "Reset";
  resetBtn.addEventListener("click", () => {
    const presetObj = PIANO_PRESETS[state.preset] || PIANO_PRESETS[0];
    state.values = presetObj.values.slice();
    state.touchCurve = "normal";
    state.touchSens = 50;
    state.outputGain = 100;
    synth.setPianoParam(0, state.preset);
    applyMidiAndGain();
    syncUi();
    saveState(state);
    if (showToast) showToast(`Piano Studio reset to ${presetObj.name}`);
  });

  const closeBtn = document.createElement("button");
  closeBtn.className = "ps-btn";
  closeBtn.type = "button";
  closeBtn.textContent = "✕";
  closeBtn.addEventListener("click", () => panel.classList.remove("open"));

  actions.append(auditionBtn, resetBtn, closeBtn);
  hd.append(actions);
  panel.append(hd);

  // Model selector (GM Programs 0..3)
  const modelSec = document.createElement("div");
  modelSec.className = "ps-sec";
  modelSec.textContent = "Piano Type (GM 0–3)";
  panel.append(modelSec);

  const modelGrid = document.createElement("div");
  modelGrid.className = "ps-grid4";
  const modelBtns = PIANO_MODELS.map((m) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ps-pill model";
    btn.textContent = m.label;
    btn.addEventListener("click", () => {
      synth.ensure();
      state.model = m.prog;
      state.preset = m.preset;
      state.values = PIANO_PRESETS[m.preset].values.slice();
      synth.setProgram(0, 0, m.prog);
      synth.setPianoParam(0, m.preset);
      syncUi();
      saveState(state);
      if (showToast) showToast(`Piano: ${m.label} (${PIANO_PRESETS[m.preset].name})`);
    });
    modelGrid.append(btn);
    return btn;
  });
  panel.append(modelGrid);

  // Voicing Presets
  const presetSec = document.createElement("div");
  presetSec.className = "ps-sec";
  presetSec.textContent = "Voicing Preset";
  panel.append(presetSec);

  const presetGrid = document.createElement("div");
  presetGrid.className = "ps-grid5";
  const presetBtns = PIANO_PRESETS.map((p) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ps-pill";
    btn.textContent = p.name;
    btn.addEventListener("click", () => {
      synth.ensure();
      state.preset = p.id;
      state.values = p.values.slice();
      synth.setPianoParam(0, p.id);
      syncUi();
      saveState(state);
      if (showToast) showToast(`Voicing: ${p.name}`);
    });
    presetGrid.append(btn);
    return btn;
  });
  panel.append(presetGrid);

  // 6 Live Sliders
  const sliderSec = document.createElement("div");
  sliderSec.className = "ps-sec";
  sliderSec.textContent = "Real-Time Tone Shaping";
  panel.append(sliderSec);

  const sliderWrap = document.createElement("div");
  sliderWrap.className = "ps-sliders";
  const sliderCtrls = PIANO_SLIDERS.map((s, idx) => {
    const row = document.createElement("div");
    row.className = "ps-row";

    const top = document.createElement("div");
    top.className = "ps-row-top";
    const left = document.createElement("span");
    left.innerHTML = `<span class="ps-row-lbl">${s.label}</span><span class="ps-row-hint">${s.lo} ↔ ${s.hi}</span>`;
    const valEl = document.createElement("span");
    valEl.className = "ps-row-val";
    top.append(left, valEl);

    const input = document.createElement("input");
    input.type = "range";
    input.className = "ps-range";
    input.min = "0";
    input.max = "100";
    input.step = "1";
    input.addEventListener("input", () => {
      synth.ensure();
      const v = clamp(input.value, 0, 100);
      state.values[idx] = v;
      valEl.textContent = String(v);
      synth.setPianoParam(s.id, v);
      saveState(state);
    });

    row.append(top, input);
    sliderWrap.append(row);
    return { input, valEl };
  });
  panel.append(sliderWrap);

  // MIDI Keyboard Touch Curve & Output Gain
  const kbdSec = document.createElement("div");
  kbdSec.className = "ps-sec";
  kbdSec.textContent = "MIDI Keyboard & Output";
  panel.append(kbdSec);

  const curveGrid = document.createElement("div");
  curveGrid.className = "ps-grid3";
  const curveBtns = TOUCH_CURVES.map((c) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ps-pill model";
    btn.textContent = c.label;
    btn.addEventListener("click", () => {
      state.touchCurve = c.id;
      applyMidiAndGain();
      syncUi();
      saveState(state);
      if (showToast) showToast(`MIDI Touch Curve: ${c.label}`);
    });
    curveGrid.append(btn);
    return { id: c.id, btn };
  });
  panel.append(curveGrid);

  const kbdSliders = document.createElement("div");
  kbdSliders.className = "ps-sliders";

  const makeKbdSlider = (label, lo, hi, min, max, format, onChange) => {
    const row = document.createElement("div");
    row.className = "ps-row";
    const top = document.createElement("div");
    top.className = "ps-row-top";
    const left = document.createElement("span");
    left.innerHTML = `<span class="ps-row-lbl">${label}</span><span class="ps-row-hint">${lo} ↔ ${hi}</span>`;
    const valEl = document.createElement("span");
    valEl.className = "ps-row-val";
    top.append(left, valEl);
    const input = document.createElement("input");
    input.type = "range";
    input.className = "ps-range";
    input.min = String(min);
    input.max = String(max);
    input.step = "1";
    input.addEventListener("input", () => {
      const v = clamp(input.value, min, max);
      valEl.textContent = format(v);
      onChange(v);
      saveState(state);
    });
    row.append(top, input);
    kbdSliders.append(row);
    return { input, valEl, format };
  };

  const touchCtrl = makeKbdSlider("Touch", "Heavy", "Light", 0, 100, (v) => String(v), (v) => {
    state.touchSens = v;
    applyMidiAndGain();
  });
  const gainCtrl = makeKbdSlider("Output", "-6 dB", "+6 dB", 50, 200, (v) => `${v}%`, (v) => {
    synth.ensure();
    state.outputGain = v;
    applyMidiAndGain();
  });
  panel.append(kbdSliders);

  function syncUi() {
    modelBtns.forEach((b, i) => b.classList.toggle("on", i === state.model));
    presetBtns.forEach((b, i) => b.classList.toggle("on", i === state.preset));
    sliderCtrls.forEach((c, i) => {
      c.input.value = String(state.values[i]);
      c.valEl.textContent = String(state.values[i]);
    });
    curveBtns.forEach((c) => c.btn.classList.toggle("on", c.id === state.touchCurve));
    touchCtrl.input.value = String(state.touchSens);
    touchCtrl.valEl.textContent = touchCtrl.format(state.touchSens);
    gainCtrl.input.value = String(state.outputGain);
    gainCtrl.valEl.textContent = gainCtrl.format(state.outputGain);
    updateFab();
  }
  syncUi();

  fab.addEventListener("click", () => {
    synth.ensure();
    panel.classList.toggle("open");
  });
  // Keep pointer events inside panel from triggering DAW canvas underneath
  panel.addEventListener("pointerdown", (e) => e.stopPropagation());
  fab.addEventListener("pointerdown", (e) => e.stopPropagation());
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && panel.classList.contains("open")) {
      panel.classList.remove("open");
    }
  });

  wrap.append(panel, fab);
  document.body.appendChild(wrap);

  return { state, syncUi, panel, fab };
}

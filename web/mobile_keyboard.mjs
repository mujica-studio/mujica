// Mujica Studio Multi-Touch Free Play Keyboard (`web/mobile_keyboard.mjs`)
// Low-latency multi-finger touch + glissando piano keyboard for Mobile Stage & Play Mode.
// Fires audio directly into MujicaPianoSynth (`noteOn`/`noteOff`/`controlChange`) while
// forwarding `LIVE_VFX_ON/OFF/SUS` to Pion so the 4-pass GPU waterfall animates in sync.

const BLACK_SEMITONES = new Set([1, 3, 6, 8, 10]);
const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
// Offset of each black key relative to the left edge of its preceding white key (in white-key widths)
const BLACK_OFFSET_IN_WHITE = {
  1: 0.64,  // C#
  3: 0.72,  // D#
  6: 0.62,  // F#
  8: 0.68,  // G#
  10: 0.74, // A#
};

const MIN_MIDI = 21; // A0
const MAX_MIDI = 108; // C8

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function isBlackPitch(pitch) {
  return BLACK_SEMITONES.has(pitch % 12);
}

function pitchName(pitch) {
  const oct = Math.floor(pitch / 12) - 1;
  return `${NOTE_NAMES[pitch % 12]}${oct}`;
}

function snapToWhite(pitch, dir = 0) {
  let p = clamp(Math.round(pitch), MIN_MIDI, MAX_MIDI);
  if (!isBlackPitch(p)) return p;
  if (dir >= 0 && p + 1 <= MAX_MIDI) return p + 1;
  return p - 1;
}

function countWhitesUpTo(startPitch, whiteCount) {
  const whites = [];
  let p = snapToWhite(startPitch, -1);
  while (p <= MAX_MIDI && whites.length < whiteCount) {
    if (!isBlackPitch(p)) whites.push(p);
    p += 1;
  }
  while (whites.length < whiteCount && whites.length > 0) {
    let prev = whites[0] - 1;
    while (prev >= MIN_MIDI && isBlackPitch(prev)) prev -= 1;
    if (prev < MIN_MIDI) break;
    whites.unshift(prev);
  }
  return whites;
}

export function buildKeyLayout(mode, startPitch) {
  if (mode === "88") {
    const whites = [];
    for (let p = MIN_MIDI; p <= MAX_MIDI; p += 1) {
      if (!isBlackPitch(p)) whites.push(p);
    }
    return buildFromWhites(whites);
  }
  const whiteCount = mode === "3oct" ? 21 : 14;
  const whites = countWhitesUpTo(startPitch, whiteCount);
  return buildFromWhites(whites);
}

export function hitTestLayout(layout, fx, fy) {
  if (!layout || fx < 0 || fx > 1 || fy < 0 || fy > 1) return null;
  // Upper 61% checks black keys first (true acoustic piano geometry)
  if (fy <= 0.61) {
    for (const bk of layout.blackKeys) {
      if (fx >= bk.leftFrac && fx <= bk.leftFrac + bk.widthFrac) {
        const vel = clamp(Math.round(78 + (fy / 0.61) * 38), 64, 122);
        return { pitch: bk.pitch, vel };
      }
    }
  }
  const wi = clamp(Math.floor(fx * layout.whiteKeys.length), 0, layout.whiteKeys.length - 1);
  const wk = layout.whiteKeys[wi];
  if (!wk) return null;
  const vel = clamp(Math.round(74 + fy * 46), 64, 124);
  return { pitch: wk.pitch, vel };
}

function buildFromWhites(whites) {
  const n = whites.length;
  const whiteKeys = whites.map((pitch, idx) => ({
    pitch,
    idx,
    leftFrac: idx / n,
    widthFrac: 1 / n,
    label: pitch % 12 === 0 ? pitchName(pitch) : "",
  }));
  const blackKeys = [];
  const blackWidthFrac = (0.62) / n;
  for (let i = 0; i < n; i += 1) {
    const wp = whites[i];
    const nextPitch = wp + 1;
    if (i < n - 1 && nextPitch <= MAX_MIDI && isBlackPitch(nextPitch)) {
      const semi = nextPitch % 12;
      const off = BLACK_OFFSET_IN_WHITE[semi] ?? 0.68;
      const centerFrac = (i + off) / n;
      const leftFrac = centerFrac - blackWidthFrac * 0.5;
      blackKeys.push({
        pitch: nextPitch,
        leftFrac: clamp(leftFrac, 0, 1 - blackWidthFrac),
        widthFrac: blackWidthFrac,
      });
    }
  }
  return {
    whiteKeys,
    blackKeys,
    minPitch: whites[0] ?? MIN_MIDI,
    maxPitch: Math.max(whites[whites.length - 1] ?? MAX_MIDI, blackKeys[blackKeys.length - 1]?.pitch ?? MIN_MIDI),
  };
}

function injectKeyboardStyles() {
  if (document.getElementById("mj-mkbd-css")) return;
  const st = document.createElement("style");
  st.id = "mj-mkbd-css";
  st.textContent = `
#mj-mkbd{
  position:fixed;
  left:0;right:0;bottom:0;
  z-index:38;
  display:none;
  flex-direction:column;
  background:rgba(11,14,20,.94);
  backdrop-filter:blur(16px);
  -webkit-backdrop-filter:blur(16px);
  border-top:1px solid rgba(255,255,255,.14);
  box-shadow:0 -18px 48px rgba(0,0,0,.62);
  padding-bottom:env(safe-area-inset-bottom);
  font-family:"Inter",system-ui,-apple-system,sans-serif;
  color:#e8ecf4;
  user-select:none;
  -webkit-user-select:none;
  -webkit-touch-callout:none;
  touch-action:none;
}
#mj-mkbd.open{display:flex}
.mj-mkbd-bar{
  display:flex;
  align-items:center;
  gap:6px;
  padding:6px max(10px,env(safe-area-inset-left)) 6px max(10px,env(safe-area-inset-right));
  border-bottom:1px solid rgba(255,255,255,.08);
  flex-wrap:nowrap;
  overflow-x:auto;
  scrollbar-width:none;
}
.mj-mkbd-bar::-webkit-scrollbar{display:none}
.mj-mkbd-btn{
  display:inline-flex;align-items:center;justify-content:center;gap:4px;
  min-height:34px;min-width:34px;padding:0 10px;
  border-radius:8px;border:1px solid rgba(255,255,255,.14);
  background:rgba(255,255,255,.06);color:#e4e9f2;
  font:600 12px/1 inherit;cursor:pointer;flex-shrink:0;
  -webkit-tap-highlight-color:transparent;
}
.mj-mkbd-btn:active{transform:scale(.96)}
.mj-mkbd-btn.on{background:rgba(76,194,255,.24);border-color:rgba(76,194,255,.72);color:#e6f7ff}
.mj-mkbd-btn.sus-on{background:rgba(95,211,155,.25);border-color:rgba(95,211,155,.78);color:#dcffed}
.mj-mkbd-range{
  position:relative;
  flex:1;min-width:86px;height:28px;
  border-radius:7px;
  background:rgba(255,255,255,.05);
  border:1px solid rgba(255,255,255,.1);
  overflow:hidden;
  cursor:pointer;
  touch-action:none;
}
.mj-mkbd-range-win{
  position:absolute;top:2px;bottom:2px;
  border-radius:5px;
  background:rgba(76,194,255,.26);
  border:1px solid rgba(76,194,255,.78);
  pointer-events:none;
}
.mj-mkbd-range-lbl{
  position:relative;z-index:1;
  display:flex;align-items:center;justify-content:center;
  height:100%;font:600 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;
  color:#d7e5f7;pointer-events:none;
}
.mj-mkbd-keys{
  position:relative;
  width:100%;
  height:168px;
  background:#07090f;
  overflow:hidden;
  touch-action:none;
  user-select:none;
  -webkit-user-select:none;
  -webkit-touch-callout:none;
}
.mj-mkbd-white{
  position:absolute;top:0;bottom:0;
  box-sizing:border-box;
  background:linear-gradient(180deg,#f5f7fb 0%,#e6ebf3 86%,#cfd7e6 100%);
  border-right:1px solid #9aa4b5;
  border-bottom:3px solid #b8c2d3;
  border-radius:0 0 6px 6px;
  display:flex;align-items:flex-end;justify-content:center;
  padding-bottom:8px;
  font:700 10.5px/1 ui-monospace,SFMono-Regular,Menlo,monospace;
  color:#5f6b80;
  pointer-events:none;
  transition:background .04s ease,transform .04s ease;
}
.mj-mkbd-white.active{
  background:linear-gradient(180deg,#9be0ff 0%,#4cc2ff 82%,#2aa0e8 100%);
  border-bottom-color:#1570a8;
  color:#04121d;
  box-shadow:inset 0 0 14px rgba(255,255,255,.55);
}
.mj-mkbd-black{
  position:absolute;top:0;height:60%;
  box-sizing:border-box;
  background:linear-gradient(180deg,#252b38 0%,#12161f 75%,#090c12 100%);
  border:1px solid #040609;
  border-bottom:4px solid #020306;
  border-radius:0 0 5px 5px;
  box-shadow:0 4px 10px rgba(0,0,0,.55);
  z-index:2;
  pointer-events:none;
  transition:background .04s ease;
}
.mj-mkbd-black.active{
  background:linear-gradient(180deg,#7ee7ff 0%,#2ca7f0 78%,#146ba8 100%);
  border-bottom-color:#0b4b7a;
  box-shadow:0 0 16px rgba(76,194,255,.75);
}
@media (orientation: landscape) and (max-height: 540px){
  .mj-mkbd-bar{padding:4px max(10px,env(safe-area-inset-left)) 4px max(10px,env(safe-area-inset-right))}
  .mj-mkbd-btn{min-height:30px;font-size:11px;padding:0 8px}
  .mj-mkbd-keys{height:122px}
  .mj-mkbd-white{font-size:8.5px;padding-bottom:4px}
}
@media (min-width: 768px) and (min-height: 541px){
  .mj-mkbd-keys{height:152px}
}
`;
  document.head.appendChild(st);
}

export function createMobileKeyboard({ synth, sendCmd, onVisibilityChange } = {}) {
  injectKeyboardStyles();

  const root = document.createElement("section");
  root.id = "mj-mkbd";
  root.setAttribute("aria-label", "自由弹奏多点触控钢琴键盘");
  root.innerHTML = `
    <div class="mj-mkbd-bar">
      <button type="button" class="mj-mkbd-btn" data-act="oct-down" title="降低一个八度">‹ -8va</button>
      <div class="mj-mkbd-range" data-range-bar title="拖动切换音域">
        <div class="mj-mkbd-range-win" data-range-win></div>
        <div class="mj-mkbd-range-lbl" data-range-lbl>C4 – B5</div>
      </div>
      <button type="button" class="mj-mkbd-btn" data-act="oct-up" title="升高一个八度">+8va ›</button>
      <button type="button" class="mj-mkbd-btn" data-act="span" title="切换键盘显示范围">2 八度</button>
      <button type="button" class="mj-mkbd-btn" data-act="sustain" aria-pressed="false" title="延音踏板">延音</button>
      <button type="button" class="mj-mkbd-btn" data-act="close" title="收起弹奏键盘">✕</button>
    </div>
    <div class="mj-mkbd-keys" data-keys-surface></div>`;
  document.body.appendChild(root);

  const keysEl = root.querySelector("[data-keys-surface]");
  const rangeBar = root.querySelector("[data-range-bar]");
  const rangeWin = root.querySelector("[data-range-win]");
  const rangeLbl = root.querySelector("[data-range-lbl]");
  const spanBtn = root.querySelector('[data-act="span"]');
  const susBtn = root.querySelector('[data-act="sustain"]');

  let open = false;
  let sustainOn = false;
  let userPickedSpan = false;
  // Choose sensible default span based on screen orientation/width
  const detectDefaultMode = () => {
    const landscapePhone = window.innerHeight <= 540 && window.innerWidth > window.innerHeight;
    if (landscapePhone) return "88";
    if (window.innerWidth >= 900) return "3oct";
    return "2oct";
  };
  let spanMode = detectDefaultMode();
  let startPitch = 60; // C4
  let layout = buildKeyLayout(spanMode, startPitch);

  const onViewportResize = () => {
    if (userPickedSpan) return;
    const next = detectDefaultMode();
    if (next !== spanMode) {
      releaseAllNotes();
      spanMode = next;
      if (open) renderKeys();
    }
  };
  window.addEventListener("resize", onViewportResize, { passive: true });
  window.addEventListener("orientationchange", onViewportResize, { passive: true });

  /** @type {Map<number, number>} pointerId -> active pitch */
  const pointerPitch = new Map();
  /** @type {Map<number, Set<number>>} pitch -> Set<pointerId> */
  const pitchPointers = new Map();
  /** @type {Map<number, HTMLElement>} pitch -> key DOM element */
  const keyEls = new Map();

  function updateSpanLabel() {
    spanBtn.textContent = spanMode === "88" ? "88 键" : spanMode === "3oct" ? "3 八度" : "2 八度";
    spanBtn.classList.toggle("on", spanMode === "88");
  }

  function updateRangeIndicator() {
    const totalSpan = MAX_MIDI - MIN_MIDI;
    const leftPct = ((layout.minPitch - MIN_MIDI) / totalSpan) * 100;
    const widthPct = Math.max(8, ((layout.maxPitch - layout.minPitch) / totalSpan) * 100);
    rangeWin.style.left = `${leftPct.toFixed(1)}%`;
    rangeWin.style.width = `${widthPct.toFixed(1)}%`;
    rangeLbl.textContent = `${pitchName(layout.minPitch)} – ${pitchName(layout.maxPitch)}`;
  }

  function renderKeys() {
    layout = buildKeyLayout(spanMode, startPitch);
    startPitch = layout.minPitch;
    keyEls.clear();

    const frag = document.createDocumentFragment();
    const showAllC = spanMode !== "88";
    for (const wk of layout.whiteKeys) {
      const el = document.createElement("div");
      el.className = "mj-mkbd-white";
      el.dataset.pitch = String(wk.pitch);
      el.style.left = `${(wk.leftFrac * 100).toFixed(4)}%`;
      el.style.width = `${(wk.widthFrac * 100).toFixed(4)}%`;
      if (wk.label && (showAllC || wk.pitch === 60 || wk.pitch === 48 || wk.pitch === 72)) {
        el.textContent = wk.label;
      }
      if ((pitchPointers.get(wk.pitch)?.size || 0) > 0) {
        el.classList.add("active");
      }
      keyEls.set(wk.pitch, el);
      frag.appendChild(el);
    }
    for (const bk of layout.blackKeys) {
      const el = document.createElement("div");
      el.className = "mj-mkbd-black";
      el.dataset.pitch = String(bk.pitch);
      el.style.left = `${(bk.leftFrac * 100).toFixed(4)}%`;
      el.style.width = `${(bk.widthFrac * 100).toFixed(4)}%`;
      if ((pitchPointers.get(bk.pitch)?.size || 0) > 0) {
        el.classList.add("active");
      }
      keyEls.set(bk.pitch, el);
      frag.appendChild(el);
    }
    keysEl.replaceChildren(frag);
    updateSpanLabel();
    updateRangeIndicator();
  }

  function setKeyVisual(pitch, active) {
    const el = keyEls.get(pitch);
    if (el) el.classList.toggle("active", active);
  }

  function fireNoteOn(pitch, vel) {
    synth?.ensure?.();
    synth?.noteOn?.(pitch, vel, 0);
    sendCmd?.(`LIVE_VFX_ON:${pitch}:${vel}`);
    setKeyVisual(pitch, true);
  }

  function fireNoteOff(pitch) {
    synth?.noteOff?.(pitch, 0);
    sendCmd?.(`LIVE_VFX_OFF:${pitch}`);
    setKeyVisual(pitch, false);
  }

  function hitTestPitchAndVel(clientX, clientY) {
    const rect = keysEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const fx = (clientX - rect.left) / rect.width;
    const fy = (clientY - rect.top) / rect.height;
    return hitTestLayout(layout, fx, fy);
  }

  function pressPointer(pointerId, pitch, vel) {
    const prev = pointerPitch.get(pointerId);
    if (prev === pitch) return;
    if (prev !== undefined) {
      releasePointer(pointerId);
    }
    pointerPitch.set(pointerId, pitch);
    let holders = pitchPointers.get(pitch);
    const wasHeld = holders && holders.size > 0;
    if (!holders) {
      holders = new Set();
      pitchPointers.set(pitch, holders);
    }
    holders.add(pointerId);
    if (!wasHeld) {
      fireNoteOn(pitch, vel);
    }
  }

  function releasePointer(pointerId) {
    const prev = pointerPitch.get(pointerId);
    if (prev === undefined) return;
    pointerPitch.delete(pointerId);
    const holders = pitchPointers.get(prev);
    if (holders) {
      holders.delete(pointerId);
      if (holders.size === 0) {
        pitchPointers.delete(prev);
        fireNoteOff(prev);
      }
    }
  }

  function releaseAllNotes() {
    const activePitches = Array.from(pitchPointers.keys());
    pointerPitch.clear();
    pitchPointers.clear();
    for (const p of activePitches) {
      fireNoteOff(p);
    }
  }

  function setSustain(next) {
    sustainOn = Boolean(next);
    susBtn.classList.toggle("sus-on", sustainOn);
    susBtn.setAttribute("aria-pressed", sustainOn ? "true" : "false");
    synth?.ensure?.();
    synth?.controlChange?.(0, 64, sustainOn ? 127 : 0);
    sendCmd?.(`LIVE_VFX_SUS:${sustainOn ? 1 : 0}`);
  }

  // ── Multi-Touch Pointer Events (independent chords + glissando) ──────────
  keysEl.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    const hit = hitTestPitchAndVel(e.clientX, e.clientY);
    if (hit) pressPointer(e.pointerId, hit.pitch, hit.vel);
  }, { passive: false });

  keysEl.addEventListener("pointermove", (e) => {
    if (!pointerPitch.has(e.pointerId)) return;
    e.preventDefault();
    const hit = hitTestPitchAndVel(e.clientX, e.clientY);
    if (!hit) {
      releasePointer(e.pointerId);
    } else {
      pressPointer(e.pointerId, hit.pitch, hit.vel);
    }
  }, { passive: false });

  const onPointerEnd = (e) => {
    if (pointerPitch.has(e.pointerId)) {
      e.preventDefault();
      releasePointer(e.pointerId);
    }
  };
  keysEl.addEventListener("pointerup", onPointerEnd, { passive: false });
  keysEl.addEventListener("pointercancel", onPointerEnd, { passive: false });
  window.addEventListener("pointerup", (e) => { if (pointerPitch.has(e.pointerId)) releasePointer(e.pointerId); }, { passive: true });
  window.addEventListener("pointercancel", (e) => { if (pointerPitch.has(e.pointerId)) releasePointer(e.pointerId); }, { passive: true });

  // Suppress Safari long-press callout, context menu, double-tap zoom & pinch zoom on keyboard
  for (const ev of ["contextmenu", "dblclick", "selectstart", "gesturestart", "gesturechange"]) {
    root.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  }
  keysEl.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
  keysEl.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });

  // ── Toolbar Controls ─────────────────────────────────────────────────────
  const shiftOctave = (delta) => {
    if (spanMode === "88") {
      spanMode = "2oct";
    }
    releaseAllNotes();
    startPitch = clamp(startPitch + delta * 12, MIN_MIDI, MAX_MIDI - 23);
    renderKeys();
  };

  root.querySelector('[data-act="oct-down"]').addEventListener("click", () => shiftOctave(-1));
  root.querySelector('[data-act="oct-up"]').addEventListener("click", () => shiftOctave(1));
  spanBtn.addEventListener("click", () => {
    userPickedSpan = true;
    releaseAllNotes();
    spanMode = spanMode === "2oct" ? "3oct" : spanMode === "3oct" ? "88" : "2oct";
    renderKeys();
  });
  susBtn.addEventListener("click", () => setSustain(!sustainOn));
  root.querySelector('[data-act="close"]').addEventListener("click", () => setOpen(false));

  // Drag/tap mini 88-key range bar to jump to any octave immediately
  let draggingRange = false;
  const scrubRangeAt = (clientX) => {
    const rect = rangeBar.getBoundingClientRect();
    if (rect.width <= 0) return;
    if (spanMode === "88") spanMode = "2oct";
    const frac = clamp((clientX - rect.left) / rect.width, 0, 1);
    const spanSemis = spanMode === "3oct" ? 35 : 23;
    const targetStart = Math.round(MIN_MIDI + frac * (MAX_MIDI - MIN_MIDI - spanSemis));
    releaseAllNotes();
    startPitch = snapToWhite(targetStart, -1);
    renderKeys();
  };
  rangeBar.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    draggingRange = true;
    rangeBar.setPointerCapture?.(e.pointerId);
    scrubRangeAt(e.clientX);
  }, { passive: false });
  rangeBar.addEventListener("pointermove", (e) => {
    if (!draggingRange) return;
    e.preventDefault();
    scrubRangeAt(e.clientX);
  }, { passive: false });
  const stopRangeDrag = () => { draggingRange = false; };
  rangeBar.addEventListener("pointerup", stopRangeDrag);
  rangeBar.addEventListener("pointercancel", stopRangeDrag);

  window.addEventListener("blur", releaseAllNotes);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) releaseAllNotes();
  });

  function setOpen(next) {
    const want = Boolean(next);
    if (want === open) return;
    open = want;
    root.classList.toggle("open", open);
    if (open) {
      renderKeys();
      synth?.ensure?.();
    } else {
      releaseAllNotes();
      if (sustainOn) setSustain(false);
    }
    onVisibilityChange?.(open);
  }

  renderKeys();

  return {
    el: root,
    isOpen: () => open,
    setOpen,
    toggle: () => setOpen(!open),
    setSpanMode: (m) => {
      if (m === "2oct" || m === "3oct" || m === "88") {
        releaseAllNotes();
        spanMode = m;
        renderKeys();
      }
    },
    getRange: () => ({ minPitch: layout.minPitch, maxPitch: layout.maxPitch, spanMode }),
    getActivePitches: () => Array.from(pitchPointers.keys()),
    releaseAllNotes,
  };
}

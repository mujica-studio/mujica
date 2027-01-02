// Mujica Studio Unified DAW Shell Bridge, Mobile Stage & Auto-Fading Floating HUD
// Shared by `/studio`, `/studio/:id`, `/studio?stage=1&play=1`, and `/p/:slug`.
// Coordinates IndexedDB project persistence, Pion `studio_cmd` bi-directional bridge,
// first-frame audio unlock, A-B practice loop, portrait/landscape responsive chrome,
// theme/instrument popover, mobile `.mid` instant import, and multi-touch Free Play.

import {
  createProjectStore,
  formatDurationShort,
} from "./projects_store.mjs";
import { hydrateHashShareIfPresent } from "./publish.mjs";
import { createMobileKeyboard } from "./mobile_keyboard.mjs";
import { PIANO_MODELS, PIANO_PRESETS } from "./piano_studio.mjs";

const VFX_THEMES = [
  { idx: 0, id: "obsidian", name: "Obsidian", color: "#4cc2ff" },
  { idx: 1, id: "concert", name: "Concert", color: "#f6c96a" },
  { idx: 2, id: "ember", name: "Ember", color: "#ff7a45" },
  { idx: 3, id: "aurora", name: "Aurora", color: "#52e5c7" },
];

const SPEEDS = [0.5, 0.75, 1.0, 1.25, 1.5];

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[c]);
}

function getHubBase() {
  const p = location.pathname;
  if (p.endsWith("/studio.html")) {
    return p.slice(0, -"studio.html".length) || "/";
  }
  return "/";
}

function parseProjectIdFromLocation() {
  const q = new URLSearchParams(location.search);
  if (q.get("id")) return q.get("id");
  const m = location.pathname.match(/^\/studio\/([^/?#]+)$/);
  return m ? decodeURIComponent(m[1]) : null;
}

function updateUrlWithProjectId(id) {
  if (!id) return;
  const q = new URLSearchParams(location.search);
  q.delete("remix");
  if (location.pathname.endsWith("/studio.html")) {
    q.set("id", id);
    const qs = q.toString();
    history.replaceState(null, "", `${location.pathname}${qs ? `?${qs}` : ""}${location.hash}`);
  } else {
    const qs = q.toString();
    history.replaceState(null, "", `/studio/${encodeURIComponent(id)}${qs ? `?${qs}` : ""}${location.hash}`);
  }
}

function isMobileViewport() {
  return window.matchMedia && window.matchMedia("(max-width: 767px), (max-height: 540px) and (orientation: landscape)").matches;
}

function isLandscapeMobile() {
  return window.matchMedia && window.matchMedia("(orientation: landscape) and (max-height: 540px)").matches;
}

function sendCmd(cmd) {
  window.__mbhost?.post?.("studio_cmd", cmd);
}

function injectProjectJsonToPion(projectJson, title, theme) {
  const bytes = new TextEncoder().encode(projectJson);
  const name = `${String(title || "project").replace(/[^\w.-]+/g, "_")}.mujica.json`;
  window.__mbhost?.post?.(
    "drop",
    JSON.stringify({ name, type: "application/json", size: bytes.byteLength }),
    bytes
  );
  if (typeof theme === "number" && theme >= 0 && theme <= 3) {
    setTimeout(() => sendCmd(`FX:${theme}`), 40);
  } else if (typeof theme === "string" && theme) {
    setTimeout(() => sendCmd(`THEME:${theme}`), 40);
  }
  if (title) {
    setTimeout(() => sendCmd(`TITLE:${title}`), 50);
  }
}

function injectStageHudStyles() {
  if (document.getElementById("mj-stage-hud-css")) return;
  const st = document.createElement("style");
  st.id = "mj-stage-hud-css";
  st.textContent = `
body.mj-stage-active #ps-wrap{display:none!important}
#mj-stage-hud{
  position:fixed;inset:0;pointer-events:none;z-index:35;
  opacity:0;visibility:hidden;
  transition:opacity .24s ease,visibility .24s ease;
  font-family:"Inter",system-ui,-apple-system,sans-serif;color:#eef2f9;
  user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;
}
#mj-stage-hud.active{visibility:visible;opacity:1}
#mj-stage-hud.active.faded{opacity:0}
#mj-stage-hud.active.faded .mj-hud-top,
#mj-stage-hud.active.faded .mj-hud-dock,
#mj-stage-hud.active.faded .mj-hud-sheet{pointer-events:none}

.mj-hud-top{
  position:absolute;
  top:max(10px,env(safe-area-inset-top));
  left:max(12px,env(safe-area-inset-left));
  right:max(12px,env(safe-area-inset-right));
  display:flex;align-items:center;justify-content:space-between;gap:8px;
  pointer-events:auto;
}
.mj-hud-pill-group{
  display:inline-flex;align-items:center;gap:6px;
  padding:5px 8px;border-radius:999px;
  background:rgba(13,17,25,.8);
  backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
  border:1px solid rgba(255,255,255,.13);
  box-shadow:0 12px 34px rgba(0,0,0,.45);
  min-width:0;
}
.mj-hud-title{
  font-size:13px;font-weight:700;max-width:260px;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 4px;
}
.mj-hud-btn{
  display:inline-flex;align-items:center;justify-content:center;gap:5px;
  min-height:32px;padding:6px 11px;border-radius:999px;
  border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);
  color:#eef2f9;font:600 12px/1 inherit;cursor:pointer;text-decoration:none;
  transition:background .14s ease,border-color .14s ease,transform .08s ease;
  white-space:nowrap;-webkit-tap-highlight-color:transparent;
}
.mj-hud-btn:hover{background:rgba(255,255,255,.15);border-color:rgba(255,255,255,.28)}
.mj-hud-btn:active{transform:scale(.97)}
.mj-hud-btn.primary{background:#4cc2ff;border-color:#4cc2ff;color:#04111c;font-weight:700}
.mj-hud-btn.primary:hover{filter:brightness(1.08)}
.mj-hud-btn.on{background:rgba(76,194,255,.24);border-color:rgba(76,194,255,.68);color:#dff5ff}
.mj-hud-btn.ab-arm{background:rgba(246,201,106,.22);border-color:rgba(246,201,106,.75);color:#ffe9b0}
.mj-hud-btn.ab-on{background:rgba(95,211,155,.22);border-color:rgba(95,211,155,.75);color:#dcffed}
.mj-hud-btn.icon-only{padding:6px 9px}

.mj-hud-dock{
  position:absolute;left:50%;
  bottom:max(14px,env(safe-area-inset-bottom));
  transform:translateX(-50%);
  width:min(780px,calc(100vw - max(20px,env(safe-area-inset-left) + env(safe-area-inset-right))));
  padding:10px 14px;border-radius:16px;
  background:rgba(13,17,25,.84);
  backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);
  border:1px solid rgba(255,255,255,.13);
  box-shadow:0 20px 56px rgba(0,0,0,.6);
  pointer-events:auto;display:flex;flex-direction:column;gap:8px;
  transition:opacity .18s ease,transform .18s ease;
}
body.mj-mkbd-open .mj-hud-dock{
  opacity:0;pointer-events:none;transform:translate(-50%,16px);
}
.mj-hud-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.mj-hud-play{
  width:40px;height:40px;border-radius:50%;border:0;
  background:#4cc2ff;color:#05101a;font-size:16px;font-weight:700;
  cursor:pointer;display:inline-flex;align-items:center;justify-content:center;
  flex-shrink:0;-webkit-tap-highlight-color:transparent;
}
.mj-hud-play.playing{background:#5fd39b}
.mj-hud-time{font:600 11.5px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:#c3cede;min-width:38px;text-align:center}
.mj-hud-scrub-wrap{
  position:relative;flex:1;min-width:110px;height:28px;
  display:flex;align-items:center;
}
.mj-hud-ab-seg{
  position:absolute;top:50%;height:7px;transform:translateY(-50%);
  border-radius:999px;background:rgba(95,211,155,.55);
  border:1px solid rgba(95,211,155,.9);
  pointer-events:none;display:none;
}
.mj-hud-scrub{
  position:relative;z-index:1;width:100%;margin:0;
  accent-color:#4cc2ff;cursor:pointer;height:6px;
}
.mj-hud-themes{display:inline-flex;align-items:center;gap:6px;margin-left:auto}
.mj-hud-dot{
  width:20px;height:20px;border-radius:50%;border:2px solid transparent;
  cursor:pointer;padding:0;transition:transform .12s ease,border-color .12s ease;
}
.mj-hud-dot:hover{transform:scale(1.12)}
.mj-hud-dot.on{border-color:#fff;transform:scale(1.14)}

/* Theme & Sound Popover Sheet */
.mj-hud-sheet{
  position:absolute;
  top:calc(max(10px,env(safe-area-inset-top)) + 52px);
  right:max(12px,env(safe-area-inset-right));
  width:min(300px,calc(100vw - 24px));
  padding:13px 14px;border-radius:14px;
  background:rgba(15,19,28,.94);
  backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);
  border:1px solid rgba(255,255,255,.15);
  box-shadow:0 22px 60px rgba(0,0,0,.68);
  pointer-events:auto;display:none;flex-direction:column;gap:10px;
}
.mj-hud-sheet.open{display:flex}
.mj-sheet-sec{font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#8e9ab0}
.mj-sheet-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}
.mj-sheet-pill{
  display:inline-flex;align-items:center;justify-content:center;gap:6px;
  min-height:36px;padding:6px 8px;border-radius:9px;
  border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);
  color:#dce3f0;font:600 12px/1.1 inherit;cursor:pointer;
}
.mj-sheet-pill.on{background:rgba(76,194,255,.22);border-color:rgba(76,194,255,.72);color:#eefaff}
.mj-sheet-swatch{width:9px;height:9px;border-radius:50%;flex-shrink:0}

/* First-Frame Frosted-Glass Audio Unlock Overlay */
#mj-stage-unlock{
  position:fixed;inset:0;z-index:42;
  display:none;align-items:center;justify-content:center;
  padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));
  background:radial-gradient(circle at 50% 42%,rgba(8,12,22,.34),rgba(4,6,11,.74));
  backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
  font-family:"Inter",system-ui,-apple-system,sans-serif;color:#eef2f9;
  transition:opacity .26s ease;
}
#mj-stage-unlock.open{display:flex}
#mj-stage-unlock.hiding{opacity:0;pointer-events:none}
.mj-unlock-card{
  width:min(420px,100%);padding:24px 22px 20px;border-radius:18px;
  background:rgba(16,20,29,.84);
  backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);
  border:1px solid rgba(255,255,255,.15);
  box-shadow:0 28px 72px rgba(0,0,0,.68);text-align:center;
}
.mj-unlock-kicker{font-size:10.5px;font-weight:750;letter-spacing:.14em;text-transform:uppercase;color:#4cc2ff;margin-bottom:6px}
.mj-unlock-title{margin:0 0 6px;font-size:21px;font-weight:750;line-height:1.22;color:#f6f9ff}
.mj-unlock-meta{font-size:12.5px;color:#9da8bd;margin-bottom:12px}
.mj-unlock-pack{
  display:inline-flex;align-items:center;gap:6px;
  padding:4px 10px;border-radius:999px;margin-bottom:16px;
  background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);
  font-size:11.5px;color:#c7d2e4;
}
.mj-unlock-pack .dot{width:7px;height:7px;border-radius:50%;background:#f6c96a}
.mj-unlock-pack.ready .dot{background:#5fd39b;box-shadow:0 0 8px rgba(95,211,155,.75)}
.mj-unlock-play{
  width:100%;min-height:50px;padding:12px 22px;border:0;border-radius:999px;
  background:#4cc2ff;color:#04101a;font:750 15px/1 inherit;
  cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:9px;
  box-shadow:0 10px 30px rgba(76,194,255,.35);
  transition:transform .12s ease,filter .12s ease;
}
.mj-unlock-play:hover{filter:brightness(1.08);transform:translateY(-1px)}
.mj-unlock-play:active{transform:scale(.98)}
.mj-unlock-secondary{
  display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:12px;
}
.mj-unlock-secondary .mj-hud-btn{height:38px;min-height:38px;padding:0 14px;font-size:12.5px;box-sizing:border-box;line-height:1;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;white-space:nowrap}

/* Landscape tap hint pill */
#mj-land-hint{
  position:fixed;top:max(10px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);
  z-index:34;padding:5px 12px;border-radius:999px;
  background:rgba(13,17,25,.72);border:1px solid rgba(255,255,255,.12);
  color:#cbd5e6;font:600 11px/1.2 "Inter",system-ui,sans-serif;
  pointer-events:none;opacity:0;transition:opacity .3s ease;
}
#mj-land-hint.show{opacity:1}

/* Rename Modal */
#mj-rename-backdrop{position:fixed;inset:0;z-index:90;background:rgba(5,8,13,.72);backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;padding:16px;font-family:"Inter",system-ui,sans-serif}
#mj-rename-backdrop.open{display:flex}
.mj-rename-box{width:min(400px,100%);background:#151a24;border:1px solid #353f54;border-radius:12px;padding:18px 20px;color:#eef2f9;box-shadow:0 24px 64px rgba(0,0,0,.65)}
.mj-rename-box h3{margin:0 0 10px;font-size:15.5px}
.mj-rename-box input{width:100%;box-sizing:border-box;padding:9px 11px;border-radius:7px;border:1px solid #353f54;background:#0c0f16;color:#fff;font:14px inherit;outline:none;margin-bottom:14px}
.mj-rename-box input:focus{border-color:#4cc2ff}
.mj-rename-actions{display:flex;justify-content:flex-end;gap:8px}

/* Portrait Mobile Refinements (< 768px) */
@media (max-width: 767px){
  .mj-hud-top{
    gap:5px;
    padding-left:max(8px,env(safe-area-inset-left));
    padding-right:max(8px,env(safe-area-inset-right));
  }
  .mj-hud-pill-group{padding:3px 5px;gap:3px;min-width:0}
  .mj-hud-btn{min-height:34px;padding:0 9px;font-size:12px}
  .mj-hud-btn.icon-only{min-width:34px;width:34px;padding:0}
  .mj-hud-title{max-width:96px;font-size:12px;padding:0 3px}
  .mj-hud-desktop-only{display:none!important}
  .mj-hud-dock{
    width:calc(100vw - 16px);
    bottom:max(10px,env(safe-area-inset-bottom));
    padding:9px 11px;border-radius:15px;gap:7px;
  }
  .mj-hud-play{width:44px;height:44px;font-size:17px}
  .mj-hud-themes{margin-left:auto}
  .mj-hud-dot{width:22px;height:22px}
}

/* Landscape Phone Fullscreen Stage (auto-hide top & bottom bars, tap to toggle) */
@media (orientation: landscape) and (max-height: 540px){
  .mj-hud-top{top:max(6px,env(safe-area-inset-top));left:max(10px,env(safe-area-inset-left));right:max(10px,env(safe-area-inset-right))}
  .mj-hud-pill-group{padding:3px 6px;gap:4px}
  .mj-hud-btn{min-height:32px;padding:4px 9px;font-size:11.5px}
  .mj-hud-desktop-only{display:none!important}
  .mj-hud-dock{
    bottom:max(6px,env(safe-area-inset-bottom));
    padding:6px 11px;border-radius:12px;gap:5px;
    width:min(680px,calc(100vw - max(24px,env(safe-area-inset-left) + env(safe-area-inset-right))));
  }
  .mj-hud-play{width:34px;height:34px;font-size:14px}
  .mj-unlock-card{padding:16px 18px 14px}
  .mj-unlock-title{font-size:17px}
  .mj-unlock-play{min-height:42px;font-size:14px}
}
`;
  document.head.appendChild(st);
}

export function attachStudioShell({ showToast, synth, hostMode = "studio", piece = null, onToggleInfo = null } = {}) {
  injectStageHudStyles();

  const store = createProjectStore();
  const q = new URLSearchParams(location.search);
  const isPieceHost = hostMode === "piece";
  const isEmbed = q.get("embed") === "1" || Boolean(piece?.isEmbed);
  const startInStage = isPieceHost || q.get("stage") === "1" || q.get("mode") === "player";
  const startInPlay = q.get("play") === "1";
  const remixSlug = q.get("remix") || "";
  const hubBase = getHubBase();

  let activeProjectId = isPieceHost ? null : parseProjectIdFromLocation();
  let activeTitle = piece?.title || "Untitled Project";
  let stageActive = false;
  let stagePlaying = false;
  let stageDuration = Math.max(1, Number(piece?.stats?.durationSecs) || 120);
  let stageTime = 0;
  let stageSpeed = 1.0;
  let stageLoop = false;
  let stageLoopA = -1;
  let stageLoopB = -1;
  let stageTheme = 0;
  let activeModelProg = 0;
  let activePresetId = 0;
  let fadeTimer = null;
  let pointerInsideHud = false;
  let scrubbing = false;
  let hudHiddenByTap = false;
  let unlockOverlayDismissed = false;
  let soundpackState = "loading"; // loading | ready | fallback
  let soundpackLabel = "正在预载 Steinway Model B 音色…";

  const activeSynth = () => synth || window.__mujicaSynth;

  // ── Multi-Touch Free Play Keyboard ───────────────────────────────────────
  const mobileKeyboard = createMobileKeyboard({
    synth: {
      ensure: () => activeSynth()?.ensure?.(),
      noteOn: (p, v, ch) => activeSynth()?.noteOn?.(p, v, ch),
      noteOff: (p, ch) => activeSynth()?.noteOff?.(p, ch),
      controlChange: (ch, cc, val) => activeSynth()?.controlChange?.(ch, cc, val),
    },
    sendCmd,
    onVisibilityChange: (isOpen) => {
      document.body.classList.toggle("mj-mkbd-open", isOpen);
      keysToggleBtn?.classList.toggle("on", isOpen);
      if (isOpen) {
        dismissUnlockOverlay(false);
        hudHiddenByTap = false;
        hud.classList.remove("faded");
      }
    },
  });

  // ── Hidden Mobile `.mid` / `.mujica.json` Quick Import Input ─────────────
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.id = "mj-stage-file-input";
  fileInput.accept = ".mid,.midi,.mujica.json,.json";
  fileInput.hidden = true;
  document.body.appendChild(fileInput);

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    try {
      activeSynth()?.ensure?.();
      const created = await store.importFile(file);
      if (isPieceHost) {
        // Redirect seamlessly to Studio Stage for the newly imported local project
        location.href = `/studio/${encodeURIComponent(created.id)}?stage=1`;
        return;
      }
      activeProjectId = created.id;
      updateUrlWithProjectId(created.id);
      hydrateRecordToPion(created);
      dismissUnlockOverlay(false);
      sendCmd("MODE:player");
      setTimeout(() => sendCmd("PLAY"), 140);
      showToast?.(`已导入「${created.title}」，立即开演`);
    } catch (err) {
      showToast?.(`导入失败：${err?.message || err}`);
    }
  });

  // ── First-Frame Audio Unlock Overlay ─────────────────────────────────────
  const pieceMetaStr = (() => {
    if (!piece) return "88 键 GPU 钢琴瀑布流 · 倍速与 A-B 循环练琴";
    const s = piece.stats || {};
    const parts = [
      piece.author || "Mujica Studio",
      s.bpm ? `${Math.round(s.bpm)} BPM` : "",
      s.durationSecs ? formatDurationShort(s.durationSecs) : "",
      s.noteCount ? `${s.noteCount} 音符` : "",
    ].filter(Boolean);
    return parts.join(" · ");
  })();

  const unlockEl = document.createElement("div");
  unlockEl.id = "mj-stage-unlock";
  unlockEl.setAttribute("role", "dialog");
  unlockEl.setAttribute("aria-label", "点击开始播放");
  unlockEl.innerHTML = `
    <div class="mj-unlock-card">
      <div class="mj-unlock-kicker">Mujica Studio · Mobile &amp; Concert Stage</div>
      <h2 class="mj-unlock-title" id="mj-unlock-title">${esc(activeTitle)}</h2>
      <div class="mj-unlock-meta" id="mj-unlock-meta">${esc(pieceMetaStr)}</div>
      <div class="mj-unlock-pack" id="mj-unlock-pack">
        <span class="dot"></span>
        <span id="mj-unlock-pack-text">${esc(soundpackLabel)}</span>
      </div>
      <button type="button" class="mj-unlock-play" id="mj-unlock-play-btn">▶ 播放演出</button>
      <div class="mj-unlock-secondary">
        <button type="button" class="mj-hud-btn" id="mj-unlock-freeplay-btn">🎹 自由弹奏</button>
        <button type="button" class="mj-hud-btn" id="mj-unlock-import-btn">↑ 导入 .mid</button>
        ${isPieceHost
          ? `<a class="mj-hud-btn" href="/studio?remix=${esc(piece?.slug || "")}">Remix</a>`
          : (isEmbed ? "" : `<a class="mj-hud-btn" href="${esc(hubBase)}">← 项目</a>`)}
        ${isPieceHost && !isEmbed ? `<button type="button" class="mj-hud-btn" id="mj-unlock-info-btn">详情 / 嵌入</button>` : ""}
      </div>
    </div>`;
  document.body.appendChild(unlockEl);

  const unlockTitleEl = unlockEl.querySelector("#mj-unlock-title");
  const unlockPackEl = unlockEl.querySelector("#mj-unlock-pack");
  const unlockPackTextEl = unlockEl.querySelector("#mj-unlock-pack-text");

  function setSoundpackStatus(state, text) {
    soundpackState = state;
    if (text) soundpackLabel = text;
    unlockPackEl.classList.toggle("ready", state === "ready" || state === "fallback");
    unlockPackTextEl.textContent = soundpackLabel;
  }

  function showUnlockOverlay() {
    if (unlockOverlayDismissed || isEmbed && startInPlay) return;
    unlockTitleEl.textContent = activeTitle;
    unlockEl.classList.remove("hiding");
    unlockEl.classList.add("open");
  }

  function dismissUnlockOverlay(startPlay = false) {
    unlockOverlayDismissed = true;
    activeSynth()?.ensure?.();
    if (unlockEl.classList.contains("open")) {
      unlockEl.classList.add("hiding");
      setTimeout(() => unlockEl.classList.remove("open", "hiding"), 240);
    }
    if (startPlay) {
      sendCmd("PLAY");
    }
  }

  unlockEl.querySelector("#mj-unlock-play-btn").addEventListener("click", () => {
    dismissUnlockOverlay(true);
  });
  unlockEl.querySelector("#mj-unlock-freeplay-btn").addEventListener("click", () => {
    dismissUnlockOverlay(false);
    sendCmd("PAUSE");
    mobileKeyboard.setOpen(true);
  });
  unlockEl.querySelector("#mj-unlock-import-btn").addEventListener("click", () => {
    fileInput.click();
  });
  unlockEl.querySelector("#mj-unlock-info-btn")?.addEventListener("click", () => {
    onToggleInfo?.();
  });

  // ── Landscape Tap Hint ───────────────────────────────────────────────────
  const landHint = document.createElement("div");
  landHint.id = "mj-land-hint";
  landHint.textContent = "横屏满屏舞台 · 轻触屏幕呼出/隐藏播控";
  document.body.appendChild(landHint);
  let landHintTimer = null;
  function flashLandscapeHint() {
    if (!isLandscapeMobile()) return;
    landHint.classList.add("show");
    clearTimeout(landHintTimer);
    landHintTimer = setTimeout(() => landHint.classList.remove("show"), 2600);
  }

  // ── Floating Stage HUD DOM ───────────────────────────────────────────────
  const hud = document.createElement("div");
  hud.id = "mj-stage-hud";
  const backHtml = isEmbed
    ? ""
    : isPieceHost
      ? `<a class="mj-hud-btn" href="/gallery" id="mj-hud-back-hub" title="返回 Gallery">←</a>`
      : `<button type="button" class="mj-hud-btn primary mj-hud-desktop-only" id="mj-hud-back" title="返回编辑 (Esc)">← 返回编辑</button>
         <a class="mj-hud-btn" href="${esc(hubBase)}" id="mj-hud-projects" title="返回项目工作台">← 项目</a>`;

  hud.innerHTML = `
    <div class="mj-hud-top">
      <div class="mj-hud-pill-group">
        ${backHtml}
        <span class="mj-hud-title" id="mj-hud-title">${esc(activeTitle)}</span>
      </div>
      <div class="mj-hud-pill-group">
        <button type="button" class="mj-hud-btn icon-only" id="mj-hud-sheet-btn" title="主题与音色">🎨</button>
        <button type="button" class="mj-hud-btn icon-only" id="mj-hud-keys-btn" title="自由弹奏键盘">🎹</button>
        <button type="button" class="mj-hud-btn icon-only" id="mj-hud-import-btn" title="导入 MIDI 立即播放">↑</button>
        ${isPieceHost && !isEmbed ? `<button type="button" class="mj-hud-btn icon-only" id="mj-hud-info-btn" title="作品详情与嵌入">ℹ</button>` : ""}
        <button type="button" class="mj-hud-btn" id="mj-hud-share">分享</button>
        <button type="button" class="mj-hud-btn icon-only mj-hud-desktop-only" id="mj-hud-fs" title="全屏">⛶</button>
      </div>
    </div>

    <div class="mj-hud-sheet" id="mj-hud-sheet" role="dialog" aria-label="舞台主题与钢琴音色">
      <div class="mj-sheet-sec">舞台 VFX 主题</div>
      <div class="mj-sheet-grid" id="mj-sheet-themes">
        ${VFX_THEMES.map((t) => `<button type="button" class="mj-sheet-pill" data-sheet-fx="${t.idx}"><span class="mj-sheet-swatch" style="background:${t.color}"></span>${t.name}</button>`).join("")}
      </div>
      <div class="mj-sheet-sec">钢琴音色模型</div>
      <div class="mj-sheet-grid" id="mj-sheet-models">
        ${PIANO_MODELS.map((m) => `<button type="button" class="mj-sheet-pill" data-sheet-model="${m.prog}">${esc(m.short)}</button>`).join("")}
      </div>
      <div class="mj-sheet-sec">音色质感预设</div>
      <div class="mj-sheet-grid" id="mj-sheet-presets">
        ${PIANO_PRESETS.slice(0, 4).map((p) => `<button type="button" class="mj-sheet-pill" data-sheet-preset="${p.id}">${esc(p.name)}</button>`).join("")}
      </div>
    </div>

    <div class="mj-hud-dock">
      <div class="mj-hud-row">
        <button type="button" class="mj-hud-play" id="mj-hud-play" aria-label="播放/暂停">▶</button>
        <span class="mj-hud-time" id="mj-hud-cur">0:00</span>
        <div class="mj-hud-scrub-wrap">
          <div class="mj-hud-ab-seg" id="mj-hud-ab-seg"></div>
          <input type="range" class="mj-hud-scrub" id="mj-hud-scrub" min="0" max="120" step="0.1" value="0" aria-label="播放进度">
        </div>
        <span class="mj-hud-time" id="mj-hud-dur">2:00</span>
      </div>
      <div class="mj-hud-row">
        <button type="button" class="mj-hud-btn" id="mj-hud-speed" title="倍速切换 (0.5x–1.5x)">1.0x</button>
        <button type="button" class="mj-hud-btn" id="mj-hud-ab" title="A-B 片段循环练琴：点击设 A → 再点设 B → 第三次清除">A-B</button>
        <button type="button" class="mj-hud-btn" id="mj-hud-loop" title="整曲循环">↻ 循环</button>
        <div class="mj-hud-themes" id="mj-hud-themes" aria-label="VFX 主题">
          ${VFX_THEMES.map((t) => `<button type="button" class="mj-hud-dot" data-fx="${t.idx}" title="${t.name}" style="background:${t.color}"></button>`).join("")}
        </div>
      </div>
    </div>`;
  document.body.appendChild(hud);

  const $h = (sel) => hud.querySelector(sel);
  const playBtn = $h("#mj-hud-play");
  const curEl = $h("#mj-hud-cur");
  const durEl = $h("#mj-hud-dur");
  const scrubEl = $h("#mj-hud-scrub");
  const abSegEl = $h("#mj-hud-ab-seg");
  const speedBtn = $h("#mj-hud-speed");
  const abBtn = $h("#mj-hud-ab");
  const loopBtn = $h("#mj-hud-loop");
  const titleEl = $h("#mj-hud-title");
  const themeDots = Array.from(hud.querySelectorAll(".mj-hud-dot"));
  const sheetEl = $h("#mj-hud-sheet");
  const sheetBtn = $h("#mj-hud-sheet-btn");
  const keysToggleBtn = $h("#mj-hud-keys-btn");

  const closeSheet = () => {
    sheetEl.classList.remove("open");
    sheetBtn.classList.remove("on");
  };

  const scheduleFade = () => {
    clearTimeout(fadeTimer);
    if (!stageActive) return;
    if (hudHiddenByTap) {
      hud.classList.add("faded");
      return;
    }
    hud.classList.remove("faded");
    const sheetOpen = sheetEl.classList.contains("open");
    const awaitingLoopB = stageLoopA >= 0 && stageLoopB < 0;
    if (stagePlaying && !pointerInsideHud && !scrubbing && !sheetOpen && !mobileKeyboard.isOpen() && !awaitingLoopB) {
      const delay = isLandscapeMobile() ? 2400 : 4000;
      fadeTimer = setTimeout(() => {
        if (stageActive && stagePlaying && !pointerInsideHud && !scrubbing && !sheetEl.classList.contains("open") && !mobileKeyboard.isOpen() && !(stageLoopA >= 0 && stageLoopB < 0)) {
          hud.classList.add("faded");
        }
      }, delay);
    }
  };

  hud.querySelectorAll(".mj-hud-top, .mj-hud-dock, .mj-hud-sheet").forEach((panel) => {
    panel.addEventListener("pointerenter", () => {
      pointerInsideHud = true;
      hud.classList.remove("faded");
      clearTimeout(fadeTimer);
    });
    panel.addEventListener("pointerdown", () => {
      hud.classList.remove("faded");
      scheduleFade();
    }, { passive: true });
    panel.addEventListener("pointerleave", () => {
      pointerInsideHud = false;
      scheduleFade();
    });
  });

  // Tap on GPU canvas toggles floating HUD cleanly on mobile (especially landscape fullscreen)
  const canvasEl = document.getElementById("c");
  let canvasTapStart = null;
  canvasEl?.addEventListener("pointerdown", (e) => {
    if (!stageActive || mobileKeyboard.isOpen()) return;
    canvasTapStart = { x: e.clientX, y: e.clientY, t: performance.now() };
  }, { passive: true });
  canvasEl?.addEventListener("pointerup", (e) => {
    if (!stageActive || !canvasTapStart) return;
    const dx = Math.abs(e.clientX - canvasTapStart.x);
    const dy = Math.abs(e.clientY - canvasTapStart.y);
    const dt = performance.now() - canvasTapStart.t;
    canvasTapStart = null;
    if (dx > 14 || dy > 14 || dt > 350) return;
    if (sheetEl.classList.contains("open")) {
      closeSheet();
      return;
    }
    // Only treat upper 76% of canvas (waterfall zone) as HUD tap toggle
    const rect = canvasEl.getBoundingClientRect();
    if (rect.height > 0 && (e.clientY - rect.top) / rect.height > 0.78) return;
    if (isLandscapeMobile() || isMobileViewport() || e.pointerType !== "mouse") {
      hudHiddenByTap = !hud.classList.contains("faded");
      if (hudHiddenByTap) {
        clearTimeout(fadeTimer);
        hud.classList.add("faded");
      } else {
        hud.classList.remove("faded");
        scheduleFade();
      }
    }
  }, { passive: true });

  window.addEventListener("pointermove", (e) => {
    if (stageActive && e.pointerType === "mouse" && !hudHiddenByTap) scheduleFade();
  }, { passive: true });
  window.addEventListener("keydown", () => {
    if (stageActive) {
      hudHiddenByTap = false;
      scheduleFade();
    }
  }, { passive: true });

  // Orient change: automatically fade bars in landscape fullscreen so 88 keys & waterfall fill 100%
  const onOrientationOrResize = () => {
    if (!stageActive) return;
    if (isLandscapeMobile() && !mobileKeyboard.isOpen()) {
      flashLandscapeHint();
      if (stagePlaying) {
        hudHiddenByTap = true;
        hud.classList.add("faded");
      }
    } else if (!isLandscapeMobile()) {
      hudHiddenByTap = false;
      hud.classList.remove("faded");
      scheduleFade();
    }
  };
  window.addEventListener("resize", onOrientationOrResize, { passive: true });
  window.addEventListener("orientationchange", onOrientationOrResize, { passive: true });

  // ── Top Bar Actions ──────────────────────────────────────────────────────
  $h("#mj-hud-back")?.addEventListener("click", () => {
    mobileKeyboard.setOpen(false);
    closeSheet();
    sendCmd("MODE:daw");
  });
  sheetBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const next = !sheetEl.classList.contains("open");
    sheetEl.classList.toggle("open", next);
    sheetBtn.classList.toggle("on", next);
    if (next) clearTimeout(fadeTimer);
    else scheduleFade();
  });
  keysToggleBtn.addEventListener("click", () => {
    closeSheet();
    mobileKeyboard.toggle();
  });
  $h("#mj-hud-import-btn").addEventListener("click", () => {
    closeSheet();
    fileInput.click();
  });
  $h("#mj-hud-info-btn")?.addEventListener("click", () => {
    closeSheet();
    onToggleInfo?.();
  });
  $h("#mj-hud-share").addEventListener("click", async () => {
    closeSheet();
    if (isPieceHost && piece?.pageUrl) {
      if (navigator.share) {
        try {
          await navigator.share({ title: activeTitle, url: piece.pageUrl });
          return;
        } catch {}
      }
      try {
        await navigator.clipboard?.writeText(piece.pageUrl);
        showToast?.("已复制演出分享链接");
        return;
      } catch {}
    }
    sendCmd("PUBLISH");
  });
  $h("#mj-hud-fs")?.addEventListener("click", () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  // ── Theme & Instrument Sheet Controls ────────────────────────────────────
  function syncSheetActive() {
    sheetEl.querySelectorAll("[data-sheet-fx]").forEach((b) => {
      b.classList.toggle("on", Number(b.dataset.sheetFx) === stageTheme);
    });
    sheetEl.querySelectorAll("[data-sheet-model]").forEach((b) => {
      b.classList.toggle("on", Number(b.dataset.sheetModel) === activeModelProg);
    });
    sheetEl.querySelectorAll("[data-sheet-preset]").forEach((b) => {
      b.classList.toggle("on", Number(b.dataset.sheetPreset) === activePresetId);
    });
  }
  sheetEl.querySelectorAll("[data-sheet-fx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const fx = Number(btn.dataset.sheetFx) || 0;
      stageTheme = fx;
      sendCmd(`FX:${fx}`);
      syncSheetActive();
    });
  });
  sheetEl.querySelectorAll("[data-sheet-model]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const prog = Number(btn.dataset.sheetModel) || 0;
      activeModelProg = prog;
      const s = activeSynth();
      s?.ensure?.();
      s?.setProgram?.(0, 0, prog);
      const model = PIANO_MODELS.find((m) => m.prog === prog);
      if (model) showToast?.(`已切换音色：${model.label}`);
      syncSheetActive();
    });
  });
  sheetEl.querySelectorAll("[data-sheet-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.dataset.sheetPreset) || 0;
      activePresetId = id;
      const preset = PIANO_PRESETS.find((p) => p.id === id);
      const s = activeSynth();
      if (preset && s?.setPianoParam) {
        s.ensure?.();
        preset.values.forEach((v, i) => s.setPianoParam(i + 1, v));
        showToast?.(`已应用预设：${preset.name}`);
      }
      syncSheetActive();
    });
  });
  syncSheetActive();

  // ── Transport & A-B Practice Loop Controls ───────────────────────────────
  playBtn.addEventListener("click", () => {
    dismissUnlockOverlay(false);
    sendCmd("TOGGLE_PLAY");
  });
  const endScrub = () => {
    if (!scrubbing) return;
    scrubbing = false;
    scheduleFade();
  };
  scrubEl.addEventListener("pointerdown", () => { scrubbing = true; });
  scrubEl.addEventListener("change", endScrub);
  window.addEventListener("pointerup", endScrub, { passive: true });
  window.addEventListener("pointercancel", endScrub, { passive: true });
  scrubEl.addEventListener("input", () => {
    const t = Number(scrubEl.value) || 0;
    curEl.textContent = formatDurationShort(t);
    sendCmd(`SEEK:${t.toFixed(2)}`);
  });
  speedBtn.addEventListener("click", () => {
    const idx = SPEEDS.findIndex((s) => Math.abs(s - stageSpeed) < 0.05);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    stageSpeed = next;
    speedBtn.textContent = `${next.toFixed(next === 1 || next === 0.5 || next === 1.5 ? 1 : 2)}x`;
    sendCmd(`SPEED:${next}`);
  });
  abBtn.addEventListener("click", () => {
    if (stageLoopA < 0) {
      stageLoopA = Math.max(0, stageTime);
      sendCmd(`LOOP_A:${stageLoopA.toFixed(2)}`);
      showToast?.(`已设 A 点 ${formatDurationShort(stageLoopA)}，再点设定 B 点`);
    } else if (stageLoopB < 0) {
      let b = Math.max(0, stageTime);
      if (Math.abs(b - stageLoopA) < 0.5) {
        b = Math.min(stageDuration, stageLoopA + 4.0);
      }
      stageLoopB = b;
      sendCmd(`LOOP_B:${b.toFixed(2)}`);
      showToast?.(`A-B 循环已开启：${formatDurationShort(Math.min(stageLoopA, b))} – ${formatDurationShort(Math.max(stageLoopA, b))}`);
    } else {
      stageLoopA = -1;
      stageLoopB = -1;
      sendCmd("LOOP_AB_CLEAR");
      showToast?.("已清除 A-B 循环");
    }
    renderAbUi();
  });
  loopBtn.addEventListener("click", () => {
    sendCmd("LOOP:toggle");
  });
  themeDots.forEach((dot) => {
    dot.addEventListener("click", () => {
      const fx = Number(dot.dataset.fx) || 0;
      stageTheme = fx;
      sendCmd(`FX:${fx}`);
      syncSheetActive();
    });
  });

  function renderAbUi() {
    abBtn.classList.remove("ab-arm", "ab-on");
    if (stageLoopA >= 0 && stageLoopB > stageLoopA + 0.1) {
      abBtn.classList.add("ab-on");
      abBtn.textContent = `A-B ${formatDurationShort(stageLoopA)}–${formatDurationShort(stageLoopB)}`;
      const leftPct = Math.max(0, Math.min(100, (stageLoopA / stageDuration) * 100));
      const widthPct = Math.max(1.5, Math.min(100 - leftPct, ((stageLoopB - stageLoopA) / stageDuration) * 100));
      abSegEl.style.display = "block";
      abSegEl.style.left = `${leftPct.toFixed(2)}%`;
      abSegEl.style.width = `${widthPct.toFixed(2)}%`;
    } else if (stageLoopA >= 0) {
      abBtn.classList.add("ab-arm");
      abBtn.textContent = `A ${formatDurationShort(stageLoopA)} → B?`;
      abSegEl.style.display = "none";
    } else {
      abBtn.textContent = "A-B";
      abSegEl.style.display = "none";
    }
  }

  function applyStageState(st) {
    const wasActive = stageActive;
    const wasPlaying = stagePlaying;
    stageActive = Boolean(st.player);
    stagePlaying = Boolean(st.playing);
    stageDuration = Math.max(1, Number(st.dur) || stageDuration);
    stageTime = Math.max(0, Number(st.time) || 0);
    stageLoop = Boolean(st.loop);
    if (st.loopA !== undefined) stageLoopA = Number(st.loopA);
    if (st.loopB !== undefined) stageLoopB = Number(st.loopB);
    if (Number.isFinite(Number(st.speed)) && Number(st.speed) > 0) {
      stageSpeed = Number(st.speed);
    }
    if (Number.isFinite(Number(st.theme))) {
      stageTheme = Number(st.theme);
    }
    if (st.title) {
      activeTitle = String(st.title);
      titleEl.textContent = activeTitle;
      unlockTitleEl.textContent = activeTitle;
      document.title = `${activeTitle} — Mujica Studio`;
    }

    document.body.classList.toggle("mj-stage-active", stageActive);
    hud.classList.toggle("active", stageActive);
    playBtn.textContent = stagePlaying ? "❚❚" : "▶";
    playBtn.classList.toggle("playing", stagePlaying);
    if (!scrubbing) {
      scrubEl.max = String(stageDuration);
      scrubEl.value = String(Math.min(stageTime, stageDuration));
      curEl.textContent = formatDurationShort(stageTime);
    }
    durEl.textContent = formatDurationShort(stageDuration);
    speedBtn.textContent = `${stageSpeed.toFixed(stageSpeed % 0.25 === 0 && stageSpeed % 0.5 !== 0 ? 2 : 1)}x`;
    loopBtn.classList.toggle("on", stageLoop);
    themeDots.forEach((d) => d.classList.toggle("on", Number(d.dataset.fx) === stageTheme));
    syncSheetActive();
    renderAbUi();

    if (stagePlaying) {
      dismissUnlockOverlay(false);
    }

    if (stageActive && !wasActive) {
      if (isLandscapeMobile() && stagePlaying) {
        hudHiddenByTap = true;
        hud.classList.add("faded");
        flashLandscapeHint();
      } else {
        scheduleFade();
      }
    } else if (stageActive && stagePlaying && !wasPlaying) {
      if (isLandscapeMobile() && !mobileKeyboard.isOpen()) {
        flashLandscapeHint();
      }
      scheduleFade();
    } else if (stageActive && !stagePlaying) {
      scheduleFade();
    } else if (!stageActive) {
      clearTimeout(fadeTimer);
      hudHiddenByTap = false;
      hud.classList.remove("faded");
      closeSheet();
      mobileKeyboard.setOpen(false);
    }
  }

  // ── Rename Modal ─────────────────────────────────────────────────────────
  const renameBackdrop = document.createElement("div");
  renameBackdrop.id = "mj-rename-backdrop";
  renameBackdrop.innerHTML = `
    <div class="mj-rename-box" role="dialog" aria-modal="true" aria-label="重命名项目">
      <h3>重命名项目</h3>
      <input type="text" id="mj-rename-input" maxlength="120" placeholder="输入项目名称">
      <div class="mj-rename-actions">
        <button type="button" class="mj-hud-btn" id="mj-rename-cancel">取消</button>
        <button type="button" class="mj-hud-btn primary" id="mj-rename-save">保存</button>
      </div>
    </div>`;
  document.body.appendChild(renameBackdrop);

  const renameInput = renameBackdrop.querySelector("#mj-rename-input");
  const closeRename = () => renameBackdrop.classList.remove("open");
  renameBackdrop.querySelector("#mj-rename-cancel").addEventListener("click", closeRename);
  renameBackdrop.addEventListener("click", (e) => { if (e.target === renameBackdrop) closeRename(); });

  const commitRename = async () => {
    const next = renameInput.value.trim();
    closeRename();
    if (!next) return;
    activeTitle = next;
    titleEl.textContent = next;
    unlockTitleEl.textContent = next;
    document.title = `${next} — Mujica Studio`;
    sendCmd(`TITLE:${next}`);
    if (activeProjectId) {
      await store.renameProject(activeProjectId, next);
      sendCmd("SAVED:Saved");
      showToast?.(`已重命名为「${next}」`);
    }
  };
  renameBackdrop.querySelector("#mj-rename-save").addEventListener("click", commitRename);
  renameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") commitRename();
    if (e.key === "Escape") closeRename();
  });

  function openRenameModal(currentTitle) {
    renameInput.value = currentTitle || activeTitle || "Untitled Project";
    renameBackdrop.classList.add("open");
    renameInput.focus();
    renameInput.select();
  }

  // ── Autosave to IndexedDB ────────────────────────────────────────────────
  async function persistProjectSnapshot(projectJson, themeHint) {
    if (isPieceHost || !projectJson || projectJson.length < 2) return;
    let parsedTitle = activeTitle;
    try {
      const obj = JSON.parse(projectJson);
      if (obj && typeof obj.title === "string" && obj.title.trim()) {
        parsedTitle = obj.title.trim();
      }
    } catch {}
    activeTitle = parsedTitle;
    titleEl.textContent = activeTitle;
    unlockTitleEl.textContent = activeTitle;
    try {
      const saved = await store.saveSnapshot(activeProjectId, {
        title: activeTitle,
        theme: themeHint || undefined,
        projectJson,
      });
      if (!activeProjectId && saved?.id) {
        activeProjectId = saved.id;
        updateUrlWithProjectId(activeProjectId);
      }
      sendCmd("SAVED:Saved");
    } catch (err) {
      console.warn("[studio_shell] autosave failed:", err);
      sendCmd("SAVED:Error");
    }
  }

  function hydrateRecordToPion(proj) {
    if (!proj) return false;
    activeTitle = proj.title || "Untitled Project";
    titleEl.textContent = activeTitle;
    unlockTitleEl.textContent = activeTitle;
    document.title = `${activeTitle} — Mujica Studio`;
    if (proj.projectJson) {
      injectProjectJsonToPion(proj.projectJson, activeTitle, proj.meta?.theme);
      return true;
    }
    if (typeof proj.demoIdx === "number" && proj.demoIdx >= 0) {
      sendCmd(`DEMO:${proj.demoIdx}`);
      sendCmd(`TITLE:${activeTitle}`);
      if (proj.meta?.theme) sendCmd(`THEME:${proj.meta.theme}`);
      setTimeout(() => sendCmd("SNAPSHOT"), 180);
      return true;
    }
    return false;
  }

  // ── First-Frame Hydration ────────────────────────────────────────────────
  async function onStudioReady() {
    // Tell Pion we host the web floating Stage HUD (keeps full-screen 4-pass canvas unobstructed)
    sendCmd("HUD:1");

    const activateStageStart = () => {
      if (startInPlay) {
        unlockOverlayDismissed = true;
        sendCmd("MODE:player");
        setTimeout(() => mobileKeyboard.setOpen(true), 120);
      } else if (startInStage) {
        sendCmd("MODE:player");
        if (isPieceHost || isMobileViewport()) {
          showUnlockOverlay();
        }
      }
    };

    if (isPieceHost) {
      activateStageStart();
      return;
    }

    // 1. Offline #share= hash takes priority (backward compatibility)
    if (location.hash.startsWith("#share=")) {
      const ok = await hydrateHashShareIfPresent(showToast);
      if (ok) {
        if (!stageActive) applyStageState({ player: true, playing: false, dur: 120, time: 0, speed: 1, loop: false, loopA: -1, loopB: -1, theme: 0 });
        if (isMobileViewport()) showUnlockOverlay();
        return;
      }
    }

    // 2. Gallery Remix (?remix=<slug>) -> clone into IndexedDB then hydrate
    if (remixSlug) {
      try {
        showToast?.(`正在从 Gallery 克隆 ${remixSlug}…`);
        const created = await store.cloneFromGalleryPiece(remixSlug);
        activeProjectId = created.id;
        updateUrlWithProjectId(created.id);
        hydrateRecordToPion(created);
        sendCmd("SAVED:Saved");
        showToast?.(`已加载 Remix 项目「${created.title}」`);
        if (startInStage || startInPlay) setTimeout(activateStageStart, 160);
        return;
      } catch (err) {
        showToast?.(`Remix 加载失败：${err?.message || err}`);
      }
    }

    // 3. Local IndexedDB project (/studio/:id)
    if (activeProjectId) {
      try {
        const proj = await store.getProject(activeProjectId);
        if (proj && hydrateRecordToPion(proj)) {
          sendCmd("SAVED:Saved");
          showToast?.(`已打开「${activeTitle}」`);
          if (startInStage || startInPlay) setTimeout(activateStageStart, 160);
          return;
        }
      } catch (err) {
        console.warn("[studio_shell] load local project failed:", err);
      }
    }

    // 4. Default `/studio` with optional `?stage=1` / `?play=1`
    if (startInStage || startInPlay) {
      setTimeout(activateStageStart, 80);
    }
  }

  // ── Pion Log Bridge Handler ──────────────────────────────────────────────
  function handleLog(line) {
    if (typeof line !== "string" || !line.startsWith("__MUJICA_")) return false;

    if (line.startsWith("__MUJICA_AUTOSAVE__:")) {
      const rest = line.slice("__MUJICA_AUTOSAVE__:".length);
      const colon = rest.indexOf(":");
      const theme = colon >= 0 ? rest.slice(0, colon) : "";
      const json = colon >= 0 ? rest.slice(colon + 1) : rest;
      persistProjectSnapshot(json, theme);
      return true;
    }

    if (line.startsWith("__MUJICA_STAGE_STATE__:")) {
      try {
        const st = JSON.parse(line.slice("__MUJICA_STAGE_STATE__:".length));
        applyStageState(st);
      } catch {}
      return true;
    }

    if (line.startsWith("__MUJICA_NAV__:")) {
      const rest = line.slice("__MUJICA_NAV__:".length);
      const colon = rest.indexOf(":");
      const target = colon >= 0 ? rest.slice(0, colon) : rest;
      const json = colon >= 0 ? rest.slice(colon + 1) : "";
      const dest = target === "gallery"
        ? (hubBase === "/" ? "/gallery" : "https://mujica.studio/gallery")
        : hubBase;
      Promise.resolve(json ? persistProjectSnapshot(json) : null).finally(() => {
        location.href = dest;
      });
      return true;
    }

    if (line.startsWith("__MUJICA_RENAME__:")) {
      const cur = line.slice("__MUJICA_RENAME__:".length);
      openRenameModal(cur);
      return true;
    }

    return false;
  }

  async function onPublished(data) {
    if (activeProjectId && data?.slug) {
      try {
        await store.saveSnapshot(activeProjectId, { publishedSlug: data.slug });
      } catch {}
    }
  }

  return {
    onStudioReady,
    handleLog,
    onPublished,
    setSoundpackStatus,
    openFreePlay: () => mobileKeyboard.setOpen(true),
    closeFreePlay: () => mobileKeyboard.setOpen(false),
    mobileKeyboard,
    getActiveProjectId: () => activeProjectId,
  };
}

// Mujica Studio DAW Shell Bridge & Auto-Fading Floating Stage HUD
// Coordinates IndexedDB project persistence, Pion studio_cmd bi-directional bridge,
// rename modal, `?remix=` / `#share=` hydration, and the Stage Mode floating HUD.

import {
  createProjectStore,
  formatDurationShort,
} from "./projects_store.mjs";
import { hydrateHashShareIfPresent } from "./publish.mjs";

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
  // Support subpath static hosting (e.g. /mujica/studio.html -> /mujica/)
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
#mj-stage-hud{position:fixed;inset:0;pointer-events:none;z-index:35;opacity:0;visibility:hidden;transition:opacity .26s ease,visibility .26s ease;font-family:"Inter",system-ui,-apple-system,sans-serif;color:#eef2f9}
#mj-stage-hud.active{visibility:visible;opacity:1}
#mj-stage-hud.active.faded{opacity:0}
#mj-stage-hud.active.faded .mj-hud-top,#mj-stage-hud.active.faded .mj-hud-dock{pointer-events:none}
.mj-hud-top{position:absolute;top:max(14px,env(safe-area-inset-top));left:16px;right:16px;display:flex;align-items:center;justify-content:space-between;gap:12px;pointer-events:auto}
.mj-hud-pill-group{display:inline-flex;align-items:center;gap:8px;padding:6px 10px;border-radius:999px;background:rgba(13,17,25,.76);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.13);box-shadow:0 12px 34px rgba(0,0,0,.45)}
.mj-hud-title{font-size:13px;font-weight:700;max-width:280px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 4px}
.mj-hud-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;padding:6px 11px;border-radius:999px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#eef2f9;font:600 12px/1 inherit;cursor:pointer;text-decoration:none;transition:background .14s ease,border-color .14s ease}
.mj-hud-btn:hover{background:rgba(255,255,255,.15);border-color:rgba(255,255,255,.28)}
.mj-hud-btn.primary{background:#4cc2ff;border-color:#4cc2ff;color:#04111c;font-weight:700}
.mj-hud-btn.primary:hover{filter:brightness(1.08)}
.mj-hud-btn.on{background:rgba(76,194,255,.24);border-color:rgba(76,194,255,.65);color:#dff5ff}
.mj-hud-dock{position:absolute;left:50%;bottom:max(18px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(780px,calc(100vw - 24px));padding:10px 14px;border-radius:16px;background:rgba(13,17,25,.8);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,.13);box-shadow:0 20px 56px rgba(0,0,0,.6);pointer-events:auto;display:flex;flex-direction:column;gap:8px}
.mj-hud-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.mj-hud-play{width:36px;height:36px;border-radius:50%;border:0;background:#4cc2ff;color:#05101a;font-size:15px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
.mj-hud-play.playing{background:#5fd39b}
.mj-hud-time{font:600 11.5px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:#c3cede;min-width:40px;text-align:center}
.mj-hud-scrub{flex:1;min-width:120px;accent-color:#4cc2ff;cursor:pointer;height:5px}
.mj-hud-themes{display:inline-flex;align-items:center;gap:5px;margin-left:auto}
.mj-hud-dot{width:18px;height:18px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0;transition:transform .12s ease,border-color .12s ease}
.mj-hud-dot:hover{transform:scale(1.12)}
.mj-hud-dot.on{border-color:#fff;transform:scale(1.14)}
#mj-rename-backdrop{position:fixed;inset:0;z-index:90;background:rgba(5,8,13,.72);backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;padding:16px;font-family:"Inter",system-ui,sans-serif}
#mj-rename-backdrop.open{display:flex}
.mj-rename-box{width:min(400px,100%);background:#151a24;border:1px solid #353f54;border-radius:12px;padding:18px 20px;color:#eef2f9;box-shadow:0 24px 64px rgba(0,0,0,.65)}
.mj-rename-box h3{margin:0 0 10px;font-size:15.5px}
.mj-rename-box input{width:100%;box-sizing:border-box;padding:9px 11px;border-radius:7px;border:1px solid #353f54;background:#0c0f16;color:#fff;font:14px inherit;outline:none;margin-bottom:14px}
.mj-rename-box input:focus{border-color:#4cc2ff}
.mj-rename-actions{display:flex;justify-content:flex-end;gap:8px}
@media(max-width:640px){
  .mj-hud-title{max-width:140px;font-size:12px}
  .mj-hud-dock{padding:9px 11px;border-radius:13px}
  .mj-hud-themes{margin-left:0}
}
`;
  document.head.appendChild(st);
}

export function attachStudioShell({ showToast } = {}) {
  injectStageHudStyles();

  const store = createProjectStore();
  const q = new URLSearchParams(location.search);
  const isEmbed = q.get("embed") === "1";
  const startInStage = q.get("stage") === "1" || q.get("mode") === "player";
  const remixSlug = q.get("remix") || "";
  const hubBase = getHubBase();

  let activeProjectId = parseProjectIdFromLocation();
  let activeTitle = "Untitled Project";
  let stageActive = false;
  let stagePlaying = false;
  let stageDuration = 120;
  let stageTime = 0;
  let stageSpeed = 1.0;
  let stageLoop = false;
  let stageTheme = 0;
  let fadeTimer = null;
  let pointerInsideHud = false;
  let scrubbing = false;

  // ── Floating Stage HUD DOM ───────────────────────────────────────────────
  const hud = document.createElement("div");
  hud.id = "mj-stage-hud";
  hud.innerHTML = `
    <div class="mj-hud-top">
      <div class="mj-hud-pill-group">
        ${isEmbed ? "" : `<button type="button" class="mj-hud-btn primary" id="mj-hud-back" title="返回编辑 (Esc)">← 返回编辑</button>`}
        ${isEmbed ? "" : `<a class="mj-hud-btn" href="${esc(hubBase)}" id="mj-hud-projects">项目</a>`}
        <span class="mj-hud-title" id="mj-hud-title">${esc(activeTitle)}</span>
      </div>
      <div class="mj-hud-pill-group">
        <button type="button" class="mj-hud-btn" id="mj-hud-share">分享</button>
        <button type="button" class="mj-hud-btn" id="mj-hud-fs" title="全屏">⛶</button>
      </div>
    </div>
    <div class="mj-hud-dock">
      <div class="mj-hud-row">
        <button type="button" class="mj-hud-play" id="mj-hud-play" aria-label="播放/暂停">▶</button>
        <span class="mj-hud-time" id="mj-hud-cur">0:00</span>
        <input type="range" class="mj-hud-scrub" id="mj-hud-scrub" min="0" max="120" step="0.1" value="0" aria-label="播放进度">
        <span class="mj-hud-time" id="mj-hud-dur">2:00</span>
      </div>
      <div class="mj-hud-row">
        <button type="button" class="mj-hud-btn" id="mj-hud-speed" title="倍速切换">1.0x</button>
        <button type="button" class="mj-hud-btn" id="mj-hud-loop" title="循环播放">↻ 循环</button>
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
  const speedBtn = $h("#mj-hud-speed");
  const loopBtn = $h("#mj-hud-loop");
  const titleEl = $h("#mj-hud-title");
  const themeDots = Array.from(hud.querySelectorAll(".mj-hud-dot"));

  const scheduleFade = () => {
    clearTimeout(fadeTimer);
    if (!stageActive) return;
    hud.classList.remove("faded");
    if (stagePlaying && !pointerInsideHud && !scrubbing) {
      fadeTimer = setTimeout(() => {
        if (stageActive && stagePlaying && !pointerInsideHud && !scrubbing) {
          hud.classList.add("faded");
        }
      }, 3000);
    }
  };

  hud.querySelectorAll(".mj-hud-top, .mj-hud-dock").forEach((panel) => {
    panel.addEventListener("pointerenter", () => {
      pointerInsideHud = true;
      hud.classList.remove("faded");
      clearTimeout(fadeTimer);
    });
    panel.addEventListener("pointerleave", () => {
      pointerInsideHud = false;
      scheduleFade();
    });
  });

  window.addEventListener("pointermove", () => { if (stageActive) scheduleFade(); }, { passive: true });
  window.addEventListener("pointerdown", () => { if (stageActive) scheduleFade(); }, { passive: true });
  window.addEventListener("keydown", () => { if (stageActive) scheduleFade(); }, { passive: true });

  $h("#mj-hud-back")?.addEventListener("click", () => {
    sendCmd("MODE:daw");
  });
  $h("#mj-hud-share")?.addEventListener("click", () => {
    sendCmd("PUBLISH");
  });
  $h("#mj-hud-fs")?.addEventListener("click", () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });
  playBtn.addEventListener("click", () => {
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
  loopBtn.addEventListener("click", () => {
    sendCmd("LOOP:toggle");
  });
  themeDots.forEach((dot) => {
    dot.addEventListener("click", () => {
      const fx = Number(dot.dataset.fx) || 0;
      sendCmd(`FX:${fx}`);
    });
  });

  function applyStageState(st) {
    const wasActive = stageActive;
    stageActive = Boolean(st.player);
    stagePlaying = Boolean(st.playing);
    stageDuration = Math.max(1, Number(st.dur) || stageDuration);
    stageTime = Math.max(0, Number(st.time) || 0);
    stageLoop = Boolean(st.loop);
    if (Number.isFinite(Number(st.speed)) && Number(st.speed) > 0) {
      stageSpeed = Number(st.speed);
    }
    if (Number.isFinite(Number(st.theme))) {
      stageTheme = Number(st.theme);
    }
    if (st.title) {
      activeTitle = String(st.title);
      titleEl.textContent = activeTitle;
      document.title = `${activeTitle} — Mujica Studio`;
    }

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

    if (stageActive && (!wasActive || !stagePlaying)) {
      scheduleFade();
    } else if (!stageActive) {
      clearTimeout(fadeTimer);
      hud.classList.remove("faded");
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
    if (!projectJson || projectJson.length < 2) return;
    let parsedTitle = activeTitle;
    try {
      const obj = JSON.parse(projectJson);
      if (obj && typeof obj.title === "string" && obj.title.trim()) {
        parsedTitle = obj.title.trim();
      }
    } catch {}
    activeTitle = parsedTitle;
    titleEl.textContent = activeTitle;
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

    // 1. Offline #share= hash takes priority (backward compatibility)
    if (location.hash.startsWith("#share=")) {
      const ok = await hydrateHashShareIfPresent(showToast);
      if (ok) {
        if (!stageActive) applyStageState({ player: true, playing: false, dur: 120, time: 0, speed: 1, loop: false, theme: 0 });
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
        if (startInStage) setTimeout(() => sendCmd("MODE:player"), 160);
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
          if (startInStage) setTimeout(() => sendCmd("MODE:player"), 160);
          return;
        }
      } catch (err) {
        console.warn("[studio_shell] load local project failed:", err);
      }
    }

    // 4. Default `/studio` with optional `?stage=1`
    if (startInStage) {
      setTimeout(() => sendCmd("MODE:player"), 80);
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
    getActiveProjectId: () => activeProjectId,
  };
}

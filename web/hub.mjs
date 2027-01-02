// Mujica Studio Workspace Hub & Gallery Shell Controller (zero-WASM light shell)
// Powers `/` (Workspace Hub + Gallery Picks) and enhances `/gallery` (New / Import / Remix).

import {
  BUILTIN_TEMPLATES,
  THEME_PALETTES,
  createProjectStore,
  downloadProjectJson,
  downloadProjectMidi,
  formatDurationShort,
  formatRelativeTime,
  normalizeTheme,
  renderMiniWaterfallSvg,
} from "./projects_store.mjs";

const STUDIO_BASE = (() => {
  // Support both root deployment (`https://mujica.studio/`) and subpath (`gh-pages /mujica/`)
  const p = location.pathname;
  if (p.endsWith("/index.html")) return p.slice(0, -"/index.html".length) || "";
  if (p === "/gallery" || p === "/gallery/") return "";
  if (p.endsWith("/")) return p.slice(0, -1);
  return "";
})();

function studioUrl(id, opts = {}) {
  const qs = new URLSearchParams();
  if (opts.stage) qs.set("stage", "1");
  if (opts.play) qs.set("play", "1");
  if (opts.remix) qs.set("remix", opts.remix);
  // Under static gh-pages subpath (e.g. /mujica/), route to studio.html?id=...
  const isSubpathStatic = STUDIO_BASE.length > 0 && STUDIO_BASE !== "";
  if (isSubpathStatic) {
    if (id) qs.set("id", id);
    const q = qs.toString();
    return `${STUDIO_BASE}/studio.html${q ? `?${q}` : ""}`;
  }
  const q = qs.toString();
  const base = id ? `/studio/${encodeURIComponent(id)}` : "/studio";
  return `${base}${q ? `?${q}` : ""}`;
}

function isMobileViewport() {
  return window.matchMedia && window.matchMedia("(max-width: 767px)").matches;
}

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[c]);
}

function sourceLabel(project) {
  if (project.publishedSlug) return "已发布";
  switch (project.source) {
    case "midi": return "MIDI 导入";
    case "remix": return "Remix";
    case "template": return "模板";
    case "json":
    case "import": return "JSON 导入";
    default: return "";
  }
}

let toastTimer = null;
function showToast(msg, ms = 2600) {
  let el = document.getElementById("mj-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "mj-toast";
    el.className = "mj-toast";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("on"), ms);
}

// ── Reusable Modal Helpers ─────────────────────────────────────────────────
function openModal({ title, body, inputValue = null, confirmLabel = "确认", confirmClass = "primary", secondaryLabel = null, onSecondary = null }) {
  return new Promise((resolve) => {
    const backdrop = document.createElement("div");
    backdrop.className = "mj-modal-backdrop open";
    backdrop.innerHTML = `
      <div class="mj-modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <h3>${esc(title)}</h3>
        ${body ? `<p>${esc(body)}</p>` : ""}
        ${inputValue !== null ? `<input type="text" id="mj-modal-input" value="${esc(inputValue)}" maxlength="120">` : ""}
        <div class="mj-modal-actions">
          <button type="button" class="mj-btn ghost" data-act="cancel">取消</button>
          ${secondaryLabel ? `<button type="button" class="mj-btn" data-act="secondary">${esc(secondaryLabel)}</button>` : ""}
          <button type="button" class="mj-btn ${esc(confirmClass)}" data-act="ok">${esc(confirmLabel)}</button>
        </div>
      </div>`;
    document.body.appendChild(backdrop);

    const input = backdrop.querySelector("#mj-modal-input");
    if (input) {
      input.focus();
      input.select();
    }

    const cleanup = (val) => {
      document.removeEventListener("keydown", onKey);
      backdrop.remove();
      resolve(val);
    };
    const onKey = (e) => {
      if (e.key === "Escape") cleanup(null);
      if (e.key === "Enter" && input) cleanup(input.value.trim());
    };
    document.addEventListener("keydown", onKey);

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) cleanup(null);
    });
    backdrop.querySelector('[data-act="cancel"]').addEventListener("click", () => cleanup(null));
    backdrop.querySelector('[data-act="ok"]').addEventListener("click", () => {
      cleanup(input ? input.value.trim() : true);
    });
    const secBtn = backdrop.querySelector('[data-act="secondary"]');
    if (secBtn) {
      secBtn.addEventListener("click", () => {
        if (onSecondary) onSecondary();
        cleanup("secondary");
      });
    }
  });
}

async function navigateToStudio(id, { stage = false, allowDesktopHint = true } = {}) {
  if (!stage && allowDesktopHint && isMobileViewport()) {
    const choice = await openModal({
      title: "建议在桌面端使用完整 DAW",
      body: "多轨 Piano Roll 编曲适合大屏与键鼠操作。手机端推荐进入全屏舞台模式播放、倍速练琴或自由弹奏；如需完整工作台仍可继续打开。",
      confirmLabel: "▶ 在舞台模式打开",
      secondaryLabel: "仍要打开完整 DAW",
    });
    if (choice === true) {
      location.href = studioUrl(id, { stage: true });
    } else if (choice === "secondary") {
      location.href = studioUrl(id, { stage: false });
    }
    return;
  }
  location.href = studioUrl(id, { stage });
}

// ── File Import (MIDI / .mujica.json) ──────────────────────────────────────
async function handleImportedFiles(store, fileList, onUpdated) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  let lastCreated = null;
  for (const file of files) {
    try {
      lastCreated = await store.importFile(file);
    } catch (err) {
      showToast(`导入 ${file.name} 失败：${err.message || err}`);
    }
  }
  if (lastCreated) {
    if (onUpdated) await onUpdated();
    showToast(`已导入「${lastCreated.title}」`);
    await navigateToStudio(lastCreated.id, { stage: isMobileViewport(), allowDesktopHint: false });
  }
}

// ── Render My Projects Section ─────────────────────────────────────────────
function renderTemplateCards(container, store, refresh) {
  container.innerHTML = BUILTIN_TEMPLATES.map((tpl) => {
    const svg = renderMiniWaterfallSvg(tpl, { width: 480, height: 160 });
    return `
      <button type="button" class="mj-tpl-card" data-template-id="${esc(tpl.id)}">
        <div class="mj-tpl-thumb">${svg}</div>
        <div class="mj-tpl-body">
          <div class="mj-tpl-title">${esc(tpl.title)}</div>
          <div class="mj-tpl-sub">${esc(tpl.subtitle)} · ${tpl.noteCount} 音符</div>
        </div>
      </button>`;
  }).join("");

  container.querySelectorAll("[data-template-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const tpl = BUILTIN_TEMPLATES.find((t) => t.id === btn.dataset.templateId);
      if (!tpl) return;
      const created = await store.createFromTemplate(tpl);
      if (refresh) await refresh();
      await navigateToStudio(created.id, { stage: isMobileViewport(), allowDesktopHint: false });
    });
  });
}

function renderProjectsSection(mountEl, countEl, quickStripEl, projects, store, refresh) {
  if (countEl) {
    countEl.textContent = projects.length > 0 ? String(projects.length) : "0";
  }

  if (projects.length === 0) {
    if (quickStripEl) quickStripEl.style.display = "none";
    mountEl.innerHTML = `
      <div class="mj-hero-empty">
        <div class="mj-hero-kicker">CREATOR WORKSPACE · ZERO-WASM HUB</div>
        <h1>从空白画布、MIDI 或内置模板开始创作</h1>
        <p>本地项目保存在浏览器 IndexedDB（支持 <code>.mujica.json</code> / <code>.mid</code> 随时导入导出与云端分享）。进入 Studio 时再按需加载 GPU WASM 引擎，首页秒开。</p>
        <div class="mj-hero-cta">
          <button type="button" class="mj-btn primary" data-act="new-blank">+ 新建空白项目</button>
          <a class="mj-btn" href="${esc(studioUrl(null, { stage: true, play: true }))}" data-act="free-play">🎹 自由弹奏</a>
          <button type="button" class="mj-btn" data-act="import-file">↑ 导入 MIDI / .mujica.json</button>
          <a class="mj-btn" href="${esc(studioUrl(null))}" data-act="open-daw">打开 Studio 工作台</a>
        </div>
        <div class="mj-templates-label">内置起步模板</div>
        <div class="mj-tpl-grid" id="mj-tpl-grid"></div>
      </div>`;

    mountEl.querySelector('[data-act="new-blank"]').addEventListener("click", async () => {
      const created = await store.createBlankProject({ title: "Untitled Project" });
      await navigateToStudio(created.id);
    });
    mountEl.querySelector('[data-act="import-file"]').addEventListener("click", () => {
      document.getElementById("mj-file-input")?.click();
    });
    mountEl.querySelector('[data-act="open-daw"]').addEventListener("click", (e) => {
      if (isMobileViewport()) {
        e.preventDefault();
        navigateToStudio(null);
      }
    });
    renderTemplateCards(mountEl.querySelector("#mj-tpl-grid"), store, refresh);
    return;
  }

  if (quickStripEl) quickStripEl.style.display = "flex";

  const cardsHtml = projects.map((p) => {
    const meta = p.meta || {};
    const theme = THEME_PALETTES[normalizeTheme(meta.theme)] || THEME_PALETTES.obsidian;
    const svg = renderMiniWaterfallSvg(meta, { width: 480, height: 270 });
    const badge = sourceLabel(p);
    const editHref = studioUrl(p.id);
    const stageHref = studioUrl(p.id, { stage: true });
    const stats = [
      meta.bpm ? `${meta.bpm} BPM` : "",
      meta.durationSecs ? formatDurationShort(meta.durationSecs) : "",
      meta.trackCount ? `${meta.trackCount} 轨` : "",
      meta.noteCount ? `${meta.noteCount} 音符` : "空画布",
    ].filter(Boolean).join(" · ");
    const rel = formatRelativeTime(p.updatedAt);

    return `
      <article class="mj-card" data-project-id="${esc(p.id)}">
        <div class="mj-thumb">
          <a href="${esc(editHref)}" data-open-edit="${esc(p.id)}" aria-label="打开 ${esc(p.title)}">${svg}</a>
          ${badge ? `<span class="mj-source-badge">${esc(badge)}</span>` : ""}
          <a class="mj-thumb-play" href="${esc(stageHref)}" title="展示模式全屏播放">▶ 舞台</a>
        </div>
        <div class="mj-card-body">
          <div class="mj-meta-row">
            <span class="mj-theme-dot" style="background:${esc(theme.accent)}"></span>
            <span>${esc(theme.name)}</span>
            ${rel ? `<span>· ${esc(rel)}</span>` : ""}
          </div>
          <h3 class="mj-card-title">
            <a href="${esc(editHref)}" data-open-edit="${esc(p.id)}">${esc(p.title)}</a>
          </h3>
          <div class="mj-card-sub">${esc(stats)}</div>
          <div class="mj-card-actions">
            <a class="mj-btn primary sm" href="${esc(editHref)}" data-open-edit="${esc(p.id)}">打开编辑</a>
            <a class="mj-btn sm" href="${esc(stageHref)}">▶ 展示模式</a>
            <div class="mj-menu-wrap">
              <button type="button" class="mj-icon-btn" aria-label="更多操作" aria-haspopup="menu" data-menu-toggle="${esc(p.id)}">⋯</button>
              <div class="mj-menu" role="menu" data-menu-for="${esc(p.id)}">
                <button type="button" role="menuitem" data-act="stage" data-id="${esc(p.id)}">✦ 展示模式播放</button>
                <button type="button" role="menuitem" data-act="rename" data-id="${esc(p.id)}">✎ 重命名</button>
                <button type="button" role="menuitem" data-act="duplicate" data-id="${esc(p.id)}">❐ 复制项目</button>
                <hr>
                <button type="button" role="menuitem" data-act="export-json" data-id="${esc(p.id)}">↓ 导出 .mujica.json</button>
                <button type="button" role="menuitem" data-act="export-mid" data-id="${esc(p.id)}">↓ 导出 .mid</button>
                <hr>
                <button type="button" role="menuitem" class="danger" data-act="delete" data-id="${esc(p.id)}">✕ 删除</button>
              </div>
            </div>
          </div>
        </div>
      </article>`;
  }).join("");

  mountEl.innerHTML = `<div class="mj-grid">${cardsHtml}</div>`;

  // Wire mobile DAW guard on edit links
  mountEl.querySelectorAll("[data-open-edit]").forEach((a) => {
    a.addEventListener("click", (e) => {
      if (isMobileViewport()) {
        e.preventDefault();
        navigateToStudio(a.dataset.openEdit);
      }
    });
  });

  // Wire dropdown menus
  mountEl.querySelectorAll("[data-menu-toggle]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.menuToggle;
      const menu = mountEl.querySelector(`[data-menu-for="${CSS.escape(id)}"]`);
      const wasOpen = menu.classList.contains("open");
      mountEl.querySelectorAll(".mj-menu.open").forEach((m) => m.classList.remove("open"));
      if (!wasOpen) menu.classList.add("open");
    });
  });

  mountEl.querySelectorAll(".mj-menu button[data-act]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      const act = btn.dataset.act;
      mountEl.querySelectorAll(".mj-menu.open").forEach((m) => m.classList.remove("open"));

      const proj = await store.getProject(id);
      if (!proj) return;

      if (act === "stage") {
        location.href = studioUrl(id, { stage: true });
      } else if (act === "rename") {
        const next = await openModal({
          title: "重命名项目",
          inputValue: proj.title,
          confirmLabel: "保存",
        });
        if (next && next !== proj.title) {
          await store.renameProject(id, next);
          showToast(`已重命名为「${next}」`);
          await refresh();
        }
      } else if (act === "duplicate") {
        const copy = await store.duplicateProject(id);
        if (copy) {
          showToast(`已复制为「${copy.title}」`);
          await refresh();
        }
      } else if (act === "export-json") {
        try {
          downloadProjectJson(proj);
          showToast("已导出 .mujica.json");
        } catch (err) {
          showToast(`导出 JSON 失败：${err.message || err}`);
        }
      } else if (act === "export-mid") {
        try {
          downloadProjectMidi(proj);
          showToast("已导出 .mid");
        } catch (err) {
          showToast(`导出 MIDI 失败：${err.message || err}`);
        }
      } else if (act === "delete") {
        const ok = await openModal({
          title: "删除本地项目？",
          body: `将从本机浏览器移除「${proj.title}」，此操作无法撤销（已发布的分享链接不受影响）。`,
          confirmLabel: "确认删除",
          confirmClass: "danger",
        });
        if (ok === true) {
          await store.deleteProject(id);
          showToast(`已删除「${proj.title}」`);
          await refresh();
        }
      }
    });
  });
}

// ── Gallery Picks Hydration & Remix Wiring ─────────────────────────────────
function renderGalleryCard(p) {
  const theme = THEME_PALETTES[normalizeTheme(p.theme)] || THEME_PALETTES.obsidian;
  const tags = Array.isArray(p.tags)
    ? p.tags.slice(0, 3).map((t) => `<span class="mj-chip">#${esc(t)}</span>`).join("")
    : "";
  const st = p.stats || {};
  const bpm = st.bpm ?? p.bpm;
  const durSecs = st.durationSecs ?? p.duration_secs;
  const noteCount = st.noteCount ?? p.note_count;
  const stats = [
    bpm ? `${Math.round(bpm)} BPM` : "",
    durSecs ? formatDurationShort(durSecs) : "",
    noteCount ? `${noteCount} 音符` : "",
  ].filter(Boolean).join(" · ");
  const desc = p.description ? `<p class="mj-card-desc">${esc(p.description.slice(0, 120))}</p>` : "";
  const playHref = `/p/${encodeURIComponent(p.slug)}`;

  return `
    <article class="mj-card">
      <div class="mj-thumb">
        <a href="${esc(playHref)}" aria-label="播放 ${esc(p.title)}">
          <img src="/og/${encodeURIComponent(p.slug)}.svg" alt="${esc(p.title)}" loading="lazy" width="480" height="270">
        </a>
        <a class="mj-thumb-play" href="${esc(playHref)}">▶ 舞台播放</a>
      </div>
      <div class="mj-card-body">
        <div class="mj-meta-row">
          <span class="mj-theme-dot" style="background:${esc(theme.accent)}"></span>
          <span>${esc(theme.name)}</span>
          ${stats ? `<span>· ${esc(stats)}</span>` : ""}
        </div>
        <h3 class="mj-card-title"><a href="${esc(playHref)}">${esc(p.title)}</a></h3>
        <div class="mj-card-sub">by ${esc(p.author || "Mujica Studio")}</div>
        ${desc}
        ${tags ? `<div class="mj-chips">${tags}</div>` : ""}
        <div class="mj-card-actions">
          <a class="mj-btn primary sm" href="${esc(playHref)}">▶ 舞台播放</a>
          <button type="button" class="mj-btn sm" data-remix-slug="${esc(p.slug)}">Remix 到工作台</button>
        </div>
      </div>
    </article>`;
}

function bindRemixButtons(root, store) {
  root.querySelectorAll("[data-remix-slug]").forEach((btn) => {
    if (btn.dataset.remixBound === "1") return;
    btn.dataset.remixBound = "1";
    btn.addEventListener("click", async () => {
      const slug = btn.dataset.remixSlug;
      if (!slug) return;
      const origText = btn.textContent;
      btn.disabled = true;
      btn.textContent = "正在克隆…";
      try {
        const created = await store.cloneFromGalleryPiece(slug);
        showToast(`已克隆「${created.title}」到本地项目`);
        await navigateToStudio(created.id, { stage: isMobileViewport(), allowDesktopHint: true });
      } catch (err) {
        showToast(`Remix 失败：${err.message || err}`);
        btn.disabled = false;
        btn.textContent = origText;
      }
    });
  });
}

async function hydrateGalleryPicks(galleryMount, store) {
  if (!galleryMount) return;
  // If Cloudflare Worker SSR already injected cards, just wire their Remix buttons.
  if (galleryMount.dataset.ssr === "1") {
    bindRemixButtons(galleryMount, store);
    return;
  }
  try {
    const res = await fetch("/api/pieces?limit=6", { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const items = Array.isArray(data.pieces) ? data.pieces : Array.isArray(data.items) ? data.items : [];
    if (!items.length) {
      galleryMount.innerHTML = `<p class="mj-section-sub">社区展厅还没有公开作品——在 Studio 点击「Publish」即可将你的曲目分享到这里。</p>`;
      return;
    }
    galleryMount.innerHTML = `<div class="mj-grid">${items.map(renderGalleryCard).join("")}</div>`;
    bindRemixButtons(galleryMount, store);
  } catch {
    galleryMount.innerHTML = `<p class="mj-section-sub">当前为本地离线预览模式，前往 <a class="mj-link-more" href="https://mujica.studio/gallery">mujica.studio/gallery →</a> 浏览社区精选作品。</p>`;
  }
}

// ── Boot ───────────────────────────────────────────────────────────────────
async function boot() {
  if (STUDIO_BASE.length > 0) {
    document.querySelectorAll('a[href="/studio"]').forEach((a) => {
      a.setAttribute("href", studioUrl(null));
    });
    document.querySelectorAll('a[data-nav-play]').forEach((a) => {
      a.setAttribute("href", studioUrl(null, { stage: true, play: true }));
    });
    document.querySelectorAll('a[href="/gallery"]').forEach((a) => {
      a.setAttribute("href", "https://mujica.studio/gallery");
    });
  }
  const store = createProjectStore();
  const projectsMount = document.getElementById("mj-projects-mount");
  const projectsCount = document.getElementById("mj-projects-count");
  const quickStrip = document.getElementById("mj-quick-strip");
  const galleryMount = document.getElementById("mj-gallery-picks");
  const fileInput = document.getElementById("mj-file-input");

  const refreshProjects = async () => {
    if (!projectsMount) return;
    const list = await store.listProjects();
    renderProjectsSection(projectsMount, projectsCount, quickStrip, list, store, refreshProjects);
  };

  // Close open card menus on outside click
  document.addEventListener("click", () => {
    document.querySelectorAll(".mj-menu.open").forEach((m) => m.classList.remove("open"));
  });

  // Top-bar `+ 新建项目`
  document.querySelectorAll("[data-nav-new]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const created = await store.createBlankProject({ title: "Untitled Project" });
      await navigateToStudio(created.id);
    });
  });

  // Top-bar `导入 MIDI`
  document.querySelectorAll("[data-nav-import]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (fileInput) fileInput.click();
    });
  });

  // Quick-strip template modal (when user already has projects)
  document.querySelectorAll("[data-open-templates]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const backdrop = document.createElement("div");
      backdrop.className = "mj-modal-backdrop open";
      backdrop.innerHTML = `
        <div class="mj-modal" style="width:min(760px, 100%);" role="dialog" aria-modal="true" aria-label="从内置模板新建">
          <h3>从内置模板新建项目</h3>
          <p>选择一个预设曲目模板克隆到本地工作台：</p>
          <div class="mj-tpl-grid" id="mj-modal-tpl-grid" style="margin-bottom:16px;"></div>
          <div class="mj-modal-actions">
            <button type="button" class="mj-btn ghost" data-close>关闭</button>
          </div>
        </div>`;
      document.body.appendChild(backdrop);
      renderTemplateCards(backdrop.querySelector("#mj-modal-tpl-grid"), store, refreshProjects);
      const close = () => backdrop.remove();
      backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
      backdrop.querySelector("[data-close]").addEventListener("click", close);
    });
  });

  if (fileInput) {
    fileInput.addEventListener("change", async () => {
      if (fileInput.files && fileInput.files.length) {
        await handleImportedFiles(store, fileInput.files, refreshProjects);
        fileInput.value = "";
      }
    });
  }

  // Global drag-and-drop import on Hub & Gallery
  const dropOverlay = document.getElementById("mj-drop-overlay");
  if (dropOverlay) {
    let dragDepth = 0;
    window.addEventListener("dragenter", (e) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files")) {
        dragDepth++;
        dropOverlay.classList.add("on");
      }
    });
    window.addEventListener("dragleave", () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) dropOverlay.classList.remove("on");
    });
    window.addEventListener("dragover", (e) => {
      e.preventDefault();
    });
    window.addEventListener("drop", async (e) => {
      e.preventDefault();
      dragDepth = 0;
      dropOverlay.classList.remove("on");
      if (e.dataTransfer?.files?.length) {
        await handleImportedFiles(store, e.dataTransfer.files, refreshProjects);
      }
    });
  }

  // Wire any pre-rendered Remix buttons on `/gallery` page too
  bindRemixButtons(document, store);

  await refreshProjects();
  await hydrateGalleryPicks(galleryMount, store);
}

boot().catch((err) => {
  console.error("[mujica hub]", err);
});

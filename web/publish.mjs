// Mujica Studio Share & Publish UI + Cloud API + Offline #share= Compression + Standalone SEO HTML Export.

const DEFAULT_API_ORIGIN = "https://mujica.studio";
const STORAGE_KEY = "mujica.published.v1";

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function slugify(str) {
  return (
    String(str || "")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "performance"
  );
}

function loadSavedRecords() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveRecord(slug, editToken, meta) {
  try {
    const all = loadSavedRecords();
    all[slug] = { slug, editToken, ...meta, savedAt: new Date().toISOString() };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {}
}

function getApiOrigin(customOrigin) {
  if (customOrigin) return customOrigin.replace(/\/$/, "");
  if (
    location.hostname === "mujica.studio" ||
    location.hostname === "www.mujica.studio" ||
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1" ||
    location.hostname.endsWith(".workers.dev")
  ) {
    return location.origin;
  }
  return DEFAULT_API_ORIGIN;
}

function bytesToBase64Url(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(str) {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + pad;
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function encodeShareHash(payloadObj) {
  const raw = new TextEncoder().encode(JSON.stringify(payloadObj));
  const cs = new CompressionStream("deflate-raw");
  const w = cs.writable.getWriter();
  w.write(raw);
  w.close();
  const buf = await new Response(cs.readable).arrayBuffer();
  return "#share=" + bytesToBase64Url(new Uint8Array(buf));
}

export async function decodeShareHash(hash) {
  const m = String(hash || "").match(/^#share=([A-Za-z0-9_-]+)$/);
  if (!m) return null;
  const bytes = base64UrlToBytes(m[1]);
  const ds = new DecompressionStream("deflate-raw");
  const w = ds.writable.getWriter();
  w.write(bytes);
  w.close();
  const text = await new Response(ds.readable).text();
  return JSON.parse(text);
}

export function hydratePieceIntoStudio(piece, showToast) {
  if (!piece) return;
  if (piece.theme) {
    window.__mbhost?.post?.("studio_cmd", "THEME:" + piece.theme);
  }
  if (piece.projectJson) {
    try {
      const bytes = new TextEncoder().encode(piece.projectJson);
      window.__mbhost?.post?.(
        "drop",
        JSON.stringify({ name: (piece.slug || "piece") + ".mujica.json", size: bytes.byteLength }),
        bytes
      );
      if (piece.theme) {
        setTimeout(() => window.__mbhost?.post?.("studio_cmd", "THEME:" + piece.theme), 60);
      }
      showToast?.(`Loaded "${piece.title || piece.slug}" on Perform Stage`);
    } catch (err) {
      showToast?.("Failed to load piece: " + (err?.message || err));
    }
  }
}

export async function hydrateHashShareIfPresent(showToast) {
  if (!location.hash.startsWith("#share=")) return false;
  try {
    const data = await decodeShareHash(location.hash);
    if (!data || !data.project) return false;
    window.__mbhost?.post?.("studio_cmd", "MODE:player");
    hydratePieceIntoStudio(
      {
        slug: data.slug || "shared",
        title: data.title || "Shared Performance",
        theme: data.theme || "obsidian",
        projectJson: typeof data.project === "string" ? data.project : JSON.stringify(data.project),
      },
      showToast
    );
    return true;
  } catch (err) {
    console.warn("Failed to decode #share link:", err);
    return false;
  }
}

function buildStandaloneSeoHtml({ title, author, description, tags, theme, shareUrl, embedUrl }) {
  const safeTitle = escHtml(title);
  const safeAuthor = escHtml(author);
  const safeDesc = escHtml(description || `${title} by ${author} — Interactive 88-Key Perform Stage on Mujica Studio.`);
  const ld = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "MusicComposition",
    name: title,
    composer: { "@type": "Person", name: author },
    description: description || `${title} performed on Mujica Studio`,
    keywords: tags.join(", "),
    url: shareUrl,
  }).replace(/</g, "\\u003c");

  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${safeTitle} — ${safeAuthor} | Mujica Studio</title>
<meta name="description" content="${safeDesc}">
<meta name="author" content="${safeAuthor}">
<meta property="og:type" content="music.song">
<meta property="og:title" content="${safeTitle} — ${safeAuthor}">
<meta property="og:description" content="${safeDesc}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${ld}</script>
<style>html,body{margin:0;height:100%;background:#07090f;color:#e8ecf4;font-family:system-ui,sans-serif;display:flex;flex-direction:column}header{padding:12px 18px;background:#12151d;border-bottom:1px solid #262d3d;display:flex;justify-content:space-between;align-items:center}h1{margin:0;font-size:15px}a{color:#4cc2ff;text-decoration:none;font-size:13px}iframe{flex:1;width:100%;border:0}</style>
</head><body>
<header>
  <h1>${safeTitle} <span style="opacity:.65;font-weight:400">by ${safeAuthor} (${escHtml(theme)})</span></h1>
  <a href="${escHtml(shareUrl)}" target="_blank" rel="noopener">Open in Mujica Studio ↗</a>
</header>
<iframe src="${escHtml(embedUrl)}" allow="autoplay; midi" allowfullscreen></iframe>
</body></html>`;
}

function injectModalStyles() {
  if (document.getElementById("mujica-publish-css")) return;
  const st = document.createElement("style");
  st.id = "mujica-publish-css";
  st.textContent = `
#mujica-pub-backdrop{position:fixed;inset:0;z-index:80;background:rgba(6,8,13,.76);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;padding:16px}
#mujica-pub-backdrop.open{display:flex}
.mp-modal{width:min(640px,100%);max-height:calc(100vh - 32px);overflow:auto;background:#151821;border:1px solid #2f3646;border-radius:12px;box-shadow:0 28px 80px rgba(0,0,0,.72);color:#e6eaf2;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.mp-head{padding:16px 20px;border-bottom:1px solid #262c3a;display:flex;align-items:center;justify-content:space-between;gap:12px}
.mp-head h2{margin:0;font-size:16px;font-weight:700;display:flex;align-items:center;gap:8px}
.mp-badge{font-size:10.5px;font-weight:700;padding:2px 7px;border-radius:999px;background:#173248;color:#5fd0ff;border:1px solid #26597c}
.mp-close{background:none;border:0;color:#8e98ab;font-size:20px;line-height:1;cursor:pointer;padding:4px 8px;border-radius:6px}
.mp-close:hover{background:#242a38;color:#fff}
.mp-body{padding:18px 20px 20px;display:flex;flex-direction:column;gap:13px}
.mp-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media(max-width:560px){.mp-grid{grid-template-columns:1fr}}
.mp-field label{display:block;font-size:11px;font-weight:600;color:#939eb3;text-transform:uppercase;letter-spacing:.05em;margin-bottom:5px}
.mp-field input,.mp-field textarea,.mp-field select{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:7px;border:1px solid #303747;background:#0e1118;color:#f0f3f8;font:13px/1.4 system-ui,sans-serif;outline:none}
.mp-field input:focus,.mp-field textarea:focus,.mp-field select:focus{border-color:#4cc2ff}
.mp-field textarea{min-height:64px;resize:vertical}
.mp-serp{background:#0e1118;border:1px solid #262c3a;border-radius:8px;padding:11px 13px}
.mp-serp-kicker{font-size:10px;font-weight:700;color:#78839a;text-transform:uppercase;letter-spacing:.08em;margin-bottom:5px}
.mp-serp-url{font-size:11.5px;color:#8ab4f8;margin-bottom:2px;word-break:break-all}
.mp-serp-title{font-size:15px;font-weight:600;color:#9cc7ff;margin-bottom:3px}
.mp-serp-desc{font-size:12px;color:#a5b0c4;line-height:1.45}
.mp-actions{display:flex;flex-wrap:wrap;gap:9px;align-items:center;padding-top:4px}
.mp-btn{padding:9px 15px;border-radius:7px;border:1px solid #333b4d;background:#1f2533;color:#e6eaf2;font:600 12.5px/1 system-ui,sans-serif;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:6px}
.mp-btn:hover{border-color:#4b5772;color:#fff}
.mp-btn.primary{background:#4cc2ff;border-color:#4cc2ff;color:#05111a}
.mp-btn.primary:hover{filter:brightness(1.07)}
.mp-btn:disabled{opacity:.55;cursor:not-allowed}
.mp-result{background:#0f1620;border:1px solid #245373;border-radius:9px;padding:14px;display:none;flex-direction:column;gap:10px}
.mp-result.on{display:flex}
.mp-result-title{font-size:13px;font-weight:700;color:#72d4ff}
.mp-copy-row{display:flex;gap:6px}
.mp-copy-row input{flex:1;padding:7px 9px;border-radius:6px;border:1px solid #2d384b;background:#0a0e15;color:#dbe4f3;font:11.5px ui-monospace,monospace}
.mp-og-preview{width:100%;aspect-ratio:1200/630;border-radius:7px;border:1px solid #283244;object-fit:cover;background:#07090f}
.mp-err{color:#ff8686;font-size:12px;display:none}
.mp-err.on{display:block}
`;
  document.head.appendChild(st);
}

export function attachPublishBridge({ showToast, apiOrigin, currentPiece, onPublished } = {}) {
  injectModalStyles();
  const endpointOrigin = getApiOrigin(apiOrigin);

  const backdrop = document.createElement("div");
  backdrop.id = "mujica-pub-backdrop";
  backdrop.innerHTML = `
  <div class="mp-modal" role="dialog" aria-modal="true" aria-label="Publish & Share Performance">
    <div class="mp-head">
      <h2>Publish &amp; Share <span class="mp-badge">Perform Stage · SEO</span></h2>
      <button class="mp-close" type="button" aria-label="Close">×</button>
    </div>
    <div class="mp-body">
      <div class="mp-grid">
        <div class="mp-field">
          <label for="mp-title">Piece Title</label>
          <input id="mp-title" maxlength="96" placeholder="Nocturne in C# Minor">
        </div>
        <div class="mp-field">
          <label for="mp-author">Performer / Composer</label>
          <input id="mp-author" maxlength="64" placeholder="Your name or handle">
        </div>
      </div>
      <div class="mp-field">
        <label for="mp-desc">SEO Description</label>
        <textarea id="mp-desc" maxlength="480" placeholder="Describe the piece, arrangement, or mood for Google & social cards…"></textarea>
      </div>
      <div class="mp-grid">
        <div class="mp-field">
          <label for="mp-slug">Custom URL Slug</label>
          <input id="mp-slug" maxlength="48" placeholder="nocturne-in-c-sharp">
        </div>
        <div class="mp-field">
          <label for="mp-tags">Tags (comma separated)</label>
          <input id="mp-tags" maxlength="120" placeholder="piano, classical, chopin">
        </div>
      </div>
      <div class="mp-grid">
        <div class="mp-field">
          <label for="mp-theme">Default Perform Stage Theme</label>
          <select id="mp-theme">
            <option value="obsidian">Obsidian — Electric Cyan &amp; Orchid</option>
            <option value="concert">Concert — Champagne Gold &amp; Cobalt</option>
            <option value="ember">Ember — Molten Amber &amp; Rose</option>
            <option value="aurora">Aurora — Glacial Cyan &amp; Jade</option>
          </select>
        </div>
        <div class="mp-field">
          <label for="mp-vis">Visibility &amp; Search Indexing</label>
          <select id="mp-vis">
            <option value="public">Public — Listed in Gallery &amp; Google Sitemap</option>
            <option value="unlisted">Unlisted — Direct link only (noindex)</option>
          </select>
        </div>
      </div>

      <div class="mp-serp">
        <div class="mp-serp-kicker">Live Google Search &amp; SEO Preview</div>
        <div class="mp-serp-url" id="mp-serp-url"></div>
        <div class="mp-serp-title" id="mp-serp-title"></div>
        <div class="mp-serp-desc" id="mp-serp-desc"></div>
      </div>

      <div class="mp-err" id="mp-err"></div>

      <div class="mp-actions">
        <button class="mp-btn primary" id="mp-publish-btn" type="button">Publish to Web</button>
        <button class="mp-btn" id="mp-offline-btn" type="button">Copy Instant #Link</button>
        <button class="mp-btn" id="mp-html-btn" type="button">Export SEO .html</button>
        <a class="mp-btn" href="${escHtml(endpointOrigin)}/gallery" target="_blank" rel="noopener">Gallery ↗</a>
      </div>

      <div class="mp-result" id="mp-result">
        <div class="mp-result-title" id="mp-result-title">Published! Ready for Google &amp; Social Sharing</div>
        <img class="mp-og-preview" id="mp-og-img" alt="Generated OG social card preview">
        <div class="mp-copy-row">
          <input id="mp-out-url" readonly>
          <button class="mp-btn" id="mp-copy-url" type="button">Copy URL</button>
          <a class="mp-btn primary" id="mp-open-url" target="_blank" rel="noopener">Open ↗</a>
        </div>
        <div class="mp-copy-row">
          <input id="mp-out-embed" readonly>
          <button class="mp-btn" id="mp-copy-embed" type="button">Copy Embed</button>
        </div>
      </div>
    </div>
  </div>`;
  document.body.appendChild(backdrop);

  const $ = (id) => backdrop.querySelector(id);
  const titleEl = $("#mp-title");
  const authorEl = $("#mp-author");
  const descEl = $("#mp-desc");
  const slugEl = $("#mp-slug");
  const tagsEl = $("#mp-tags");
  const themeEl = $("#mp-theme");
  const visEl = $("#mp-vis");
  const errEl = $("#mp-err");
  const resEl = $("#mp-result");
  const pubBtn = $("#mp-publish-btn");

  let activeProjectJson = "";
  let slugManuallyEdited = false;

  const updateSerp = () => {
    const title = titleEl.value.trim() || "Untitled Performance";
    const author = authorEl.value.trim() || "Mujica Studio";
    const slug = slugify(slugEl.value.trim() || title);
    const desc =
      descEl.value.trim() ||
      `Listen to "${title}" by ${author} performed live on Mujica Studio's 88-Key GPU Cinema Perform Stage.`;
    $("#mp-serp-url").textContent = `${endpointOrigin.replace(/^https?:\/\//, "")} › p › ${slug}`;
    $("#mp-serp-title").textContent = `${title} — ${author} | Mujica Studio Perform Stage`;
    $("#mp-serp-desc").textContent = desc.slice(0, 170);
  };

  titleEl.addEventListener("input", () => {
    if (!slugManuallyEdited) slugEl.value = slugify(titleEl.value);
    updateSerp();
  });
  slugEl.addEventListener("input", () => {
    slugManuallyEdited = true;
    updateSerp();
  });
  authorEl.addEventListener("input", updateSerp);
  descEl.addEventListener("input", updateSerp);

  const closeModal = () => backdrop.classList.remove("open");
  backdrop.querySelector(".mp-close").addEventListener("click", closeModal);
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) closeModal();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && backdrop.classList.contains("open")) closeModal();
  });

  function openModal(theme, projectJson) {
    activeProjectJson = projectJson || "";
    let parsed = null;
    try {
      parsed = JSON.parse(activeProjectJson);
    } catch {}
    const defTitle = currentPiece?.title || parsed?.title || "Untitled Performance";
    const defAuthor = currentPiece?.author || localStorage.getItem("mujica.author") || "Mujica Studio";
    const noteCount = Array.isArray(parsed?.notes) ? parsed.notes.length : 0;
    const bpm = Math.round(Number(parsed?.bpm) || 120);
    titleEl.value = defTitle;
    authorEl.value = defAuthor;
    descEl.value =
      currentPiece?.description ||
      `${defTitle} (${bpm} BPM, ${noteCount} MIDI notes) — performed live on Mujica Studio's 88-Key Cinema Perform Stage.`;
    slugManuallyEdited = false;
    slugEl.value = slugify(currentPiece?.slug || defTitle);
    tagsEl.value = (currentPiece?.tags || ["piano", "midi", "perform-stage"]).join(", ");
    themeEl.value = ["obsidian", "concert", "ember", "aurora"].includes(theme) ? theme : "obsidian";
    visEl.value = currentPiece?.visibility === "unlisted" ? "unlisted" : "public";
    errEl.classList.remove("on");
    resEl.classList.remove("on");
    updateSerp();
    backdrop.classList.add("open");
    titleEl.focus();
  }

  pubBtn.addEventListener("click", async () => {
    errEl.classList.remove("on");
    pubBtn.disabled = true;
    pubBtn.textContent = "Publishing…";
    try {
      const title = titleEl.value.trim() || "Untitled Performance";
      const author = authorEl.value.trim() || "Anonymous Pianist";
      const description = descEl.value.trim();
      const slug = slugify(slugEl.value.trim() || title);
      const tags = tagsEl.value
        .split(/[,，]+/)
        .map((t) => t.trim())
        .filter(Boolean);
      const theme = themeEl.value;
      const visibility = visEl.value;
      try { localStorage.setItem("mujica.author", author); } catch {}

      const saved = loadSavedRecords();
      const editToken = saved[slug]?.editToken || "";

      const resp = await fetch(`${endpointOrigin}/api/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          author,
          description,
          slug,
          tags,
          theme,
          visibility,
          editToken,
          project: activeProjectJson,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${resp.status}`);
      }
      saveRecord(data.slug, data.editToken, { title, author, url: data.url });
      onPublished?.(data);
      $("#mp-out-url").value = data.url;
      $("#mp-open-url").href = data.url;
      $("#mp-out-embed").value = `<iframe src="${data.embedUrl}" width="960" height="540" style="border:0;border-radius:10px" allow="autoplay; midi" allowfullscreen></iframe>`;
      $("#mp-og-img").src = `${data.ogImageUrl}?v=${Date.now()}`;
      $("#mp-result-title").textContent =
        visibility === "public"
          ? `Published! Live at ${data.url} (indexed in Gallery & Sitemap)`
          : `Published Unlisted! Link-only at ${data.url}`;
      resEl.classList.add("on");
      showToast?.(`Published to ${data.url}`);
    } catch (err) {
      errEl.textContent = "Publish failed: " + (err?.message || err);
      errEl.classList.add("on");
    } finally {
      pubBtn.disabled = false;
      pubBtn.textContent = "Publish to Web";
    }
  });

  $("#mp-copy-url").addEventListener("click", async () => {
    const v = $("#mp-out-url").value;
    await navigator.clipboard?.writeText(v);
    showToast?.("Copied share URL");
  });
  $("#mp-copy-embed").addEventListener("click", async () => {
    const v = $("#mp-out-embed").value;
    await navigator.clipboard?.writeText(v);
    showToast?.("Copied <iframe> embed code");
  });

  $("#mp-offline-btn").addEventListener("click", async () => {
    try {
      const hash = await encodeShareHash({
        title: titleEl.value.trim() || "Shared Performance",
        slug: slugify(slugEl.value.trim() || titleEl.value),
        theme: themeEl.value,
        project: activeProjectJson,
      });
      const sharePath = location.pathname.startsWith("/studio") ? "/studio" : location.pathname;
      const url = `${location.origin}${sharePath}?mode=player&view=perform${hash}`;
      await navigator.clipboard?.writeText(url);
      showToast?.(`Copied instant offline link (${(url.length / 1024).toFixed(1)} KB)`);
    } catch (err) {
      errEl.textContent = "Offline link failed: " + (err?.message || err);
      errEl.classList.add("on");
    }
  });

  $("#mp-html-btn").addEventListener("click", () => {
    const slug = slugify(slugEl.value.trim() || titleEl.value);
    const outUrl = $("#mp-out-url").value || `${endpointOrigin}/p/${slug}`;
    const embedUrl = outUrl + (outUrl.includes("?") ? "&embed=1" : "?embed=1");
    const html = buildStandaloneSeoHtml({
      title: titleEl.value.trim() || "Untitled Performance",
      author: authorEl.value.trim() || "Mujica Studio",
      description: descEl.value.trim(),
      tags: tagsEl.value.split(/[,，]+/).map((s) => s.trim()).filter(Boolean),
      theme: themeEl.value,
      shareUrl: outUrl,
      embedUrl,
    });
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${slug}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    showToast?.(`Exported ${slug}.html`);
  });

  return {
    openModal,
    handleLog(line) {
      if (typeof line !== "string" || !line.startsWith("__MUJICA_PUBLISH__:")) return false;
      const rest = line.slice("__MUJICA_PUBLISH__:".length);
      const colon = rest.indexOf(":");
      const theme = colon >= 0 ? rest.slice(0, colon) : "obsidian";
      const json = colon >= 0 ? rest.slice(colon + 1) : rest;
      openModal(theme, json);
      return true;
    },
  };
}

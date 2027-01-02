// Edge-SSR SEO HTML, JSON-LD Structured Data, Gallery, Sitemap, Robots, and oEmbed templates
// for Mujica Studio (https://mujica.studio).

import { escapeXml, getThemePalette } from "./og-svg.js";

export function escHtml(str) {
  return escapeXml(str);
}

export function safeJsonForScript(obj) {
  return JSON.stringify(obj)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function isoDuration(secs) {
  const s = Math.max(1, Math.round(Number(secs) || 30));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return m > 0 ? `PT${m}M${rem}S` : `PT${rem}S`;
}

function formatDuration(secs) {
  const s = Math.max(0, Math.round(Number(secs) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? "0" : ""}${rem}`;
}

export function renderHomeHtml(baseIndexHtml, origin, publicPieces) {
  const cleanOrigin = origin.replace(/\/$/, "");
  const webAppLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Mujica Studio",
    url: `${cleanOrigin}/`,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web, Windows, macOS, Linux",
    browserRequirements: "Requires WebGL2, WebAssembly, and Web Audio",
    description:
      "High-density MIDI DAW and 4-Pass GPU 88-Key Concert Perform Stage with SoundFont2 synthesis, Piano Roll, Score, WebMIDI, and one-click web publishing.",
    image: `${cleanOrigin}/social-preview.png`,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    featureList: [
      "4-Pass GPU Cinema Perform Stage with 88-Key Steinway Visualization",
      "Multi-track Piano Roll, Tracks Timeline, Mixer, Step Sequencer & Grand Staff Score",
      "SoundFont2 (.sf2) & WebMIDI Hardware Piano Support",
      "One-Click Cloud Publishing with SEO Landing Pages & Embeddable Stage Player",
    ],
  };

  const headInject = `
<link rel="canonical" href="${escHtml(cleanOrigin)}/">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:site_name" content="Mujica Studio">
<meta property="og:url" content="${escHtml(cleanOrigin)}/">
<script type="application/ld+json">${safeJsonForScript(webAppLd)}</script>`;

  const featuredLinks = (publicPieces || [])
    .slice(0, 8)
    .map(
      (p) =>
        `<li><a href="${escHtml(cleanOrigin)}/p/${escHtml(p.slug)}">${escHtml(p.title)}</a> by ${escHtml(p.author || "Mujica Studio")} (${Math.round(p.stats?.bpm || 120)} BPM)</li>`
    )
    .join("");

  const seoSection = `
<section class="sr-seo" aria-label="Mujica Studio Overview" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap">
  <h1>Mujica Studio — Online MIDI DAW &amp; 88-Key Cinema Perform Stage</h1>
  <p>Compose, edit, perform, and publish interactive MIDI piano performances rendered live in WebGL2 with SoundFont2 and WebMIDI support.</p>
  <nav aria-label="Published Performances">
    <a href="${escHtml(cleanOrigin)}/gallery">Explore Published Perform Stage Gallery</a>
    <ul>${featuredLinks}</ul>
  </nav>
</section>`;

  let html = baseIndexHtml
    .replace(
      /https:\/\/mujica-studio\.github\.io\/mujica\/social-preview\.png/g,
      `${cleanOrigin}/social-preview.png`
    )
    .replace("</head>", `${headInject}\n</head>`)
    .replace("<body>", `<body>${seoSection}`);

  return html;
}

export function renderPieceHtml(piece, origin, relatedPieces = [], isEmbed = false) {
  const cleanOrigin = origin.replace(/\/$/, "");
  const slug = piece.slug;
  const pageUrl = `${cleanOrigin}/p/${slug}`;
  const ogPngUrl = `${cleanOrigin}/og/${slug}.png`;
  const embedUrl = `${pageUrl}?embed=1`;
  const pal = getThemePalette(piece.theme);
  const stats = piece.stats || {};
  const title = piece.title || "Untitled Performance";
  const author = piece.author || "Mujica Studio";
  const bpm = Math.round(stats.bpm || 120);
  const timeSig = stats.timeSig || "4/4";
  const durStr = formatDuration(stats.durationSecs || 30);
  const noteCount = stats.noteCount || 0;
  const trackCount = stats.trackCount || 1;
  const instruments = Array.isArray(stats.instruments) && stats.instruments.length
    ? stats.instruments
    : ["Acoustic Grand Piano"];
  const tags = Array.isArray(piece.tags) ? piece.tags : [];

  const descRaw =
    (piece.description && piece.description.trim()) ||
    `Listen to "${title}" by ${author} (${bpm} BPM · ${timeSig} · ${durStr}) performed live on Mujica Studio's 88-Key GPU Cinema Perform Stage.`;
  const desc = descRaw.slice(0, 220);
  const pageTitle = `${title} — ${author} | Mujica Studio Perform Stage`;
  const robots = piece.visibility === "unlisted" || isEmbed
    ? "noindex, nofollow"
    : "index, follow, max-image-preview:large";

  const ldGraph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "MusicComposition",
        "@id": `${pageUrl}#composition`,
        name: title,
        composer: { "@type": "Person", name: author },
        description: desc,
        datePublished: piece.createdAt,
        dateModified: piece.updatedAt || piece.createdAt,
        keywords: tags.join(", "),
        url: pageUrl,
        image: ogPngUrl,
      },
      {
        "@type": "MusicRecording",
        "@id": `${pageUrl}#recording`,
        name: title,
        byArtist: { "@type": "Person", name: author },
        duration: isoDuration(stats.durationSecs),
        datePublished: piece.createdAt,
        url: pageUrl,
        image: ogPngUrl,
        recordingOf: { "@id": `${pageUrl}#composition` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Mujica Studio", item: `${cleanOrigin}/` },
          { "@type": "ListItem", position: 2, name: "Gallery", item: `${cleanOrigin}/gallery` },
          { "@type": "ListItem", position: 3, name: title, item: pageUrl },
        ],
      },
    ],
  };

  const initialPayload = {
    slug,
    demoIdx: typeof piece.demoIdx === "number" ? piece.demoIdx : -1,
    title,
    author,
    description: descRaw,
    tags,
    theme: piece.theme || "obsidian",
    visibility: piece.visibility || "public",
    stats,
    pageUrl,
    embedUrl,
    ogPngUrl,
    projectJson: piece.projectJson || null,
    isEmbed,
  };

  const relatedHtml = relatedPieces
    .filter((r) => r.slug !== slug)
    .slice(0, 6)
    .map(
      (r) =>
        `<a class="rel-item" href="/p/${escHtml(r.slug)}"><strong>${escHtml(r.title)}</strong><span>${escHtml(r.author || "Mujica Studio")} · ${Math.round(r.stats?.bpm || 120)} BPM</span></a>`
    )
    .join("");

  const tagsHtml = tags
    .map((t) => `<a class="tag-pill" href="/gallery?tag=${encodeURIComponent(t)}">#${escHtml(t)}</a>`)
    .join("");

  return `<!doctype html>
<html lang="en" class="d"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#121417">
<title>${escHtml(pageTitle)}</title>
<meta name="description" content="${escHtml(desc)}">
<meta name="author" content="${escHtml(author)}">
<meta name="robots" content="${robots}">
<link rel="canonical" href="${escHtml(pageUrl)}">
<link rel="alternate" type="application/json+oembed" href="${escHtml(cleanOrigin)}/oembed?url=${encodeURIComponent(pageUrl)}" title="${escHtml(title)}">

<meta property="og:type" content="music.song">
<meta property="og:site_name" content="Mujica Studio">
<meta property="og:title" content="${escHtml(title)} — ${escHtml(author)}">
<meta property="og:description" content="${escHtml(desc)}">
<meta property="og:url" content="${escHtml(pageUrl)}">
<meta property="og:image" content="${escHtml(ogPngUrl)}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${escHtml(title)} Perform Stage waterfall visualization">

<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escHtml(title)} — ${escHtml(author)}">
<meta name="twitter:description" content="${escHtml(desc)}">
<meta name="twitter:image" content="${escHtml(ogPngUrl)}">

<script type="application/ld+json">${safeJsonForScript(ldGraph)}</script>

<link rel="preload" href="/mujica_web.wasm" as="fetch" crossorigin>
<link rel="preload" href="/mujica_synth.wasm" as="fetch" crossorigin>
<link rel="preload" href="/inter.woff2" as="fetch" crossorigin>
<link rel="modulepreload" href="/pion_wasm_rt_web.min.mjs">
<link rel="modulepreload" href="/pion_synth_rt.mjs">
<link rel="modulepreload" href="/mujica_synth.mjs">
<link rel="modulepreload" href="/publish.mjs">
<style>
:root{--b:#07090f;--f:#E4E7EC;--acc:${pal.accentHex}}
html,body{margin:0;height:100%;overflow:hidden;background:var(--b);color:var(--f);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;overscroll-behavior:none;-webkit-tap-highlight-color:transparent}
#c,#boot,#ime{position:fixed}
#c,#boot{inset:0}
#boot{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font:500 13px system-ui,-apple-system,sans-serif;color:var(--f);pointer-events:none;background:#07090f;z-index:10}
#boot img{width:64px;height:64px;border-radius:14px;filter:drop-shadow(0 8px 20px rgba(0,0,0,.55))}
#c{width:100%;height:100%;touch-action:none;user-select:none;-webkit-user-select:none}
#ime{left:0;top:0;width:2px;height:20px;opacity:0;padding:0;border:0;resize:none;font-size:16px;color:#0000;background:0;outline:0;pointer-events:none}
#toast{position:fixed;top:52px;left:50%;transform:translateX(-50%) translateY(-6px);opacity:0;pointer-events:none;padding:6px 14px;border-radius:999px;font:500 12px/1.3 system-ui,-apple-system,sans-serif;color:#E4E7EC;background:rgba(20,24,32,.88);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.12);box-shadow:0 8px 24px rgba(0,0,0,.55);transition:opacity .18s ease,transform .18s ease;z-index:40}
#toast.on{opacity:1;transform:translateX(-50%) translateY(0)}

/* Cinema Play Overlay (unlocks Web Audio + starts Perform Stage in one click) */
#play-hero{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 45%,rgba(8,12,22,.42),rgba(4,6,11,.74));backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);z-index:25;transition:opacity .28s ease}
#play-hero.hidden{opacity:0;pointer-events:none}
.hero-card{max-width:460px;width:calc(100% - 32px);padding:26px 28px;border-radius:14px;background:rgba(18,21,28,.9);border:1px solid rgba(255,255,255,.12);box-shadow:0 24px 64px rgba(0,0,0,.65);text-align:center}
.hero-kicker{font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--acc);margin-bottom:8px}
.hero-title{margin:0 0 6px;font-size:24px;font-weight:750;line-height:1.2;color:#f5f7fb}
.hero-meta{font-size:12.5px;color:#9ba4b8;margin-bottom:14px}
.hero-desc{font-size:13px;line-height:1.5;color:#c3cbd9;margin:0 0 20px}
.hero-btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;padding:12px 28px;border:0;border-radius:999px;background:var(--acc);color:#061018;font:700 14px/1 system-ui,-apple-system,sans-serif;cursor:pointer;box-shadow:0 8px 28px rgba(76,194,255,.35);transition:transform .12s ease,filter .12s ease}
.hero-btn:hover{transform:translateY(-1px);filter:brightness(1.08)}
.hero-links{display:flex;justify-content:center;gap:14px;margin-top:16px;font-size:12px}
.hero-links a,.hero-links button{color:#9ba4b8;background:none;border:0;padding:0;cursor:pointer;text-decoration:none;font:500 12px system-ui,sans-serif}
.hero-links a:hover,.hero-links button:hover{color:#fff}

/* Expandable SEO / Info / Embed Drawer */
#info-fab{position:fixed;right:14px;top:48px;z-index:26;display:flex;gap:8px}
.fab-btn{padding:6px 11px;border-radius:6px;background:rgba(20,23,30,.84);border:1px solid rgba(255,255,255,.14);color:#d7deea;font:600 11.5px system-ui,sans-serif;cursor:pointer;text-decoration:none;backdrop-filter:blur(8px)}
.fab-btn:hover{background:rgba(36,42,54,.95);color:#fff}
#info-drawer{position:fixed;top:46px;right:14px;bottom:52px;width:min(380px,calc(100vw - 28px));background:rgba(17,20,27,.96);border:1px solid #2f3542;border-radius:10px;padding:18px;overflow:auto;z-index:30;box-shadow:0 20px 60px rgba(0,0,0,.65);transform:translateX(115%);transition:transform .22s ease}
#info-drawer.open{transform:translateX(0)}
#info-drawer h1{margin:0 0 4px;font-size:18px;color:#f5f7fb}
#info-drawer .by{font-size:12.5px;color:#98a2b3;margin-bottom:12px}
#info-drawer .stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0}
#info-drawer .stat{background:#1b1f29;border:1px solid #2b3140;border-radius:6px;padding:8px;text-align:center}
#info-drawer .stat b{display:block;font-size:13px;color:#fff}
#info-drawer .stat span{font-size:10px;color:#8c96a8;text-transform:uppercase;letter-spacing:.06em}
#info-drawer .desc{font-size:13px;line-height:1.55;color:#cbd2df;margin:10px 0}
#info-drawer .tags{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.tag-pill{padding:3px 8px;border-radius:999px;background:#232836;border:1px solid #353d50;color:#b8c4d9;font-size:11px;text-decoration:none}
.tag-pill:hover{border-color:var(--acc);color:#fff}
#info-drawer label{display:block;font-size:11px;font-weight:600;color:#8c96a8;margin:12px 0 4px;text-transform:uppercase}
#info-drawer input{width:100%;box-sizing:border-box;padding:7px 9px;border-radius:5px;border:1px solid #343b4a;background:#12151c;color:#e4e7ec;font:11.5px ui-monospace,monospace}
.rel-list{display:flex;flex-direction:column;gap:6px;margin-top:8px}
.rel-item{display:flex;flex-direction:column;padding:8px 10px;border-radius:6px;background:#1b1f29;border:1px solid #2b3140;text-decoration:none;color:#e4e7ec}
.rel-item:hover{border-color:var(--acc)}
.rel-item strong{font-size:12.5px}
.rel-item span{font-size:11px;color:#8d97aa;margin-top:2px}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}
</style>
</head><body>
<canvas id="c"></canvas>
<textarea id="ime"></textarea>
<div id="boot"><img src="/logo.svg" alt="Mujica Studio" width="64" height="64"><span>Loading ${escHtml(title)} on Perform Stage…</span></div>
<div id="toast" role="status" aria-live="polite"></div>

<div id="play-hero" role="dialog" aria-label="Play Performance">
  <div class="hero-card">
    <div class="hero-kicker">Mujica Studio · Perform Stage</div>
    <h2 class="hero-title">${escHtml(title)}</h2>
    <div class="hero-meta">${escHtml(author)} · ${bpm} BPM · ${escHtml(timeSig)} · ${durStr} · ${noteCount} notes</div>
    <p class="hero-desc">${escHtml(desc)}</p>
    <button id="play-hero-btn" class="hero-btn" type="button">▶ Play Performance</button>
    <div class="hero-links">
      <button id="hero-remix-btn" type="button">Open in Studio</button>
      ${isEmbed ? `<a href="${escHtml(pageUrl)}" target="_blank" rel="noopener">Full Page ↗</a>` : `<a href="/gallery">Explore Gallery</a><button id="hero-info-btn" type="button">Details &amp; Embed</button>`}
    </div>
  </div>
</div>

${isEmbed ? "" : `<div id="info-fab">
  <a class="fab-btn" href="/gallery">Gallery</a>
  <button id="info-toggle-btn" class="fab-btn" type="button">Info &amp; Embed</button>
</div>`}

<article id="info-drawer" aria-label="Piece Details">
  <h1>${escHtml(title)}</h1>
  <div class="by">By ${escHtml(author)} · Theme: ${escHtml(pal.name)}</div>
  <div class="stats">
    <div class="stat"><b>${bpm}</b><span>BPM</span></div>
    <div class="stat"><b>${escHtml(timeSig)}</b><span>Meter</span></div>
    <div class="stat"><b>${durStr}</b><span>Length</span></div>
  </div>
  <p class="desc">${escHtml(descRaw)}</p>
  <p class="desc"><strong>Tracks (${trackCount}):</strong> ${escHtml(instruments.join(", "))} · <strong>${noteCount}</strong> MIDI notes.</p>
  ${tagsHtml ? `<div class="tags">${tagsHtml}</div>` : ""}
  <label for="share-url-input">Share URL</label>
  <input id="share-url-input" readonly value="${escHtml(pageUrl)}" onclick="this.select();navigator.clipboard?.writeText(this.value)">
  <label for="embed-code-input">Embed Code (&lt;iframe&gt;)</label>
  <input id="embed-code-input" readonly value="${escHtml(`<iframe src="${embedUrl}" width="960" height="540" style="border:0;border-radius:10px" allow="autoplay; midi" allowfullscreen></iframe>`)}" onclick="this.select();navigator.clipboard?.writeText(this.value)">
  ${relatedHtml ? `<label>More on Perform Stage</label><div class="rel-list">${relatedHtml}</div>` : ""}
</article>

<noscript>
  <main style="padding:32px;max-width:720px;margin:0 auto;color:#e4e7ec">
    <h1>${escHtml(title)} — ${escHtml(author)}</h1>
    <p>${escHtml(descRaw)}</p>
    <p>${bpm} BPM · ${escHtml(timeSig)} · ${durStr} · ${noteCount} notes · Instruments: ${escHtml(instruments.join(", "))}</p>
    <p><a href="/gallery" style="color:#4cc2ff">Browse Mujica Studio Gallery</a></p>
  </main>
</noscript>

<script>
window.__MUJICA_INITIAL_PIECE__ = ${safeJsonForScript(initialPayload)};
</script>
<script src="/host.js"></script>
<script type="module">
import { createPionRuntime as R } from "/pion_wasm_rt_web.min.mjs";
import { attachHostBridge as B } from "/pion_host_bridge.mjs";
import { MujicaPianoSynth, MujicaMidiBridge, loadStudioSettings } from "/mujica_synth.mjs";
import { attachPublishBridge, hydratePieceIntoStudio } from "/publish.mjs";

const D = document, W = WebAssembly;
const piece = window.__MUJICA_INITIAL_PIECE__;
const b = D.getElementById("boot");
const toastEl = D.getElementById("toast");
let toastTimer = 0;
function showToast(msg) {
  if (!toastEl || !msg) return;
  toastEl.textContent = msg;
  toastEl.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("on"), 3400);
}

// Configure initial query params for Pion host.js before WASM reads ui::env(...)
const desired = new URLSearchParams(location.search);
if (!desired.has("mode")) desired.set("mode", "player");
if (!desired.has("view")) desired.set("view", "perform");
if (!desired.has("theme") && piece.theme) desired.set("theme", piece.theme);
if (piece.demoIdx >= 0 && !desired.has("demo")) desired.set("demo", String(piece.demoIdx));
if (piece.isEmbed) desired.set("embed", "1");
try {
  const nextUrl = location.pathname + "?" + desired.toString() + location.hash;
  if (nextUrl !== location.pathname + location.search + location.hash) {
    history.replaceState(null, "", nextUrl);
  }
} catch {}

const synth = window.__mujicaSynth = new MujicaPianoSynth();
synth.onStatus = (msg) => showToast(msg);
const publishBridge = attachPublishBridge({ showToast, apiOrigin: location.origin, currentPiece: piece });

const midi = window.__mujicaMidi = new MujicaMidiBridge(
  synth,
  (ev) => window.__mbhost?.post?.("webmidi", JSON.stringify(ev)),
  (info) => {
    const dev = info.inputs[0] || info.outputs[0] || "";
    window.__mbhost?.post?.("webmidi", JSON.stringify({ type: "DEV", device: dev, inputs: info.inputs.length, outputs: info.outputs.length }));
  }
);
window.__mujicaSavedSettings = loadStudioSettings();

let midiInitStarted = false;
const unlockAudio = () => {
  synth.ensure();
  if (!midiInitStarted) { midiInitStarted = true; midi.init(); }
};
window.addEventListener("pointerdown", unlockAudio, { passive: true });
window.addEventListener("touchstart", unlockAudio, { passive: true });
window.addEventListener("touchend", unlockAudio, { passive: true });
window.addEventListener("click", unlockAudio, { passive: true });
window.addEventListener("keydown", unlockAudio, { passive: true });
window.addEventListener("pageshow", () => { if (synth.ctx) synth.ensure(); }, { passive: true });
D.addEventListener("visibilitychange", () => { if (!D.hidden && synth.ctx) synth.ensure(); }, { passive: true });

(async () => {
  try {
    const resp = await fetch("/A320U.sf2");
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    const buf = await resp.arrayBuffer();
    window.__mujicaSf2Ready = synth.loadSoundFont(buf, "A320U.sf2");
  } catch (err) {
    console.warn("A320U.sf2 fallback:", err);
  }
  try {
    const res = await synth.loadPianoPackFromUrl("/piano_in_162.mpk", {
      name: "Steinway Model B (Piano in 162)",
    });
    if (!res.cancelled) {
      window.__mujicaPianoReady = res;
    }
  } catch (err) {
    console.warn("Piano in 162 pack unavailable, trying Salamander fallback:", err);
    try {
      const res = await synth.loadPianoPackFromUrl("/salamander_grand.mpk", {
        name: "Salamander Grand Piano",
      });
      if (!res.cancelled) {
        window.__mujicaPianoReady = res;
      }
    } catch (fallbackErr) {
      console.warn("Salamander piano pack fallback:", fallbackErr);
    }
  }
})();

const logBridge = (s) => {
  if (publishBridge.handleLog(s)) return;
  if (!synth.handleLog(s)) console.log(s);
};

const rt = window.__pionRt = R({ print: logBridge, println: logBridge, eprintln: console.error });
const hb = window.__hostBridge = B(rt, {
  onFirstFrame() {
    window.__invarReady = true;
    b?.remove();
    hydratePieceIntoStudio(piece, showToast);
  },
  onFrame() {},
});

if (window.__mbhost) {
  const origLog = window.__mbhost.log ? window.__mbhost.log.bind(window.__mbhost) : console.log;
  window.__mbhost.log = (s) => {
    if (publishBridge.handleLog(s)) return;
    if (!synth.handleLog(s)) origLog(s);
  };
}

// Wire Play Hero & Info Drawer
const hero = D.getElementById("play-hero");
const drawer = D.getElementById("info-drawer");
D.getElementById("play-hero-btn")?.addEventListener("click", () => {
  unlockAudio();
  hero?.classList.add("hidden");
  window.__mbhost?.post?.("studio_cmd", "PLAY");
});
D.getElementById("hero-remix-btn")?.addEventListener("click", () => {
  unlockAudio();
  hero?.classList.add("hidden");
  window.__mbhost?.post?.("studio_cmd", "MODE:studio");
});
D.getElementById("hero-info-btn")?.addEventListener("click", () => {
  drawer?.classList.toggle("open");
});
D.getElementById("info-toggle-btn")?.addEventListener("click", () => {
  drawer?.classList.toggle("open");
});

(async () => {
  const fp = fetch("/inter.woff2")
    .then((r) => (r.ok ? r.arrayBuffer() : 0))
    .then((a) => a && window.__mbhost?.faceAddAsync?.(1, a, 0))
    .catch(() => 0);
  const r = await fetch("/mujica_web.wasm");
  if (!r.ok) throw Error("WASM HTTP " + r.status);
  let inst;
  try {
    inst = (await W.instantiateStreaming(r.clone(), rt.imports)).instance;
  } catch {
    inst = (await W.instantiate(await r.arrayBuffer(), rt.imports)).instance;
  }
  await fp;
  const x = inst.exports;
  rt.bindExports(x);
  window.__pionInstance = inst;
  const m0 = x.main || x._start;
  if (m0) {
    if (typeof hb.enter === "function") {
      hb.enter(m0, 0, 0n);
      const dead = hb.dead?.();
      if (dead) throw dead;
    } else {
      m0(0, 0n);
    }
  }
})().catch((e) => {
  if (b) b.textContent = "Boot Error: " + (e?.message || e);
});
</script></body></html>`;
}

export function renderGalleryHtml(pieces, origin, query = "", activeTag = "") {
  const cleanOrigin = origin.replace(/\/$/, "");
  const q = String(query || "").trim().toLowerCase();
  const tagFilter = String(activeTag || "").trim().toLowerCase();

  const allTags = new Map();
  for (const p of pieces) {
    for (const t of p.tags || []) {
      const k = String(t).toLowerCase();
      allTags.set(k, (allTags.get(k) || 0) + 1);
    }
  }
  const topTags = Array.from(allTags.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14)
    .map(([t]) => t);

  const filtered = pieces.filter((p) => {
    if (tagFilter && !(p.tags || []).some((t) => String(t).toLowerCase() === tagFilter)) return false;
    if (!q) return true;
    const hay = `${p.title || ""} ${p.author || ""} ${p.description || ""} ${(p.tags || []).join(" ")}`.toLowerCase();
    return hay.includes(q);
  });

  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: tagFilter ? `Mujica Studio Gallery — #${tagFilter}` : "Mujica Studio — Published Perform Stage Gallery",
    url: `${cleanOrigin}/gallery`,
    description:
      "Discover and play community MIDI piano & synth performances live in WebGL2 on Mujica Studio's 88-Key Concert Perform Stage.",
    mainEntity: {
      "@type": "ItemList",
      itemListElement: filtered.slice(0, 50).map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${cleanOrigin}/p/${p.slug}`,
        name: p.title,
      })),
    },
  };

  const cardsHtml = filtered
    .map((p) => {
      const pal = getThemePalette(p.theme);
      const bpm = Math.round(p.stats?.bpm || 120);
      const dur = formatDuration(p.stats?.durationSecs || 30);
      const notes = p.stats?.noteCount || 0;
      const tPills = (p.tags || [])
        .slice(0, 4)
        .map((t) => `<span class="chip">#${escHtml(t)}</span>`)
        .join("");
      return `<article class="card">
        <a class="thumb" href="/p/${escHtml(p.slug)}">
          <img src="/og/${escHtml(p.slug)}.svg" alt="${escHtml(p.title)} Perform Stage preview" loading="lazy" width="600" height="315">
          <span class="play-badge">▶ Play</span>
        </a>
        <div class="body">
          <div class="meta-row">
            <span class="theme-dot" style="background:${pal.accentHex}"></span>
            <span>${escHtml(pal.name)} · ${bpm} BPM · ${dur} · ${notes} notes</span>
          </div>
          <h2><a href="/p/${escHtml(p.slug)}">${escHtml(p.title)}</a></h2>
          <div class="author">by ${escHtml(p.author || "Mujica Studio")}</div>
          <p class="desc">${escHtml((p.description || "").slice(0, 140))}</p>
          <div class="chips">${tPills}</div>
          <div class="actions">
            <a class="btn primary" href="/p/${escHtml(p.slug)}">Play Stage</a>
            <a class="btn" href="/p/${escHtml(p.slug)}?mode=studio">Remix in DAW</a>
          </div>
        </div>
      </article>`;
    })
    .join("");

  const tagLinks = [
    `<a class="filter-pill ${!tagFilter ? "on" : ""}" href="/gallery">All (${pieces.length})</a>`,
    ...topTags.map(
      (t) =>
        `<a class="filter-pill ${tagFilter === t ? "on" : ""}" href="/gallery?tag=${encodeURIComponent(t)}">#${escHtml(t)}</a>`
    ),
  ].join("");

  const title = tagFilter
    ? `#${tagFilter} Performances — Mujica Studio Gallery`
    : "Perform Stage Gallery — Mujica Studio";

  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<title>${escHtml(title)}</title>
<meta name="description" content="Listen to and remix community MIDI performances live in WebGL2 on Mujica Studio's 88-Key Cinema Perform Stage.">
<meta name="robots" content="${q ? "noindex, follow" : "index, follow, max-image-preview:large"}">
<link rel="canonical" href="${escHtml(cleanOrigin)}/gallery${tagFilter ? `?tag=${encodeURIComponent(tagFilter)}` : ""}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escHtml(title)}">
<meta property="og:description" content="Explore interactive 88-key GPU piano &amp; synth performances built with Mujica Studio.">
<meta property="og:image" content="${escHtml(cleanOrigin)}/social-preview.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${safeJsonForScript(ld)}</script>
<style>
:root{color-scheme:dark;--bg:#0b0e14;--card:#141821;--line:#262d3d;--fg:#e8ecf4;--muted:#939eb2;--acc:#4cc2ff}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.5}
header{position:sticky;top:0;z-index:10;background:rgba(11,14,20,.88);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
.nav{max-width:1180px;margin:0 auto;padding:14px 20px;display:flex;align-items:center;justify-content:space-between;gap:16px}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:#fff;font-weight:750;font-size:15px}
.brand img{width:30px;height:30px;border-radius:7px}
.nav-actions{display:flex;gap:10px;align-items:center}
.btn{display:inline-flex;align-items:center;justify-content:center;padding:7px 14px;border-radius:7px;border:1px solid var(--line);background:#1b202c;color:#e4e7ec;text-decoration:none;font:600 12.5px/1 system-ui,sans-serif}
.btn:hover{border-color:#44506a;color:#fff}
.btn.primary{background:var(--acc);border-color:var(--acc);color:#06111a}
main{max-width:1180px;margin:0 auto;padding:28px 20px 64px}
.hero{margin-bottom:24px}
.hero h1{margin:0 0 8px;font-size:30px;letter-spacing:-.02em}
.hero p{margin:0 0 18px;color:var(--muted);max-width:660px;font-size:14.5px}
.search-bar{display:flex;gap:8px;max-width:460px;margin-bottom:14px}
.search-bar input{flex:1;padding:9px 12px;border-radius:8px;border:1px solid var(--line);background:#12161f;color:#fff;font:13.5px system-ui,sans-serif}
.filters{display:flex;flex-wrap:wrap;gap:7px;margin-bottom:24px}
.filter-pill{padding:5px 11px;border-radius:999px;background:#161b26;border:1px solid var(--line);color:#b2bdd1;font-size:12px;text-decoration:none}
.filter-pill.on,.filter-pill:hover{border-color:var(--acc);color:#fff;background:#1a2b3d}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:18px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden;display:flex;flex-direction:column;transition:transform .14s ease,border-color .14s ease}
.card:hover{transform:translateY(-2px);border-color:#3d4963}
.thumb{position:relative;display:block;aspect-ratio:1200/630;background:#06080f;overflow:hidden}
.thumb img{width:100%;height:100%;object-fit:cover;display:block}
.play-badge{position:absolute;right:12px;bottom:12px;padding:6px 12px;border-radius:999px;background:rgba(8,11,18,.82);border:1px solid rgba(255,255,255,.22);color:#fff;font:700 12px/1 system-ui,sans-serif}
.body{padding:14px 16px 16px;display:flex;flex-direction:column;flex:1}
.meta-row{display:flex;align-items:center;gap:6px;font-size:11.5px;color:var(--muted);margin-bottom:6px}
.theme-dot{width:8px;height:8px;border-radius:50%;display:inline-block}
.body h2{margin:0 0 2px;font-size:16.5px;line-height:1.3}
.body h2 a{color:#f5f7fb;text-decoration:none}
.body h2 a:hover{color:var(--acc)}
.author{font-size:12px;color:var(--muted);margin-bottom:8px}
.desc{font-size:12.5px;color:#bcc5d6;margin:0 0 10px;flex:1}
.chips{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:12px}
.chip{font-size:11px;padding:2px 7px;border-radius:999px;background:#1e2432;color:#9eb0cc}
.actions{display:flex;gap:8px}
.empty{padding:48px 20px;text-align:center;color:var(--muted);border:1px dashed var(--line);border-radius:12px}
footer{max-width:1180px;margin:0 auto;padding:24px 20px;border-top:1px solid var(--line);color:var(--muted);font-size:12px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px}
footer a{color:#aeb9cd;text-decoration:none}
</style>
</head><body>
<header>
  <div class="nav">
    <a class="brand" href="/"><img src="/logo.svg" alt="">Mujica Studio</a>
    <div class="nav-actions">
      <a class="btn" href="https://github.com/mujica-studio/mujica" target="_blank" rel="noopener">GitHub</a>
      <a class="btn primary" href="/">Open DAW Studio</a>
    </div>
  </div>
</header>
<main>
  <div class="hero">
    <h1>Perform Stage Gallery</h1>
    <p>Interactive 88-key concert waterfall performances published from Mujica Studio. Play live in WebGL2 with SoundFont2 audio, embed on any page, or open in Studio to remix.</p>
    <form class="search-bar" method="get" action="/gallery">
      <input type="search" name="q" value="${escHtml(query)}" placeholder="Search title, composer, tag…">
      <button class="btn primary" type="submit">Search</button>
    </form>
    <div class="filters">${tagLinks}</div>
  </div>
  ${filtered.length ? `<section class="grid">${cardsHtml}</section>` : `<div class="empty">No published performances match your filter yet. <a href="/" style="color:#4cc2ff">Open Mujica Studio</a> and click <strong>Publish</strong> to share the first one!</div>`}
</main>
<footer>
  <span>Mujica Studio — Pion + Invar + Rust MIDI DAW &amp; Concert Stage</span>
  <span><a href="/sitemap.xml">Sitemap</a> · <a href="/">Studio</a></span>
</footer>
</body></html>`;
}

export function renderSitemapXml(pieces, origin) {
  const cleanOrigin = origin.replace(/\/$/, "");
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    `<url><loc>${escHtml(cleanOrigin)}/</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>`,
    `<url><loc>${escHtml(cleanOrigin)}/gallery</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>0.9</priority></url>`,
  ];
  for (const p of pieces) {
    if (p.visibility === "unlisted") continue;
    const mod = (p.updatedAt || p.createdAt || today).slice(0, 10);
    urls.push(
      `<url>` +
        `<loc>${escHtml(cleanOrigin)}/p/${escHtml(p.slug)}</loc>` +
        `<lastmod>${escHtml(mod)}</lastmod>` +
        `<changefreq>monthly</changefreq>` +
        `<priority>0.8</priority>` +
        `<image:image><image:loc>${escHtml(cleanOrigin)}/og/${escHtml(p.slug)}.png</image:loc><image:title>${escHtml(p.title)}</image:title></image:image>` +
      `</url>`
    );
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.join("\n")}
</urlset>`;
}

export function renderRobotsTxt(origin) {
  const cleanOrigin = origin.replace(/\/$/, "");
  return `User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${cleanOrigin}/sitemap.xml
`;
}

export function renderOembedJson(piece, origin, maxW = 960, maxH = 540) {
  const cleanOrigin = origin.replace(/\/$/, "");
  const w = Math.max(320, Math.min(1920, Number(maxW) || 960));
  const h = Math.max(240, Math.min(1080, Number(maxH) || 540));
  const embedUrl = `${cleanOrigin}/p/${piece.slug}?embed=1`;
  return {
    version: "1.0",
    type: "rich",
    provider_name: "Mujica Studio",
    provider_url: cleanOrigin,
    title: piece.title,
    author_name: piece.author || "Mujica Studio",
    width: w,
    height: h,
    thumbnail_url: `${cleanOrigin}/og/${piece.slug}.png`,
    thumbnail_width: 1200,
    thumbnail_height: 630,
    html: `<iframe src="${embedUrl}" width="${w}" height="${h}" style="border:0;border-radius:10px" allow="autoplay; midi" allowfullscreen></iframe>`,
  };
}

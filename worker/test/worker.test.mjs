import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import worker from "../src/index.js";
import { BUILTIN_PIECES } from "../src/builtins.js";
import { renderOgPng } from "../src/og-png.js";
import { renderOgSvg } from "../src/og-svg.js";
import {
  BUILTIN_TEMPLATES,
  MemoryStorageAdapter,
  ProjectStore,
  encodeProjectToMidiBytes,
  parseMidiToProject,
  renderMiniWaterfallSvg,
} from "../../web/projects_store.mjs";
import { buildKeyLayout, hitTestLayout } from "../../web/mobile_keyboard.mjs";

function makeMockKv() {
  const store = new Map();
  return {
    async get(key, type) {
      if (!store.has(key)) return null;
      const val = store.get(key);
      return type === "json" ? JSON.parse(val) : val;
    },
    async put(key, val) {
      store.set(key, String(val));
    },
    async delete(key) {
      store.delete(key);
    },
  };
}

function makeEnv(kv = makeMockKv()) {
  return {
    PUBLIC_ORIGIN: "https://mujica.studio",
    PIECES_KV: kv,
    ASSETS: {
      async fetch(req) {
        const u = new URL(req.url);
        if (u.pathname === "/index.html") {
          return new Response(
            '<!doctype html><html><head><title>Mujica</title></head><body><div id="mj-gallery-picks"><!--MUJICA_GALLERY_PICKS--></div></body></html>',
            { headers: { "Content-Type": "text/html" } }
          );
        }
        if (u.pathname === "/studio.html") {
          return new Response(
            '<!doctype html><html><head><title>Studio</title></head><body><canvas id="canvas"></canvas></body></html>',
            { headers: { "Content-Type": "text/html" } }
          );
        }
        return new Response("asset:" + u.pathname, { status: 200 });
      },
    },
  };
}

test("renderOgPng produces valid 1200x630 RGB PNG", async () => {
  const png = await renderOgPng(BUILTIN_PIECES[0], "https://mujica.studio");
  assert.ok(png instanceof Uint8Array);
  assert.ok(png.byteLength > 5000, `PNG too small: ${png.byteLength}`);
  assert.deepEqual(Array.from(png.slice(0, 8)), [137, 80, 78, 71, 13, 10, 26, 10]);
  const dv = new DataView(png.buffer, png.byteOffset, png.byteLength);
  assert.equal(dv.getUint32(16, false), 1200);
  assert.equal(dv.getUint32(20, false), 630);
  assert.equal(png[24], 8);
  assert.equal(png[25], 2);
});

test("renderOgSvg escapes XML/XSS payloads", () => {
  const svg = renderOgSvg(
    {
      slug: "xss-test",
      title: `Nocturne <script>alert(1)</script> & "Friends"`,
      author: `Eve <b>bad</b>`,
      theme: "concert",
      stats: { bpm: 96, timeSig: "3/4", noteCount: 42, previewNotes: [] },
    },
    "https://mujica.studio"
  );
  assert.ok(!svg.includes("<script>"));
  assert.ok(svg.includes("&lt;script&gt;"));
});

test("Full publish -> SEO SSR -> OG PNG -> Gallery -> Sitemap -> oEmbed -> Delete lifecycle", async () => {
  const env = makeEnv();
  const sampleProject = {
    title: "Starlight Sonata",
    bpm: 132,
    ppq: 480,
    time_sig_num: 4,
    time_sig_den: 4,
    split_pitch: 60,
    tracks: [{ name: "Acoustic Grand Piano", channel: 0 }],
    notes: [
      { start_tick: 0, duration_ticks: 480, pitch: 48, velocity: 90, track: 0 },
      { start_tick: 240, duration_ticks: 480, pitch: 64, velocity: 105, track: 0 },
      { start_tick: 480, duration_ticks: 480, pitch: 72, velocity: 110, track: 0 },
    ],
  };

  const pubResp = await worker.fetch(
    new Request("https://mujica.studio/api/publish", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://mujica-studio.github.io" },
      body: JSON.stringify({
        title: "Starlight Sonata </script><img onerror=1>",
        author: "KevTan",
        description: "Live neon cinema piano showcase.",
        tags: ["piano", "aurora"],
        theme: "aurora",
        visibility: "public",
        project: sampleProject,
      }),
    }),
    env
  );
  assert.equal(pubResp.status, 201);
  assert.equal(pubResp.headers.get("Access-Control-Allow-Origin"), "https://mujica-studio.github.io");
  const pubData = await pubResp.json();
  assert.equal(pubData.ok, true);
  assert.ok(pubData.slug.startsWith("starlight-sonata"));
  assert.ok(pubData.editToken.startsWith("mj_"));

  const pageResp = await worker.fetch(new Request(`https://mujica.studio/p/${pubData.slug}`), env);
  assert.equal(pageResp.status, 200);
  const html = await pageResp.text();
  assert.ok(html.includes(`property="og:image" content="https://mujica.studio/og/${pubData.slug}.png"`));
  assert.ok(html.includes(`"@type":"MusicComposition"`));
  assert.ok(html.includes(`"@type":"MusicRecording"`));
  assert.ok(html.includes(`"@type":"BreadcrumbList"`));
  assert.ok(!html.includes("<img onerror=1>"));
  assert.ok(html.includes(`rel="canonical" href="https://mujica.studio/p/${pubData.slug}"`));

  const embedResp = await worker.fetch(new Request(`https://mujica.studio/p/${pubData.slug}?embed=1`), env);
  assert.ok((await embedResp.text()).includes(`name="robots" content="noindex, nofollow"`));

  const pngResp = await worker.fetch(new Request(`https://mujica.studio/og/${pubData.slug}.png`), env);
  assert.equal(pngResp.status, 200);
  assert.equal(pngResp.headers.get("Content-Type"), "image/png");
  assert.ok((await pngResp.arrayBuffer()).byteLength > 5000);

  const smResp = await worker.fetch(new Request("https://mujica.studio/sitemap.xml"), env);
  const smXml = await smResp.text();
  assert.ok(smXml.includes(`/p/${pubData.slug}</loc>`));
  assert.ok(smXml.includes(`/og/${pubData.slug}.png</image:loc>`));

  const oeResp = await worker.fetch(
    new Request(`https://mujica.studio/oembed?url=${encodeURIComponent(pubData.url)}`),
    env
  );
  assert.equal(oeResp.status, 200);
  const oe = await oeResp.json();
  assert.equal(oe.type, "rich");
  assert.ok(oe.html.includes(`?embed=1`));

  const unlResp = await worker.fetch(
    new Request("https://mujica.studio/api/publish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Secret Draft",
        visibility: "unlisted",
        project: sampleProject,
      }),
    }),
    env
  );
  const unlData = await unlResp.json();
  const unlPage = await (await worker.fetch(new Request(`https://mujica.studio/p/${unlData.slug}`), env)).text();
  assert.ok(unlPage.includes(`name="robots" content="noindex, nofollow"`));
  const sm2 = await (await worker.fetch(new Request("https://mujica.studio/sitemap.xml"), env)).text();
  assert.ok(!sm2.includes(unlData.slug));

  const badDel = await worker.fetch(
    new Request(`https://mujica.studio/api/pieces/${pubData.slug}`, {
      method: "DELETE",
      headers: { Authorization: "Bearer wrong" },
    }),
    env
  );
  assert.equal(badDel.status, 403);

  const okDel = await worker.fetch(
    new Request(`https://mujica.studio/api/pieces/${pubData.slug}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${pubData.editToken}` },
    }),
    env
  );
  assert.equal(okDel.status, 200);
  const afterDel = await worker.fetch(new Request(`https://mujica.studio/p/${pubData.slug}`), env);
  assert.equal(afterDel.status, 404);
});

test("Redirects www.mujica.studio and legacy mujica.divcat.net to https://mujica.studio", async () => {
  const env = makeEnv();
  const wwwResp = await worker.fetch(new Request("https://www.mujica.studio/gallery?tag=piano"), env);
  assert.equal(wwwResp.status, 301);
  assert.equal(wwwResp.headers.get("Location"), "https://mujica.studio/gallery?tag=piano");

  const legacyResp = await worker.fetch(new Request("https://mujica.divcat.net/p/demo"), env);
  assert.equal(legacyResp.status, 301);
  assert.equal(legacyResp.headers.get("Location"), "https://mujica.studio/p/demo");

  const headHome = await worker.fetch(new Request("https://mujica.studio/", { method: "HEAD" }), env);
  assert.equal(headHome.status, 200);
  const headGallery = await worker.fetch(new Request("https://mujica.studio/gallery", { method: "HEAD" }), env);
  assert.equal(headGallery.status, 200);
});

test("Phase 1 routes: / Hub SSR, /studio & /studio/:id, unified /gallery, and v2 tuple note stats", async () => {
  const env = makeEnv();

  // 1. `/` injects SSR Gallery Picks and does not mount WASM canvas
  const homeResp = await worker.fetch(new Request("https://mujica.studio/"), env);
  assert.equal(homeResp.status, 200);
  const homeHtml = await homeResp.text();
  assert.ok(homeHtml.includes('id="mj-gallery-picks" data-ssr="1"'));
  assert.ok(homeHtml.includes('data-remix-slug="'));
  assert.ok(!homeHtml.includes("<canvas"));

  // 2. `/studio` and `/studio/:id` serve studio.html with proper canonical/robots
  const studioResp = await worker.fetch(new Request("https://mujica.studio/studio"), env);
  assert.equal(studioResp.status, 200);
  const studioHtml = await studioResp.text();
  assert.ok(studioHtml.includes('<canvas id="canvas">'));
  assert.ok(studioHtml.includes('rel="canonical" href="https://mujica.studio/studio"'));

  const studioIdResp = await worker.fetch(new Request("https://mujica.studio/studio/proj-abc123"), env);
  assert.equal(studioIdResp.status, 200);
  const studioIdHtml = await studioIdResp.text();
  assert.ok(studioIdHtml.includes('name="robots" content="noindex, nofollow"'));

  // 3. `/gallery` shares shell.css + hub.mjs and renders Remix actions
  const galleryResp = await worker.fetch(new Request("https://mujica.studio/gallery"), env);
  assert.equal(galleryResp.status, 200);
  const galleryHtml = await galleryResp.text();
  assert.ok(galleryHtml.includes('href="/shell.css"'));
  assert.ok(galleryHtml.includes('src="/hub.mjs"'));
  assert.ok(galleryHtml.includes("data-remix-slug="));

  // 4. `/api/pieces?limit=2` respects limit
  const piecesResp = await worker.fetch(new Request("https://mujica.studio/api/pieces?limit=2"), env);
  assert.equal(piecesResp.status, 200);
  const piecesData = await piecesResp.json();
  assert.equal(piecesData.ok, true);
  assert.equal(piecesData.pieces.length, 2);

  // 5. v2 tuple note format extracts accurate noteCount & previewNotes
  // Real Mujica v2 tuple layout: [id, pitch, start, dur, vel, ch, track, reg, hand, voice]
  const v2Project = {
    version: 2,
    title: "Tuple Nocturne",
    bpm: 120,
    ppq: 480,
    ts_num: 3,
    ts_den: 4,
    split: 60,
    tracks: [[0, "Grand Piano", 0, 0, 0, 0, 0.85, 0, 0, 0]],
    notes: [
      [1, 60, 0, 480, 100, 0, 0, 0, 0, 0],
      [2, 64, 480, 480, 95, 0, 0, 0, 0, 0],
      [3, 67, 960, 3840, 110, 0, 0, 0, 0, 0],
    ],
  };
  const v2Pub = await worker.fetch(
    new Request("https://mujica.studio/api/publish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Tuple Nocturne", theme: "ember", project: v2Project }),
    }),
    env
  );
  assert.equal(v2Pub.status, 201);
  const v2Data = await v2Pub.json();
  const detailResp = await worker.fetch(new Request(`https://mujica.studio/api/pieces/${v2Data.slug}`), env);
  const detail = await detailResp.json();
  assert.equal(detail.piece.stats.noteCount, 3);
  assert.equal(detail.piece.stats.previewNotes.length, 3);
  assert.equal(detail.piece.stats.durationSecs, 5);
  assert.equal(detail.piece.stats.timeSig, "3/4");
  assert.deepEqual(detail.piece.stats.instruments, ["Grand Piano"]);

  // Verify `$` replacement patterns (e.g. $`) in published titles cannot corrupt `/` SSR HTML
  const dollarPub = await worker.fetch(
    new Request("https://mujica.studio/api/publish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Nocturne $` $& $' $$", theme: "ocean", project: v2Project }),
    }),
    env
  );
  assert.equal(dollarPub.status, 201);
  const homeAfterDollar = await worker.fetch(new Request("https://mujica.studio/"), env);
  const homeAfterDollarHtml = await homeAfterDollar.text();
  assert.equal(homeAfterDollar.status, 200);
  assert.equal((homeAfterDollarHtml.match(/<!doctype html>/gi) || []).length, 1);
  assert.ok(homeAfterDollarHtml.includes("Nocturne $` $&amp; $&#39; $$"));
});

test("ProjectStore CRUD, sync reservation fields, MIDI round-trip, and mini-waterfall SVG", async () => {
  const store = new ProjectStore(new MemoryStorageAdapter());

  const p1 = await store.createBlankProject({ title: "Sketch One", bpm: 128, theme: "aurora" });
  assert.ok(p1.id);
  assert.equal(p1.title, "Sketch One");
  assert.equal(p1.source, "blank");
  assert.equal(p1.syncId, null);
  assert.equal(p1.syncRevision, 0);
  assert.equal(p1.dirty, true);
  assert.equal(p1.lastSyncedAt, null);

  // Rename increments syncRevision
  const renamed = await store.renameProject(p1.id, "Sketch One (Edit)");
  assert.equal(renamed.title, "Sketch One (Edit)");
  assert.equal(renamed.syncRevision, 1);
  assert.equal(renamed.dirty, true);

  // Duplicate creates independent record
  const dup = await store.duplicateProject(p1.id);
  assert.notEqual(dup.id, p1.id);
  assert.ok(dup.title.includes("Copy"));
  assert.equal((await store.listProjects()).length, 2);

  // Save snapshot with v2 notes + MIDI round-trip
  const v2Json = JSON.stringify({
    version: 2,
    title: "MIDI Test",
    bpm: 120,
    ppq: 480,
    ts_num: 4,
    ts_den: 4,
    tracks: [[0, "Piano", 0, 0, 0, 0, 0.85, 0, 0, 0]],
    notes: [
      [1, 60, 0, 480, 100, 0, 0, 0, 0, 0],
      [2, 64, 480, 480, 90, 0, 0, 0, 0, 0],
      [3, 67, 960, 480, 105, 0, 0, 0, 0, 0],
    ],
  });
  const saved = await store.saveSnapshot(p1.id, { title: "MIDI Test", projectJson: v2Json, theme: "concert" });
  assert.equal(saved.meta.noteCount, 3);
  assert.equal(saved.meta.previewNotes.length, 3);
  assert.equal(saved.meta.theme, "concert");

  const midiBytes = encodeProjectToMidiBytes(saved.projectJson);
  assert.equal(String.fromCharCode(...midiBytes.slice(0, 4)), "MThd");
  const parsed = parseMidiToProject(midiBytes, "RoundTrip");
  assert.equal(parsed.notes.length, 3);
  assert.equal(parsed.notes[0][1], 60);
  assert.equal(parsed.notes[2][1], 67);

  // Template + Mini-waterfall SVG
  const tplProj = await store.createFromTemplate(BUILTIN_TEMPLATES[0]);
  assert.equal(tplProj.source, "template");
  assert.equal(tplProj.demoIdx, 0);
  const svg = renderMiniWaterfallSvg(saved.meta);
  assert.ok(svg.startsWith("<svg"));
  assert.ok(svg.includes("</svg>"));

  // Delete
  await store.deleteProject(dup.id);
  assert.equal((await store.listProjects()).length, 2);
});

test("Phase 2 Mobile Stage SSR, PWA manifest, and multi-touch keyboard geometry", async () => {
  const env = makeEnv();
  const WEB_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../web");

  // 1. `/p/:slug` renders unified studio_shell + mobile_keyboard + iOS PWA meta tags without dead A320U.sf2 fetch
  const builtinSlug = BUILTIN_PIECES[0].slug;
  const pieceRes = await worker.fetch(new Request(`https://mujica.studio/p/${builtinSlug}`), env);
  assert.equal(pieceRes.status, 200);
  const pieceHtml = await pieceRes.text();
  assert.ok(pieceHtml.includes('href="/studio_shell.mjs"'));
  assert.ok(pieceHtml.includes('href="/mobile_keyboard.mjs"'));
  assert.ok(pieceHtml.includes('hostMode: "piece"'));
  assert.ok(pieceHtml.includes('apple-mobile-web-app-capable'));
  assert.ok(pieceHtml.includes('viewport-fit=cover'));
  assert.ok(pieceHtml.includes('id="info-drawer"'));
  assert.ok(pieceHtml.includes('#info-drawer{') && pieceHtml.includes('z-index:45'));
  assert.ok(!pieceHtml.includes('fetch("/A320U.sf2")'));

  // 2. `/gallery` includes iOS PWA meta tags and Free Play CTA
  const galleryRes = await worker.fetch(new Request("https://mujica.studio/gallery"), env);
  const galleryHtml = await galleryRes.text();
  assert.equal(galleryRes.status, 200);
  assert.ok(galleryHtml.includes('apple-mobile-web-app-capable'));
  assert.ok(galleryHtml.includes('href="/studio?stage=1&amp;play=1"'));

  // 3. `manifest.webmanifest` declares standalone PWA with any orientation
  const manifest = JSON.parse(readFileSync(resolve(WEB_DIR, "manifest.webmanifest"), "utf8"));
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.orientation, "any");

  // 4. Multi-touch keyboard geometry: 88-key full range (52 white + 36 black) & 2-octave hit testing
  const full88 = buildKeyLayout("88", 21);
  assert.equal(full88.whiteKeys.length, 52);
  assert.equal(full88.blackKeys.length, 36);
  assert.equal(full88.minPitch, 21);
  assert.equal(full88.maxPitch, 108);

  const twoOct = buildKeyLayout("2oct", 60);
  assert.equal(twoOct.whiteKeys.length, 14);
  assert.equal(twoOct.whiteKeys[0].pitch, 60); // C4
  assert.equal(twoOct.blackKeys.every((bk) => bk.pitch < twoOct.whiteKeys[13].pitch), true);

  // Black keys straddle adjacent white-key seams (e.g. C#4 straddles seam at 1/14, F#4 at 4/14, G#4 at 5/14)
  const cs4 = twoOct.blackKeys.find((b) => b.pitch === 61);
  const fs4 = twoOct.blackKeys.find((b) => b.pitch === 66);
  const gs4 = twoOct.blackKeys.find((b) => b.pitch === 68);
  assert.ok(cs4 && fs4 && gs4);
  const seamCD = 1 / 14;
  assert.ok(cs4.leftFrac < seamCD && cs4.leftFrac + cs4.widthFrac > seamCD, "C#4 straddles C/D seam");
  assert.ok(fs4.leftFrac < 4 / 14 && fs4.leftFrac + fs4.widthFrac > 4 / 14, "F#4 straddles F/G seam");
  assert.ok(gs4.leftFrac < 5 / 14 && gs4.leftFrac + gs4.widthFrac > 5 / 14, "G#4 straddles G/A seam");

  // Upper 60% on C/D seam hits C#4 (61); lower 40% left of seam hits C4 (60), right hits D4 (62)
  const hitBlack = hitTestLayout(twoOct, seamCD, 0.35);
  assert.equal(hitBlack.pitch, 61);
  const hitWhiteLower = hitTestLayout(twoOct, seamCD - 0.005, 0.85);
  assert.equal(hitWhiteLower.pitch, 60);
  assert.equal(hitTestLayout(twoOct, seamCD + 0.005, 0.85).pitch, 62);
  assert.ok(hitWhiteLower.vel > hitTestLayout(twoOct, 0.02, 0.1).vel);
});



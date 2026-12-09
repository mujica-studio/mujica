import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { BUILTIN_PIECES } from "../src/builtins.js";
import { renderOgPng } from "../src/og-png.js";
import { renderOgSvg } from "../src/og-svg.js";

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
          return new Response("<!doctype html><html><head><title>Mujica</title></head><body><canvas id=c></canvas></body></html>", {
            headers: { "Content-Type": "text/html" },
          });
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


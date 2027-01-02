// Mujica Studio Cloudflare Worker — Cloud Piece Publishing, Dynamic SEO SSR,
// 1200x630 PNG/SVG Perform Stage OG Cards, Gallery, Sitemap, oEmbed, and Static Asset Host.

import { BUILTIN_PIECES, getBuiltinBySlug } from "./builtins.js";
import { renderOgSvg } from "./og-svg.js";
import { renderOgPng } from "./og-png.js";
import {
  renderHomeHtml,
  renderStudioHtml,
  renderPieceHtml,
  renderGalleryHtml,
  renderSitemapXml,
  renderRobotsTxt,
  renderOembedJson,
} from "./seo-html.js";

const MAX_PAYLOAD_BYTES = 1_500_000; // 1.5 MB max .mujica.json upload
const MAX_PUBLIC_INDEX = 500;
const VALID_THEMES = new Set(["obsidian", "concert", "ember", "aurora"]);

function allowedCorsOrigin(req) {
  const o = req.headers.get("Origin") || "";
  if (!o) return "*";
  if (
    o === "https://mujica.studio" ||
    o === "https://www.mujica.studio" ||
    o === "https://mujica-studio.github.io" ||
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o) ||
    /^https:\/\/[a-z0-9-]+\.workers\.dev$/.test(o)
  ) {
    return o;
  }
  return "https://mujica.studio";
}

function corsHeaders(req) {
  return {
    "Access-Control-Allow-Origin": allowedCorsOrigin(req),
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonResp(req, data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...corsHeaders(req),
      ...extraHeaders,
    },
  });
}

function slugify(str) {
  const base = String(str || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "piece";
}

function randomHex(bytes = 4) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(str)));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

function noteFields(n, fallbackDur) {
  if (Array.isArray(n)) {
    return {
      pitch: Number(n[1] ?? 60),
      startTick: Number(n[2] ?? 0),
      durationTicks: Math.max(1, Number(n[3] ?? fallbackDur)),
    };
  }
  return {
    pitch: Number(n?.pitch ?? 60),
    startTick: Number(n?.start_tick ?? n?.startTick ?? 0),
    durationTicks: Math.max(1, Number(n?.duration_ticks ?? n?.durationTicks ?? fallbackDur)),
  };
}

function extractProjectStats(projectObj) {
  const bpm = Math.max(20, Math.min(320, Number(projectObj?.bpm) || 120));
  const ppq = Math.max(24, Number(projectObj?.ppq) || 480);
  const splitPitch = Math.max(21, Math.min(108, Number(projectObj?.split_pitch ?? projectObj?.split) || 60));
  const num = Number(projectObj?.time_sig_num ?? projectObj?.ts_num ?? projectObj?.ts?.[0]) || 4;
  const den = Number(projectObj?.time_sig_den ?? projectObj?.ts_den ?? projectObj?.ts?.[1]) || 4;
  const tracks = Array.isArray(projectObj?.tracks) ? projectObj.tracks : [];
  const rawNotes = Array.isArray(projectObj?.notes) ? projectObj.notes : [];
  const fallbackDur = Math.max(1, ppq / 2);

  let maxEndTick = ppq * 8;
  let pitchMin = 127;
  let pitchMax = 0;
  const normNotes = new Array(rawNotes.length);
  for (let i = 0; i < rawNotes.length; i++) {
    const nf = noteFields(rawNotes[i], fallbackDur);
    normNotes[i] = nf;
    if (nf.startTick + nf.durationTicks > maxEndTick) maxEndTick = nf.startTick + nf.durationTicks;
    if (nf.pitch < pitchMin) pitchMin = nf.pitch;
    if (nf.pitch > pitchMax) pitchMax = nf.pitch;
  }
  const durationSecs = Math.max(4, Math.round(((maxEndTick / ppq) * 60) / bpm));

  // Sample up to 110 representative notes from the richest window (~first 6s or densest span) for OG waterfall art
  const windowTicks = Math.min(maxEndTick, ppq * 12);
  const windowed = normNotes.filter((n) => n.startTick <= windowTicks);
  const srcNotes = windowed.length >= 16 ? windowed : normNotes;
  const spanTick = Math.max(ppq * 4, srcNotes.reduce((m, n) => Math.max(m, n.startTick + n.durationTicks), 1));
  const step = Math.max(1, Math.floor(srcNotes.length / 110));
  const previewNotes = [];
  for (let i = 0; i < srcNotes.length && previewNotes.length < 110; i += step) {
    const n = srcNotes[i];
    const p = Math.max(21, Math.min(108, Math.round(n.pitch)));
    const t = Math.max(0, Math.min(0.97, n.startTick / spanTick));
    const d = Math.max(0.025, Math.min(0.28, n.durationTicks / spanTick));
    previewNotes.push({ p, t: +t.toFixed(3), d: +d.toFixed(3), r: p >= splitPitch ? 1 : 0 });
  }

  const instruments = [];
  for (const tr of tracks) {
    const name = String(Array.isArray(tr) ? tr[1] || "" : tr?.name || "").trim();
    if (name && !instruments.includes(name)) instruments.push(name);
  }
  if (!instruments.length) instruments.push("Acoustic Grand Piano");

  return {
    bpm: Math.round(bpm),
    timeSig: `${num}/${den}`,
    durationSecs,
    noteCount: rawNotes.length,
    trackCount: Math.max(1, tracks.length),
    instruments: instruments.slice(0, 6),
    pitchMin: pitchMin <= pitchMax ? pitchMin : 36,
    pitchMax: pitchMin <= pitchMax ? pitchMax : 84,
    previewNotes,
  };
}

function publicMetaOf(piece) {
  return {
    slug: piece.slug,
    demoIdx: typeof piece.demoIdx === "number" ? piece.demoIdx : undefined,
    title: piece.title,
    author: piece.author,
    description: piece.description,
    tags: piece.tags,
    theme: piece.theme,
    visibility: piece.visibility,
    createdAt: piece.createdAt,
    updatedAt: piece.updatedAt,
    stats: piece.stats,
  };
}

async function getPublicPieces(env) {
  let stored = [];
  if (env.PIECES_KV) {
    try {
      const raw = await env.PIECES_KV.get("index:public", "json");
      if (Array.isArray(raw)) stored = raw;
    } catch {}
  }
  const seen = new Set();
  const merged = [];
  for (const p of stored) {
    if (p?.slug && !seen.has(p.slug)) {
      seen.add(p.slug);
      merged.push(p);
    }
  }
  for (const b of BUILTIN_PIECES) {
    if (!seen.has(b.slug)) {
      seen.add(b.slug);
      merged.push(b);
    }
  }
  return merged;
}

async function getPieceBySlug(env, slug) {
  const clean = String(slug || "").toLowerCase().replace(/[^a-z0-9-]/g, "");
  if (!clean) return null;
  if (env.PIECES_KV) {
    const stored = await env.PIECES_KV.get(`piece:${clean}`, "json");
    if (stored) return stored;
  }
  return getBuiltinBySlug(clean);
}

async function upsertPublicIndex(env, piece) {
  if (!env.PIECES_KV) return;
  let list = [];
  try {
    const raw = await env.PIECES_KV.get("index:public", "json");
    if (Array.isArray(raw)) list = raw;
  } catch {}
  list = list.filter((p) => p?.slug && p.slug !== piece.slug);
  if (piece.visibility !== "unlisted") {
    list.unshift(publicMetaOf(piece));
  }
  if (list.length > MAX_PUBLIC_INDEX) list = list.slice(0, MAX_PUBLIC_INDEX);
  await env.PIECES_KV.put("index:public", JSON.stringify(list));
}

async function removeFromPublicIndex(env, slug) {
  if (!env.PIECES_KV) return;
  try {
    const raw = await env.PIECES_KV.get("index:public", "json");
    if (!Array.isArray(raw)) return;
    const next = raw.filter((p) => p?.slug !== slug);
    await env.PIECES_KV.put("index:public", JSON.stringify(next));
  } catch {}
}

function getOrigin(req, env) {
  const reqOrigin = new URL(req.url).origin;
  if (reqOrigin.startsWith("http://localhost") || reqOrigin.startsWith("http://127.0.0.1")) {
    return reqOrigin;
  }
  return (env.PUBLIC_ORIGIN || reqOrigin).replace(/\/$/, "");
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const origin = getOrigin(request, env);
    const isRead = request.method === "GET" || request.method === "HEAD";

    if (
      (url.hostname === "www.mujica.studio" || url.hostname === "mujica.divcat.net") &&
      isRead
    ) {
      return Response.redirect(`${origin}${path}${url.search}`, 301);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    // 1. SEO: robots.txt & dynamic sitemap.xml
    if (path === "/robots.txt" && isRead) {
      return new Response(request.method === "HEAD" ? null : renderRobotsTxt(origin), {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
        },
      });
    }

    if (path === "/sitemap.xml" && isRead) {
      const pieces = await getPublicPieces(env);
      return new Response(request.method === "HEAD" ? null : renderSitemapXml(pieces, origin), {
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
        },
      });
    }

    // 2. oEmbed endpoint
    if (path === "/oembed" && request.method === "GET") {
      const target = url.searchParams.get("url") || "";
      const m = target.match(/\/p\/([a-z0-9-]+)/i);
      if (!m) return jsonResp(request, { error: "Missing valid /p/<slug> url parameter" }, 400);
      const piece = await getPieceBySlug(env, m[1]);
      if (!piece) return jsonResp(request, { error: "Piece not found" }, 404);
      return jsonResp(
        request,
        renderOembedJson(piece, origin, url.searchParams.get("maxwidth"), url.searchParams.get("maxheight")),
        200,
        { "Cache-Control": "public, max-age=300" }
      );
    }

    // 3. Dynamic OG Images (/og/:slug.png and /og/:slug.svg)
    const ogPngMatch = path.match(/^\/og\/([a-z0-9-]+)\.png$/i);
    if (ogPngMatch && request.method === "GET") {
      const piece = await getPieceBySlug(env, ogPngMatch[1]);
      if (!piece) return new Response("Not Found", { status: 404 });
      const pngBytes = await renderOgPng(piece, origin);
      return new Response(pngBytes, {
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const ogSvgMatch = path.match(/^\/og\/([a-z0-9-]+)\.svg$/i);
    if (ogSvgMatch && request.method === "GET") {
      const piece = await getPieceBySlug(env, ogSvgMatch[1]);
      if (!piece) return new Response("Not Found", { status: 404 });
      return new Response(renderOgSvg(piece, origin), {
        headers: {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    // 4. API: Publish / List / Get / Delete
    if (path === "/api/publish" && request.method === "POST") {
      const len = Number(request.headers.get("Content-Length") || 0);
      if (len > MAX_PAYLOAD_BYTES) {
        return jsonResp(request, { error: "Project exceeds 1.5 MB publish limit" }, 413);
      }
      let bodyText;
      try {
        bodyText = await request.text();
      } catch {
        return jsonResp(request, { error: "Invalid request body" }, 400);
      }
      if (bodyText.length > MAX_PAYLOAD_BYTES) {
        return jsonResp(request, { error: "Project exceeds 1.5 MB publish limit" }, 413);
      }
      let body;
      try {
        body = JSON.parse(bodyText);
      } catch {
        return jsonResp(request, { error: "Body must be valid JSON" }, 400);
      }

      const rawProject = typeof body.project === "string" ? body.project : JSON.stringify(body.project || {});
      let projectObj;
      try {
        projectObj = typeof body.project === "string" ? JSON.parse(body.project) : body.project;
      } catch {
        return jsonResp(request, { error: "Invalid project JSON" }, 400);
      }
      if (!projectObj || !Array.isArray(projectObj.tracks) || !Array.isArray(projectObj.notes)) {
        return jsonResp(request, { error: "Project must contain tracks and notes arrays" }, 400);
      }
      if (projectObj.notes.length > 50000) {
        return jsonResp(request, { error: "Project exceeds 50,000 note limit" }, 400);
      }

      const title = String(body.title || projectObj.title || "Untitled Performance").trim().slice(0, 96) || "Untitled Performance";
      const author = String(body.author || "Anonymous Pianist").trim().slice(0, 64) || "Anonymous Pianist";
      const description = String(body.description || "").trim().slice(0, 480);
      const rawTags = Array.isArray(body.tags)
        ? body.tags
        : String(body.tags || "").split(/[,，\s]+/);
      const tags = Array.from(
        new Set(
          rawTags
            .map((t) => String(t || "").trim().toLowerCase().replace(/^#/, "").replace(/[^a-z0-9\u4e00-\u9fff_-]/g, "").slice(0, 24))
            .filter(Boolean)
        )
      ).slice(0, 8);
      const themeRaw = String(body.theme || "obsidian").toLowerCase();
      const theme = VALID_THEMES.has(themeRaw) ? themeRaw : "obsidian";
      const visibility = body.visibility === "unlisted" ? "unlisted" : "public";
      const stats = extractProjectStats(projectObj);

      // Update existing piece if matching editToken provided, else create unique SEO slug
      const requestedSlug = body.slug ? slugify(body.slug) : slugify(title);
      let finalSlug = requestedSlug;
      let editToken = String(body.editToken || "").trim();
      let existing = null;

      if (env.PIECES_KV) {
        const candidate = await env.PIECES_KV.get(`piece:${requestedSlug}`, "json");
        if (candidate) {
          if (editToken && candidate.editTokenHash && (await sha256Hex(editToken)) === candidate.editTokenHash) {
            existing = candidate;
            finalSlug = requestedSlug;
          } else {
            finalSlug = `${requestedSlug.slice(0, 40)}-${randomHex(2)}`;
            editToken = "";
          }
        } else if (getBuiltinBySlug(requestedSlug)) {
          finalSlug = `${requestedSlug.slice(0, 40)}-${randomHex(2)}`;
          editToken = "";
        }
      }

      if (!editToken) editToken = `mj_${randomHex(16)}`;
      const editTokenHash = await sha256Hex(editToken);
      const now = new Date().toISOString();

      const record = {
        slug: finalSlug,
        title,
        author,
        description,
        tags,
        theme,
        visibility,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        stats,
        projectJson: rawProject,
        editTokenHash,
      };

      if (env.PIECES_KV) {
        await env.PIECES_KV.put(`piece:${finalSlug}`, JSON.stringify(record));
        await upsertPublicIndex(env, record);
      }

      const pieceUrl = `${origin}/p/${finalSlug}`;
      return jsonResp(
        request,
        {
          ok: true,
          slug: finalSlug,
          url: pieceUrl,
          embedUrl: `${pieceUrl}?embed=1`,
          ogImageUrl: `${origin}/og/${finalSlug}.png`,
          ogSvgUrl: `${origin}/og/${finalSlug}.svg`,
          galleryUrl: `${origin}/gallery`,
          editToken,
          stats,
        },
        existing ? 200 : 201
      );
    }

    if (path === "/api/pieces" && request.method === "GET") {
      const pieces = await getPublicPieces(env);
      const limit = Number(url.searchParams.get("limit") || 0);
      const out = limit > 0 ? pieces.slice(0, Math.min(100, limit)) : pieces;
      return jsonResp(request, { ok: true, count: pieces.length, pieces: out }, 200, {
        "Cache-Control": "public, max-age=30",
      });
    }

    const apiPieceMatch = path.match(/^\/api\/pieces\/([a-z0-9-]+)$/i);
    if (apiPieceMatch) {
      const slug = apiPieceMatch[1].toLowerCase();
      if (request.method === "GET") {
        const piece = await getPieceBySlug(env, slug);
        if (!piece) return jsonResp(request, { error: "Piece not found" }, 404);
        const { editTokenHash, ...safe } = piece;
        return jsonResp(request, { ok: true, piece: safe }, 200, {
          "Cache-Control": "public, max-age=60",
        });
      }
      if (request.method === "DELETE") {
        if (!env.PIECES_KV) return jsonResp(request, { error: "Storage unavailable" }, 503);
        const stored = await env.PIECES_KV.get(`piece:${slug}`, "json");
        if (!stored) return jsonResp(request, { error: "Piece not found" }, 404);
        const auth = request.headers.get("Authorization") || "";
        const token = auth.replace(/^Bearer\s+/i, "").trim();
        if (!token || (await sha256Hex(token)) !== stored.editTokenHash) {
          return jsonResp(request, { error: "Invalid edit token" }, 403);
        }
        await env.PIECES_KV.delete(`piece:${slug}`);
        await removeFromPublicIndex(env, slug);
        return jsonResp(request, { ok: true, deleted: slug });
      }
    }

    // 5. Public Gallery Page (/gallery)
    if ((path === "/gallery" || path === "/gallery/") && isRead) {
      const pieces = await getPublicPieces(env);
      const q = url.searchParams.get("q") || "";
      const tag = url.searchParams.get("tag") || "";
      return new Response(request.method === "HEAD" ? null : renderGalleryHtml(pieces, origin, q, tag), {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    // 6. Published Piece SEO Landing + Interactive Perform Stage (/p/:slug)
    const pieceMatch = path.match(/^\/p\/([a-z0-9-]+)\/?$/i);
    if (pieceMatch && isRead) {
      const piece = await getPieceBySlug(env, pieceMatch[1]);
      if (!piece) {
        return new Response(
          request.method === "HEAD"
            ? null
            : `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Piece Not Found — Mujica Studio</title><meta name="robots" content="noindex"></head><body style="background:#0b0e14;color:#e8ecf4;font-family:system-ui,sans-serif;padding:48px;text-align:center"><h1>Performance Not Found</h1><p>This shared performance may have been removed.</p><p><a href="/gallery" style="color:#4cc2ff">Browse Gallery</a> · <a href="/" style="color:#4cc2ff">Open Mujica Studio</a></p></body></html>`,
          { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } }
        );
      }
      const related = await getPublicPieces(env);
      const isEmbed = url.searchParams.get("embed") === "1";
      return new Response(request.method === "HEAD" ? null : renderPieceHtml(piece, origin, related, isEmbed), {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    // 7. Studio DAW Route (/studio, /studio/:id, /studio.html) — On-demand WASM DAW
    const isStudioProjectRoute = /^\/studio\/[^/]+\/?$/.test(path);
    if ((path === "/studio" || path === "/studio/" || path === "/studio.html" || isStudioProjectRoute) && isRead) {
      if (env.ASSETS) {
        const assetResp = await env.ASSETS.fetch(new Request(new URL("/studio.html", request.url), { method: "GET" }));
        if (assetResp.ok) {
          const baseHtml = await assetResp.text();
          return new Response(request.method === "HEAD" ? null : renderStudioHtml(baseHtml, origin, isStudioProjectRoute), {
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
              "X-Content-Type-Options": "nosniff",
            },
          });
        }
      }
    }

    // 8. Home page (/) — Zero-WASM Workspace Hub enhanced with canonical, JSON-LD & SSR Gallery Picks
    if ((path === "/" || path === "/index.html") && isRead) {
      if (env.ASSETS) {
        const assetResp = await env.ASSETS.fetch(new Request(new URL("/index.html", request.url), { method: "GET" }));
        if (assetResp.ok) {
          const baseHtml = await assetResp.text();
          const pieces = await getPublicPieces(env);
          return new Response(request.method === "HEAD" ? null : renderHomeHtml(baseHtml, origin, pieces), {
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
              "X-Content-Type-Options": "nosniff",
            },
          });
        }
      }
    }

    // 9. Static Assets fallback (mujica_web.wasm, A320U.sf2, host.js, icons, etc.)
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response("Not Found", { status: 404 });
  },
};

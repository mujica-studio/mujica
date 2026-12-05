// Zero-dependency 1200x630 24-bit RGB PNG generator for Cloudflare Workers.
// Renders a Cinema Perform Stage social preview card (theme velvet backdrop, radial spotlights,
// glowing falling lightsaber notes from previewNotes, plasma rail, 88-key Steinway keyboard,
// and crisp 5x7 scalable typography) compressed with native Web CompressionStream("deflate").

import { getThemePalette, keyGeometry88 } from "./og-svg.js";

const W = 1200;
const H = 630;

// Compact 5x7 uppercase + digits + punctuation bitmap font (each row is 5 bits MSB->LSB)
const FONT_5X7 = {
  " ": [0, 0, 0, 0, 0, 0, 0],
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 19, 17, 17, 14],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 18, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  0: [14, 17, 19, 21, 25, 17, 14],
  1: [4, 12, 4, 4, 4, 4, 14],
  2: [14, 17, 1, 6, 8, 16, 31],
  3: [30, 1, 1, 14, 1, 1, 30],
  4: [2, 6, 10, 18, 31, 2, 2],
  5: [31, 16, 30, 1, 1, 17, 14],
  6: [14, 16, 30, 17, 17, 17, 14],
  7: [31, 1, 2, 4, 8, 8, 8],
  8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 2, 12],
  "-": [0, 0, 0, 31, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 12, 12],
  ",": [0, 0, 0, 0, 0, 4, 8],
  ":": [0, 12, 12, 0, 12, 12, 0],
  "/": [1, 2, 2, 4, 8, 8, 16],
  "#": [10, 31, 10, 10, 31, 10, 0],
  "(": [2, 4, 8, 8, 8, 4, 2],
  ")": [8, 4, 2, 2, 2, 4, 8],
  "+": [0, 4, 4, 31, 4, 4, 0],
  "&": [12, 18, 20, 8, 21, 18, 13],
  "!": [4, 4, 4, 4, 4, 0, 4],
  "?": [14, 17, 2, 4, 4, 0, 4],
  "'": [4, 4, 8, 0, 0, 0, 0],
  "_": [0, 0, 0, 0, 0, 0, 31],
  "|": [4, 4, 4, 4, 4, 4, 4],
  "·": [0, 0, 0, 12, 12, 0, 0],
  "▶": [16, 24, 28, 30, 28, 24, 16],
};

let CRC_TABLE = null;
function crc32(buf) {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRC_TABLE[i] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length, false);
  out[4] = type.charCodeAt(0);
  out[5] = type.charCodeAt(1);
  out[6] = type.charCodeAt(2);
  out[7] = type.charCodeAt(3);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)), false);
  return out;
}

function blendPixel(rgb, x, y, r, g, b, a) {
  if (x < 0 || x >= W || y < 0 || y >= H || a <= 0) return;
  const idx = (y * W + x) * 3;
  if (a >= 0.999) {
    rgb[idx] = r;
    rgb[idx + 1] = g;
    rgb[idx + 2] = b;
    return;
  }
  const inv = 1 - a;
  rgb[idx] = Math.min(255, rgb[idx] * inv + r * a);
  rgb[idx + 1] = Math.min(255, rgb[idx + 1] * inv + g * a);
  rgb[idx + 2] = Math.min(255, rgb[idx + 2] * inv + b * a);
}

function addPixel(rgb, x, y, r, g, b, a) {
  if (x < 0 || x >= W || y < 0 || y >= H || a <= 0) return;
  const idx = (y * W + x) * 3;
  rgb[idx] = Math.min(255, rgb[idx] + r * a);
  rgb[idx + 1] = Math.min(255, rgb[idx + 1] + g * a);
  rgb[idx + 2] = Math.min(255, rgb[idx + 2] + b * a);
}

function fillRect(rgb, x0, y0, w, h, r, g, b, a = 1) {
  const sx = Math.max(0, Math.floor(x0));
  const sy = Math.max(0, Math.floor(y0));
  const ex = Math.min(W, Math.ceil(x0 + w));
  const ey = Math.min(H, Math.ceil(y0 + h));
  for (let y = sy; y < ey; y++) {
    for (let x = sx; x < ex; x++) blendPixel(rgb, x, y, r, g, b, a);
  }
}

function addGlowRect(rgb, cx, cy, hw, hh, spread, r, g, b, intensity) {
  const sx = Math.max(0, Math.floor(cx - hw - spread));
  const sy = Math.max(0, Math.floor(cy - hh - spread));
  const ex = Math.min(W, Math.ceil(cx + hw + spread));
  const ey = Math.min(H, Math.ceil(cy + hh + spread));
  const invS = 1 / Math.max(1, spread);
  for (let y = sy; y < ey; y++) {
    const dy = Math.max(0, Math.abs(y - cy) - hh);
    for (let x = sx; x < ex; x++) {
      const dx = Math.max(0, Math.abs(x - cx) - hw);
      const dist = Math.hypot(dx, dy) * invS;
      if (dist >= 1) continue;
      const falloff = (1 - dist) * (1 - dist);
      addPixel(rgb, x, y, r, g, b, intensity * falloff);
    }
  }
}

function sanitizeAsciiLabel(str, fallback) {
  const up = String(str || "").toUpperCase();
  let out = "";
  for (const ch of up) {
    if (FONT_5X7[ch]) out += ch;
    else if (ch === "–" || ch === "—") out += "-";
  }
  const trimmed = out.replace(/\s+/g, " ").trim();
  return trimmed.length >= 2 ? trimmed : fallback;
}

function drawText(rgb, text, x0, y0, scale, r, g, b, a = 1, tracking = 1) {
  const str = String(text || "").toUpperCase();
  let x = Math.round(x0);
  const y = Math.round(y0);
  for (let i = 0; i < str.length; i++) {
    const glyph = FONT_5X7[str[i]] || FONT_5X7[" "];
    for (let row = 0; row < 7; row++) {
      const bits = glyph[row];
      if (!bits) continue;
      for (let col = 0; col < 5; col++) {
        if ((bits >> (4 - col)) & 1) {
          fillRect(rgb, x + col * scale, y + row * scale, scale, scale, r, g, b, a);
        }
      }
    }
    x += (5 + tracking) * scale;
  }
}

function drawTextRight(rgb, text, rightX, y0, scale, r, g, b, a = 1, tracking = 1) {
  const w = String(text || "").length * (5 + tracking) * scale;
  drawText(rgb, text, rightX - w, y0, scale, r, g, b, a, tracking);
}

export async function renderOgPng(piece, origin) {
  const pal = getThemePalette(piece.theme);
  const stats = piece.stats || {};
  const preview = Array.isArray(stats.previewNotes) ? stats.previewNotes : [];
  const rgb = new Uint8Array(W * H * 3);

  const [tr, tg, tb] = pal.bgTopRgb;
  const [mr, mg, mb] = pal.bgMidRgb;
  const [hr, hg, hb] = pal.bgHorizRgb;
  const [lr, lg, lb] = pal.leftRgb;
  const [rr, rg, rb] = pal.rightRgb;
  const [ar, ag, ab] = pal.accentRgb;
  const [vr, vg, vb] = pal.railRgb;

  const railY = 474;
  const fallTop = 148;
  const fallH = railY - fallTop;
  const stageX = 36;
  const stageW = 1128;
  const kbH = 92;

  // 1. Concert Velvet Backdrop + Subtle Dual Stage Spotlights
  for (let y = 0; y < H; y++) {
    const t = Math.min(1, y / railY);
    const k = t * t;
    let br, bg, bb;
    if (k < 0.5) {
      const u = k * 2;
      br = tr + (mr - tr) * u;
      bg = tg + (mg - tg) * u;
      bb = tb + (mb - tb) * u;
    } else {
      const u = (k - 0.5) * 2;
      br = mr + (hr - mr) * u;
      bg = mg + (hg - mg) * u;
      bb = mb + (hb - mb) * u;
    }
    const rowOff = y * W * 3;
    const spotY = y < railY ? Math.max(0, 1 - y / (railY * 1.15)) : 0;
    for (let x = 0; x < W; x++) {
      let r0 = br;
      let g0 = bg;
      let b0 = bb;
      if (spotY > 0) {
        const dl = Math.abs(x - 320) / 420;
        if (dl < 1) {
          const sl = (1 - dl * dl) * spotY * 0.2;
          r0 += lr * sl;
          g0 += lg * sl;
          b0 += lb * sl;
        }
        const dr = Math.abs(x - 880) / 420;
        if (dr < 1) {
          const sr = (1 - dr * dr) * spotY * 0.2;
          r0 += rr * sr;
          g0 += rg * sr;
          b0 += rb * sr;
        }
      }
      const idx = rowOff + x * 3;
      rgb[idx] = Math.min(255, r0);
      rgb[idx + 1] = Math.min(255, g0);
      rgb[idx + 2] = Math.min(255, b0);
    }
  }

  // Horizon plasma mist
  addGlowRect(rgb, W * 0.5, railY - 4, stageW * 0.5, 4, 28, ar, ag, ab, 0.36);

  // 2. Real Falling Lightsaber Notes + Additive Glow + Impact Flares
  const { map: keys } = keyGeometry88(stageX, stageW);
  const litKeys = new Map();

  for (let i = 0; i < preview.length; i++) {
    const n = preview[i];
    const pitch = Math.max(21, Math.min(108, Math.round(n.p || 60)));
    const k = keys.get(pitch);
    if (!k) continue;
    const [nr, ng, nb] = n.r ? pal.rightRgb : pal.leftRgb;
    const nyBottom = railY - (n.t || 0) * fallH;
    const nh = Math.max(12, Math.min(130, (n.d || 0.06) * fallH * 1.45));
    const ny = Math.max(fallTop - 8, nyBottom - nh);
    const nw = Math.max(6, k.w - 1.5);
    const nx = k.x + (k.w - nw) * 0.5;

    addGlowRect(rgb, nx + nw * 0.5, ny + nh * 0.5, nw * 0.5, nh * 0.5, 16, nr, ng, nb, 0.34);
    fillRect(rgb, nx, ny, nw, nh, nr, ng, nb, 0.94);
    // White-hot lightsaber spine
    const spineW = Math.max(2, nw * 0.3);
    fillRect(rgb, nx + (nw - spineW) * 0.5, ny + 2, spineW, Math.max(4, nh - 4), 255, 255, 255, 0.7);

    if (nyBottom >= railY - 46) {
      litKeys.set(pitch, [nr, ng, nb]);
      addGlowRect(rgb, nx + nw * 0.5, railY, nw * 0.4, 4, 26, nr, ng, nb, 0.65);
      addGlowRect(rgb, nx + nw * 0.5, railY, nw * 0.2, 2, 10, 255, 255, 255, 0.78);
    }
  }

  // 3. Plasma Strike Line + Crimson Velvet Felt Rail
  fillRect(rgb, stageX, railY - 2, stageW, 3, ar, ag, ab, 0.95);
  fillRect(rgb, stageX, railY + 1, stageW, 5, vr, vg, vb, 1.0);

  // 4. Sculpted 88-Key Concert Keyboard
  for (let p = 21; p <= 108; p++) {
    const k = keys.get(p);
    if (k.black) continue;
    const lit = litKeys.get(p);
    if (lit) {
      fillRect(rgb, k.x + 1, railY + 6, k.w - 1.5, kbH, lit[0], lit[1], lit[2], 0.96);
      fillRect(rgb, k.x + 2, railY + 6, k.w - 3.5, 16, 255, 255, 255, 0.4);
    } else {
      fillRect(rgb, k.x + 1, railY + 6, k.w - 1.5, kbH, 232, 237, 244, 1.0);
      fillRect(rgb, k.x + 1, railY + 6, k.w - 1.5, 10, 194, 201, 212, 1.0);
      fillRect(rgb, k.x + 1, railY + 6 + kbH - 8, k.w - 1.5, 8, 175, 184, 198, 1.0);
    }
  }
  for (let p = 21; p <= 108; p++) {
    const k = keys.get(p);
    if (!k.black) continue;
    const lit = litKeys.get(p);
    const bh = Math.round(kbH * 0.62);
    if (lit) {
      fillRect(rgb, k.x, railY + 6, k.w, bh, lit[0], lit[1], lit[2], 0.98);
      fillRect(rgb, k.x + 2, railY + 8, Math.max(2, k.w - 4), bh - 8, 255, 255, 255, 0.28);
    } else {
      fillRect(rgb, k.x, railY + 6, k.w, bh, 18, 22, 30, 1.0);
      fillRect(rgb, k.x + 2, railY + 8, Math.max(2, k.w - 4), bh - 12, 38, 43, 56, 1.0);
    }
  }

  // 5. Top Dark Header Gradient + Brand Icon + Crisp Typography
  for (let y = 0; y < 172; y++) {
    const a = 0.9 * Math.max(0, 1 - y / 172);
    for (let x = 0; x < W; x++) blendPixel(rgb, x, y, 4, 6, 11, a);
  }

  // Mini Perform Stage Logo Mark (48, 30, 42x42)
  fillRect(rgb, 48, 30, 42, 42, 22, 25, 34, 1);
  fillRect(rgb, 48, 30, 42, 2, 54, 62, 78, 1);
  fillRect(rgb, 48, 70, 42, 2, 54, 62, 78, 1);
  fillRect(rgb, 56, 39, 6, 15, lr, lg, lb, 1);
  fillRect(rgb, 66, 43, 6, 11, rr, rg, rb, 1);
  fillRect(rgb, 76, 36, 6, 18, ar, ag, ab, 1);
  fillRect(rgb, 54, 56, 30, 2, 255, 255, 255, 0.92);
  fillRect(rgb, 55, 60, 5, 7, 232, 236, 244, 1);
  fillRect(rgb, 62, 60, 5, 7, 232, 236, 244, 1);
  fillRect(rgb, 69, 60, 5, 7, 232, 236, 244, 1);
  fillRect(rgb, 76, 60, 5, 7, 232, 236, 244, 1);

  drawText(rgb, "MUJICA STUDIO · PERFORM STAGE", 104, 34, 2, ar, ag, ab, 1, 1);

  const metaParts = [
    sanitizeAsciiLabel(piece.author || "MUJICA STUDIO", "MUJICA STUDIO").slice(0, 22),
    stats.bpm ? `${Math.round(stats.bpm)} BPM` : null,
    stats.timeSig || null,
    stats.noteCount ? `${stats.noteCount} NOTES` : null,
    pal.name.toUpperCase(),
  ].filter(Boolean);
  drawText(rgb, metaParts.join(" · "), 104, 56, 2, 162, 173, 192, 0.95, 1);

  const slugFallback = sanitizeAsciiLabel(String(piece.slug || "CONCERT PERFORMANCE").replace(/-/g, " "), "CONCERT PERFORMANCE");
  let titleAscii = sanitizeAsciiLabel(piece.title, slugFallback);
  let titleScale = 5;
  if (titleAscii.length > 36) {
    titleScale = 3;
    if (titleAscii.length > 48) titleAscii = titleAscii.slice(0, 45).trimEnd() + "...";
  } else if (titleAscii.length > 28) {
    titleScale = 4;
  }
  const titleY = titleScale === 5 ? 94 : titleScale === 4 ? 98 : 102;
  // Subtle drop shadow + crisp title
  drawText(rgb, titleAscii, 50, titleY + 2, titleScale, 0, 0, 0, 0.65, 1);
  drawText(rgb, titleAscii, 48, titleY, titleScale, 245, 248, 252, 1, 1);

  // 6. Footer Bar
  fillRect(rgb, 0, 576, W, 54, 6, 8, 14, 0.92);
  const cleanHost = String(origin || "https://mujica.divcat.net").replace(/^https?:\/\//, "").toUpperCase();
  const slugPath = sanitizeAsciiLabel(`${cleanHost}/P/${piece.slug || ""}`, cleanHost).slice(0, 54);
  drawText(rgb, slugPath, 48, 597, 2, 154, 165, 184, 0.95, 1);
  drawTextRight(rgb, "PLAY LIVE IN WEBGL2 ▶", 1152, 597, 2, ar, ag, ab, 1, 1);

  // 7. Encode PNG with Sub scanline filter + native zlib deflate
  const stride = W * 3;
  const raw = new Uint8Array(H * (1 + stride));
  for (let y = 0; y < H; y++) {
    const dstOff = y * (1 + stride);
    const srcOff = y * stride;
    raw[dstOff] = 1; // Filter type 1: Sub
    for (let x = 0; x < stride; x++) {
      const cur = rgb[srcOff + x];
      const left = x >= 3 ? rgb[srcOff + x - 3] : 0;
      raw[dstOff + 1 + x] = (cur - left) & 0xff;
    }
  }

  const cs = new CompressionStream("deflate");
  const writer = cs.writable.getWriter();
  writer.write(raw);
  writer.close();
  const compressedBuf = await new Response(cs.readable).arrayBuffer();
  const idatData = new Uint8Array(compressedBuf);

  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdrData = new Uint8Array(13);
  const idv = new DataView(ihdrData.buffer);
  idv.setUint32(0, W, false);
  idv.setUint32(4, H, false);
  ihdrData[8] = 8; // 8-bit depth
  ihdrData[9] = 2; // Truecolor RGB
  ihdrData[10] = 0;
  ihdrData[11] = 0;
  ihdrData[12] = 0;

  const ihdr = pngChunk("IHDR", ihdrData);
  const idat = pngChunk("IDAT", idatData);
  const iend = pngChunk("IEND", new Uint8Array(0));

  const out = new Uint8Array(sig.length + ihdr.length + idat.length + iend.length);
  let pos = 0;
  out.set(sig, pos); pos += sig.length;
  out.set(ihdr, pos); pos += ihdr.length;
  out.set(idat, pos); pos += idat.length;
  out.set(iend, pos);
  return out;
}

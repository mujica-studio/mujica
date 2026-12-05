// Crisp 1200x630 Cinema Perform Stage SVG OG / Gallery thumbnail generator.
// Supports full Unicode titles (including CJK), real falling note waterfall from previewNotes,
// theme-authentic palettes, plasma rail, and 88-key Steinway keyboard silhouette.

export const THEME_PALETTES = {
  obsidian: {
    name: "Obsidian",
    bgTop: "#03050a",
    bgMid: "#091020",
    bgHoriz: "#132948",
    leftHex: "#24d2ff",
    rightHex: "#ffb238",
    accentHex: "#4cc2ff",
    railHex: "#8c1d30",
    glowHex: "#24d2ff",
    bgTopRgb: [3, 5, 10],
    bgMidRgb: [9, 16, 32],
    bgHorizRgb: [19, 41, 72],
    leftRgb: [36, 210, 255],
    rightRgb: [255, 178, 56],
    accentRgb: [76, 194, 255],
    railRgb: [140, 29, 48],
  },
  concert: {
    name: "Concert",
    bgTop: "#05040e",
    bgMid: "#110d28",
    bgHoriz: "#251c4d",
    leftHex: "#2ee8b7",
    rightHex: "#ffbe4f",
    accentHex: "#7b8cff",
    railHex: "#7e1f3a",
    glowHex: "#7b8cff",
    bgTopRgb: [5, 4, 14],
    bgMidRgb: [17, 13, 40],
    bgHorizRgb: [37, 28, 77],
    leftRgb: [46, 232, 183],
    rightRgb: [255, 190, 79],
    accentRgb: [123, 140, 255],
    railRgb: [126, 31, 58],
  },
  ember: {
    name: "Ember",
    bgTop: "#090305",
    bgMid: "#1f0910",
    bgHoriz: "#44151c",
    leftHex: "#5ce1ff",
    rightHex: "#ff7a33",
    accentHex: "#ff8c42",
    railHex: "#9b1c26",
    glowHex: "#ff5c33",
    bgTopRgb: [9, 3, 5],
    bgMidRgb: [31, 9, 16],
    bgHorizRgb: [68, 21, 28],
    leftRgb: [92, 225, 255],
    rightRgb: [255, 122, 51],
    accentRgb: [255, 140, 66],
    railRgb: [155, 28, 38],
  },
  aurora: {
    name: "Aurora",
    bgTop: "#02080c",
    bgMid: "#071c26",
    bgHoriz: "#123a4a",
    leftHex: "#28f5b8",
    rightHex: "#c96bff",
    accentHex: "#38f2c8",
    railHex: "#6f1d45",
    glowHex: "#28f5b8",
    bgTopRgb: [2, 8, 12],
    bgMidRgb: [7, 28, 38],
    bgHorizRgb: [18, 58, 74],
    leftRgb: [40, 245, 184],
    rightRgb: [201, 107, 255],
    accentRgb: [56, 242, 200],
    railRgb: [111, 29, 69],
  },
};

export function getThemePalette(theme) {
  return THEME_PALETTES[String(theme || "obsidian").toLowerCase()] || THEME_PALETTES.obsidian;
}

export function escapeXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isBlackKey(midi) {
  const m = midi % 12;
  return m === 1 || m === 3 || m === 6 || m === 8 || m === 10;
}

export function keyGeometry88(x0, w) {
  const whiteW = w / 52;
  const blackW = whiteW * 0.62;
  const map = new Map();
  let wi = 0;
  for (let p = 21; p <= 108; p++) {
    if (!isBlackKey(p)) {
      map.set(p, { x: x0 + wi * whiteW, w: whiteW, black: false });
      wi++;
    } else {
      const bx = x0 + wi * whiteW - blackW * 0.5;
      map.set(p, { x: bx, w: blackW, black: true });
    }
  }
  return { map, whiteW, blackW };
}

export function renderOgSvg(piece, origin) {
  const pal = getThemePalette(piece.theme);
  const stats = piece.stats || {};
  const preview = Array.isArray(stats.previewNotes) ? stats.previewNotes : [];
  const stageX = 36;
  const stageW = 1128;
  const railY = 474;
  const fallTop = 148;
  const fallH = railY - fallTop;
  const kbH = 92;

  const { map: keys } = keyGeometry88(stageX, stageW);
  const litKeys = new Map();

  const noteShapes = [];
  const glowShapes = [];

  for (let i = 0; i < preview.length; i++) {
    const n = preview[i];
    const k = keys.get(Math.max(21, Math.min(108, Math.round(n.p || 60))));
    if (!k) continue;
    const col = n.r ? pal.rightHex : pal.leftHex;
    const nyBottom = railY - (n.t || 0) * fallH;
    const nh = Math.max(12, Math.min(130, (n.d || 0.06) * fallH * 1.45));
    const ny = Math.max(fallTop - 10, nyBottom - nh);
    const nw = Math.max(6, k.w - 1.5);
    const nx = k.x + (k.w - nw) * 0.5;

    glowShapes.push(
      `<rect x="${(nx - 6).toFixed(1)}" y="${(ny - 6).toFixed(1)}" width="${(nw + 12).toFixed(1)}" height="${(nh + 12).toFixed(1)}" rx="6" fill="${col}" opacity="0.28"/>`
    );
    noteShapes.push(
      `<rect x="${nx.toFixed(1)}" y="${ny.toFixed(1)}" width="${nw.toFixed(1)}" height="${nh.toFixed(1)}" rx="3.5" fill="${col}" opacity="0.94"/>` +
        `<rect x="${(nx + nw * 0.34).toFixed(1)}" y="${(ny + 2).toFixed(1)}" width="${Math.max(1.8, nw * 0.32).toFixed(1)}" height="${Math.max(4, nh - 4).toFixed(1)}" rx="1.5" fill="#ffffff" opacity="0.72"/>`
    );
    if (nyBottom >= railY - 46) {
      litKeys.set(Math.round(n.p || 60), col);
      glowShapes.push(
        `<circle cx="${(nx + nw * 0.5).toFixed(1)}" cy="${railY}" r="${(nw * 1.55).toFixed(1)}" fill="${col}" opacity="0.55"/>` +
          `<circle cx="${(nx + nw * 0.5).toFixed(1)}" cy="${railY}" r="${(nw * 0.65).toFixed(1)}" fill="#ffffff" opacity="0.88"/>`
      );
    }
  }

  const whiteKeysSvg = [];
  const blackKeysSvg = [];
  for (let p = 21; p <= 108; p++) {
    const k = keys.get(p);
    const lit = litKeys.get(p);
    if (!k.black) {
      whiteKeysSvg.push(
        `<rect x="${(k.x + 0.5).toFixed(1)}" y="${railY + 6}" width="${(k.w - 1).toFixed(1)}" height="${kbH}" rx="2.5" fill="${lit ? lit : "url(#ivory)"}" stroke="#101319" stroke-width="0.8"/>`
      );
    } else {
      blackKeysSvg.push(
        `<rect x="${k.x.toFixed(1)}" y="${railY + 6}" width="${k.w.toFixed(1)}" height="${(kbH * 0.62).toFixed(1)}" rx="2" fill="${lit ? lit : "#13161e"}" stroke="#06080d" stroke-width="0.9"/>`
      );
    }
  }

  const title = (piece.title || "Untitled Performance").slice(0, 46);
  const author = (piece.author || "Mujica Studio").slice(0, 32);
  const metaParts = [
    author,
    stats.bpm ? `${Math.round(stats.bpm)} BPM` : null,
    stats.timeSig || null,
    stats.noteCount ? `${stats.noteCount} Notes` : null,
    pal.name,
  ].filter(Boolean);
  const metaLine = metaParts.join("  ·  ");
  const cleanHost = String(origin || "https://mujica.divcat.net").replace(/^https?:\/\//, "");
  const urlDisplay = `${cleanHost}/p/${piece.slug || ""}`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${pal.bgTop}"/>
      <stop offset="56%" stop-color="${pal.bgMid}"/>
      <stop offset="100%" stop-color="${pal.bgHoriz}"/>
    </linearGradient>
    <radialGradient id="spotL" cx="28%" cy="10%" r="72%">
      <stop offset="0%" stop-color="${pal.leftHex}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="${pal.bgTop}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="spotR" cx="74%" cy="14%" r="68%">
      <stop offset="0%" stop-color="${pal.rightHex}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="${pal.bgTop}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="ivory" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#dfe4ec"/>
      <stop offset="16%" stop-color="#f5f7fa"/>
      <stop offset="100%" stop-color="#c9d0dc"/>
    </linearGradient>
    <linearGradient id="topFade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#04060b" stop-opacity="0.92"/>
      <stop offset="72%" stop-color="#04060b" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="#04060b" stop-opacity="0"/>
    </linearGradient>
    <filter id="bloom" x="-15%" y="-15%" width="130%" height="130%">
      <feGaussianBlur stdDeviation="9"/>
    </filter>
  </defs>

  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="480" fill="url(#spotL)"/>
  <rect width="1200" height="480" fill="url(#spotR)"/>

  <!-- Soft Bloom Layer -->
  <g filter="url(#bloom)">
    <rect x="${stageX}" y="${railY - 10}" width="${stageW}" height="18" fill="${pal.glowHex}" opacity="0.48"/>
    ${glowShapes.join("\n    ")}
  </g>

  <!-- Crisp Neon Waterfall Notes -->
  <g>${noteShapes.join("")}</g>

  <!-- Plasma Strike Line + Crimson Velvet Felt Rail -->
  <rect x="${stageX}" y="${railY - 2}" width="${stageW}" height="3" fill="${pal.accentHex}" opacity="0.95"/>
  <rect x="${stageX}" y="${railY + 1}" width="${stageW}" height="5" fill="${pal.railHex}"/>

  <!-- 88-Key Concert Keyboard -->
  <g>${whiteKeysSvg.join("")}${blackKeysSvg.join("")}</g>

  <!-- Top Header Glass -->
  <rect width="1200" height="175" fill="url(#topFade)"/>

  <!-- Mini Perform Stage Logo Mark -->
  <g transform="translate(48, 34)">
    <rect width="38" height="38" rx="9" fill="#161922" stroke="#303645" stroke-width="1.2"/>
    <rect x="8" y="8" width="5" height="14" rx="2.5" fill="${pal.leftHex}"/>
    <rect x="16.5" y="12" width="5" height="10" rx="2.5" fill="${pal.rightHex}"/>
    <rect x="25" y="6" width="5" height="16" rx="2.5" fill="${pal.accentHex}"/>
    <rect x="6" y="23.5" width="26" height="2" rx="1" fill="#ffffff" opacity="0.9"/>
    <rect x="7" y="27" width="4.5" height="6" rx="1" fill="#e6eaf2"/>
    <rect x="12.5" y="27" width="4.5" height="6" rx="1" fill="#e6eaf2"/>
    <rect x="18" y="27" width="4.5" height="6" rx="1" fill="#e6eaf2"/>
    <rect x="23.5" y="27" width="4.5" height="6" rx="1" fill="#e6eaf2"/>
  </g>

  <text x="100" y="50" fill="${pal.accentHex}" font-family="Inter,system-ui,-apple-system,sans-serif" font-size="14" font-weight="700" letter-spacing="2.2">MUJICA STUDIO  ·  PERFORM STAGE</text>
  <text x="100" y="70" fill="#9ba4b8" font-family="Inter,system-ui,-apple-system,sans-serif" font-size="13" font-weight="500">${escapeXml(metaLine)}</text>
  <text x="48" y="126" fill="#f4f7fc" font-family="Inter,system-ui,-apple-system,sans-serif" font-size="40" font-weight="800" letter-spacing="-0.6">${escapeXml(title)}</text>

  <!-- Footer -->
  <rect x="0" y="576" width="1200" height="54" fill="#06080e" opacity="0.9"/>
  <text x="48" y="609" fill="#9aa4b8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="15" font-weight="600">${escapeXml(urlDisplay)}</text>
  <text x="1152" y="609" text-anchor="end" fill="${pal.accentHex}" font-family="Inter,system-ui,-apple-system,sans-serif" font-size="14" font-weight="700" letter-spacing="1.2">PLAY LIVE IN WEBGL2  ▶</text>
</svg>`;
}

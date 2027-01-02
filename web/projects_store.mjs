// Mujica Studio Local Project Store (IndexedDB `mujica_studio_v1`) + Cloud Sync Reservation Layer.
// Pure ES module with zero WASM/runtime dependencies so `/`, `/gallery`, `/studio/:id`, and `/p/:slug`
// can manage, preview, import/export, and remix projects instantaneously.

export const DB_NAME = "mujica_studio_v1";
export const DB_VERSION = 1;
export const STORE_NAME = "projects";

export const THEME_PALETTES = {
  obsidian: {
    name: "Obsidian Cyan",
    bgTop: "#060913",
    bgBot: "#0d1426",
    accent: "#4cc2ff",
    left: "#6ea8ff",
    right: "#36e3ff",
    glow: "#1e90ff",
  },
  concert: {
    name: "Concert Ivory",
    bgTop: "#0d0a09",
    bgBot: "#1b1411",
    accent: "#f3c98b",
    left: "#d49a6a",
    right: "#f8dc9d",
    glow: "#e6a85c",
  },
  ember: {
    name: "Ember Gold",
    bgTop: "#130808",
    bgBot: "#240f0c",
    accent: "#ff8c42",
    left: "#ff5c5c",
    right: "#ffc44d",
    glow: "#ff6b2b",
  },
  aurora: {
    name: "Aurora Violet",
    bgTop: "#090717",
    bgBot: "#161030",
    accent: "#b58cff",
    left: "#4fe3c1",
    right: "#d08cff",
    glow: "#8a5cff",
  },
};

export const BUILTIN_TEMPLATES = [
  {
    id: "tpl-nocturne",
    demoIdx: 0,
    slug: "chopin-nocturne-op9-no2",
    title: "Nocturne in E-flat, Op. 9 No. 2",
    subtitle: "Chopin · 76 BPM · Concert Piano",
    theme: "obsidian",
    bpm: 76,
    timeSig: "12/8",
    durationSecs: 48,
    trackCount: 2,
    noteCount: 284,
    previewNotes: [
      { p: 39, t: 0.02, d: 0.14, r: 0 }, { p: 51, t: 0.08, d: 0.1, r: 0 }, { p: 55, t: 0.14, d: 0.1, r: 0 },
      { p: 70, t: 0.04, d: 0.12, r: 1 }, { p: 79, t: 0.12, d: 0.22, r: 1 }, { p: 77, t: 0.34, d: 0.1, r: 1 },
      { p: 46, t: 0.36, d: 0.14, r: 0 }, { p: 58, t: 0.44, d: 0.12, r: 0 }, { p: 75, t: 0.46, d: 0.18, r: 1 },
      { p: 72, t: 0.64, d: 0.16, r: 1 }, { p: 44, t: 0.66, d: 0.14, r: 0 }, { p: 56, t: 0.74, d: 0.12, r: 0 },
      { p: 74, t: 0.8, d: 0.15, r: 1 }, { p: 75, t: 0.88, d: 0.11, r: 1 },
    ],
  },
  {
    id: "tpl-moonlight",
    demoIdx: 1,
    slug: "beethoven-moonlight-sonata",
    title: "Moonlight Sonata, Op. 27 No. 2",
    subtitle: "Beethoven · 58 BPM · Ember Stage",
    theme: "ember",
    bpm: 58,
    timeSig: "4/4",
    durationSecs: 54,
    trackCount: 2,
    noteCount: 312,
    previewNotes: [
      { p: 37, t: 0.02, d: 0.24, r: 0 }, { p: 49, t: 0.02, d: 0.24, r: 0 },
      { p: 56, t: 0.04, d: 0.08, r: 0 }, { p: 61, t: 0.1, d: 0.08, r: 1 }, { p: 64, t: 0.16, d: 0.08, r: 1 },
      { p: 56, t: 0.24, d: 0.08, r: 0 }, { p: 61, t: 0.3, d: 0.08, r: 1 }, { p: 64, t: 0.36, d: 0.08, r: 1 },
      { p: 35, t: 0.44, d: 0.24, r: 0 }, { p: 47, t: 0.44, d: 0.24, r: 0 },
      { p: 68, t: 0.5, d: 0.16, r: 1 }, { p: 68, t: 0.68, d: 0.14, r: 1 }, { p: 69, t: 0.84, d: 0.14, r: 1 },
    ],
  },
  {
    id: "tpl-etude",
    demoIdx: 2,
    slug: "chopin-etude-op10-no1",
    title: "Waterfall Etude in C, Op. 10 No. 1",
    subtitle: "Chopin · 148 BPM · Aurora VFX",
    theme: "aurora",
    bpm: 148,
    timeSig: "4/4",
    durationSecs: 42,
    trackCount: 2,
    noteCount: 496,
    previewNotes: [
      { p: 36, t: 0.02, d: 0.22, r: 0 }, { p: 48, t: 0.02, d: 0.22, r: 0 },
      { p: 60, t: 0.04, d: 0.05, r: 1 }, { p: 67, t: 0.09, d: 0.05, r: 1 }, { p: 72, t: 0.14, d: 0.05, r: 1 },
      { p: 76, t: 0.19, d: 0.05, r: 1 }, { p: 84, t: 0.24, d: 0.05, r: 1 }, { p: 79, t: 0.29, d: 0.05, r: 1 },
      { p: 72, t: 0.34, d: 0.05, r: 1 }, { p: 67, t: 0.39, d: 0.05, r: 1 },
      { p: 43, t: 0.46, d: 0.22, r: 0 }, { p: 62, t: 0.48, d: 0.05, r: 1 }, { p: 71, t: 0.54, d: 0.05, r: 1 },
      { p: 79, t: 0.6, d: 0.05, r: 1 }, { p: 86, t: 0.66, d: 0.06, r: 1 }, { p: 83, t: 0.74, d: 0.06, r: 1 },
      { p: 74, t: 0.82, d: 0.06, r: 1 }, { p: 67, t: 0.9, d: 0.06, r: 1 },
    ],
  },
];

export function generateProjectId() {
  const ts = Date.now().toString(36);
  const rand =
    typeof crypto !== "undefined" && crypto.getRandomValues
      ? Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 6)
      : Math.random().toString(36).slice(2, 8);
  return `proj_${ts}_${rand}`;
}

export function slugifyTitle(title) {
  return (
    String(title || "")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "untitled-project"
  );
}

export function escXml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function normalizeTheme(theme) {
  const key = String(theme || "obsidian").toLowerCase();
  return THEME_PALETTES[key] ? key : "obsidian";
}

function themeIndexFromName(theme) {
  switch (normalizeTheme(theme)) {
    case "concert": return 1;
    case "ember": return 2;
    case "aurora": return 3;
    default: return 0;
  }
}

export function themeNameFromIndex(idx) {
  switch (Number(idx)) {
    case 1: return "concert";
    case 2: return "ember";
    case 3: return "aurora";
    default: return "obsidian";
  }
}

/**
 * Create a clean Mujica v2 `.mujica.json` project object compatible with `mujica_midi::decode_project_json`.
 */
export function createBlankProjectObj({ title = "Untitled Project", bpm = 120, theme = "obsidian" } = {}) {
  const cleanTitle = String(title || "Untitled Project").trim() || "Untitled Project";
  const safeBpm = Math.max(20, Math.min(320, Number(bpm) || 120));
  return {
    version: 2,
    title: cleanTitle,
    composer: "",
    ppq: 480,
    bpm: safeBpm,
    ts_num: 4,
    ts_den: 4,
    split: 60,
    visual: [0, 0, themeIndexFromName(theme), 0, 60, 3.0, 1.0, 1.0, 0.95, 1, 60],
    tempos: [[0, safeBpm]],
    tracks: [
      // [id, name, color, ch, muted, solo, vol, bank, prog, hand]
      [0, "Acoustic Grand Piano", 0, 0, 0, 0, 0.85, 0, 0, 0],
    ],
    regions: [
      // [id, track_id, name, start, dur]
      [0, 0, "Piano Region", 0, 480 * 16],
    ],
    notes: [],
    controls: [],
    markers: [],
    plugins: [],
  };
}

/**
 * Normalize either Mujica v2 compact tuple project JSON or legacy object project JSON into stats + previewNotes.
 */
export function computeProjectMeta(projectInput, themeOverride = null) {
  let obj = projectInput;
  if (typeof projectInput === "string") {
    try {
      obj = JSON.parse(projectInput);
    } catch {
      obj = null;
    }
  }
  const visualTheme = Array.isArray(obj?.visual) ? themeNameFromIndex(obj.visual[2]) : null;
  const theme = normalizeTheme(themeOverride || visualTheme || obj?.theme || "obsidian");
  const bpm = Math.max(20, Math.min(320, Number(obj?.bpm) || 120));
  const ppq = Math.max(24, Number(obj?.ppq) || 480);
  const split = Math.max(21, Math.min(108, Number(obj?.split ?? obj?.split_pitch) || 60));
  const tsNum = Number(obj?.ts_num ?? obj?.time_sig_num) || 4;
  const tsDen = Number(obj?.ts_den ?? obj?.time_sig_den) || 4;
  const tracks = Array.isArray(obj?.tracks) ? obj.tracks : [];
  const rawNotes = Array.isArray(obj?.notes) ? obj.notes : [];

  const parsedNotes = [];
  let maxEndTick = ppq * 8;
  for (let i = 0; i < rawNotes.length; i++) {
    const n = rawNotes[i];
    let pitch, start, dur, hand;
    if (Array.isArray(n)) {
      // [id, pitch, start, dur, vel, ch, track, reg, hand, voice]
      pitch = Number(n[1] ?? 60);
      start = Number(n[2] ?? 0);
      dur = Math.max(1, Number(n[3] ?? ppq / 2));
      hand = Number(n[8] ?? 0);
    } else if (n && typeof n === "object") {
      pitch = Number(n.pitch ?? 60);
      start = Number(n.start_tick ?? n.startTick ?? 0);
      dur = Math.max(1, Number(n.duration_ticks ?? n.durationTicks ?? ppq / 2));
      hand = n.hand === "right" || n.hand === 2 ? 2 : n.hand === "left" || n.hand === 1 ? 1 : 0;
    } else {
      continue;
    }
    if (start + dur > maxEndTick) maxEndTick = start + dur;
    parsedNotes.push({ pitch, start, dur, hand });
  }

  const durationSecs = rawNotes.length === 0 ? 0 : Math.max(2, Math.round(((maxEndTick / ppq) * 60) / bpm));

  // Sample up to 96 representative notes from the first 12 beats for the mini-waterfall SVG cover
  const windowTicks = Math.min(maxEndTick, ppq * 12);
  const windowed = parsedNotes.filter((n) => n.start <= windowTicks);
  const src = windowed.length >= 12 ? windowed : parsedNotes;
  const spanTick = Math.max(
    ppq * 4,
    src.reduce((m, n) => Math.max(m, n.start + n.dur), 1)
  );
  const step = Math.max(1, Math.floor(src.length / 96));
  const previewNotes = [];
  for (let i = 0; i < src.length && previewNotes.length < 96; i += step) {
    const n = src[i];
    const p = Math.max(21, Math.min(108, Math.round(n.pitch)));
    const t = Math.max(0, Math.min(0.96, n.start / spanTick));
    const d = Math.max(0.03, Math.min(0.28, n.dur / spanTick));
    const r = n.hand === 2 ? 1 : n.hand === 1 ? 0 : p >= split ? 1 : 0;
    previewNotes.push({ p, t: +t.toFixed(3), d: +d.toFixed(3), r });
  }

  return {
    bpm: Math.round(bpm),
    timeSig: `${tsNum}/${tsDen}`,
    durationSecs,
    trackCount: Math.max(1, tracks.length),
    noteCount: parsedNotes.length,
    theme,
    previewNotes,
  };
}

/**
 * Pure-JS Standard MIDI File (SMF Type 0 / Type 1) decoder -> Mujica v2 project object.
 */
export function parseMidiToProject(arrayBuffer, filename = "Imported MIDI.mid") {
  const bytes = new Uint8Array(arrayBuffer);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 14 || dv.getUint32(0, false) !== 0x4d546864) {
    throw new Error("Invalid MIDI file (missing MThd header)");
  }
  const headerLen = dv.getUint32(4, false);
  const trackCount = dv.getUint16(10, false);
  const division = dv.getUint16(12, false);
  const ppq = division & 0x8000 ? 480 : Math.max(24, division || 480);

  let pos = 8 + headerLen;
  let bpm = 120;
  let tsNum = 4;
  let tsDen = 4;
  const tempos = [];
  const tracks = [];
  const regions = [];
  const notes = [];
  const controls = [];
  let nextNoteId = 0;
  let nextCtrlId = 0;
  let nextTrackId = 0;
  const cleanTitle = String(filename || "Imported MIDI")
    .replace(/^.*[\\/]/, "")
    .replace(/\.(mid|midi)$/i, "")
    .trim() || "Imported MIDI";

  const readVlq = (end) => {
    let val = 0;
    for (let i = 0; i < 4 && pos < end; i++) {
      const b = bytes[pos++];
      val = (val << 7) | (b & 0x7f);
      if ((b & 0x80) === 0) break;
    }
    return val;
  };

  for (let trkIdx = 0; trkIdx < trackCount && pos + 8 <= bytes.byteLength; trkIdx++) {
    const sig = dv.getUint32(pos, false);
    const len = dv.getUint32(pos + 4, false);
    pos += 8;
    const end = Math.min(bytes.byteLength, pos + len);
    if (sig !== 0x4d54726b) {
      pos = end;
      continue;
    }

    let tick = 0;
    let runningStatus = 0;
    let trackName = "";
    let primaryChannel = -1;
    let program = 0;
    const active = new Map();
    const trkNotes = [];
    const trkCtrls = [];
    let maxTick = 0;

    while (pos < end) {
      tick += readVlq(end);
      if (pos >= end) break;
      let status = bytes[pos];
      if (status < 0x80) {
        status = runningStatus;
      } else {
        pos++;
        if (status < 0xf0) runningStatus = status;
      }

      if (status === 0xff) {
        if (pos >= end) break;
        const metaType = bytes[pos++];
        const mLen = readVlq(end);
        const mEnd = Math.min(end, pos + mLen);
        if (metaType === 0x03 && mLen > 0) {
          try {
            trackName = new TextDecoder("utf-8").decode(bytes.subarray(pos, mEnd)).trim();
          } catch {}
        } else if (metaType === 0x51 && mLen === 3 && pos + 3 <= end) {
          const usPerBeat = (bytes[pos] << 16) | (bytes[pos + 1] << 8) | bytes[pos + 2];
          if (usPerBeat > 0) {
            const tbpm = Math.max(20, Math.min(320, +(60_000_000 / usPerBeat).toFixed(2)));
            if (tempos.length === 0) bpm = tbpm;
            tempos.push([tick, tbpm]);
          }
        } else if (metaType === 0x58 && mLen >= 2 && pos + 2 <= end) {
          tsNum = bytes[pos] || 4;
          tsDen = 1 << (bytes[pos + 1] || 2);
        }
        pos = mEnd;
      } else if (status === 0xf0 || status === 0xf7) {
        const sLen = readVlq(end);
        pos = Math.min(end, pos + sLen);
      } else {
        const hi = status & 0xf0;
        const ch = status & 0x0f;
        if (hi === 0xc0 || hi === 0xd0) {
          const d1 = bytes[pos++] || 0;
          if (hi === 0xc0) {
            program = d1;
            if (primaryChannel < 0) primaryChannel = ch;
          }
        } else if (hi >= 0x80 && hi <= 0xe0) {
          const d1 = bytes[pos++] || 0;
          const d2 = bytes[pos++] || 0;
          if (primaryChannel < 0) primaryChannel = ch;
          if (hi === 0x90 && d2 > 0) {
            const key = (ch << 8) | d1;
            if (!active.has(key)) active.set(key, []);
            active.get(key).push({ start: tick, vel: d2, ch, pitch: d1 });
          } else if (hi === 0x80 || (hi === 0x90 && d2 === 0)) {
            const key = (ch << 8) | d1;
            const q = active.get(key);
            if (q && q.length) {
              const on = q.shift();
              const dur = Math.max(Math.round(ppq / 16), tick - on.start);
              trkNotes.push({ pitch: on.pitch, start: on.start, dur, vel: on.vel, ch: on.ch });
              if (on.start + dur > maxTick) maxTick = on.start + dur;
            }
          } else if (hi === 0xb0 && (d1 === 64 || d1 === 7 || d1 === 10 || d1 === 11)) {
            trkCtrls.push({ tick, cc: d1, val: d2, ch });
          }
        } else {
          break;
        }
      }
    }

    // Flush unclosed notes
    for (const q of active.values()) {
      for (const on of q) {
        const dur = Math.max(ppq / 2, tick - on.start);
        trkNotes.push({ pitch: on.pitch, start: on.start, dur, vel: on.vel, ch: on.ch });
        if (on.start + dur > maxTick) maxTick = on.start + dur;
      }
    }

    pos = end;
    if (trkNotes.length === 0) continue;

    const tid = nextTrackId++;
    const ch = primaryChannel >= 0 ? primaryChannel : Math.min(15, tid);
    const tName = trackName || (ch === 9 ? "Drums" : tid === 0 ? "Acoustic Grand Piano" : `Track ${tid + 1}`);
    tracks.push([tid, tName, tid % 8, ch, 0, 0, 0.85, 0, program, 0]);
    regions.push([tid, tid, tName, 0, Math.max(ppq * 4, maxTick)]);
    for (const n of trkNotes) {
      const hand = n.pitch >= 60 ? 2 : 1;
      notes.push([nextNoteId++, n.pitch, n.start, n.dur, n.vel, n.ch, tid, tid, hand, 0]);
    }
    for (const c of trkCtrls) {
      controls.push([nextCtrlId++, c.tick, c.cc, c.val, c.ch, tid, tid]);
    }
  }

  if (tracks.length === 0) {
    return createBlankProjectObj({ title: cleanTitle, bpm });
  }
  if (tempos.length === 0) tempos.push([0, bpm]);

  return {
    version: 2,
    title: cleanTitle,
    composer: "",
    ppq,
    bpm,
    ts_num: tsNum,
    ts_den: tsDen,
    split: 60,
    visual: [0, 0, 0, 0, 60, 3.0, 1.0, 1.0, 0.95, 1, 60],
    tempos,
    tracks,
    regions,
    notes,
    controls,
    markers: [],
    plugins: [],
  };
}

/**
 * Pure-JS Standard MIDI File (SMF Type 1) encoder for instant `.mid` export from the `/` Hub.
 */
export function encodeProjectToMidiBytes(projectInput) {
  const obj = typeof projectInput === "string" ? JSON.parse(projectInput) : projectInput;
  const ppq = Math.max(24, Math.min(32767, Math.round(Number(obj?.ppq) || 480)));
  const bpm = Math.max(20, Math.min(320, Number(obj?.bpm) || 120));
  const rawTracks = Array.isArray(obj?.tracks) && obj.tracks.length ? obj.tracks : [[0, "Piano", 0, 0, 0, 0, 0.85, 0, 0, 0]];
  const rawNotes = Array.isArray(obj?.notes) ? obj.notes : [];

  const writeVlq = (out, value) => {
    let v = Math.max(0, Math.round(value));
    const buf = [v & 0x7f];
    while ((v >>= 7) > 0) buf.push((v & 0x7f) | 0x80);
    for (let i = buf.length - 1; i >= 0; i--) out.push(buf[i]);
  };

  const makeTrackChunk = (events) => {
    events.sort((a, b) => a.tick - b.tick || a.order - b.order);
    const body = [];
    let lastTick = 0;
    for (const ev of events) {
      writeVlq(body, Math.max(0, ev.tick - lastTick));
      lastTick = ev.tick;
      for (const b of ev.bytes) body.push(b);
    }
    writeVlq(body, 0);
    body.push(0xff, 0x2f, 0x00);
    const chunk = new Uint8Array(8 + body.length);
    chunk.set([0x4d, 0x54, 0x72, 0x6b], 0);
    new DataView(chunk.buffer).setUint32(4, body.length, false);
    chunk.set(body, 8);
    return chunk;
  };

  const usPerBeat = Math.round(60_000_000 / bpm);
  const metaChunk = makeTrackChunk([
    { tick: 0, order: 0, bytes: [0xff, 0x51, 0x03, (usPerBeat >> 16) & 0xff, (usPerBeat >> 8) & 0xff, usPerBeat & 0xff] },
  ]);

  const chunks = [metaChunk];
  for (let ti = 0; ti < rawTracks.length; ti++) {
    const tr = rawTracks[ti];
    const tid = Array.isArray(tr) ? Number(tr[0] ?? ti) : Number(tr?.id ?? ti);
    const ch = (Array.isArray(tr) ? Number(tr[3] ?? ti) : Number(tr?.channel ?? ti)) & 0x0f;
    const prog = (Array.isArray(tr) ? Number(tr[8] ?? 0) : Number(tr?.program ?? 0)) & 0x7f;
    const evs = [{ tick: 0, order: 0, bytes: [0xc0 | ch, prog] }];
    for (const n of rawNotes) {
      const nTrack = Array.isArray(n) ? Number(n[6] ?? 0) : Number(n?.track ?? 0);
      if (nTrack !== tid && rawTracks.length > 1) continue;
      const pitch = (Array.isArray(n) ? Number(n[1] ?? 60) : Number(n?.pitch ?? 60)) & 0x7f;
      const start = Math.max(0, Math.round(Array.isArray(n) ? Number(n[2] ?? 0) : Number(n?.start_tick ?? 0)));
      const dur = Math.max(1, Math.round(Array.isArray(n) ? Number(n[3] ?? 120) : Number(n?.duration_ticks ?? 120)));
      const vel = Math.max(1, Math.min(127, Math.round(Array.isArray(n) ? Number(n[4] ?? 96) : Number(n?.velocity ?? 96))));
      const nch = (Array.isArray(n) ? Number(n[5] ?? ch) : Number(n?.channel ?? ch)) & 0x0f;
      evs.push({ tick: start, order: 2, bytes: [0x90 | nch, pitch, vel] });
      evs.push({ tick: start + dur, order: 1, bytes: [0x80 | nch, pitch, 0] });
    }
    chunks.push(makeTrackChunk(evs));
  }

  const header = new Uint8Array(14);
  header.set([0x4d, 0x54, 0x68, 0x64], 0);
  const hdv = new DataView(header.buffer);
  hdv.setUint32(4, 6, false);
  hdv.setUint16(8, 1, false);
  hdv.setUint16(10, chunks.length, false);
  hdv.setUint16(12, ppq, false);

  const totalLen = header.byteLength + chunks.reduce((s, c) => s + c.byteLength, 0);
  const out = new Uint8Array(totalLen);
  out.set(header, 0);
  let off = header.byteLength;
  for (const c of chunks) {
    out.set(c, off);
    off += c.byteLength;
  }
  return out;
}

/**
 * Render an 88-key mini concert waterfall SVG thumbnail for project cards (zero external assets).
 */
export function renderMiniWaterfallSvg(meta = {}, { width = 480, height = 220 } = {}) {
  const pal = THEME_PALETTES[normalizeTheme(meta.theme)];
  const notes = Array.isArray(meta.previewNotes) ? meta.previewNotes : [];
  const keyY = Math.round(height * 0.78);
  const keyH = height - keyY;
  const uid = `mw_${Math.random().toString(36).slice(2, 8)}`;

  const isBlack = (midi) => [1, 3, 6, 8, 10].includes(midi % 12);
  const whiteKeys = [];
  const blackKeys = [];
  let wIdx = 0;
  const whiteW = width / 52;
  const pitchX = new Map();

  for (let m = 21; m <= 108; m++) {
    if (!isBlack(m)) {
      const x = wIdx * whiteW;
      pitchX.set(m, { x: x + 0.5, w: Math.max(2, whiteW - 1), black: false });
      whiteKeys.push(
        `<rect x="${x.toFixed(1)}" y="${keyY}" width="${(whiteW - 0.8).toFixed(1)}" height="${keyH}" rx="1.2" fill="#e6ecf5"/>`
      );
      wIdx++;
    } else {
      const x = wIdx * whiteW - whiteW * 0.34;
      const bw = whiteW * 0.66;
      pitchX.set(m, { x, w: Math.max(2, bw), black: true });
      blackKeys.push(
        `<rect x="${x.toFixed(1)}" y="${keyY}" width="${bw.toFixed(1)}" height="${Math.round(keyH * 0.62)}" rx="1.2" fill="#111622"/>`
      );
    }
  }

  const activePitches = new Set();
  const bars = [];
  const fallH = keyY - 10;

  if (notes.length > 0) {
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      const geo = pitchX.get(n.p);
      if (!geo) continue;
      const bh = Math.max(6, Math.min(fallH * 0.45, n.d * fallH * 1.45));
      const y = Math.max(6, keyY - 4 - n.t * (fallH - 8) - bh);
      const col = n.r ? pal.right : pal.left;
      if (n.t < 0.25) activePitches.add(n.p);
      bars.push(
        `<rect x="${geo.x.toFixed(1)}" y="${y.toFixed(1)}" width="${geo.w.toFixed(1)}" height="${bh.toFixed(1)}" rx="2.2" fill="${col}" fill-opacity="0.92"/>`
      );
    }
  } else {
    // Clean empty-project visual cue: subtle centered horizon & soft guide lines
    bars.push(
      `<text x="${width / 2}" y="${Math.round(keyY * 0.52)}" text-anchor="middle" fill="#6f7c95" font-family="system-ui,-apple-system,sans-serif" font-size="13" font-weight="600" letter-spacing="0.06em">EMPTY CANVAS · READY TO COMPOSE</text>`
    );
  }

  const keyGlows = [];
  for (const p of activePitches) {
    const geo = pitchX.get(p);
    if (!geo) continue;
    keyGlows.push(
      `<rect x="${geo.x.toFixed(1)}" y="${keyY}" width="${geo.w.toFixed(1)}" height="${geo.black ? Math.round(keyH * 0.62) : keyH}" rx="1.2" fill="${pal.accent}" fill-opacity="0.65"/>`
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-hidden="true">
  <defs>
    <linearGradient id="${uid}_bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${pal.bgTop}"/>
      <stop offset="100%" stop-color="${pal.bgBot}"/>
    </linearGradient>
    <radialGradient id="${uid}_hl" cx="50%" cy="80%" r="55%">
      <stop offset="0%" stop-color="${pal.glow}" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="${pal.glow}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#${uid}_bg)"/>
  <rect width="${width}" height="${keyY}" fill="url(#${uid}_hl)"/>
  <g>${bars.join("")}</g>
  <rect x="0" y="${keyY - 2}" width="${width}" height="2.5" fill="${pal.accent}" fill-opacity="0.72"/>
  <g>${whiteKeys.join("")}</g>
  <g>${blackKeys.join("")}</g>
  <g>${keyGlows.join("")}</g>
</svg>`;
}

/**
 * Abstract StorageAdapter contract (Phase 3 Cloud Sync plugs a Remote/Hybrid adapter here).
 */
export class StorageAdapter {
  async list() {
    throw new Error("StorageAdapter.list() not implemented");
  }
  async get(_id) {
    throw new Error("StorageAdapter.get() not implemented");
  }
  async put(_record) {
    throw new Error("StorageAdapter.put() not implemented");
  }
  async delete(_id) {
    throw new Error("StorageAdapter.delete() not implemented");
  }
  async clear() {
    throw new Error("StorageAdapter.clear() not implemented");
  }
}

export class MemoryStorageAdapter extends StorageAdapter {
  constructor() {
    super();
    this.map = new Map();
  }
  async list() {
    return Array.from(this.map.values()).sort((a, b) =>
      String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""))
    );
  }
  async get(id) {
    const rec = this.map.get(id);
    return rec ? structuredClone(rec) : null;
  }
  async put(record) {
    const copy = structuredClone(record);
    this.map.set(copy.id, copy);
    return structuredClone(copy);
  }
  async delete(id) {
    this.map.delete(id);
  }
  async clear() {
    this.map.clear();
  }
}

export class IndexedDbStorageAdapter extends StorageAdapter {
  constructor(dbName = DB_NAME, version = DB_VERSION) {
    super();
    this.dbName = dbName;
    this.version = version;
    this._dbPromise = null;
  }

  _open() {
    if (this._dbPromise) return this._dbPromise;
    this._dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = indexedDB.open(this.dbName, this.version);
      req.onupgradeneeded = () => {
        const db = req.result;
        let store;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        } else {
          store = req.transaction.objectStore(STORE_NAME);
        }
        if (!store.indexNames.contains("updatedAt")) {
          store.createIndex("updatedAt", "updatedAt", { unique: false });
        }
        if (!store.indexNames.contains("dirty")) {
          store.createIndex("dirty", "dirty", { unique: false });
        }
        if (!store.indexNames.contains("syncId")) {
          store.createIndex("syncId", "syncId", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("Failed to open IndexedDB"));
    });
    return this._dbPromise;
  }

  async _tx(mode, fn) {
    const db = await this._open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const store = tx.objectStore(STORE_NAME);
      let result;
      try {
        result = fn(store);
      } catch (err) {
        reject(err);
        return;
      }
      tx.oncomplete = () => resolve(result?._resolved ?? result);
      tx.onerror = () => reject(tx.error || new Error("IndexedDB transaction error"));
      tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
    });
  }

  async list() {
    const db = await this._open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? req.result : [];
        rows.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async get(id) {
    const db = await this._open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async put(record) {
    const db = await this._open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve(record);
      tx.onerror = () => reject(tx.error);
    });
  }

  async delete(id) {
    const db = await this._open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async clear() {
    const db = await this._open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}

function makeProjectRecord({
  id = generateProjectId(),
  title = "Untitled Project",
  source = "blank",
  sourceSlug = null,
  publishedSlug = null,
  projectJson = null,
  demoIdx = null,
  theme = "obsidian",
  meta = null,
  syncId = null,
  syncRevision = 0,
  dirty = true,
  lastSyncedAt = null,
  createdAt = null,
  updatedAt = null,
} = {}) {
  const now = new Date().toISOString();
  const computedMeta = meta || (projectJson ? computeProjectMeta(projectJson, theme) : {
    bpm: 120,
    timeSig: "4/4",
    durationSecs: 0,
    trackCount: 1,
    noteCount: 0,
    theme: normalizeTheme(theme),
    previewNotes: [],
  });
  return {
    id,
    title: String(title || "Untitled Project").trim().slice(0, 96) || "Untitled Project",
    createdAt: createdAt || now,
    updatedAt: updatedAt || now,
    source,
    sourceSlug: sourceSlug || null,
    publishedSlug: publishedSlug || null,
    demoIdx: typeof demoIdx === "number" ? demoIdx : null,
    meta: computedMeta,
    projectJson: projectJson || null,
    // Reserved for Phase 3 Cloud Sync
    syncId: syncId || null,
    syncRevision: Number(syncRevision) || 0,
    dirty: Boolean(dirty),
    lastSyncedAt: lastSyncedAt || null,
  };
}

export class ProjectStore {
  constructor(adapter = null) {
    this.adapter =
      adapter ||
      (typeof indexedDB !== "undefined" ? new IndexedDbStorageAdapter() : new MemoryStorageAdapter());
  }

  async listProjects() {
    try {
      return await this.adapter.list();
    } catch (err) {
      console.warn("ProjectStore list failed, falling back to memory:", err);
      this.adapter = new MemoryStorageAdapter();
      return [];
    }
  }

  async getProject(id) {
    if (!id) return null;
    return this.adapter.get(id);
  }

  async createBlankProject({ title = "Untitled Project", bpm = 120, theme = "obsidian" } = {}) {
    const proj = createBlankProjectObj({ title, bpm, theme });
    const projectJson = JSON.stringify(proj);
    const rec = makeProjectRecord({
      title: proj.title,
      source: "blank",
      theme,
      projectJson,
      meta: computeProjectMeta(proj, theme),
    });
    return this.adapter.put(rec);
  }

  async createFromTemplate(template) {
    const tpl = typeof template === "string"
      ? BUILTIN_TEMPLATES.find((t) => t.id === template || t.slug === template)
      : template;
    if (!tpl) return this.createBlankProject();
    const rec = makeProjectRecord({
      title: tpl.title,
      source: "template",
      sourceSlug: tpl.slug,
      demoIdx: typeof tpl.demoIdx === "number" ? tpl.demoIdx : 0,
      theme: tpl.theme || "obsidian",
      projectJson: null,
      meta: {
        bpm: tpl.bpm || 120,
        timeSig: tpl.timeSig || "4/4",
        durationSecs: tpl.durationSecs || 45,
        trackCount: tpl.trackCount || 2,
        noteCount: tpl.noteCount || 0,
        theme: normalizeTheme(tpl.theme),
        previewNotes: Array.isArray(tpl.previewNotes) ? tpl.previewNotes : [],
      },
    });
    return this.adapter.put(rec);
  }

  async saveSnapshot(id, { title, theme, projectJson, publishedSlug, source, sourceSlug, demoIdx } = {}) {
    const existing = id ? await this.adapter.get(id) : null;
    const now = new Date().toISOString();
    const nextJson = projectJson !== undefined ? projectJson : existing?.projectJson || null;
    let parsedTitle = title;
    if (!parsedTitle && nextJson) {
      try {
        parsedTitle = JSON.parse(nextJson)?.title;
      } catch {}
    }
    const finalTheme = normalizeTheme(theme || existing?.meta?.theme || "obsidian");
    const nextMeta = nextJson ? computeProjectMeta(nextJson, finalTheme) : existing?.meta || null;

    const rec = makeProjectRecord({
      id: existing?.id || id || generateProjectId(),
      title: parsedTitle || existing?.title || "Untitled Project",
      source: source || existing?.source || "studio",
      sourceSlug: sourceSlug !== undefined ? sourceSlug : existing?.sourceSlug || null,
      publishedSlug: publishedSlug !== undefined ? publishedSlug : existing?.publishedSlug || null,
      demoIdx: demoIdx !== undefined ? demoIdx : nextJson ? null : existing?.demoIdx ?? null,
      theme: finalTheme,
      projectJson: nextJson,
      meta: nextMeta,
      syncId: existing?.syncId || null,
      syncRevision: existing ? (existing.syncRevision || 0) + 1 : 0,
      dirty: true,
      lastSyncedAt: existing?.lastSyncedAt || null,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    });
    return this.adapter.put(rec);
  }

  async renameProject(id, newTitle) {
    const rec = await this.adapter.get(id);
    if (!rec) return null;
    const clean = String(newTitle || "").trim().slice(0, 96);
    if (!clean) return rec;
    let nextJson = rec.projectJson;
    if (nextJson) {
      try {
        const obj = JSON.parse(nextJson);
        obj.title = clean;
        nextJson = JSON.stringify(obj);
      } catch {}
    }
    return this.saveSnapshot(id, { title: clean, projectJson: nextJson, theme: rec.meta?.theme });
  }

  async duplicateProject(id) {
    const rec = await this.adapter.get(id);
    if (!rec) return null;
    const copyTitle = `${rec.title} (Copy)`.slice(0, 96);
    let nextJson = rec.projectJson;
    if (nextJson) {
      try {
        const obj = JSON.parse(nextJson);
        obj.title = copyTitle;
        nextJson = JSON.stringify(obj);
      } catch {}
    }
    const dup = makeProjectRecord({
      title: copyTitle,
      source: rec.source,
      sourceSlug: rec.sourceSlug,
      publishedSlug: null,
      demoIdx: rec.demoIdx,
      theme: rec.meta?.theme || "obsidian",
      projectJson: nextJson,
      meta: rec.meta ? structuredClone(rec.meta) : null,
      syncId: null,
      syncRevision: 0,
      dirty: true,
      lastSyncedAt: null,
    });
    return this.adapter.put(dup);
  }

  async deleteProject(id) {
    if (!id) return;
    await this.adapter.delete(id);
  }

  async importFile(file) {
    const name = String(file?.name || "Imported");
    if (/\.(mid|midi)$/i.test(name)) {
      const buf = await file.arrayBuffer();
      const proj = parseMidiToProject(buf, name);
      const projectJson = JSON.stringify(proj);
      const rec = makeProjectRecord({
        title: proj.title,
        source: "midi",
        theme: "obsidian",
        projectJson,
        meta: computeProjectMeta(proj, "obsidian"),
      });
      return this.adapter.put(rec);
    }
    if (/\.(mujica|json)$/i.test(name)) {
      const text = await file.text();
      let obj;
      try {
        obj = JSON.parse(text);
      } catch {
        throw new Error(`Invalid JSON in ${name}`);
      }
      if (!obj || !Array.isArray(obj.tracks) || !Array.isArray(obj.notes)) {
        throw new Error(`Not a valid Mujica project file: ${name}`);
      }
      const title = String(obj.title || name.replace(/\.(mujica(\.json)?|json)$/i, "")).trim() || "Imported Project";
      obj.title = title;
      const projectJson = JSON.stringify(obj);
      const meta = computeProjectMeta(obj);
      const rec = makeProjectRecord({
        title,
        source: "json",
        theme: meta.theme,
        projectJson,
        meta,
      });
      return this.adapter.put(rec);
    }
    throw new Error(`Unsupported file "${name}". Please choose a .mid or .mujica.json file.`);
  }

  async cloneFromGalleryPiece(pieceOrSlug, apiOrigin = "") {
    let piece = typeof pieceOrSlug === "string" ? { slug: pieceOrSlug } : { ...pieceOrSlug };
    const origin = (apiOrigin || (typeof location !== "undefined" ? location.origin : "https://mujica.studio")).replace(/\/$/, "");
    if (!piece.projectJson && typeof piece.demoIdx !== "number" && piece.slug) {
      const resp = await fetch(`${origin}/api/pieces/${encodeURIComponent(piece.slug)}`);
      if (!resp.ok) throw new Error(`Failed to fetch piece "${piece.slug}" (HTTP ${resp.status})`);
      const data = await resp.json();
      if (data?.piece) piece = data.piece;
    }

    const baseTitle = String(piece.title || piece.slug || "Remixed Piece").trim();
    const title = baseTitle.endsWith("(Remix)") ? baseTitle : `${baseTitle} (Remix)`;
    let projectJson = piece.projectJson || null;
    if (projectJson) {
      try {
        const obj = JSON.parse(projectJson);
        obj.title = title;
        projectJson = JSON.stringify(obj);
      } catch {}
    }

    const theme = normalizeTheme(piece.theme || piece.meta?.theme || "obsidian");
    const stats = piece.stats || {};
    const meta = projectJson
      ? computeProjectMeta(projectJson, theme)
      : {
          bpm: Math.round(stats.bpm || 120),
          timeSig: stats.timeSig || "4/4",
          durationSecs: stats.durationSecs || 45,
          trackCount: stats.trackCount || 2,
          noteCount: stats.noteCount || 0,
          theme,
          previewNotes: Array.isArray(stats.previewNotes) ? stats.previewNotes : [],
        };

    const rec = makeProjectRecord({
      title,
      source: "remix",
      sourceSlug: piece.slug || null,
      demoIdx: typeof piece.demoIdx === "number" ? piece.demoIdx : null,
      theme,
      projectJson,
      meta,
    });
    return this.adapter.put(rec);
  }
}

export function createProjectStore(adapter = null) {
  return new ProjectStore(adapter);
}

export function triggerFileDownload(filename, content, mimeType) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadProjectJson(record) {
  if (!record?.projectJson) {
    throw new Error("Open this template in Studio once before exporting .mujica.json");
  }
  const fname = `${slugifyTitle(record.title)}.mujica.json`;
  triggerFileDownload(fname, record.projectJson, "application/json;charset=utf-8");
}

export function downloadProjectMidi(record) {
  if (!record?.projectJson) {
    throw new Error("Open this template in Studio once before exporting .mid");
  }
  const bytes = encodeProjectToMidiBytes(record.projectJson);
  const fname = `${slugifyTitle(record.title)}.mid`;
  triggerFileDownload(fname, bytes, "audio/midi");
}

export function formatDurationShort(secs) {
  const s = Math.max(0, Math.round(Number(secs) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? "0" : ""}${rem}`;
}

export function formatRelativeTime(iso) {
  if (!iso) return "";
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "刚刚";
  const sec = Math.floor(ms / 1000);
  if (sec < 45) return "刚刚";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} 分钟前`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} 小时前`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day} 天前`;
  return new Date(iso).toLocaleDateString();
}

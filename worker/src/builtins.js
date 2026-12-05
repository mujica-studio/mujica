// Curated built-in showcase pieces served natively at /p/<slug>, /gallery, and /sitemap.xml
// so the Perform Stage platform and search engine index are rich from day one.

function synthPreviewNotes(seed, count = 72) {
  const notes = [];
  let s = seed >>> 0;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const scales = [
    [0, 2, 3, 5, 7, 8, 11], // C# harmonic minor
    [0, 2, 3, 5, 7, 9, 10], // D dorian / moonlight
    [0, 2, 4, 7, 9, 11, 12], // Pentatonic / etude brilliance
  ];
  const scale = scales[seed % scales.length];
  for (let i = 0; i < count; i++) {
    const isRight = i % 3 !== 0;
    const baseOct = isRight ? 60 + Math.floor(next() * 2) * 12 : 36 + Math.floor(next() * 2) * 12;
    const degree = scale[Math.floor(next() * scale.length)];
    const pitch = Math.max(24, Math.min(104, baseOct + degree));
    const t = Math.min(0.96, (i / count) * 0.92 + next() * 0.06);
    const d = 0.035 + next() * (isRight ? 0.095 : 0.14);
    notes.push({ p: pitch, t: +t.toFixed(3), d: +d.toFixed(3), r: isRight ? 1 : 0 });
  }
  return notes;
}

export const BUILTIN_PIECES = [
  {
    slug: "nocturne-in-c-sharp",
    demoIdx: 0,
    title: "Nocturne in C# Minor (Concert Stage)",
    author: "Mujica Studio",
    description:
      "Expressive solo concert piano nocturne rendered live on Mujica Studio's 4-Pass GPU Cinema Perform Stage with 88-key Steinway illumination, neon waterfall notes, and A320U SoundFont2 synthesis.",
    tags: ["piano", "nocturne", "classical", "perform-stage", "midi"],
    theme: "obsidian",
    visibility: "public",
    createdAt: "2026-12-05T15:00:00.000Z",
    updatedAt: "2026-12-05T15:00:00.000Z",
    stats: {
      bpm: 76,
      timeSig: "4/4",
      durationSecs: 44,
      noteCount: 168,
      trackCount: 2,
      instruments: ["Acoustic Grand Piano", "Warm Pad Strings"],
      pitchMin: 37,
      pitchMax: 89,
      previewNotes: synthPreviewNotes(101, 78),
    },
  },
  {
    slug: "moonlight-sonata",
    demoIdx: 1,
    title: "Moonlight Arpeggio Study",
    author: "Mujica Studio",
    description:
      "Atmospheric triplet arpeggios and resonant bass octaves visualized in Concert Hall Indigo with volumetric spotlights, sustain aurora wash, and real-time Web Audio / WebMIDI playback.",
    tags: ["piano", "moonlight", "arpeggio", "concert", "midi"],
    theme: "concert",
    visibility: "public",
    createdAt: "2026-12-05T15:00:00.000Z",
    updatedAt: "2026-12-05T15:00:00.000Z",
    stats: {
      bpm: 64,
      timeSig: "4/4",
      durationSecs: 52,
      noteCount: 214,
      trackCount: 2,
      instruments: ["Acoustic Grand Piano", "String Ensemble"],
      pitchMin: 32,
      pitchMax: 84,
      previewNotes: synthPreviewNotes(202, 84),
    },
  },
  {
    slug: "waterfall-etude",
    demoIdx: 2,
    title: "Waterfall Virtuoso Etude",
    author: "Mujica Studio",
    description:
      "High-velocity cascading piano runs showcasing Aurora cinema bloom, shockwave impact rings, upward firework sparks, and 60fps WebGL2 waterfall synthesis directly in the browser.",
    tags: ["piano", "etude", "virtuoso", "aurora", "webgl2"],
    theme: "aurora",
    visibility: "public",
    createdAt: "2026-12-05T15:00:00.000Z",
    updatedAt: "2026-12-05T15:00:00.000Z",
    stats: {
      bpm: 132,
      timeSig: "4/4",
      durationSecs: 38,
      noteCount: 312,
      trackCount: 2,
      instruments: ["Bright Acoustic Piano", "Electric Piano"],
      pitchMin: 36,
      pitchMax: 96,
      previewNotes: synthPreviewNotes(303, 96),
    },
  },
];

export function getBuiltinBySlug(slug) {
  return BUILTIN_PIECES.find((p) => p.slug === slug) || null;
}

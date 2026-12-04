// Standalone 16-Channel GM + SoundFont2 (.sf2) Web Audio Synthesizer & WebMIDI Bridge for Mujica Studio.
// Consumes the structured `__MUJICA_AUDIO__:` / `__MUJICA_SETTINGS_SAVE__:` / `__MUJICA_MIDI_CTL__:`
// wire protocols emitted by `mujica_synth`.

export const AUDIO_WIRE_PREFIX = "__MUJICA_AUDIO__:";
export const SETTINGS_SAVE_PREFIX = "__MUJICA_SETTINGS_SAVE__:";
export const MIDI_CTL_PREFIX = "__MUJICA_MIDI_CTL__:";
export const SETTINGS_STORAGE_KEY = "mujica.studio.settings.v2";

export function midiToHz(pitch) {
  return 440 * Math.pow(2, (pitch - 69) / 12);
}

export function parseAudioWire(line) {
  if (typeof line !== "string" || !line.startsWith(AUDIO_WIRE_PREFIX)) return null;
  const parts = line.slice(AUDIO_WIRE_PREFIX.length).split(":");
  const kind = (parts[0] || "").toUpperCase();
  if (kind === "ON") {
    // Support both v0.2 (ON:ch:pitch:vel) and v0.1 (ON:pitch:vel)
    if (parts.length >= 4) {
      return {
        type: "ON",
        channel: parseInt(parts[1], 10) || 0,
        pitch: parseInt(parts[2], 10) || 60,
        velocity: parseInt(parts[3], 10) || 96,
      };
    }
    return {
      type: "ON",
      channel: 0,
      pitch: parseInt(parts[1], 10) || 60,
      velocity: parseInt(parts[2], 10) || 96,
    };
  }
  if (kind === "OFF") {
    if (parts.length >= 3) {
      return {
        type: "OFF",
        channel: parseInt(parts[1], 10) || 0,
        pitch: parseInt(parts[2], 10) || 60,
      };
    }
    return { type: "OFF", channel: 0, pitch: parseInt(parts[1], 10) || 60 };
  }
  if (kind === "CC") {
    return {
      type: "CC",
      channel: parseInt(parts[1], 10) || 0,
      controller: parseInt(parts[2], 10) || 64,
      value: parseInt(parts[3], 10) || 0,
    };
  }
  if (kind === "SUSTAIN") {
    return {
      type: "CC",
      channel: 0,
      controller: 64,
      value: parts[1] === "1" || parts[1] === "true" ? 127 : 0,
    };
  }
  if (kind === "PROG") {
    return {
      type: "PROG",
      channel: parseInt(parts[1], 10) || 0,
      bank: parseInt(parts[2], 10) || 0,
      program: parseInt(parts[3], 10) || 0,
    };
  }
  if (kind === "VOL") {
    return {
      type: "VOL",
      channel: parseInt(parts[1], 10) || 0,
      pct: parseInt(parts[2], 10) ?? 100,
    };
  }
  if (kind === "MASTER") {
    return { type: "MASTER", pct: parseInt(parts[1], 10) ?? 85 };
  }
  if (kind === "CLICK") {
    return { type: "CLICK", accent: parts[1] === "1" || parts[1] === "true" };
  }
  if (kind === "PANIC" || kind === "ALLOFF") {
    return { type: "PANIC" };
  }
  return null;
}

// --- Zero-dependency SoundFont2 (.sf2) RIFF Parser ---

function readFourCC(dv, off) {
  return String.fromCharCode(
    dv.getUint8(off),
    dv.getUint8(off + 1),
    dv.getUint8(off + 2),
    dv.getUint8(off + 3),
  );
}

function readCString(bytes, start, len) {
  let out = "";
  for (let i = 0; i < len && start + i < bytes.length; i++) {
    const b = bytes[start + i];
    if (b === 0) break;
    if (b >= 32 && b < 127) out += String.fromCharCode(b);
  }
  return out.trim();
}

export function parseSoundFont2(arrayBuffer, fileName = "Custom.sf2") {
  const bytes = new Uint8Array(arrayBuffer);
  const dv = new DataView(arrayBuffer);
  if (bytes.length < 32 || readFourCC(dv, 0) !== "RIFF" || readFourCC(dv, 8) !== "sfbk") {
    throw new Error("Not a valid SoundFont2 (RIFF/sfbk) file");
  }

  let smplOffset = 0;
  let smplLen = 0;
  const subchunks = {};

  let pos = 12;
  while (pos + 8 <= bytes.length) {
    const id = readFourCC(dv, pos);
    const size = dv.getUint32(pos + 4, true);
    const body = pos + 8;
    if (id === "LIST" && body + 4 <= bytes.length) {
      const listType = readFourCC(dv, body);
      let sp = body + 4;
      const listEnd = Math.min(bytes.length, body + size);
      while (sp + 8 <= listEnd) {
        const sid = readFourCC(dv, sp);
        const ssize = dv.getUint32(sp + 4, true);
        const sbody = sp + 8;
        if (listType === "sdta" && sid === "smpl") {
          smplOffset = sbody;
          smplLen = Math.min(ssize, bytes.length - sbody);
        } else if (listType === "pdta") {
          subchunks[sid] = { offset: sbody, size: Math.min(ssize, bytes.length - sbody) };
        }
        sp = sbody + ssize + (ssize & 1);
      }
    }
    pos = body + size + (size & 1);
  }

  if (!smplLen || !subchunks.phdr || !subchunks.shdr || !subchunks.inst) {
    throw new Error("SoundFont2 missing required sdta/pdta chunks");
  }

  // Decode 16-bit PCM sample pool into Float32Array
  const sampleCount = Math.floor(smplLen / 2);
  const pcm = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    pcm[i] = dv.getInt16(smplOffset + i * 2, true) / 32768;
  }

  // Sample headers (shdr: 46 bytes each)
  const shdrs = [];
  for (let o = subchunks.shdr.offset; o + 46 <= subchunks.shdr.offset + subchunks.shdr.size; o += 46) {
    shdrs.push({
      name: readCString(bytes, o, 20),
      start: dv.getUint32(o + 20, true),
      end: dv.getUint32(o + 24, true),
      loopStart: dv.getUint32(o + 28, true),
      loopEnd: dv.getUint32(o + 32, true),
      sampleRate: dv.getUint32(o + 36, true) || 44100,
      originalPitch: dv.getUint8(o + 40),
      pitchCorrection: dv.getInt8(o + 41),
      sampleType: dv.getUint16(o + 44, true),
    });
  }

  const readBags = (chunk) => {
    const out = [];
    if (!chunk) return out;
    for (let o = chunk.offset; o + 4 <= chunk.offset + chunk.size; o += 4) {
      out.push({ genIdx: dv.getUint16(o, true), modIdx: dv.getUint16(o + 2, true) });
    }
    return out;
  };
  const readGens = (chunk) => {
    const out = [];
    if (!chunk) return out;
    for (let o = chunk.offset; o + 4 <= chunk.offset + chunk.size; o += 4) {
      out.push({
        op: dv.getUint16(o, true),
        i16: dv.getInt16(o + 2, true),
        lo: dv.getUint8(o + 2),
        hi: dv.getUint8(o + 3),
      });
    }
    return out;
  };

  const pbags = readBags(subchunks.pbag);
  const pgens = readGens(subchunks.pgen);
  const ibags = readBags(subchunks.ibag);
  const igens = readGens(subchunks.igen);

  // Instrument headers (inst: 22 bytes each)
  const insts = [];
  for (let o = subchunks.inst.offset; o + 22 <= subchunks.inst.offset + subchunks.inst.size; o += 22) {
    insts.push({
      name: readCString(bytes, o, 20),
      bagIdx: dv.getUint16(o + 20, true),
    });
  }

  // Extract zones per instrument (preserving SoundFont2 global zone inheritance & full AHDSR)
  const instZones = [];
  const parseGenBag = (gens, g0, g1) => {
    const z = {};
    for (let gi = g0; gi < g1 && gi < gens.length; gi++) {
      const g = gens[gi];
      if (g.op === 8) z.initialFilterFc = g.i16;
      else if (g.op === 17) z.pan = g.i16;
      else if (g.op === 34) z.attackVolEnv = g.i16;
      else if (g.op === 35) z.holdVolEnv = g.i16;
      else if (g.op === 36) z.decayVolEnv = g.i16;
      else if (g.op === 37) z.sustainVolEnv = g.i16;
      else if (g.op === 38) z.releaseVolEnv = g.i16;
      else if (g.op === 41) z.instId = g.i16 & 0xFFFF;
      else if (g.op === 43) { z.keyLo = g.lo; z.keyHi = g.hi; }
      else if (g.op === 44) { z.velLo = g.lo; z.velHi = g.hi; }
      else if (g.op === 48) z.attenuation = g.i16;
      else if (g.op === 51) z.coarseTune = g.i16;
      else if (g.op === 52) z.fineTune = g.i16;
      else if (g.op === 53) z.sampleId = g.i16 & 0xFFFF;
      else if (g.op === 54) z.sampleModes = g.i16;
      else if (g.op === 58) z.rootKey = g.i16;
    }
    return z;
  };

  for (let ii = 0; ii + 1 < insts.length; ii++) {
    const b0 = insts[ii].bagIdx;
    const b1 = insts[ii + 1].bagIdx;
    const zones = [];
    let globalZone = {};
    for (let bi = b0; bi < b1 && bi + 1 < ibags.length; bi++) {
      const g0 = ibags[bi].genIdx;
      const g1 = ibags[bi + 1].genIdx;
      const raw = parseGenBag(igens, g0, g1);
      if (raw.sampleId === undefined) {
        if (bi === b0) globalZone = raw;
      } else if (raw.sampleId < shdrs.length) {
        zones.push({
          keyLo: 0,
          keyHi: 127,
          velLo: 0,
          velHi: 127,
          rootKey: -1,
          coarseTune: 0,
          fineTune: 0,
          sampleModes: 0,
          pan: 0,
          initialFilterFc: 13500,
          attackVolEnv: -12000,
          holdVolEnv: -12000,
          decayVolEnv: -12000,
          sustainVolEnv: 0,
          releaseVolEnv: -12000,
          attenuation: 0,
          ...globalZone,
          ...raw,
        });
      }
    }
    instZones.push(zones);
  }

  // Preset headers (phdr: 38 bytes each) -> map `${bank}:${program}` -> preset
  const presets = new Map();
  const phdrs = [];
  for (let o = subchunks.phdr.offset; o + 38 <= subchunks.phdr.offset + subchunks.phdr.size; o += 38) {
    phdrs.push({
      name: readCString(bytes, o, 20),
      program: dv.getUint16(o + 20, true),
      bank: dv.getUint16(o + 22, true),
      bagIdx: dv.getUint16(o + 24, true),
    });
  }
  for (let pi = 0; pi + 1 < phdrs.length; pi++) {
    const p = phdrs[pi];
    const b0 = p.bagIdx;
    const b1 = phdrs[pi + 1].bagIdx;
    const zones = [];
    let pGlobal = {};
    for (let bi = b0; bi < b1 && bi + 1 < pbags.length; bi++) {
      const g0 = pbags[bi].genIdx;
      const g1 = pbags[bi + 1].genIdx;
      const raw = parseGenBag(pgens, g0, g1);
      if (raw.instId === undefined) {
        if (bi === b0) pGlobal = raw;
        continue;
      }
      const pz = { ...pGlobal, ...raw };
      const pKeyLo = pz.keyLo !== undefined ? pz.keyLo : 0;
      const pKeyHi = pz.keyHi !== undefined ? pz.keyHi : 127;
      const pVelLo = pz.velLo !== undefined ? pz.velLo : 0;
      const pVelHi = pz.velHi !== undefined ? pz.velHi : 127;
      if (pz.instId >= 0 && pz.instId < instZones.length) {
        for (const iz of instZones[pz.instId]) {
          const kLo = Math.max(pKeyLo, iz.keyLo);
          const kHi = Math.min(pKeyHi, iz.keyHi);
          const vLo = Math.max(pVelLo, iz.velLo);
          const vHi = Math.min(pVelHi, iz.velHi);
          if (kLo > kHi || vLo > vHi) continue;
          zones.push({
            ...iz,
            keyLo: kLo,
            keyHi: kHi,
            velLo: vLo,
            velHi: vHi,
            coarseTune: (iz.coarseTune || 0) + (pz.coarseTune || 0),
            fineTune: (iz.fineTune || 0) + (pz.fineTune || 0),
            attenuation: (iz.attenuation || 0) + (pz.attenuation || 0),
            pan: (iz.pan || 0) + (pz.pan || 0),
            decayVolEnv: (iz.decayVolEnv ?? -12000) + (pz.decayVolEnv || 0),
            releaseVolEnv: (iz.releaseVolEnv ?? -12000) + (pz.releaseVolEnv || 0),
            sustainVolEnv: (iz.sustainVolEnv || 0) + (pz.sustainVolEnv || 0),
          });
        }
      }
    }
    if (zones.length > 0) {
      presets.set(`${p.bank}:${p.program}`, { name: p.name, bank: p.bank, program: p.program, zones });
    }
  }

  return { fileName, pcm, shdrs, presets, sampleCount };
}

// --- 16-Channel GM + SoundFont2 Web Audio Synthesizer ---

export class MujicaPianoSynth {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.reverb = null;
    this.masterGainValue = 0.78;
    this.active = new Map();     // `${ch}:${pitch}` -> voice
    this.sustained = new Set();  // `${ch}:${pitch}`
    this.channels = Array.from({ length: 16 }, (_, i) => ({
      bank: i === 9 ? 128 : 0,
      program: 0,
      volume: 1.0,
      expression: 1.0,
      pan: 0.0,
      reverbSend: 0.24,
      sustain: false,
      bus: null,
    }));
    this.sf2 = null;
    this.sf2BufferCache = new Map(); // sampleId -> AudioBuffer
    this.midiBridge = null;
    this.onStatus = null;
  }

  _ensureChannelBus(ctx, chIdx) {
    const ch = this.channels[chIdx & 15];
    if (ch.bus) return ch.bus;
    const input = ctx.createGain();
    input.gain.value = Math.max(0.0001, ch.volume * ch.expression);
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const wetSend = ctx.createGain();
    wetSend.gain.value = ch.reverbSend;
    if (panner) {
      panner.pan.value = ch.pan;
      input.connect(panner);
      panner.connect(this.master);
      panner.connect(wetSend);
    } else {
      input.connect(this.master);
      input.connect(wetSend);
    }
    wetSend.connect(this.reverb);
    ch.bus = { input, panner, wetSend };
    return ch.bus;
  }

  _syncChannelBus(chIdx) {
    const ch = this.channels[chIdx & 15];
    if (!ch.bus || !this.ctx) return;
    const now = this.ctx.currentTime;
    ch.bus.input.gain.setTargetAtTime(Math.max(0.0001, ch.volume * ch.expression), now, 0.015);
    if (ch.bus.panner) {
      ch.bus.panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, ch.pan)), now, 0.015);
    }
    ch.bus.wetSend.gain.setTargetAtTime(Math.max(0, Math.min(1, ch.reverbSend)), now, 0.02);
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.22;

    const master = ctx.createGain();
    master.gain.value = this.masterGainValue;
    master.connect(comp);
    comp.connect(ctx.destination);

    // Stereo concert-hall algorithmic reverb (1.55s)
    const convolver = ctx.createConvolver();
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 1.55);
    const ir = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, 3.1) * (i < sr * 0.015 ? i / (sr * 0.015) : 1);
        const n = (Math.random() * 2 - 1) * env;
        lp = lp * 0.72 + n * 0.28;
        data[i] = lp * 0.44;
      }
    }
    convolver.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.24;
    convolver.connect(wet);
    wet.connect(master);

    this.ctx = ctx;
    this.master = master;
    this.reverb = convolver;
    return ctx;
  }

  loadSoundFont(arrayBuffer, fileName = "Custom.sf2") {
    this.sf2 = parseSoundFont2(arrayBuffer, fileName);
    this.sf2BufferCache.clear();
    if (this.onStatus) {
      this.onStatus(`SF2 loaded: ${fileName} (${this.sf2.presets.size} presets)`);
    }
    return { name: fileName, presets: this.sf2.presets.size };
  }

  clearSoundFont() {
    this.sf2 = null;
    this.sf2BufferCache.clear();
  }

  setProgram(channel, bank, program) {
    const ch = this.channels[channel & 15];
    ch.bank = bank & 127;
    ch.program = program & 127;
    if (this.midiBridge) this.midiBridge.sendOut([0xC0 | (channel & 15), ch.program]);
  }

  setChannelVolume(channel, pct) {
    const chIdx = channel & 15;
    const ch = this.channels[chIdx];
    ch.volume = Math.max(0, Math.min(1.5, pct / 100));
    this._syncChannelBus(chIdx);
  }

  setChannelPan(channel, panVal) {
    const chIdx = channel & 15;
    this.channels[chIdx].pan = Math.max(-1, Math.min(1, panVal));
    this._syncChannelBus(chIdx);
  }

  setMasterVolume(pct) {
    this.masterGainValue = Math.max(0, Math.min(1.3, (pct / 100) * 0.85));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.masterGainValue, this.ctx.currentTime, 0.02);
    }
  }

  controlChange(channel, controller, value) {
    const chIdx = channel & 15;
    const v = value & 127;
    if (this.midiBridge) this.midiBridge.sendOut([0xB0 | chIdx, controller & 127, v]);
    if (controller === 64) {
      this.setSustain(v >= 64, chIdx);
    } else if (controller === 7) {
      this.setChannelVolume(chIdx, Math.round((v / 100) * 100));
    } else if (controller === 10) {
      this.setChannelPan(chIdx, (v - 64) / 63);
    } else if (controller === 11) {
      this.channels[chIdx].expression = Math.max(0.05, v / 127);
      this._syncChannelBus(chIdx);
    } else if (controller === 91) {
      this.channels[chIdx].reverbSend = Math.max(0, Math.min(0.85, (v / 127) * 0.72));
      this._syncChannelBus(chIdx);
    } else if (controller === 0) {
      this.channels[chIdx].bank = v;
    }
  }

  setSustain(down, channel = 0) {
    const chIdx = channel & 15;
    const ch = this.channels[chIdx];
    ch.sustain = !!down;
    if (!ch.sustain) {
      for (const key of Array.from(this.sustained)) {
        if (key.startsWith(`${chIdx}:`)) {
          this.stopVoiceByKey(key, 0.24);
          this.sustained.delete(key);
        }
      }
    }
  }

  metronomeClick(accent = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(accent ? 1480 : 980, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 740 : 520, now + 0.045);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(accent ? 0.28 : 0.16, now + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(env);
    env.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  _trySf2NoteOn(ctx, chIdx, pitch, vel) {
    if (!this.sf2) return null;
    const ch = this.channels[chIdx];
    const bank = chIdx === 9 ? 128 : ch.bank;
    const preset =
      this.sf2.presets.get(`${bank}:${ch.program}`) ||
      this.sf2.presets.get(`0:${ch.program}`) ||
      this.sf2.presets.get(`0:0`) ||
      this.sf2.presets.values().next().value;
    if (!preset) return null;

    let zones = preset.zones.filter((z) => pitch >= z.keyLo && pitch <= z.keyHi && vel >= z.velLo && vel <= z.velHi);
    if (zones.length === 0) {
      zones = preset.zones.filter((z) => pitch >= z.keyLo && pitch <= z.keyHi);
    }
    if (zones.length === 0) zones = [preset.zones[0]];
    // Cap simultaneous stacked zones per note to 4 to stay glitch-free in polyphonic passages
    if (zones.length > 4) zones = zones.slice(0, 4);

    const now = ctx.currentTime;
    const v = Math.max(0.08, Math.min(1.0, (vel || 96) / 127));
    const tcToSec = (tc) => (tc <= -11900 ? 0.001 : Math.pow(2, tc / 1200));
    const layerNorm = 1 / Math.sqrt(zones.length);

    const sources = [];
    const bus = this._ensureChannelBus(ctx, chIdx);
    const voiceEnv = ctx.createGain();
    voiceEnv.gain.setValueAtTime(1.0, now);
    voiceEnv.connect(bus.input);
    let maxRelease = 0.24;

    for (const zone of zones) {
      const sh = this.sf2.shdrs[zone.sampleId];
      if (!sh || sh.end <= sh.start) continue;

      let buf = this.sf2BufferCache.get(zone.sampleId);
      if (!buf) {
        const len = sh.end - sh.start;
        buf = ctx.createBuffer(1, len, sh.sampleRate);
        buf.copyToChannel(this.sf2.pcm.subarray(sh.start, sh.end), 0);
        this.sf2BufferCache.set(zone.sampleId, buf);
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;
      const root = zone.rootKey >= 0 && zone.rootKey <= 127 ? zone.rootKey : sh.originalPitch;
      const semitones = (pitch - root) + (zone.coarseTune || 0) + ((zone.fineTune || 0) + (sh.pitchCorrection || 0)) / 100;
      src.playbackRate.setValueAtTime(Math.pow(2, semitones / 12), now);
      if ((zone.sampleModes & 1) === 1 && sh.loopEnd > sh.loopStart && sh.loopEnd <= sh.end) {
        src.loop = true;
        src.loopStart = (sh.loopStart - sh.start) / sh.sampleRate;
        src.loopEnd = (sh.loopEnd - sh.start) / sh.sampleRate;
      }

      // SF2 spec / FluidSynth / RustySynth attenuation scale (0.4 * centibels -> dB)
      // Channel volume & expression live dynamically on the per-channel mix bus!
      const attenDb = Math.max(0, (zone.attenuation || 0) * 0.04);
      const peakAmp = 0.72 * layerNorm * Math.pow(v, 1.18) * Math.pow(10, -attenDb / 20);

      // SF2 Filter cutoff (default 13500 cents = ~19.9 kHz) modulated mildly by velocity
      const fcCents = zone.initialFilterFc !== undefined ? zone.initialFilterFc : 13500;
      const baseFc = Math.min(18000, Math.max(300, 8.176 * Math.pow(2, fcCents / 1200)));
      const velFc = Math.min(baseFc, 2200 + v * 15500);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(velFc, now);

      // SF2 AHDSR Volume Envelope (crucial for realistic piano string decay on looped samples!)
      const atkSec = Math.max(0.002, Math.min(2.0, tcToSec(zone.attackVolEnv ?? -12000)));
      const holdSec = Math.max(0.0, Math.min(2.0, tcToSec(zone.holdVolEnv ?? -12000)));
      const decaySec = zone.decayVolEnv > -11000 ? Math.max(0.05, Math.min(28.0, tcToSec(zone.decayVolEnv))) : 0.0;
      const susCb = Math.max(0, Math.min(1000, zone.sustainVolEnv || 0));
      const susGain = Math.max(0.0002, peakAmp * Math.pow(10, -(susCb / 10) / 20));
      const relSec = Math.max(0.16, Math.min(1.4, tcToSec(zone.releaseVolEnv ?? -2400) * 0.45));
      if (relSec > maxRelease) maxRelease = relSec;

      const zEnv = ctx.createGain();
      zEnv.gain.setValueAtTime(0.0001, now);
      zEnv.gain.linearRampToValueAtTime(Math.max(0.0002, peakAmp), now + atkSec);
      const decayStart = now + atkSec + holdSec;
      if (decaySec > 0.04 && susCb > 20) {
        zEnv.gain.setValueAtTime(Math.max(0.0002, peakAmp), decayStart);
        // Scale time constant so -60 dB decay matches musical piano string decay
        const tau = Math.max(0.08, decaySec / 4.2);
        zEnv.gain.setTargetAtTime(susGain, decayStart, tau);
      }

      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (pan) {
        const zPan = (zone.pan || 0) / 500;
        const keyPan = ((pitch - 60) / 48) * 0.35;
        pan.pan.value = Math.max(-0.85, Math.min(0.85, zPan !== 0 ? zPan : keyPan));
      }

      src.connect(filter);
      filter.connect(zEnv);
      if (pan) {
        zEnv.connect(pan);
        pan.connect(voiceEnv);
      } else {
        zEnv.connect(voiceEnv);
      }
      src.start(now);
      sources.push(src);
    }

    if (sources.length === 0) return null;
    return { sources, env: voiceEnv, releaseSecs: maxRelease };
  }

  noteOn(pitch, vel, channel = 0) {
    const chIdx = channel & 15;
    if (this.midiBridge) this.midiBridge.sendOut([0x90 | chIdx, pitch & 127, vel & 127]);
    const ctx = this.ensure();
    if (!ctx) return;
    const key = `${chIdx}:${pitch}`;
    this.stopVoiceByKey(key, 0.025);
    this.sustained.delete(key);

    // Prefer loaded SoundFont2 if available
    const sf2Voice = this._trySf2NoteOn(ctx, chIdx, pitch, vel);
    if (sf2Voice) {
      this.active.set(key, sf2Voice);
      return;
    }

    // Fallback: 16-channel GM-family Web Audio synthesizer
    const ch = this.channels[chIdx];
    const fam = chIdx === 9 ? 14 : Math.floor((ch.program & 127) / 8);
    const now = ctx.currentTime;
    const freq = midiToHz(pitch);
    const v = Math.max(0.08, Math.min(1.0, (vel || 96) / 127));
    const amp = 0.24 * Math.pow(v, 1.35) * Math.max(0.45, 1.15 - (pitch - 21) / 110);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    const bright = Math.min(13000, freq * (fam === 5 || fam === 6 || fam === 11 ? 3.2 : 2.6 + v * 6.5));
    filter.frequency.setValueAtTime(bright, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.65), now + 1.8);
    filter.Q.value = fam === 10 ? 2.4 : 0.7;

    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) pan.pan.value = Math.max(-0.55, Math.min(0.55, ((pitch - 60) / 44) * 0.55));

    const env = ctx.createGain();
    const atk = fam === 5 || fam === 6 || fam === 11 ? 0.085 : 0.006;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(amp, now + atk);
    const decayTime = fam === 2 || fam === 5 || fam === 6 || fam === 11 ? 8.0 : Math.max(1.2, 5.2 - (pitch - 21) * 0.042);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0008, amp * (fam === 2 || fam === 5 ? 0.62 : 0.14)), now + decayTime);

    const o1 = ctx.createOscillator();
    o1.type = fam === 5 || fam === 6 || fam === 7 || fam === 10 ? "sawtooth" : fam === 2 ? "sine" : "triangle";
    o1.frequency.setValueAtTime(freq, now);

    const o2 = ctx.createOscillator();
    o2.type = fam === 0 || fam === 1 ? "sawtooth" : "triangle";
    o2.frequency.setValueAtTime(freq * (fam === 5 || fam === 6 ? 1.004 : 1.0014), now);
    const g2 = ctx.createGain();
    g2.gain.value = fam === 5 || fam === 6 ? 0.36 : 0.22;

    const o3 = ctx.createOscillator();
    o3.type = "sine";
    o3.frequency.setValueAtTime(freq * (fam === 2 ? 4.0 : 2.0), now);
    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.26 * v, now);
    g3.gain.exponentialRampToValueAtTime(fam === 2 ? 0.14 : 0.015, now + 0.65);

    o1.connect(filter);
    o2.connect(g2); g2.connect(filter);
    o3.connect(g3); g3.connect(filter);

    const bus = this._ensureChannelBus(ctx, chIdx);
    filter.connect(env);
    if (pan) {
      env.connect(pan);
      pan.connect(bus.input);
    } else {
      env.connect(bus.input);
    }

    o1.start(now); o2.start(now); o3.start(now);
    this.active.set(key, {
      sources: [o1, o2, o3],
      env,
      releaseSecs: fam === 5 || fam === 6 || fam === 11 ? 0.48 : 0.22,
    });
  }

  noteOff(pitch, channel = 0) {
    const chIdx = channel & 15;
    if (this.midiBridge) this.midiBridge.sendOut([0x80 | chIdx, pitch & 127, 0]);
    const key = `${chIdx}:${pitch}`;
    if (this.channels[chIdx].sustain) {
      if (this.active.has(key)) this.sustained.add(key);
      return;
    }
    this.stopVoiceByKey(key);
  }

  panic() {
    for (let i = 0; i < 16; i++) {
      this.channels[i].sustain = false;
      if (this.midiBridge) this.midiBridge.sendOut([0xB0 | i, 123, 0]);
    }
    this.sustained.clear();
    for (const key of Array.from(this.active.keys())) this.stopVoiceByKey(key, 0.05);
  }

  stopVoiceByKey(key, relOverride = null) {
    const voice = this.active.get(key);
    if (!voice || !this.ctx) return;
    this.active.delete(key);
    const rel = relOverride != null ? relOverride : (voice.releaseSecs || 0.22);
    const now = this.ctx.currentTime;
    try {
      voice.env.gain.cancelScheduledValues(now);
      voice.env.gain.setValueAtTime(Math.max(0.0001, voice.env.gain.value), now);
      voice.env.gain.exponentialRampToValueAtTime(0.0001, now + rel);
      const stopAt = now + rel + 0.03;
      for (const s of voice.sources) s.stop(stopAt);
    } catch {}
  }

  handleLog(line) {
    if (typeof line !== "string") return false;
    if (line.startsWith(SETTINGS_SAVE_PREFIX)) {
      saveStudioSettings(line.slice(SETTINGS_SAVE_PREFIX.length));
      return true;
    }
    if (line.startsWith(MIDI_CTL_PREFIX)) {
      const rest = line.slice(MIDI_CTL_PREFIX.length);
      if (this.midiBridge) {
        if (rest === "REFRESH") this.midiBridge.init();
        else if (rest.startsWith("IN:")) this.midiBridge.selectInput(rest.slice(3));
        else if (rest.startsWith("OUT:")) this.midiBridge.selectOutput(rest.slice(4));
      }
      return true;
    }
    const cmd = parseAudioWire(line);
    if (!cmd) return false;
    if (cmd.type === "ON") this.noteOn(cmd.pitch, cmd.velocity, cmd.channel);
    else if (cmd.type === "OFF") this.noteOff(cmd.pitch, cmd.channel);
    else if (cmd.type === "CC") this.controlChange(cmd.channel, cmd.controller, cmd.value);
    else if (cmd.type === "PROG") this.setProgram(cmd.channel, cmd.bank, cmd.program);
    else if (cmd.type === "VOL") this.setChannelVolume(cmd.channel, cmd.pct);
    else if (cmd.type === "MASTER") this.setMasterVolume(cmd.pct);
    else if (cmd.type === "CLICK") this.metronomeClick(cmd.accent);
    else if (cmd.type === "PANIC") this.panic();
    return true;
  }
}

// --- WebMIDI Hardware Piano & Controller Bridge ---

export class MujicaMidiBridge {
  constructor(synth, onMidiMessage = null, onDevicesChanged = null) {
    this.synth = synth;
    this.onMidiMessage = onMidiMessage;
    this.onDevicesChanged = onDevicesChanged;
    this.access = null;
    this.selectedInName = "";
    this.selectedOutName = "";
    this.activeOut = null;
    if (synth) synth.midiBridge = this;
  }

  async init() {
    if (!globalThis.navigator || typeof navigator.requestMIDIAccess !== "function") {
      return { supported: false, inputs: [], outputs: [] };
    }
    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
      this.access.onstatechange = () => this._bind();
      return this._bind();
    } catch {
      return { supported: false, inputs: [], outputs: [] };
    }
  }

  _bind() {
    if (!this.access) return { supported: false, inputs: [], outputs: [] };
    const inputs = [];
    for (const input of this.access.inputs.values()) {
      inputs.push(input.name || input.id);
      const match = !this.selectedInName || this.selectedInName === "All" || input.name === this.selectedInName;
      input.onmidimessage = match ? (ev) => this._handleIncoming(ev.data) : null;
    }
    const outputs = [];
    this.activeOut = null;
    for (const output of this.access.outputs.values()) {
      outputs.push(output.name || output.id);
      if (this.selectedOutName && output.name === this.selectedOutName) {
        this.activeOut = output;
      }
    }
    const info = { supported: true, inputs, outputs };
    if (this.onDevicesChanged) this.onDevicesChanged(info);
    return info;
  }

  selectInput(name) {
    this.selectedInName = name || "";
    return this._bind();
  }

  selectOutput(name) {
    this.selectedOutName = name || "";
    return this._bind();
  }

  sendOut(bytes) {
    if (this.activeOut) {
      try { this.activeOut.send(bytes); } catch {}
    }
  }

  _handleIncoming(data) {
    if (!data || data.length < 2) return;
    const status = data[0];
    const kind = status & 0xF0;
    const ch = status & 0x0F;
    const d1 = data[1] & 0x7F;
    const d2 = data.length > 2 ? data[2] & 0x7F : 0;
    if (kind === 0x90 && d2 > 0) {
      if (this.synth) this.synth.noteOn(d1, d2, ch);
      if (this.onMidiMessage) this.onMidiMessage({ type: "ON", channel: ch, pitch: d1, velocity: d2 });
    } else if (kind === 0x80 || (kind === 0x90 && d2 === 0)) {
      if (this.synth) this.synth.noteOff(d1, ch);
      if (this.onMidiMessage) this.onMidiMessage({ type: "OFF", channel: ch, pitch: d1 });
    } else if (kind === 0xB0) {
      if (this.synth) this.synth.controlChange(ch, d1, d2);
      if (this.onMidiMessage) this.onMidiMessage({ type: "CC", channel: ch, controller: d1, value: d2 });
    }
  }
}

export function saveStudioSettings(jsonStr) {
  try {
    if (globalThis.localStorage) localStorage.setItem(SETTINGS_STORAGE_KEY, jsonStr);
  } catch {}
}

export function loadStudioSettings() {
  try {
    return globalThis.localStorage ? localStorage.getItem(SETTINGS_STORAGE_KEY) : null;
  } catch {
    return null;
  }
}

#!/usr/bin/env python3
"""
Build a compact, multi-velocity stereo Salamander Grand Piano V3 pack (.mpk)
for Mujica Studio's pure-Pion WASM AudioWorklet synthesizer.

Source: Salamander Grand Piano V3 (Yamaha C5) by Alexander Holm, CC-BY-3.0
        https://github.com/sfzinstruments/SalamanderGrandPiano

Format (MPK1):
  Header (20 bytes + metaJson):
    0..4   magic = b"MPK1"
    4..6   u16 LE version = 1
    6..8   u16 LE zone_count
    8..12  u32 LE target_sample_rate (32000)
    12..16 u32 LE flags (bit 0 = stereo, bit 1 = mp3 payloads)
    16..20 u32 LE meta_json_len
    20..   UTF-8 JSON metadata
  Zone Directory (zone_count * 16 bytes):
    +0  u8  root_pitch (MIDI 21..108)
    +1  u8  key_lo
    +2  u8  key_hi
    +3  u8  vel_lo
    +4  u8  vel_hi
    +5  u8  channels (2)
    +6  i16 LE gain_cb (centibels offset, 0 = unity)
    +8  u32 LE payload_offset (relative to start of payload section)
    +12 u32 LE payload_len
  Payload Section:
    Concatenated compressed MP3 stereo audio slices.
"""

import concurrent.futures
import json
import os
import struct
import subprocess
import sys
import urllib.request

RAW_BASE = "https://raw.githubusercontent.com/sfzinstruments/SalamanderGrandPiano/master/Samples"

# 30 minor-third sampled keys spanning A0 (21) to C8 (108) -> max +/-1 semitone pitch shift!
SAMPLED_KEYS = [
    ("A0", 21), ("C1", 24), ("D#1", 27), ("F#1", 30),
    ("A1", 33), ("C2", 36), ("D#2", 39), ("F#2", 42),
    ("A2", 45), ("C3", 48), ("D#3", 51), ("F#3", 54),
    ("A3", 57), ("C4", 60), ("D#4", 63), ("F#4", 66),
    ("A4", 69), ("C5", 72), ("D#5", 75), ("F#5", 78),
    ("A5", 81), ("C6", 84), ("D#6", 87), ("F#6", 90),
    ("A6", 93), ("C7", 96), ("D#7", 99), ("F#7", 102),
    ("A7", 105), ("C8", 108),
]

# 4 true Yamaha C5 velocity layers: pp (v3), mp (v7), mf (v11), ff (v15)
VEL_LAYERS = [
    ("v3",  1,  38,  0),
    ("v7",  39, 72,  0),
    ("v11", 73, 104, 0),
    ("v15", 105, 127, 0),
]

TARGET_SR = 32000
MP3_BITRATE = "96k"

def duration_for_pitch(midi_pitch: int) -> float:
    if midi_pitch <= 45:
        return 4.0
    elif midi_pitch <= 69:
        return 3.2
    elif midi_pitch <= 87:
        return 2.4
    else:
        return 1.6

def key_range_for_index(idx: int):
    pitch = SAMPLED_KEYS[idx][1]
    lo = 0 if idx == 0 else pitch - 1
    hi = 127 if idx == len(SAMPLED_KEYS) - 1 else pitch + 1
    return lo, hi

def fetch_and_encode(task):
    idx, note_name, pitch, vel_tag, vel_lo, vel_hi, gain_cb, cache_dir = task
    safe_name = note_name.replace("#", "%23")
    fname = f"{note_name}{vel_tag}"
    flac_path = os.path.join(cache_dir, f"{fname}.flac")
    mp3_path = os.path.join(cache_dir, f"{fname}.mp3")

    if not os.path.exists(flac_path) or os.path.getsize(flac_path) < 1024:
        url = f"{RAW_BASE}/{safe_name}{vel_tag}.flac"
        req = urllib.request.Request(url, headers={"User-Agent": "MujicaStudio-PackBuilder/1.0"})
        for attempt in range(3):
            try:
                with urllib.request.urlopen(req, timeout=30) as resp:
                    data = resp.read()
                flac_tmp = f"{flac_path}.tmp"
                with open(flac_tmp, "wb") as f:
                    f.write(data)
                os.replace(flac_tmp, flac_path)
                break
            except Exception as e:
                if attempt == 2:
                    raise RuntimeError(f"Failed downloading {url}: {e}")

    if not os.path.exists(mp3_path) or os.path.getsize(mp3_path) < 256:
        dur = duration_for_pitch(pitch)
        fade_dur = 0.35
        fade_st = max(0.2, dur - fade_dur)
        # Trim to natural decay duration, smooth cosine-like fade-out, resample to 32kHz stereo MP3
        af = f"atrim=0:{dur:.2f},afade=t=out:st={fade_st:.2f}:d={fade_dur:.2f}:curve=qsin"
        mp3_tmp = f"{mp3_path}.tmp.mp3"
        cmd = [
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-i", flac_path,
            "-af", af,
            "-ar", str(TARGET_SR),
            "-ac", "2",
            "-c:a", "libmp3lame",
            "-b:a", MP3_BITRATE,
            "-write_xing", "0",
            mp3_tmp,
        ]
        subprocess.run(cmd, check=True)
        os.replace(mp3_tmp, mp3_path)

    with open(mp3_path, "rb") as f:
        payload = f.read()

    key_lo, key_hi = key_range_for_index(idx)
    return {
        "root_pitch": pitch,
        "key_lo": key_lo,
        "key_hi": key_hi,
        "vel_lo": vel_lo,
        "vel_hi": vel_hi,
        "channels": 2,
        "gain_cb": gain_cb,
        "payload": payload,
        "name": fname,
    }

def main():
    out_path = sys.argv[1] if len(sys.argv) > 1 else "/tmp/piano_build/salamander_grand.mpk"
    cache_dir = sys.argv[2] if len(sys.argv) > 2 else "/tmp/piano_build/cache"
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    os.makedirs(cache_dir, exist_ok=True)

    tasks = []
    for idx, (note_name, pitch) in enumerate(SAMPLED_KEYS):
        for vel_tag, vel_lo, vel_hi, gain_cb in VEL_LAYERS:
            tasks.append((idx, note_name, pitch, vel_tag, vel_lo, vel_hi, gain_cb, cache_dir))

    print(f"Building Salamander Grand Piano V3 pack: {len(tasks)} stereo zones -> {out_path}")
    zones = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        futs = [ex.submit(fetch_and_encode, t) for t in tasks]
        done = 0
        for fut in concurrent.futures.as_completed(futs):
            zones.append(fut.result())
            done += 1
            if done % 20 == 0 or done == len(tasks):
                print(f"  Progress: {done}/{len(tasks)} zones encoded")

    # Sort deterministically by (root_pitch, vel_lo)
    zones.sort(key=lambda z: (z["root_pitch"], z["vel_lo"]))

    meta = {
        "name": "Salamander Grand Piano V3 (Yamaha C5)",
        "shortName": "Salamander C5",
        "author": "Alexander Holm",
        "license": "CC-BY-3.0",
        "source": "https://github.com/sfzinstruments/SalamanderGrandPiano",
        "layers": 4,
        "keys": len(SAMPLED_KEYS),
        "sampleRate": TARGET_SR,
        "codec": "mp3",
        "bitrate": MP3_BITRATE,
    }
    meta_bytes = json.dumps(meta, separators=(",", ":")).encode("utf-8")

    header = struct.pack(
        "<4sHHIII",
        b"MPK1",
        1,
        len(zones),
        TARGET_SR,
        0b11,  # bit0=stereo, bit1=mp3
        len(meta_bytes),
    )

    dir_entries = bytearray()
    payloads = bytearray()
    for z in zones:
        off = len(payloads)
        pl = z["payload"]
        dir_entries.extend(struct.pack(
            "<BBBBBBhII",
            z["root_pitch"],
            z["key_lo"],
            z["key_hi"],
            z["vel_lo"],
            z["vel_hi"],
            z["channels"],
            z["gain_cb"],
            off,
            len(pl),
        ))
        payloads.extend(pl)

    with open(out_path, "wb") as f:
        f.write(header)
        f.write(meta_bytes)
        f.write(dir_entries)
        f.write(payloads)

    total = os.path.getsize(out_path)
    print(f"Done! Wrote {out_path}: {total:,} bytes ({total / (1024*1024):.2f} MiB)")

if __name__ == "__main__":
    main()

# Mujica Studio

A pure **Pion** + **[Invar](https://github.com/AFK-surf/invar)** GPU-accelerated piano performance stage, 5-view MIDI DAW, multi-track mixer, and SoundFont2/WebMIDI studio — zero DOM widgets, Apple Two-Layer Liquid Glass UI, compiling to both native desktop binaries and WebGL2 + WebAssembly.

## Modular Architecture (`mujica-studio` v0.2.0)

`mujica-studio/mujica` is the flagship studio app composing three reusable open-source libraries via pinned Pion Git dependencies (`v0.2.0`):

| Repository | Package | Responsibility |
| --- | --- | --- |
| **[mujica-studio/midi](https://github.com/mujica-studio/midi)** | `mujica_midi` | Zero-dependency pure Pion multi-track MIDI/DAW engine: SMF Type 0/1 codec, `.mujica` project JSON, multi-track & region arrangement, tempo map, 128-voice GM bank, CC 64 sustain, loop/metronome/live recording, immutable undo/redo, and stereo 16-bit WAV renderer. |
| **[mujica-studio/stage](https://github.com/mujica-studio/stage)** | `mujica_stage` | Invar GPU cinema visual suite: 88-key Perform Stage (16:9 / 9:16 / WYSIWYG framing, By Hand / By Track / Velocity coloring, live QWERTY/MIDI trails, bloom, sparks, sustain wash), Tracks Arrangement timeline + tempo curve + region overview, and Piano Roll + velocity & CC 64 sustain lanes. |
| **[mujica-studio/synth](https://github.com/mujica-studio/synth)** | `mujica_synth` | Cross-platform audio worker (`Cmd`/`Ev`, 16-channel GM + metronome + SMF/WAV export + settings persistence) and zero-dependency browser engine (`web/mujica_synth.mjs`: 16-channel GM synth, SoundFont2 `.sf2` RIFF parser & sampler, WebMIDI hardware I/O bridge). |
| **[mujica-studio/mujica](https://github.com/mujica-studio/mujica)** | `mujica_ui`, `mujica_app`, `mujica_web`, `mujica_shots` | Apple Two-Layer Liquid Glass 5-view studio shell (`Perform`, `Tracks`, `Roll`, `Mixer`, `Events` + collapsible `Library` & `Studio FX` drawers), native desktop entry, WebGL2 + Web Audio web entry, and headless 2x Retina GPU screenshot renderer. |

## Quick Start

```bash
# Run Apple Two-Layer UI audit across all 5 views + integration tests + static Glass::liquid check
bash scripts/test.sh

# Build WebGL2 + WASM bundle and launch local preview on http://127.0.0.1:4180
bash scripts/build-web.sh
node web/serve.mjs

# Build native desktop binary (out/mujica_app)
bash scripts/build-app.sh

# Render 5 headless 2x Retina GPU screenshots (shots/*.png)
bash scripts/render-shots.sh
```

## Studio Views & Controls (Web & Desktop)

- **5 Workspace Modes**: `Perform` (SeeMusic-style 88-key GPU stage), `Tracks` (multi-track arrangement, regions, tempo map), `Roll` (Piano Roll with note add/delete/extend, velocity stems, CC 64 sustain lane), `Mixer` (per-track Gain/Mute/Solo/Hand console strips + Master Out), and `Events` (structured Tempo / CC 64 / Note event list).
- **Library & SoundFont2 / WebMIDI**: Toggle `Library` to open `.mid` / `.mujica` files, assign any of the 128 GM instruments per track, scan hardware WebMIDI I/O, or drag-and-drop a `.sf2` SoundFont2 bank directly onto the web canvas.
- **Transport & Live Keyboard**: `Space` Play/Pause, `R` Record/Commit live take, `Esc` two-step Stop (pause -> rewind to start), `V` hold Sustain pedal, `A`–`L` + `W`/`E`/`T`/`Y`/`U`/`O`/`P` live piano keys, `Z`/`X` octave shift, `Loop` & `Metro` toggles, `Undo`/`Redo`.
- **Studio FX & Export Drawer**: Switch repertoire & stage themes (`Obsidian`, `Concert`, `Ember`, `Aurora`), stage framing (`16:9`, `9:16`, `WYSIWYG`) & note coloring (`By Hand`, `By Track`, `Velocity`), tune Bloom / Key Glow / Particles / Lookahead / Sustain Wash / Tempo / Hand Split, edit score (Transpose / Quantize / Humanize), and export `.mid`, `.mujica`, or `.wav`.

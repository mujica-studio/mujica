# Mujica Studio

A pure **Pion** + **[Invar](https://github.com/AFK-surf/invar)** GPU-accelerated piano performance stage, Piano Roll MIDI editor, and cross-platform studio — zero DOM widgets, Apple Two-Layer Liquid Glass UI, compiling to both native desktop binaries and WebGL2 + WebAssembly.

## Modular Architecture (`mujica-studio`)

`mujica-studio/mujica` is the flagship studio app composing three reusable open-source libraries via pinned Pion Git dependencies:

| Repository | Package | Responsibility |
| --- | --- | --- |
| **[mujica-studio/midi](https://github.com/mujica-studio/midi)** | `mujica_midi` | Zero-dependency pure Pion SMF Type 0/1 MIDI codec, music data model, immutable undo/redo editor, playback scheduler, and demo repertoire. |
| **[mujica-studio/stage](https://github.com/mujica-studio/stage)** | `mujica_stage` | Invar GPU cinema Perform Stage (feathered aurora, falling note ribbons, blooms, sparks), 88-key interactive keyboard geometry, and Piano Roll + sustain lane. |
| **[mujica-studio/synth](https://github.com/mujica-studio/synth)** | `mujica_synth` | Cross-platform audio worker protocol (`Cmd`/`Ev`, `__MUJICA_AUDIO__` wire) and standalone polyphonic Web Audio concert grand synthesizer (`web/mujica_synth.mjs`). |
| **[mujica-studio/mujica](https://github.com/mujica-studio/mujica)** | `mujica_ui`, `mujica_app`, `mujica_web`, `mujica_shots` | Apple Two-Layer Liquid Glass studio shell, native dual-thread desktop entry, WebGL2 + Web Audio web entry, and headless 2x Retina GPU screenshot renderer. |

## Quick Start

```bash
# Run Apple Two-Layer UI audit + integration tests + static Glass::liquid check
bash scripts/test.sh

# Build WebGL2 + WASM bundle and launch local preview on http://127.0.0.1:4180
bash scripts/build-web.sh
node web/serve.mjs

# Build native desktop binary (out/mujica_app)
bash scripts/build-app.sh

# Render 4 headless 2x Retina GPU screenshots (shots/*.png)
bash scripts/render-shots.sh
```

## Controls (Web & Desktop)

- **Perform Stage**: Click any piano key to play live, drag/click the top progress scrub bar, press `Space` to Play/Pause, `A`–`K` (and `W`/`E`/`T`/`Y`/`U`) for live QWERTY playing, `Z`/`X` to shift octaves.
- **Piano Roll**: Click grid to add notes, click existing notes to remove, use `Undo` / `Redo`, `−1st` / `+1st` transpose, `Quantize`, and `Export .mid`.
- **Studio FX Drawer**: Toggle collapsible Inspector for Repertoire switching, Stage Theme (`Obsidian`, `Concert`, `Ember`, `Aurora`), Tempo, Stage Bloom, Spark Particles, Hand Split, and L/R Hand Mixer.

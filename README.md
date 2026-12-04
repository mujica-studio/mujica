# Mujica Studio

A pure **Pion** + **[Invar](https://github.com/AFK-surf/invar)** GPU-accelerated piano performance stage, Piano Roll MIDI editor, and cross-platform studio — zero DOM widgets, Apple Two-Layer Liquid Glass UI, compiling to both native desktop binaries and WebGL2 + WebAssembly.

## Architecture

| Package | Responsibility |
| --- | --- |
| `packages/mujica_core` | Pure music data model, 4 cinema stage themes (`Obsidian`, `Concert`, `Ember`, `Aurora`), 3 built-in piano pieces, Standard MIDI File (SMF Type 0/1) encoder & decoder, undo/redo editor history, and real-time playback/sustain event engine. |
| `packages/mujica_ui` | Apple Two-Layer Liquid Glass UI (`packages/lg`), dual-thread `ui::Worker` audio/MIDI command protocol, cinema GPU Perform Stage (feathered aurora + falling note ribbons + key blooms + spark particles + 88-key interactive grand keyboard), Piano Roll editor with CC 64 sustain lane, and deterministic UI audit tests (`lg::assert_apple_ui`). |
| `packages/mujica_app` | Native desktop entrypoint (`ui::Worker::pair()` + `scope`/`spawn` dual-thread runtime). |
| `packages/mujica_web` | WebGL2 + WebAssembly entrypoint bridged to a polyphonic Web Audio concert grand synthesizer in `web/index.html`. |
| `packages/mujica_shots` | Headless 2x Retina GPU screenshot renderer via Invar `film::picture`. |

## Prerequisites

- [Pion](https://github.com/AFK-surf/pion) (`pionc2`, `qbe`, `libpionrt.a`)
- C toolchain (`gcc` / `clang`) and platform graphics libraries required by Invar (`GLESv2` / `EGL` on Linux, Metal on macOS)
- Node.js 18+ (for serving the WebGL2 preview locally)

## Quick Start

```bash
# Run unit tests + Apple Two-Layer UI audit + static Glass::liquid check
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

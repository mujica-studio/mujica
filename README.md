<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-lockup-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/logo-lockup-light.svg">
    <img alt="Mujica Studio" src="assets/logo-lockup-dark.svg" width="360">
  </picture>
</p>

# Mujica Studio

A high-density **Pion** + **[Invar](https://github.com/AFK-surf/invar)** Slate Dark Digital Audio Workstation (DAW) shell paired with the out-of-process **Rust** audio, SoundFont2, hardware MIDI, and VST3/VST2 plugin engine (**[`mujica-studio/engine`](https://github.com/mujica-studio/engine)**) — plus a zero-install WebGL2 + WebAssembly browser preview backed by 16-channel GM / SoundFont2 (`A320U.sf2`) / WebMIDI.

**[Launch Live Web DAW (mujica.studio)](https://mujica.studio/)** · **[Published Gallery](https://mujica.studio/gallery)**

![Mujica Studio — Tracks + Docked Piano Roll](shots/01-daw-tracks-roll.png)

## Hybrid DAW Architecture (`mujica-studio` v0.8.0)

`mujica-studio/mujica` composes five open-source repositories — combining a crisp, zero-DOM, flat Slate Dark GPU UI in Pion with a battle-tested native Rust real-time audio & VST plugin daemon (`mujica-engine` + `mujica-vst-host`):

| Repository | Release | Role |
| --- | --- | --- |
| **[mujica-studio/engine](https://github.com/mujica-studio/engine)** | `v0.7.0` | Headless Rust DAW engine daemon (`mujica-engine` + out-of-process `mujica-vst-host`): WASAPI/CoreAudio/ALSA audio with device hot-plug recovery, `rustysynth` SoundFont2 (`A320U.sf2` + custom `.sf2`), WinMM/CoreMIDI/ALSA hardware MIDI, multi-track VST3/VST2 plugin rack slots (per-track slot load/bypass/editor/remove), 24-bit WAV mixdown + per-track stem bounce, and 1080p Perform Stage video/PNG export over line-delimited JSON stdio IPC. |
| **[mujica-studio/midi](https://github.com/mujica-studio/midi)** | `v0.7.0` | Zero-dependency pure Pion MIDI/DAW core: SMF Type 0/1 codec, `.mujica` project JSON, multi-track & region arrangement, tempo map & Smart Tempo tap/fit, CC automation lanes (CC7/10/11/64), arrangement markers, 128-voice GM bank, count-in & live recording, immutable undo/redo, and 24-bit stereo WAV renderer. |
| **[mujica-studio/synth](https://github.com/mujica-studio/synth)** | `v0.7.0` | Strongly-typed `mujica-engine` JSON IPC codec (`Cmd`/`Ev` for audio device status, 20Hz stereo meters, multi-track VST3/VST2/SF2 rack slots, 24-bit WAV/stems/video export) plus browser fallback ES module (`web/mujica_synth.mjs`: full SF2 AHDSR + velocity layers, 16-channel stereo mix bus with CC7/10/11/91, WebMIDI). |
| **[mujica-studio/stage](https://github.com/mujica-studio/stage)** | `v0.7.0` | Invar Slate Dark GPU DAW renderers: Tracks Arrangement timeline with CC automation overlays & section markers, deep Piano Roll (marquee multi-select, drag pitch/start/duration, chord stamp, velocity/CC64 lanes), 8×16 Step Sequencer, Grand Staff Score + MusicXML 4.0 exporter, vertical channel-strip faders & stereo meters, and 88-key Perform Stage. |
| **[mujica-studio/mujica](https://github.com/mujica-studio/mujica)** | `v0.8.0` | Flagship Logic Pro–style DAW shell (`mujica_ui`) with native `Open`/`Save`/Drag-Drop (`.mid`/`.mujica`/`.sf2`), real `.mid`/`.wav`/`.musicxml` file downloads, live WebMIDI hardware capture, native desktop bridge spawning `mujica-engine` (`mujica_app`), WebGL2/WASM preview with auto-loaded Signal `A320U.sf2` (`mujica_web`), and 8-view 2× Retina GPU screenshot harness (`mujica_shots`). |

## Screenshots (2× Retina GPU)

| Library (VST3/SF2) + Docked Mixer | Tracks + Docked Event List | Perform Stage inside DAW |
| --- | --- | --- |
| ![](shots/02-daw-vst-mixer.png) | ![](shots/03-daw-events.png) | ![](shots/04-daw-perform.png) |

| Tracks + Docked Step Sequencer | Tracks + Docked Grand Staff Score | Automation, Markers & Smart Tempo | Multi-Track VST3 Rack + Export |
| --- | --- | --- | --- |
| ![](shots/05-daw-step-sequencer.png) | ![](shots/06-daw-score.png) | ![](shots/07-daw-automation-markers.png) | ![](shots/08-daw-vst-rack-export.png) |

## Quick Start

```bash
# Run Slate Dark DAW UI tests, Invar signal fan-out audit, and native/web type checks
bash scripts/test.sh

# Build native desktop DAW binary (bridges to `mujica-engine` on PATH or $MUJICA_ENGINE_BIN)
bash scripts/build-app.sh
MUJICA_ENGINE_BIN=/path/to/mujica-engine ./out/mujica_app

# Build WebGL2 + WASM preview bundle and launch local server on http://127.0.0.1:4180
bash scripts/build-web.sh
node web/serve.mjs

# Render 4 headless 2× Retina GPU screenshots (shots/01..04-*.png)
bash scripts/render-shots.sh
```

## DAW Layout & Keyboard Shortcuts

- **Top Control Bar (46px) & Toolbar (30px)**: `Lib (Y)` / `Insp (I)` / `Edit (E)` pane toggles, transport (`Rewind`, `Stop`, `Play`, `Rec`, `Cycle`), sunken LCD (`Bar·Beat·Div·Tick`, `Time`, `Tempo`, `Signature`), Count-In (`1234`), Metronome, master meter, `BPM-`/`BPM+`, `Keys`, `Panic`, Demo projects, `Quantize`, `Split at Playhead`, `New Track`, `Undo`/`Redo`, and `Export MIDI` / `Bounce WAV`.
- **Left Library (`Y`) & Inspector (`I`)**: Scan and load VST3/VST2 instruments (`Kontakt 8`, `Pianoteq 8` + `Open Editor`), SoundFont2 (`.sf2`) banks, or 128 GM patches; Region & Track parameters above dual vertical channel strips (**Selected Track** + **Stereo Out**) with miniature EQ curves, sculpted faders, and live segmented stereo meters.
- **Main Workspace + Docked Bottom Editor (`E`)**: Switch between **Tracks** (multi-track headers + bar-aligned MIDI region silhouettes) and **Perform** (88-key falling-notes stage) in the top pane while working simultaneously in the docked bottom **Piano Roll** (Time Quantize + Selected Note velocity/delete + 88-key ruler + velocity lollipops), **Mixer**, or **Event List**.
- **Shortcuts**: `Space` Play/Pause · `Esc` Stop/Rewind · `R` Record · `Y` Library · `I` Inspector · `E` Editor · `1`/`2`/`3` Mixer/Piano Roll/Event List · `P` Tracks/Perform · `V` Sustain · `A..L` Live Piano · `Z`/`X` Octave.

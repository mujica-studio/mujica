#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WEB_DIR="$ROOT/web"

if [[ ! -f "$WEB_DIR/mujica_web.wasm" || ! -f "$WEB_DIR/mujica_synth.wasm" ]]; then
  echo "WASM bundle missing; running scripts/build-web.sh..."
  bash "$ROOT/scripts/build-web.sh"
fi

SF2_PATH="${MUJICA_SF2_PATH:-}"
if [[ -z "$SF2_PATH" ]]; then
  for cand in \
    "$WEB_DIR/A320U.sf2" \
    "$WEB_DIR/soundfonts/A320U.sf2" \
    "${HOME}/.config/mujica/soundfonts/A320U.sf2" \
    "${HOME}/Library/Application Support/Mujica/soundfonts/A320U.sf2" \
    "${APPDATA:-}/Mujica/soundfonts/A320U.sf2" \
    "${APPDATA:-}/Surf/soundfonts/A320U.sf2"; do
    if [[ -n "$cand" && -f "$cand" ]]; then
      SF2_PATH="$cand"
      break
    fi
  done
fi

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

for f in index.html host.js inter.woff2 mujica_synth.mjs mujica_synth_worklet.mjs mujica_synth.wasm piano_studio.mjs publish.mjs mujica_web.wasm pion_host_bridge.mjs pion_wasm_rt_web.min.mjs pion_synth_rt.mjs favicon.svg logo.svg icon-192.png icon-512.png apple-touch-icon.png social-preview.png manifest.webmanifest robots.txt sitemap.xml; do
  cp "$WEB_DIR/$f" "$STAGE/$f"
done

if [[ -n "$SF2_PATH" && -f "$SF2_PATH" ]]; then
  cp "$SF2_PATH" "$STAGE/A320U.sf2"
  echo "Included SoundFont2: $SF2_PATH"
else
  echo "Warning: A320U.sf2 not found locally; web preview will fall back to built-in GM synth."
fi

PIANO_PACK_PATH="${MUJICA_PIANO_PACK_PATH:-$WEB_DIR/salamander_grand.mpk}"
if [[ -f "$PIANO_PACK_PATH" ]]; then
  cp "$PIANO_PACK_PATH" "$STAGE/salamander_grand.mpk"
  echo "Included Fallback Concert Piano Pack: $PIANO_PACK_PATH"
elif [[ -n "${MUJICA_PIANO_PACK_PATH:-}" ]]; then
  echo "Error: MUJICA_PIANO_PACK_PATH not found: $PIANO_PACK_PATH" >&2
  exit 1
else
  echo "Warning: salamander_grand.mpk not found at $PIANO_PACK_PATH."
fi

PIANO162_PACK_PATH="${MUJICA_PIANO162_PACK_PATH:-$WEB_DIR/piano_in_162.mpk}"
if [[ -f "$PIANO162_PACK_PATH" ]]; then
  cp "$PIANO162_PACK_PATH" "$STAGE/piano_in_162.mpk"
  echo "Included Steinway Model B (Piano in 162) Pack: $PIANO162_PACK_PATH"
elif [[ -n "${MUJICA_PIANO162_PACK_PATH:-}" ]]; then
  echo "Error: MUJICA_PIANO162_PACK_PATH not found: $PIANO162_PACK_PATH" >&2
  exit 1
else
  echo "Warning: piano_in_162.mpk not found at $PIANO162_PACK_PATH; web preview will use fallback piano."
fi

touch "$STAGE/.nojekyll"

REMOTE="$(git -C "$ROOT" remote get-url origin)"
VERSION="$(grep -m1 '^version' "$ROOT/packages/mujica_web/pion.toml" | sed -E 's/.*"([^"]+)".*/\1/' || echo "latest")"

git -C "$STAGE" init -b gh-pages >/dev/null
git -C "$STAGE" config core.autocrlf false
git -C "$STAGE" config core.safecrlf false
USER_NAME="$(git -C "$ROOT" config user.name || true)"
USER_EMAIL="$(git -C "$ROOT" config user.email || true)"
if [[ -n "$USER_NAME" ]]; then git -C "$STAGE" config user.name "$USER_NAME"; fi
if [[ -n "$USER_EMAIL" ]]; then git -C "$STAGE" config user.email "$USER_EMAIL"; fi
git -C "$STAGE" add -A
git -C "$STAGE" commit -m "deploy: Mujica Studio v${VERSION} WebGL2 + WASM to GitHub Pages" >/dev/null
git -C "$STAGE" remote add origin "$REMOTE"
git -C "$STAGE" push -f origin gh-pages

echo "Deployed Mujica Studio v${VERSION} to https://mujica-studio.github.io/mujica/"

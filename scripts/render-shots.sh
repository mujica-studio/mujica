#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PIONC="${PIONC:-pionc2}"

mkdir -p "$ROOT/out" "$ROOT/shots"
echo "==> Building mujica_shots (release)"
"$PIONC" build --release "$ROOT/packages/mujica_shots" -o "$ROOT/out/mujica_shots"

echo "==> Rendering 2x Retina GPU screenshots to shots/"
LIBGL_ALWAYS_SOFTWARE="${LIBGL_ALWAYS_SOFTWARE:-1}" \
  MUJICA_SHOTS_OUT="$ROOT/shots" \
  "$ROOT/out/mujica_shots"
ls -lh "$ROOT/shots"

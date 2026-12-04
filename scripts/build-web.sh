#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PIONC="${PIONC:-pionc2}"

echo "==> Building mujica_web (wasm32 release)"
"$PIONC" build --release --target wasm32 "$ROOT/packages/mujica_web" -o "$ROOT/web/mujica_web.wasm"
ls -lh "$ROOT/web/mujica_web.wasm"

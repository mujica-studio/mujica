#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PIONC="${PIONC:-pionc2}"

mkdir -p "$ROOT/out"
echo "==> Building mujica_app (native release)"
"$PIONC" build --release "$ROOT/packages/mujica_app" -o "$ROOT/out/mujica_app"
ls -lh "$ROOT/out/mujica_app"

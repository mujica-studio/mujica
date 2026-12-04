#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PIONC="${PIONC:-pionc2}"

echo "==> Static audit: checking for zero consumer Glass::liquid usage in Slate Dark DAW UI"
if grep -rn "Glass::liquid" "$ROOT/packages/mujica_ui/src" | grep -vE ":[0-9]+:[[:space:]]*//"; then
  echo "ERROR: Glass::liquid found in Slate Dark DAW UI." >&2
  exit 1
fi
echo "OK: 0 Glass::liquid calls."

echo "==> Running mujica_ui DAW tests & Invar signal fan-out audit"
"$PIONC" test "$ROOT/packages/mujica_ui"

echo "==> Checking native desktop (mujica_app) and WebGL2 (mujica_web) entry points"
"$PIONC" check "$ROOT/packages/mujica_app"
"$PIONC" check "$ROOT/packages/mujica_web"


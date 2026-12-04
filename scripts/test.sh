#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PIONC="${PIONC:-pionc2}"

echo "==> Static audit: checking for direct Glass::liquid usage in packages/mujica_ui"
if grep -rn "Glass::liquid" "$ROOT/packages/mujica_ui/src" | grep -vE ":[0-9]+:[[:space:]]*//"; then
  echo "ERROR: Direct Glass::liquid usage violates Apple Two-Layer Liquid Glass policy." >&2
  exit 1
fi
echo "OK: 0 direct Glass::liquid calls."

echo "==> Running mujica_core tests"
"$PIONC" test "$ROOT/packages/mujica_core"

echo "==> Running mujica_ui tests (including lg::assert_apple_ui)"
"$PIONC" test "$ROOT/packages/mujica_ui"

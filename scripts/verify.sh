#!/usr/bin/env bash
# Runs every registered verify-* target, continues after failures, names the failing capabilities.
# Usage: scripts/verify.sh [target...]   (default: all registered targets)
# MAKEFILE=<path> overrides the Makefile (used by tests).
set -u
cd "$(dirname "$0")/.."
MAKEFILE="${MAKEFILE:-Makefile}"
if [ "$#" -gt 0 ]; then targets=("$@"); else
  read -r -a targets <<< "$(make -s -f "$MAKEFILE" list-verify)"
fi
failed=()
for t in "${targets[@]}"; do
  [ -z "$t" ] && continue
  echo "== $t"
  if make -s -f "$MAKEFILE" "$t"; then echo "PASS $t"; else echo "FAIL $t"; failed+=("${t#verify-}"); fi
done
if [ "${#failed[@]}" -gt 0 ]; then
  echo "verify FAILED: ${failed[*]}" >&2
  exit 1
fi
echo "verify OK (${#targets[@]} capabilities)"

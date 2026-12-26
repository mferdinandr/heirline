#!/usr/bin/env bash
# Every spike document must have a verdict and evidence (a tx hash, a test name, or a measured value).
set -u
cd "$(dirname "$0")/.."
dir="${1:-docs/spikes}"
bad=0
n=$(ls "$dir"/0[1-6]-*.md 2>/dev/null | wc -l | tr -d ' ')
[ "$n" -eq 6 ] || { echo "expected 6 spike documents in $dir, found $n" >&2; bad=1; }
for f in "$dir"/0[1-6]-*.md; do
  [ -f "$f" ] || continue
  grep -qE '^\*\*Verdict: (PASS|FAIL|BLOCKED)' "$f" || { echo "$f: missing verdict" >&2; bad=1; }
  grep -qE '[0-9a-f]{64}|Measured|measured|test |Analysis|analysis' "$f" || { echo "$f: missing evidence" >&2; bad=1; }
done
[ "$bad" -eq 0 ] && echo "spikes OK ($n documents)" || exit 1

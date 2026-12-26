#!/usr/bin/env bash
# Fails if a file contains a Stellar secret seed, a PEM private key, or is a real .env file.
# Usage: scripts/secret-scan.sh [file...]   (default: tracked + untracked-not-ignored files)
set -u
cd "$(dirname "$0")/.."
if [ "$#" -gt 0 ]; then files=("$@"); else
  files=(); while IFS= read -r f; do files+=("$f"); done < <(git ls-files --cached --others --exclude-standard 2>/dev/null)
fi
bad=0
for f in "${files[@]}"; do
  [ -f "$f" ] || continue
  case "$(basename "$f")" in
    .env.example) continue ;;
    .env|.env.*|*.key|*.seed|*.mnemonic) echo "SECRET FILE: $f" >&2; bad=1; continue ;;
  esac
  if grep -IEq '\bS[A-Z2-7]{55}\b|-----BEGIN [A-Z ]*PRIVATE KEY-----' "$f"; then echo "SECRET PATTERN in: $f" >&2; bad=1; fi
done
[ "$bad" -eq 0 ] && echo "secret-scan OK" || exit 1

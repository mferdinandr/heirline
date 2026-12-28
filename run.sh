#!/usr/bin/env bash
# Heirline: start / stop / status for the whole project (web app + relayer, in testnet mode).
#   ./run.sh start          real Stellar testnet (needs stellar aliases heirline-dev and heirline-relayer)
#   ./run.sh start mock     fake chain, no keys, nothing real
#   ./run.sh stop
#   ./run.sh status
set -euo pipefail
cd "$(dirname "$0")"
PORT="${PORT:-8788}"
LOG=".run/web.log"
PIDFILE=".run/web.pid"
mkdir -p .run

running() { [[ -f "$PIDFILE" ]] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; }

stop() {
  if running; then
    pid="$(cat "$PIDFILE")"
    pkill -P "$pid" 2>/dev/null || true
    kill "$pid" 2>/dev/null || true
  fi
  pkill -f "apps/web/src/main.ts" 2>/dev/null || pkill -f "src/main.ts" 2>/dev/null || true
  rm -f "$PIDFILE"
  echo "stopped"
}

start() {
  if running; then echo "already running: http://localhost:$PORT"; return; fi
  command -v pnpm >/dev/null || { echo "pnpm not found. Install Node >= 22.12 and pnpm first."; exit 1; }
  node -e 'process.exit(+process.versions.node.split(".")[0] >= 22 ? 0 : 1)' 2>/dev/null || {
    echo "node does not run or is older than 22. If you saw 'libsimdjson' errors, fix Homebrew node with: brew reinstall simdjson node"
    exit 1
  }
  [[ -d node_modules ]] || pnpm install
  echo "building the web app..."
  make --no-print-directory ui-build
  local root; root="$(pwd)"
  local extra=""
  [[ "${1:-}" == "mock" ]] && extra="HEIRLINE_WEB_MODE=mock HEIRLINE_PRIVY_APP_ID="
  (cd apps/web && env $extra PORT="$PORT" nohup ./node_modules/.bin/tsx src/main.ts >"$root/$LOG" 2>&1 & echo $! >"$root/$PIDFILE")
  for _ in $(seq 1 40); do
    curl -fs -o /dev/null "http://localhost:$PORT/" && { echo "running (${1:-testnet}): http://localhost:$PORT"; echo "stop with: ./run.sh stop"; return; }
    sleep 0.5
  done
  echo "did not start, see $LOG"; tail -20 "$LOG"; exit 1
}

case "${1:-}" in
  start) start "${2:-}" ;;
  stop) stop ;;
  status) running && echo "running: http://localhost:$PORT" || echo "not running" ;;
  *) echo "usage: ./run.sh start [mock] | stop | status"; exit 1 ;;
esac

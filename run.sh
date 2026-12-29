#!/usr/bin/env bash
# Heirline: start / stop / status for the whole project (web app + relayer, in testnet mode).
#   ./run.sh setup          one time: check tools, create and fund the two testnet accounts, onboard the pool CLI
#   ./run.sh fund-pool [n]  one time: put n XLM (default 10) into the private pool for the owner account
#   ./run.sh start          Stellar testnet web app on http://localhost:8788
#   ./run.sh stop
#   ./run.sh status
set -euo pipefail
cd "$(dirname "$0")"
PORT="${PORT:-8788}"
LOG=".run/web.log"
PIDFILE=".run/web.pid"
mkdir -p .run
# Optional settings live in .env (copy .env.example). Values already set in your shell win.
if [[ -f .env ]]; then set -a; . ./.env; set +a; fi
OWNER_ALIAS="${HEIRLINE_SPP_ACCOUNT:-heirline-dev}"
RELAYER_ALIAS="${HEIRLINE_SPP_SIGN_AS:-heirline-relayer}"
POOL_XLM="CCVQ542UHTVJ7IMRH4A4X5IPPY5FTOHONQLFXBKRAOTSQBIIBW7RR3ZI"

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
  (cd apps/web && env PORT="$PORT" nohup ./node_modules/.bin/tsx src/main.ts >"$root/$LOG" 2>&1 & echo $! >"$root/$PIDFILE")
  for _ in $(seq 1 40); do
    curl -fs -o /dev/null "http://localhost:$PORT/" && { echo "running (testnet): http://localhost:$PORT"; echo "stop with: ./run.sh stop"; return; }
    sleep 0.5
  done
  echo "did not start, see $LOG"; tail -20 "$LOG"; exit 1
}

need() { command -v "$1" >/dev/null || { echo "missing: $1. $2"; exit 1; }; }

setup() {
  need node "Install Node 22.12 or newer."
  need pnpm "Install pnpm: https://pnpm.io/installation"
  need stellar "Install the Stellar CLI 30.0.1: https://developers.stellar.org/docs/tools/cli/install-cli"
  need spp "Install the SPP CLI: curl -fsSL https://nethermindeth.github.io/stellar-private-payments/install.sh | sh"
  for a in "$OWNER_ALIAS" "$RELAYER_ALIAS"; do
    if stellar keys address "$a" >/dev/null 2>&1; then echo "account $a: exists"
    else echo "account $a: creating and funding on testnet"; stellar keys generate "$a" --network testnet --fund; fi
  done
  echo "pool CLI: run 'spp onboard' once if you have not (it shows the SPP disclaimer, you accept it yourself)"
  echo "next: ./run.sh fund-pool   then   ./run.sh start"
}

fund_pool() {
  need spp "Install the SPP CLI (see ./run.sh setup)"
  local n="${1:-10}"
  echo "depositing $n XLM from $OWNER_ALIAS into the testnet XLM pool (takes a few minutes, it builds a zero-knowledge proof)"
  spp deposit "$POOL_XLM" "$n" --account "$OWNER_ALIAS" --sign-as "$OWNER_ALIAS"
}

case "${1:-}" in
  setup) setup ;;
  fund-pool) fund_pool "${2:-10}" ;;
  start) start ;;
  stop) stop ;;
  status) running && echo "running: http://localhost:$PORT" || echo "not running" ;;
  *) echo "usage: ./run.sh setup | fund-pool [xlm] | start | stop | status"; exit 1 ;;
esac

#!/usr/bin/env bash
# ============================================================
#  Lyze Viewer — One-shot start script
#  Usage:  bash start.sh          (development, with hot-reload)
#          bash start.sh --prod   (production build + serve)
# ============================================================

set -euo pipefail

# ── Colours ──────────────────────────────────────────────────
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
RESET='\033[0m'

info()    { echo -e "${CYAN}[INFO]${RESET}  $*"; }
success() { echo -e "${GREEN}[OK]${RESET}    $*"; }
warn()    { echo -e "${YELLOW}[WARN]${RESET}  $*"; }
error()   { echo -e "${RED}[ERROR]${RESET} $*" >&2; }
step()    { echo -e "\n${BOLD}══ $* ${RESET}"; }

# ── Mode flag ────────────────────────────────────────────────
PROD=false
for arg in "$@"; do
  [[ "$arg" == "--prod" ]] && PROD=true
done

# ── Trap: kill child processes on exit ───────────────────────
PIDS=()
cleanup() {
  if [[ ${#PIDS[@]} -gt 0 ]]; then
    echo ""
    info "Shutting down servers…"
    for pid in "${PIDS[@]}"; do
      kill "$pid" 2>/dev/null || true
    done
  fi
}
trap cleanup EXIT INT TERM

# ============================================================
# STEP 1 — Check prerequisites
# ============================================================
step "Step 1 / 4 — Checking prerequisites"

# Node.js
if ! command -v node &>/dev/null; then
  error "Node.js not found. Install Node 18+ from https://nodejs.org and re-run this script."
  exit 1
fi
NODE_VER=$(node --version | sed 's/v//')
NODE_MAJOR=$(echo "$NODE_VER" | cut -d. -f1)
if [[ "$NODE_MAJOR" -lt 18 ]]; then
  error "Node.js 18+ required (found v$NODE_VER). Please upgrade."
  exit 1
fi
success "Node.js v$NODE_VER"

# pnpm — use corepack (built into Node 18+) so the version declared in
# package.json#packageManager is always honoured without a manual install.
if ! command -v pnpm &>/dev/null; then
  info "Enabling pnpm via corepack (bundled with Node.js)…"
  if corepack enable pnpm 2>/dev/null; then
    hash -r 2>/dev/null || true
  fi
fi
# Fallback: install pnpm globally via npm if corepack didn't work
if ! command -v pnpm &>/dev/null; then
  warn "corepack unavailable — falling back to: npm install -g pnpm"
  npm install -g pnpm
  export PATH="$(npm config get prefix)/bin:$PATH"
  hash -r 2>/dev/null || true
fi
if ! command -v pnpm &>/dev/null; then
  error "Could not install pnpm. Please install it manually and re-run this script."
  error "  npm install -g pnpm"
  exit 1
fi
success "pnpm $(pnpm --version)"

# Ollama (optional — warn only)
if ! command -v ollama &>/dev/null; then
  warn "Ollama binary not found on PATH."
  warn "  Install from https://ollama.com/download and start with: ollama serve"
  warn "  Continuing — you can still run the app but AI features won't work until Ollama is running."
else
  # Check that the daemon is reachable
  if curl -sf http://localhost:11434/api/version &>/dev/null; then
    success "Ollama is running ($(ollama --version 2>/dev/null || echo 'version unknown'))"
  else
    warn "Ollama is installed but the server doesn't appear to be running."
    warn "  Start it with: ollama serve"
  fi
fi

# ============================================================
# STEP 2 — Install dependencies
# ============================================================
step "Step 2 / 4 — Installing dependencies"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

pnpm install
success "All dependencies installed"

# Rebuild native modules if their compiled binaries are missing.
# This is needed after moving/renaming the project folder.
SQLITE_DIR="$SCRIPT_DIR/node_modules/.pnpm/better-sqlite3@9.6.0/node_modules/better-sqlite3"
CANVAS_DIR="$SCRIPT_DIR/node_modules/.pnpm/canvas@3.2.3/node_modules/canvas"
if [[ -d "$SQLITE_DIR" && ! -f "$SQLITE_DIR/build/Release/better_sqlite3.node" ]]; then
  info "Compiling better-sqlite3 native module…"
  (cd "$SQLITE_DIR" && npm rebuild 2>/dev/null) && success "  better-sqlite3 compiled" || warn "  better-sqlite3 rebuild failed (database may not work)"
fi
if [[ -d "$CANVAS_DIR" && ! -f "$CANVAS_DIR/build/Release/canvas.node" ]]; then
  info "Compiling canvas native module…"
  (cd "$CANVAS_DIR" && npm rebuild 2>/dev/null) && success "  canvas compiled" || warn "  canvas rebuild failed (PDF rendering degraded)"
fi

# ============================================================
# STEP 3 — Build shared package
# ============================================================
step "Step 3 / 4 — Building shared package"

cd "$SCRIPT_DIR/packages/shared"
pnpm run build
cd "$SCRIPT_DIR"
success "Shared package ready"

# ============================================================
# STEP 4 — Start servers
# ============================================================
step "Step 4 / 4 — Starting servers"

# Clear stale processes on the ports we need so re-runs never hit EADDRINUSE
for port in 3232 5173 4173; do
  if fuser "$port/tcp" &>/dev/null 2>&1; then
    info "Freeing port $port from previous run…"
    fuser -k "$port/tcp" 2>/dev/null || true
    sleep 0.3
  fi
done

if $PROD; then
  # ── Production mode ────────────────────────────────────────
  info "Building backend…"
  cd "$SCRIPT_DIR/packages/backend"
  pnpm run build
  success "Backend built → packages/backend/dist/"

  info "Building frontend…"
  cd "$SCRIPT_DIR/packages/frontend"
  pnpm run build
  success "Frontend built → packages/frontend/dist/"

  # Start backend in background
  cd "$SCRIPT_DIR/packages/backend"
  info "Starting backend on http://localhost:3232 …"
  node dist/index.js &
  PIDS+=($!)

  # Serve frontend with vite preview
  cd "$SCRIPT_DIR/packages/frontend"
  info "Serving frontend on http://localhost:4173 …"
  pnpm run preview --port 4173 --host &
  PIDS+=($!)

  echo ""
  echo -e "${GREEN}${BOLD}┌─────────────────────────────────────────┐"
  echo -e "│   Lyze Viewer — production mode         │"
  echo -e "│                                         │"
  echo -e "│   Frontend  →  http://localhost:4173    │"
  echo -e "│   Backend   →  http://localhost:3232    │"
  echo -e "│                                         │"
  echo -e "│   Press Ctrl+C to stop                  │"
  echo -e "└─────────────────────────────────────────┘${RESET}"
else
  # ── Development mode (hot-reload) ──────────────────────────
  cd "$SCRIPT_DIR/packages/backend"
  info "Starting backend (tsx watch) on http://localhost:3232 …"
  pnpm run dev &
  PIDS+=($!)

  cd "$SCRIPT_DIR/packages/frontend"
  info "Starting frontend (Vite HMR) on http://localhost:5173 …"
  pnpm run dev &
  PIDS+=($!)

  # Give servers a moment to initialise
  sleep 2

  echo ""
  echo -e "${GREEN}${BOLD}┌─────────────────────────────────────────┐"
  echo -e "│   Lyze Viewer — development mode        │"
  echo -e "│                                         │"
  echo -e "│   Frontend  →  http://localhost:5173    │"
  echo -e "│   Backend   →  http://localhost:3232    │"
  echo -e "│                                         │"
  echo -e "│   Changes are hot-reloaded.             │"
  echo -e "│   Press Ctrl+C to stop both servers.    │"
  echo -e "└─────────────────────────────────────────┘${RESET}"
fi

# Wait for all background processes — exits when either dies
wait "${PIDS[@]}"

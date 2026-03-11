#!/bin/bash
set -e

echo "=== Bloomberg Terminal Clone — Startup ==="
echo ""

# Ensure we're running from the project root
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Step 1: Check prerequisites
echo "[1/4] Checking prerequisites..."
if ! command -v node &> /dev/null; then
  echo "ERROR: Node.js is not installed. Install Node.js 18+ from https://nodejs.org"
  exit 1
fi
if ! command -v npm &> /dev/null; then
  echo "ERROR: npm is not installed."
  exit 1
fi
NODE_VERSION=$(node -v | sed 's/v//' | cut -d. -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
  echo "ERROR: Node.js 18+ required (found $(node -v))"
  exit 1
fi
echo "  Node.js $(node -v), npm $(npm -v)"
echo ""

# Step 2: Install dependencies
echo "[2/4] Installing dependencies..."
npm install
echo ""

# Step 3: Set up environment and data directory
echo "[3/4] Setting up environment..."
mkdir -p data

if [ ! -f .env.local ]; then
  if [ -f .env.example ]; then
    # Enable mock data by default so the app works without API keys
    sed 's/USE_MOCK_DATA=false/USE_MOCK_DATA=true/' .env.example > .env.local
    echo "  Created .env.local from template (mock data enabled)"
    echo "  Add API keys to .env.local for live market data"
  else
    echo "  WARNING: .env.example not found — creating minimal .env.local"
    cat > .env.local <<'EOF'
NEXT_PUBLIC_WS_URL=http://localhost:3001
DATABASE_PATH=./data/bloomberg.db
USE_MOCK_DATA=true
PORT=3000
WS_PORT=3001
EOF
  fi
else
  echo "  .env.local already exists — skipping"
fi
echo ""

# Step 4: Start the application
echo "[4/4] Starting servers..."
echo "  Next.js dev server: http://localhost:${PORT:-3000}"
echo "  Socket.IO server:   http://localhost:${WS_PORT:-3001}"
echo ""
echo "Open http://localhost:3000 in your browser."
echo "Press Ctrl+C to stop all servers."
echo ""

# Run both Next.js dev server and Socket.IO WebSocket server concurrently
npm run dev:all

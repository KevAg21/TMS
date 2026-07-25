#!/bin/bash
# TMS – Transport Management System Starter

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo ""
echo "🚆 ============================================"
echo "   Transport Management System (TMS)"
echo "============================================"

# Install deps if missing
if [ ! -f "$SCRIPT_DIR/backend/node_modules/.bin/nodemon" ] 2>/dev/null; then
  echo "📦 Installiere Backend-Abhängigkeiten..."
  cd "$SCRIPT_DIR/backend" && npm install
fi

if [ ! -f "$SCRIPT_DIR/frontend/node_modules/.bin/vite" ] 2>/dev/null; then
  echo "📦 Installiere Frontend-Abhängigkeiten..."
  cd "$SCRIPT_DIR/frontend" && npm install
fi

echo ""
echo "🟢 Starte Backend (Port 3001)..."
cd "$SCRIPT_DIR/backend" && node server.js &
BACKEND_PID=$!

sleep 2

echo "🟢 Starte Frontend (Port 5173)..."
cd "$SCRIPT_DIR/frontend" && npm run dev &
FRONTEND_PID=$!

echo ""
echo "✅ TMS läuft!"
echo "   🌐 Frontend: http://localhost:5173"
echo "   🔧 Backend:  http://localhost:3001/api/health"
echo "   👤 Login:    admin / admin123"
echo ""
echo "   Beenden mit: Ctrl+C"
echo ""

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" INT TERM

wait

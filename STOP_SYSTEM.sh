#!/bin/bash

# Stop Integrity Command Center - Backend (Docker) + Dashboard (Next.js dev server)
# Use this when you want to shut down the full deployment.

set -e

PROJECT_DIR="/Users/saketgande/Desktop/Integrity_Command_Center"
DASHBOARD_PORT="${DASHBOARD_PORT:-3003}"

cd "$PROJECT_DIR"

echo "=========================================="
echo "Integrity Command Center - Shutting Down"
echo "=========================================="
echo ""

# 1. Stop the Next.js dashboard (saa-s-fraud-dashboard) if running
echo "Step 1: Stopping Dashboard (port $DASHBOARD_PORT)"
if lsof -ti:$DASHBOARD_PORT > /dev/null 2>&1; then
    lsof -ti:$DASHBOARD_PORT | xargs kill -9 2>/dev/null || true
    echo "   ✅ Dashboard stopped (freed port $DASHBOARD_PORT)"
else
    echo "   ℹ️  No process on port $DASHBOARD_PORT (dashboard not running)"
fi

# Also check 3000 in case dashboard was started there
if lsof -ti:3000 > /dev/null 2>&1; then
    echo "   ℹ️  Process on port 3000 - leave it if that's another app, or run: lsof -ti:3000 | xargs kill -9"
fi

echo ""

# 2. Stop Docker services (backend)
echo "Step 2: Stopping Backend (Docker)"
if docker ps > /dev/null 2>&1; then
    docker-compose down
    echo "   ✅ Docker services stopped"
else
    echo "   ℹ️  Docker not running or no containers"
fi

echo ""
echo "=========================================="
echo "✅ Shutdown Complete"
echo "=========================================="
echo ""
echo "To start again:"
echo "  ./START_SYSTEM.sh"
echo ""
echo "Or manually:"
echo "  docker-compose up -d                    # Backend only"
echo "  cd saa-s-fraud-dashboard && npm run dev   # Dashboard (use PORT=3003 if 3000 is busy)"
echo ""

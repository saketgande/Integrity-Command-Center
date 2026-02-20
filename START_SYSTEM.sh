#!/bin/bash

# Start Docker (backend) and Frontend (SaaS Dashboard)

set -e

PROJECT_DIR="/Users/saketgande/Desktop/Integrity_Command_Center"
DASHBOARD_DIR="$PROJECT_DIR/saa-s-fraud-dashboard"
DASHBOARD_PORT=3003

cd "$PROJECT_DIR"

echo "=========================================="
echo "Integrity Command Center"
echo "=========================================="
echo ""

# 1. Docker
if ! docker ps > /dev/null 2>&1; then
    echo "❌ Docker is not running. Start Docker Desktop and try again."
    exit 1
fi

echo "🐳 Starting Docker..."
docker-compose up -d
echo "✅ Docker started"
echo ""

# 2. Frontend
if lsof -ti:$DASHBOARD_PORT > /dev/null 2>&1; then
    lsof -ti:$DASHBOARD_PORT | xargs kill -9 2>/dev/null || true
    sleep 1
fi

echo "🚀 Starting Frontend..."
cd "$DASHBOARD_DIR"

if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install --legacy-peer-deps
fi

if [ ! -f ".env.local" ]; then
    echo "NEXT_PUBLIC_API_URL=" > .env.local
fi

export PORT=$DASHBOARD_PORT
echo ""
echo "✅ Dashboard: http://localhost:$DASHBOARD_PORT"
echo "✅ API:       http://localhost:8080"
echo ""
npm run dev

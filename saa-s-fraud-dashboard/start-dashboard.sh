#!/bin/bash

# Start the SaaS Fraud Dashboard
# This script will:
# 1. Install dependencies if needed
# 2. Start the Next.js development server

cd "$(dirname "$0")"

echo "==================================="
echo "Starting SaaS Fraud Dashboard"
echo "==================================="
echo ""

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ Failed to install dependencies"
        exit 1
    fi
    echo "✅ Dependencies installed"
    echo ""
fi

# Check if .env.local exists
if [ ! -f ".env.local" ]; then
    echo "📝 Creating .env.local file..."
    echo "NEXT_PUBLIC_API_URL=http://localhost:8080" > .env.local
    echo "✅ Environment file created"
    echo ""
fi

echo "🚀 Starting development server..."
echo ""
echo "Dashboard will be available at: http://localhost:3000"
echo "API Gateway expected at: http://localhost:8080"
echo ""
echo "Press Ctrl+C to stop"
echo ""

npm run dev

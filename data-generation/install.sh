#!/bin/bash

# Installation script for data generation dependencies

echo "========================================="
echo "Installing Data Generation Dependencies"
echo "========================================="
echo ""

# Check if Python 3 is installed
if ! command -v python3 &> /dev/null; then
    echo "❌ Python 3 is not installed. Please install Python 3.11+"
    exit 1
fi

echo "✅ Python 3 found: $(python3 --version)"
echo ""

# Create virtual environment (optional but recommended)
echo "Creating virtual environment..."
python3 -m venv venv

# Activate virtual environment
if [ -f "venv/bin/activate" ]; then
    source venv/bin/activate
    echo "✅ Virtual environment activated"
else
    echo "⚠️  Virtual environment creation failed, continuing without it..."
fi

echo ""

# Install dependencies
echo "Installing Python dependencies..."
pip install --upgrade pip
pip install -r requirements.txt

echo ""
echo "========================================="
echo "✅ Installation Complete"
echo "========================================="
echo ""
echo "Next steps:"
echo "  1. Verify database is running: docker ps | grep icc-postgres"
echo "  2. Run data generation: python load_all.py"
echo ""

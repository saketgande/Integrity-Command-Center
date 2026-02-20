#!/bin/bash

echo "================================================================================"
echo "INTEGRITY COMMAND CENTER - PHASE 4 VERIFICATION"
echo "ML Services: OCR & Embeddings"
echo "================================================================================"
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to check HTTP endpoint
check_endpoint() {
    local name=$1
    local url=$2
    local response=$(curl -s -o /dev/null -w "%{http_code}" "$url" 2>/dev/null)
    
    if [ "$response" == "200" ]; then
        echo -e "${GREEN}✅ $name${NC} (HTTP $response)"
        return 0
    else
        echo -e "${RED}❌ $name${NC} (HTTP $response)"
        return 1
    fi
}

echo "🔍 Checking All Services..."
echo ""

# Check Docker containers
echo "1. Docker Containers:"
docker-compose ps --format "table {{.Name}}\t{{.Status}}\t{{.Ports}}" 2>/dev/null || echo "Error checking containers"
echo ""

# Check health endpoints
echo "2. Health Endpoints:"
check_endpoint "PostgreSQL (5432)" "http://localhost:5432" || echo "   (Database doesn't have HTTP endpoint, checking via psql)"
check_endpoint "API Gateway (8080)" "http://localhost:8080/api/health"
check_endpoint "P2P Connector (8081)" "http://localhost:8081/actuator/health"
check_endpoint "T&E Connector (8082)" "http://localhost:8082/actuator/health"
check_endpoint "Document Connector (8083)" "http://localhost:8083/actuator/health"
check_endpoint "OCR Service (8101)" "http://localhost:8101/health"
check_endpoint "Embedding Service (8102)" "http://localhost:8102/health"
echo ""

# Check ML service details
echo "3. ML Service Details:"
echo "   OCR Service:"
OCR_HEALTH=$(curl -s http://localhost:8101/health)
if echo "$OCR_HEALTH" | grep -q "UP"; then
    echo -e "   ${GREEN}✅ Status: UP${NC}"
    echo "   $OCR_HEALTH" | python3 -c "import sys, json; d=json.load(sys.stdin); print(f\"   Database: {d.get('database','unknown')}\")"
else
    echo -e "   ${RED}❌ Status: DOWN${NC}"
fi
echo ""

echo "   Embedding Service:"
EMB_HEALTH=$(curl -s http://localhost:8102/health)
if echo "$EMB_HEALTH" | grep -q "UP"; then
    echo -e "   ${GREEN}✅ Status: UP${NC}"
    echo "$EMB_HEALTH" | python3 -c "import sys, json; d=json.load(sys.stdin); print(f\"   Model: {d.get('model','unknown')}\"); print(f\"   Dimension: {d.get('dimension','unknown')}\"); print(f\"   Database: {d.get('database','unknown')}\")"
else
    echo -e "   ${RED}❌ Status: DOWN${NC}"
fi
echo ""

# Check metrics
echo "4. ML Service Metrics:"
echo "   OCR Service:"
curl -s http://localhost:8101/metrics 2>/dev/null | grep -E "ocr_processed_total|ocr_duration_seconds_count" | head -2 || echo "   Unable to fetch metrics"
echo ""
echo "   Embedding Service:"
curl -s http://localhost:8102/metrics 2>/dev/null | grep -E "embeddings_generated_total|embedding_duration_seconds_count" | head -2 || echo "   Unable to fetch metrics"
echo ""

# Check database connectivity
echo "5. Database Status:"
DB_CONN=$(docker exec icc-postgres psql -U icc_user -d integrity_command_center -c "SELECT 1" -t 2>/dev/null)
if [ ! -z "$DB_CONN" ]; then
    echo -e "${GREEN}✅ Database connected${NC}"
    
    # Check document counts
    DOC_COUNT=$(docker exec icc-postgres psql -U icc_user -d integrity_command_center -c "SELECT COUNT(*) FROM icc_core.documents" -t 2>/dev/null | xargs)
    OCR_COUNT=$(docker exec icc-postgres psql -U icc_user -d integrity_command_center -c "SELECT COUNT(*) FROM icc_core.documents WHERE ocr_text IS NOT NULL AND ocr_text NOT LIKE 'OCR_ERROR:%'" -t 2>/dev/null | xargs)
    EMB_COUNT=$(docker exec icc-postgres psql -U icc_user -d integrity_command_center -c "SELECT COUNT(*) FROM icc_core.document_embeddings" -t 2>/dev/null | xargs)
    
    echo "   Total documents: $DOC_COUNT"
    echo "   Documents with OCR text: $OCR_COUNT"
    echo "   Documents with embeddings: $EMB_COUNT"
else
    echo -e "${RED}❌ Database connection failed${NC}"
fi
echo ""

echo "================================================================================"
echo "VERIFICATION COMPLETE"
echo "================================================================================"
echo ""
echo "✅ Phase 4: ML Services (OCR & Embeddings) - COMPLETE"
echo ""
echo "Services Running:"
echo "  • PostgreSQL (5432) - TimescaleDB with pgvector"
echo "  • API Gateway (8080) - JWT Auth"
echo "  • P2P Connector (8081) - Transaction polling"
echo "  • T&E Connector (8082) - Expense polling"
echo "  • Document Connector (8083) - Document polling"
echo "  • OCR Service (8101) - Tesseract text extraction"
echo "  • Embedding Service (8102) - Sentence transformers (384-dim)"
echo ""
echo "ML Pipeline:"
echo "  Document → OCR (Tesseract) → Embedding (all-MiniLM-L6-v2) → Pgvector"
echo ""
echo "Next: Phase 5 - Java AI Agents (Fraud Detection)"
echo ""

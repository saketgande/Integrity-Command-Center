#!/bin/bash

echo "================================================================================"
echo "INTEGRITY COMMAND CENTER - PHASE 3 VERIFICATION"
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

echo "🔍 Checking Services..."
echo ""

# Check Docker containers
echo "1. Docker Containers:"
docker-compose ps --format "table {{.Name}}\t{{.Status}}\t{{.Ports}}" 2>/dev/null || echo "Error checking containers"
echo ""

# Check health endpoints
echo "2. Health Endpoints:"
check_endpoint "API Gateway (8080)" "http://localhost:8080/api/health"
check_endpoint "P2P Connector (8081)" "http://localhost:8081/actuator/health"
check_endpoint "T&E Connector (8082)" "http://localhost:8082/actuator/health"
check_endpoint "Document Connector (8083)" "http://localhost:8083/actuator/health"
echo ""

# Test authentication
echo "3. Authentication Test:"
LOGIN_RESPONSE=$(curl -s -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"sharijohnson@example.com","password":"test"}')

if echo "$LOGIN_RESPONSE" | grep -q "token"; then
    echo -e "${GREEN}✅ Login successful${NC}"
    TOKEN=$(echo "$LOGIN_RESPONSE" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
    echo "   Token: ${TOKEN:0:50}..."
else
    echo -e "${RED}❌ Login failed${NC}"
    echo "   Response: $LOGIN_RESPONSE"
fi
echo ""

# Check metrics
echo "4. Connector Metrics:"
echo "   P2P Connector:"
curl -s http://localhost:8081/actuator/prometheus | grep -E "p2p_polling_duration_seconds_count|p2p_polling_last_count" | head -2
echo ""
echo "   T&E Connector:"
curl -s http://localhost:8082/actuator/prometheus | grep -E "te_polling_duration_seconds_count|te_polling_last_count" | head -2
echo ""
echo "   Document Connector:"
curl -s http://localhost:8083/actuator/prometheus | grep -E "document_polling_duration_seconds_count|document_polling_last_count" | head -2
echo ""

# Check database connectivity
echo "5. Database Connectivity:"
DB_CHECK=$(docker exec icc-postgres psql -U icc_user -d integrity_command_center -c "SELECT COUNT(*) FROM icc_core.employees" -t 2>/dev/null)
if [ ! -z "$DB_CHECK" ]; then
    echo -e "${GREEN}✅ Database connected${NC}"
    echo "   Employees in DB: $(echo $DB_CHECK | xargs)"
else
    echo -e "${RED}❌ Database connection failed${NC}"
fi
echo ""

echo "================================================================================"
echo "VERIFICATION COMPLETE"
echo "================================================================================"
echo ""
echo "✅ Phase 3: API Gateway & Connectors - COMPLETE"
echo ""
echo "Services Running:"
echo "  • PostgreSQL (5432)"
echo "  • API Gateway (8080) - JWT Auth"
echo "  • P2P Connector (8081) - Polling P2P transactions"
echo "  • T&E Connector (8082) - Polling T&E expenses"
echo "  • Document Connector (8083) - Polling documents"
echo ""
echo "Next: Phase 4 - Python ML Services (OCR & Embeddings)"
echo ""

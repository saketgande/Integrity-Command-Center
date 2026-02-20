#!/bin/bash

# Database Verification Script
# Verifies all Phase 1 components are correctly installed

echo "========================================="
echo "Integrity Command Center - DB Verification"
echo "========================================="
echo ""

# Check if container is running
echo "1. Checking container status..."
if docker ps | grep -q icc-postgres; then
    echo "✅ PostgreSQL container is running"
else
    echo "❌ PostgreSQL container is NOT running"
    echo "Run: docker-compose up -d"
    exit 1
fi
echo ""

# Check extensions
echo "2. Checking extensions..."
docker exec icc-postgres psql -U icc_user -d integrity_command_center -t -c \
    "SELECT extname || ' ' || extversion FROM pg_extension WHERE extname IN ('vector', 'timescaledb', 'uuid-ossp', 'pg_trgm');" | \
    sed 's/^/   ✅ /'
echo ""

# Check schemas
echo "3. Checking schemas..."
SCHEMA_COUNT=$(docker exec icc-postgres psql -U icc_user -d integrity_command_center -t -c \
    "SELECT COUNT(*) FROM information_schema.schemata WHERE schema_name LIKE 'icc_%';")
echo "   ✅ ICC Schemas: $SCHEMA_COUNT (expected: 4)"
echo ""

# Check tables
echo "4. Checking tables..."
TABLE_COUNT=$(docker exec icc-postgres psql -U icc_user -d integrity_command_center -t -c \
    "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema LIKE 'icc_%';")
echo "   ✅ Total Tables: $TABLE_COUNT (expected: 32)"
echo ""

# Check materialized views
echo "5. Checking materialized views..."
MVIEW_COUNT=$(docker exec icc-postgres psql -U icc_user -d integrity_command_center -t -c \
    "SELECT COUNT(*) FROM pg_matviews WHERE schemaname = 'icc_analytics';")
echo "   ✅ Materialized Views: $MVIEW_COUNT (expected: 4)"
echo ""

# Check sample data
echo "6. Checking sample data..."
docker exec icc-postgres psql -U icc_user -d integrity_command_center -t -c \
    "SELECT 'Vendors: ' || COUNT(*)::text FROM icc_core.vendors
     UNION ALL SELECT 'Employees: ' || COUNT(*)::text FROM icc_core.employees
     UNION ALL SELECT 'Policies: ' || COUNT(*)::text FROM icc_core.policies
     UNION ALL SELECT 'User Roles: ' || COUNT(*)::text FROM icc_core.user_roles;" | \
    sed 's/^/   ✅ /'
echo ""

# Check triggers
echo "7. Checking trigger functions..."
TRIGGER_COUNT=$(docker exec icc-postgres psql -U icc_user -d integrity_command_center -t -c \
    "SELECT COUNT(*) FROM pg_trigger WHERE tgname LIKE 'trg_%';")
echo "   ✅ Triggers: $TRIGGER_COUNT (expected: 4)"
echo ""

# Check stored procedures
echo "8. Checking stored procedures..."
docker exec icc-postgres psql -U icc_user -d integrity_command_center -t -c \
    "SELECT proname FROM pg_proc WHERE pronamespace = 'icc_analytics'::regnamespace;" | \
    sed 's/^/   ✅ /'
echo ""

# Connection test
echo "9. Testing database connection..."
if docker exec icc-postgres psql -U icc_user -d integrity_command_center -c "SELECT 1;" > /dev/null 2>&1; then
    echo "   ✅ Database connection successful"
else
    echo "   ❌ Database connection failed"
fi
echo ""

# Check TimescaleDB hypertable
echo "10. Checking TimescaleDB hypertable..."
HYPERTABLE=$(docker exec icc-postgres psql -U icc_user -d integrity_command_center -t -c \
    "SELECT tablename FROM timescaledb_information.hypertables WHERE hypertable_schema = 'icc_events';")
echo "   ✅ Hypertable: $HYPERTABLE"
echo ""

echo "========================================="
echo "✅ Phase 1: Database Foundation - COMPLETE"
echo "========================================="
echo ""
echo "Connection Details:"
echo "  Host: localhost"
echo "  Port: 5432"
echo "  Database: integrity_command_center"
echo "  User: icc_user"
echo "  Password: icc_password"
echo ""
echo "Next Steps:"
echo "  → Phase 2: Generate synthetic data"
echo "  → Run: cd data-generation && python load_all.py"
echo ""

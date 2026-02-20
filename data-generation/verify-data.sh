#!/bin/bash

# Data Verification Script - Check generated synthetic data

echo "========================================="
echo "Data Generation Verification"
echo "========================================="
echo ""

echo "1. Master Data Counts:"
docker exec icc-postgres psql -U icc_user -d integrity_command_center -t -c "
SELECT '   Vendors: ' || COUNT(*)::text FROM icc_core.vendors
UNION ALL SELECT '   Employees: ' || COUNT(*)::text FROM icc_core.employees  
UNION ALL SELECT '   User Roles: ' || COUNT(*)::text FROM icc_core.user_roles
UNION ALL SELECT '   Policies: ' || COUNT(*)::text FROM icc_core.policies;
"
echo ""

echo "2. Transactional Data Counts:"
docker exec icc-postgres psql -U icc_user -d integrity_command_center -t -c "
SELECT '   Purchase Orders: ' || COUNT(*)::text FROM icc_core.purchase_orders
UNION ALL SELECT '   Goods Receipts: ' || COUNT(*)::text FROM icc_core.goods_receipts
UNION ALL SELECT '   P2P Transactions: ' || COUNT(*)::text FROM icc_core.transactions WHERE transaction_type = 'P2P'
UNION ALL SELECT '   T&E Transactions: ' || COUNT(*)::text FROM icc_core.transactions WHERE transaction_type = 'T&E'
UNION ALL SELECT '   Total Transactions: ' || COUNT(*)::text FROM icc_core.transactions
UNION ALL SELECT '   Documents: ' || COUNT(*)::text FROM icc_core.documents;
"
echo ""

echo "3. Fraud Pattern Verification:"
docker exec icc-postgres psql -U icc_user -d integrity_command_center -t -c "
SELECT '   Duplicate Invoices: ' || COUNT(*)::text
FROM (
    SELECT invoice_number, vendor_id, COUNT(*) as dups
    FROM icc_core.transactions
    WHERE transaction_type = 'P2P' AND invoice_number IS NOT NULL
    GROUP BY invoice_number, vendor_id
    HAVING COUNT(*) > 1
) sub

UNION ALL

SELECT '   Policy Violations (>$10K): ' || COUNT(*)::text
FROM icc_core.transactions
WHERE amount > 10000

UNION ALL

SELECT '   SoD Violations: ' || COUNT(*)::text
FROM icc_core.transactions
WHERE created_by = approved_by AND approved_by IS NOT NULL

UNION ALL

SELECT '   Three-Way Mismatches: ' || COUNT(*)::text
FROM icc_core.transactions t
JOIN icc_core.goods_receipts gr ON t.po_id = gr.po_id
WHERE t.amount != gr.amount;
"
echo ""

echo "4. Feature Store Status:"
docker exec icc-postgres psql -U icc_user -d integrity_command_center -t -c "
SELECT '   Vendor Features: ' || COUNT(*)::text FROM icc_analytics.vendor_features
UNION ALL SELECT '   Behavioral Features: ' || COUNT(*)::text FROM icc_analytics.behavioral_features
UNION ALL SELECT '   High Risk Vendors (score>60): ' || COUNT(*)::text FROM icc_analytics.vendor_features WHERE risk_score > 60;
"
echo ""

echo "5. Date Range:"
docker exec icc-postgres psql -U icc_user -d integrity_command_center -t -c "
SELECT '   Earliest Transaction: ' || MIN(created_at)::text FROM icc_core.transactions
UNION ALL SELECT '   Latest Transaction: ' || MAX(created_at)::text FROM icc_core.transactions;
"
echo ""

echo "========================================="
echo "✅ Phase 2: Data Generation - COMPLETE"
echo "========================================="
echo ""

# Data Generation - Synthetic Test Data

## Overview

This folder contains Python scripts to generate realistic synthetic data for the Integrity Command Center fraud detection system.

**Status:** Ready to run  
**Purpose:** Populate database with ~30,000 transactions, 200 vendors, 100 employees, and 5,000 documents with fraud patterns

---

## What Gets Generated

### Master Data
- **200 Vendors** - Company names, addresses, bank accounts, tax IDs
  - 95% active, 5% suspended/blacklisted
- **100 Employees** - Names, departments, positions, emails
  - With assigned roles (buyer, approver, receiver, finance, admin)

### Transactional Data
- **15,000 Purchase Orders** - Linked to vendors and buyers
  - 95% approved, 5% pending
- **~13,500 Goods Receipts** - Linked to approved POs (90%)
  - 95% amounts match PO, 5% mismatch (fraud)
- **20,000 P2P Transactions** - Invoices linked to POs
  - With fraud patterns injected
- **10,000 T&E Transactions** - Employee expense reports
  - With policy violations injected

### Documents
- **5,000 Invoice PDFs** - Realistic invoice documents
  - OCR-readable text
  - Metadata (file hash, OCR confidence, layout signature)

### Fraud Patterns Injected

| Fraud Type | Rate | Description |
|-----------|------|-------------|
| **Duplicate Invoices** | 5% | Same invoice number + vendor submitted twice |
| **Policy Violations** | 3% | Amount exceeds threshold limits |
| **SoD Violations** | 2% | Same person creates and approves transaction |
| **Three-Way Mismatch** | 2% | PO ≠ GR ≠ Invoice amounts |
| **Fast Approval** | 1% | Approved in <10 minutes (suspicious) |
| **Concentration** | 3% | 80%+ of buyer's spend with one vendor |
| **Statistical Anomalies** | 3% | Amounts >3 standard deviations from mean |
| **Duplicate Documents** | 5% | Same file hash (exact duplicate PDFs) |

**Total Fraud Records:** ~2,100 fraudulent transactions out of 30,000 (~7%)

---

## Prerequisites

```bash
# Install Python dependencies
pip install -r requirements.txt
```

**Dependencies:**
- faker (generate realistic fake data)
- pandas (data manipulation)
- numpy (numerical operations)
- psycopg2-binary (PostgreSQL driver)
- reportlab (PDF generation)
- Pillow (image handling)
- tqdm (progress bars)

---

## Usage

### Quick Start (Recommended)

```bash
# Run all generation steps in order
python load_all.py
```

**Execution time:** ~5-10 minutes depending on system

### Individual Scripts (Advanced)

```bash
# Generate vendors
python generate_vendors.py

# Generate employees and roles
python generate_employees.py

# Generate purchase orders and goods receipts
python generate_purchase_orders.py

# Generate transactions (requires POs to exist)
python generate_transactions.py

# Generate invoice PDFs (requires transactions to exist)
python generate_invoice_pdfs.py
```

---

## Output

### Database Tables Populated

```sql
-- Check data counts
SELECT 'vendors' as table, COUNT(*) FROM icc_core.vendors
UNION ALL SELECT 'employees', COUNT(*) FROM icc_core.employees
UNION ALL SELECT 'user_roles', COUNT(*) FROM icc_core.user_roles
UNION ALL SELECT 'purchase_orders', COUNT(*) FROM icc_core.purchase_orders
UNION ALL SELECT 'goods_receipts', COUNT(*) FROM icc_core.goods_receipts
UNION ALL SELECT 'transactions', COUNT(*) FROM icc_core.transactions
UNION ALL SELECT 'documents', COUNT(*) FROM icc_core.documents
UNION ALL SELECT 'document_metadata', COUNT(*) FROM icc_core.document_metadata;
```

**Expected Counts:**
- vendors: 200
- employees: 100
- user_roles: ~120-150
- purchase_orders: 15,000
- goods_receipts: ~13,500
- transactions: ~31,500 (20K P2P + 10K T&E + 1.5K duplicates)
- documents: ~5,250 (5K + 250 duplicates)
- document_metadata: ~5,250

### Generated Files

```
generated_invoices/
├── INV00000001.pdf
├── INV00000002.pdf
├── INV00000003.pdf
...
└── INV00005000.pdf
```

**Size:** ~100-150 MB total

---

## Configuration

Edit `config.py` to customize:

```python
# Data volumes
NUM_VENDORS = 200
NUM_EMPLOYEES = 100
NUM_PURCHASE_ORDERS = 15000
NUM_P2P_TRANSACTIONS = 20000
NUM_TE_TRANSACTIONS = 10000
NUM_INVOICE_PDFS = 5000

# Fraud injection rates
FRAUD_RATES = {
    'duplicate_invoices': 0.05,     # 5%
    'policy_violations': 0.03,      # 3%
    'sod_violations': 0.02,         # 2%
    'three_way_mismatch': 0.02,     # 2%
    'approval_speed_anomaly': 0.01, # 1%
    'concentration_patterns': 0.03, # 3%
    'statistical_anomalies': 0.03   # 3%
}

# Date range
START_DATE = END_DATE - timedelta(days=180)  # 6 months
```

---

## Files

```
data-generation/
├── config.py                       # Configuration parameters
├── db_helper.py                    # Database connection helpers
├── generate_vendors.py             # Generate 200 vendors
├── generate_employees.py           # Generate 100 employees + roles
├── generate_purchase_orders.py     # Generate 15K POs + GRNs
├── generate_transactions.py        # Generate 30K transactions with fraud
├── generate_invoice_pdfs.py        # Generate 5K invoice PDFs
├── load_all.py                     # Main script - runs everything
├── requirements.txt                # Python dependencies
└── README.md                       # This file
```

---

## Verification

### Check Data Quality

```sql
-- Check for duplicates (should find ~1,500)
SELECT invoice_number, vendor_id, COUNT(*) as count
FROM icc_core.transactions
WHERE transaction_type = 'P2P'
GROUP BY invoice_number, vendor_id
HAVING COUNT(*) > 1
ORDER BY count DESC
LIMIT 10;

-- Check policy violations (should find ~900)
SELECT COUNT(*) 
FROM icc_core.transactions
WHERE transaction_type = 'P2P' AND amount > 10000;

-- Check three-way mismatches (should find ~300)
SELECT COUNT(*)
FROM icc_core.transactions t
JOIN icc_core.purchase_orders po ON t.po_id = po.po_id
JOIN icc_core.goods_receipts gr ON po.po_id = gr.po_id
WHERE t.amount != gr.amount;

-- Check duplicate documents (should find ~250)
SELECT file_hash, COUNT(*) as count
FROM icc_core.document_metadata
GROUP BY file_hash
HAVING COUNT(*) > 1
LIMIT 10;

-- Check SoD violations (should find ~600)
SELECT COUNT(*)
FROM icc_core.transactions t
WHERE t.created_by = t.approved_by
  AND t.approved_by IS NOT NULL;
```

---

## Troubleshooting

### Connection Error
```bash
# Check if PostgreSQL is running
docker ps | grep icc-postgres

# If not, start it
cd .. && docker-compose up -d
```

### Import Error
```bash
# Install dependencies
pip install -r requirements.txt

# Or use virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### Slow Execution
- Normal execution time: 5-10 minutes
- Reduce data volumes in `config.py` if needed
- Use `batch_size=1000` in db_helper.py (already set)

### Duplicate Key Errors
```bash
# Clear existing data first
docker exec -it icc-postgres psql -U icc_user -d integrity_command_center -c "
TRUNCATE TABLE icc_core.transactions CASCADE;
TRUNCATE TABLE icc_core.purchase_orders CASCADE;
TRUNCATE TABLE icc_core.vendors CASCADE;
TRUNCATE TABLE icc_core.employees CASCADE;
"

# Then re-run
python load_all.py
```

---

## Next Steps

After successful data generation:

1. **Verify data counts** in PostgreSQL
2. **Update feature store** (done automatically by load_all.py)
3. **Proceed to Phase 3**: Build API Gateway and Data Connectors
4. **Test fraud detection** once agents are built

---

## Notes

- **Data is synthetic** - Names, addresses, amounts are all fake
- **Fraud patterns are intentional** - For testing fraud detection algorithms
- **PDFs are simple** - Real-world PDFs would have more variation
- **Reproducible** - Faker generates consistent data with same seed (optional)
- **Scalable** - Increase config values for more data (may take longer)

---

**Phase 2 Status:** Ready to execute  
**Expected Outcome:** ~30K transactions with ~7% fraud rate for testing

# Document-First Fraud Detection Flow

## Overview

The system now supports **document-first fraud detection**, where invoice documents can be uploaded/generated WITHOUT linked transactions, and the system will automatically:

1. Extract structured data from the document text
2. Create a transaction record from the extracted data
3. Run fraud checks on that transaction

This simulates a realistic invoice processing workflow where PDFs arrive first and need to be processed.

## Architecture

### Components

```
┌─────────────────────┐
│  Document (PDF/Text)│
│  (No Transaction)   │
└──────────┬──────────┘
           │
           ▼
┌────────────────────────────┐
│ Document Processor Service │  ← New service
│ - Polls for orphan docs    │
│ - Extracts fields (OCR)    │
│ - Creates transaction      │
└──────────┬─────────────────┘
           │
           ▼
┌──────────────────────┐
│  Transaction Record  │
│  (Linked to Doc)     │
└──────────┬───────────┘
           │
           ▼
┌────────────────────┐
│  Agents Run        │
│  Fraud Checks      │
└────────────────────┘
```

### Document Processor Service

**Location:** `document-processor-service/app.py`

**What it does:**
1. Polls `icc_core.documents` every 30 seconds
2. Finds documents where:
   - `transaction_id` is NULL OR
   - Linked transaction doesn't exist
3. Parses `extracted_text` to extract:
   - Invoice number
   - Vendor name
   - Employee name
   - Amount & currency
   - Transaction type
   - Status (pending/approved/paid)
   - Invoice date
4. Finds or creates vendor by name
5. Finds employee by name
6. Creates transaction record in `icc_core.transactions`
7. Links document to the new transaction
8. Agents then see the transaction and run fraud checks

**Field Extraction:** Uses regex to parse invoice text:
- `Invoice Number: INV202602093355` → extracts `INV202602093355`
- `TOTAL: GBP 26,415.20` → extracts amount & currency
- `VENDOR (BILL FROM)\n...\nWang, Klein and Meyer` → extracts vendor name
- And more...

## Data Generation Mix

The `continuous_generator.py` now creates 3 types of records:

| Type | Rate | Description | Fraud Checked? |
|------|------|-------------|----------------|
| **Document-only** | 20% | Only document (no transaction) | ✅ After document processor creates transaction |
| **Transaction + Invoice** | 32% | Transaction with linked invoice document | ✅ Immediately by agents |
| **Transaction only** | 48% | Transaction without documents | ✅ Immediately by agents |

### Flow Examples

**Document-Only (20%):**
1. Generator creates document in `icc_core.documents` with `transaction_id = NULL`
2. Document contains rich invoice text with all fields
3. Document Processor Service finds it (30s poll)
4. Extracts fields from text
5. Creates transaction record
6. Links document to transaction
7. Agents see transaction and run fraud checks

**Transaction + Invoice (32%):**
1. Generator creates transaction
2. Also creates linked invoice document
3. Agents immediately see transaction and run fraud checks

**Transaction Only (48%):**
1. Generator creates transaction
2. No document created
3. Agents immediately see transaction and run fraud checks

## Running the System

### Start All Services (including Document Processor)

```bash
docker-compose up -d
```

Check logs:
```bash
docker-compose logs -f document-processor-service
```

Expected output:
```
🚀 DOCUMENT PROCESSOR SERVICE STARTED
Database: postgres:5432/integrity_command_center
Poll Interval: 30 seconds
📄 Found 2 document-only records to process
✅ Created transaction abc123 from document def456
   Invoice: INV202602093355, Amount: GBP 26415.20, Vendor: Wang, Klein and Meyer
✨ Processed 2 document(s) → created transactions → agents will now fraud-check them
```

### Generate Document-Only Test Data

Run the continuous generator:
```bash
cd data-generation
source venv/bin/activate
python3 continuous_generator.py
```

Output shows:
```
✅ Inserted 5 transactions (2 with invoice docs) + 1 document-only
   → Document-only will be processed by document-processor → then fraud-checked
```

### Verify the Flow

1. **Check document-only records:**
   ```sql
   SELECT document_id, file_name, LEFT(extracted_text, 100)
   FROM icc_core.documents 
   WHERE transaction_id IS NULL;
   ```

2. **Wait 30 seconds** for document processor to run

3. **Check created transactions:**
   ```sql
   SELECT t.transaction_id, t.invoice_number, t.amount, t.currency, t.description
   FROM icc_core.transactions t
   WHERE description LIKE '%from document%';
   ```

4. **Check fraud detection results:**
   ```sql
   SELECT a.alert_type, a.severity, a.risk_score, t.invoice_number
   FROM icc_core.alerts a
   JOIN icc_core.transactions t ON a.transaction_id = t.transaction_id
   WHERE t.description LIKE '%from document%';
   ```

## Frontend View

In the **Fraud Transactions** page:

- **Structured Data Frauds table:** Shows transactions that were fraud-checked
- **Unstructured Data Frauds table:** Shows transactions with linked documents (including ones created from document-only)

Both tables show transactions created from document-only records once the document processor has processed them.

## Benefits

### Realistic Invoice Processing
- Mimics real-world workflows where invoices arrive as PDFs
- OCR text → structured data → fraud checks

### Flexible Data Sources
- Manual transaction entry (structured-first)
- Invoice upload (document-first)
- Both (hybrid validation)

### Comprehensive Fraud Detection
- All paths lead to fraud checks
- No data bypasses the fraud detection pipeline
- Document-only records are automatically processed

## Configuration

### Document Processor Service

Environment variables in `docker-compose.yml`:
- `POLL_INTERVAL`: How often to check for new documents (default: 30s)
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`: Database connection

### Data Generator

In `continuous_generator.py`:
```python
DOCUMENT_ONLY_RATE = 0.20  # 20% document-only
INVOICE_DOCUMENT_RATE = 0.40  # 40% of transactions get invoice docs
```

Adjust these to change the mix of data types generated.

## Troubleshooting

### Document Processor Not Running

```bash
docker-compose ps document-processor-service
docker-compose logs document-processor-service
```

If not healthy:
```bash
docker-compose restart document-processor-service
```

### Documents Not Being Processed

Check if OCR has extracted text:
```sql
SELECT document_id, ocr_status, 
       CASE WHEN extracted_text IS NULL THEN 'NULL' 
            WHEN extracted_text = '' THEN 'EMPTY' 
            ELSE 'HAS TEXT' END as text_status
FROM icc_core.documents 
WHERE transaction_id IS NULL;
```

If `extracted_text` is NULL, OCR hasn't run yet. Wait for OCR service or manually set `extracted_text`.

### Field Extraction Failing

Check document processor logs for warnings:
```bash
docker-compose logs document-processor-service | grep "Could not extract"
```

If invoice format doesn't match expected patterns, update regex patterns in `document-processor-service/app.py` → `extract_fields_from_invoice()`.

## Next Steps

### Enhancements
- **LLM-based extraction:** Replace regex with GPT/Claude for more flexible field extraction
- **Confidence scores:** Track extraction confidence and flag low-confidence fields
- **Manual review queue:** UI for reviewing/correcting extracted fields before creating transactions
- **Duplicate detection:** Check if invoice was already processed before creating transaction
- **Real PDF generation:** Generate actual PDF files (not just text) and have OCR extract from them

### Integration
- **Upload endpoint:** API endpoint to upload invoice PDFs
- **Email ingestion:** Process invoices from email attachments
- **Batch processing:** Process large volumes of historical invoices

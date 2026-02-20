#!/usr/bin/env python3
"""
Document Processor Service
Processes document-only records by extracting structured data and creating transactions
"""

import psycopg2
import time
import re
import uuid
from datetime import datetime
from decimal import Decimal
import logging

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# Database configuration
DB_CONFIG = {
    'host': 'postgres',
    'port': 5432,
    'database': 'integrity_command_center',
    'user': 'icc_user',
    'password': 'icc_password'
}

POLL_INTERVAL = 30  # seconds


def extract_fields_from_invoice(extracted_text):
    """
    Parse invoice text to extract structured fields.
    Returns dict with: invoice_number, amount, currency, vendor_name, employee_name, 
    department, transaction_type, status, invoice_date
    """
    fields = {}
    
    # Extract invoice number
    invoice_match = re.search(r'Invoice Number:\s*(\S+)', extracted_text)
    if invoice_match:
        fields['invoice_number'] = invoice_match.group(1)
    
    # Extract transaction type
    type_match = re.search(r'Transaction Type:\s*(\w+)', extracted_text)
    if type_match:
        fields['transaction_type'] = type_match.group(1)
    else:
        fields['transaction_type'] = 'P2P'  # default
    
    # Extract status
    status_match = re.search(r'Status:\s*(\w+)', extracted_text, re.IGNORECASE)
    if status_match:
        status = status_match.group(1).lower()
        fields['status'] = status if status in ['pending', 'approved', 'paid', 'rejected'] else 'pending'
    else:
        fields['status'] = 'pending'
    
    # Extract total amount and currency
    total_match = re.search(r'TOTAL:\s*(\w{3})\s*([\d,]+\.\d{2})', extracted_text)
    if total_match:
        fields['currency'] = total_match.group(1)
        amount_str = total_match.group(2).replace(',', '')
        fields['amount'] = Decimal(amount_str)
    else:
        # Try subtotal if total not found
        subtotal_match = re.search(r'Subtotal:\s*(\w{3})\s*([\d,]+\.\d{2})', extracted_text)
        if subtotal_match:
            fields['currency'] = subtotal_match.group(1)
            amount_str = subtotal_match.group(2).replace(',', '')
            fields['amount'] = Decimal(amount_str)
    
    # Extract vendor name
    vendor_match = re.search(r'VENDOR \(BILL FROM\)[^\n]*\n-+\n(.+?)\n', extracted_text)
    if vendor_match:
        fields['vendor_name'] = vendor_match.group(1).strip()
    
    # Extract employee name and department
    employee_match = re.search(r'BILL TO[^\n]*\n-+\n(.+?)\n', extracted_text)
    if employee_match:
        fields['employee_name'] = employee_match.group(1).strip()
    
    dept_match = re.search(r'Department:\s*(\w+)', extracted_text)
    if dept_match:
        fields['department'] = dept_match.group(1)
    
    # Extract requested by (fallback employee name)
    if 'employee_name' not in fields:
        requested_match = re.search(r'Requested by:\s*(.+?)\s*\(', extracted_text)
        if requested_match:
            fields['employee_name'] = requested_match.group(1).strip()
    
    # Extract approved by
    approved_match = re.search(r'Approved by:\s*(.+?)(?:\n|$)', extracted_text)
    if approved_match:
        approved_by_name = approved_match.group(1).strip()
        if approved_by_name != '—':
            fields['approved_by_name'] = approved_by_name
    
    # Extract invoice date
    date_match = re.search(r'Invoice Date:\s*(.+?)(?:\n|$)', extracted_text)
    if date_match:
        date_str = date_match.group(1).strip()
        try:
            # Try parsing date (format: February 09, 2026)
            fields['invoice_date'] = datetime.strptime(date_str, '%B %d, %Y')
        except:
            fields['invoice_date'] = datetime.now()
    else:
        fields['invoice_date'] = datetime.now()
    
    return fields


def find_or_create_vendor(cursor, vendor_name):
    """Find vendor by name or create a new one. Returns vendor_id."""
    if not vendor_name:
        return None
    
    # Try to find existing vendor by name
    cursor.execute("""
        SELECT vendor_id FROM icc_core.vendors 
        WHERE vendor_name = %s LIMIT 1
    """, (vendor_name,))
    result = cursor.fetchone()
    
    if result:
        return result[0]
    
    # Create new vendor
    vendor_id = str(uuid.uuid4())
    vendor_code = f"VEN{int(time.time())}"
    cursor.execute("""
        INSERT INTO icc_core.vendors (vendor_id, vendor_code, vendor_name, status)
        VALUES (%s, %s, %s, 'active')
    """, (vendor_id, vendor_code, vendor_name))
    
    logger.info(f"Created new vendor: {vendor_name} ({vendor_id})")
    return vendor_id


def find_employee_by_name(cursor, full_name):
    """Find employee by full name. Returns employee_id."""
    if not full_name:
        return None
    
    # Try exact match
    cursor.execute("""
        SELECT employee_id FROM icc_core.employees
        WHERE CONCAT(first_name, ' ', last_name) = %s LIMIT 1
    """, (full_name,))
    result = cursor.fetchone()
    
    if result:
        return result[0]
    
    # Try partial match on first and last name
    parts = full_name.split()
    if len(parts) >= 2:
        cursor.execute("""
            SELECT employee_id FROM icc_core.employees
            WHERE first_name = %s AND last_name = %s LIMIT 1
        """, (parts[0], parts[-1]))
        result = cursor.fetchone()
        if result:
            return result[0]
    
    # Return a random employee as fallback
    cursor.execute("SELECT employee_id FROM icc_core.employees ORDER BY RANDOM() LIMIT 1")
    result = cursor.fetchone()
    return result[0] if result else None


def create_transaction_from_document(cursor, document_id, fields):
    """Create a transaction record from extracted fields. Returns transaction_id."""
    
    transaction_id = str(uuid.uuid4())
    
    # Find or create vendor
    vendor_id = find_or_create_vendor(cursor, fields.get('vendor_name'))
    
    # Find employees
    employee_id = find_employee_by_name(cursor, fields.get('employee_name'))
    approved_by_id = find_employee_by_name(cursor, fields.get('approved_by_name'))
    
    # If no employee found, use random
    if not employee_id:
        cursor.execute("SELECT employee_id FROM icc_core.employees ORDER BY RANDOM() LIMIT 1")
        employee_id = cursor.fetchone()[0]
    
    # Build transaction record
    transaction_data = {
        'transaction_id': transaction_id,
        'transaction_type': fields.get('transaction_type', 'P2P'),
        'vendor_id': vendor_id,
        'employee_id': employee_id,
        'created_by': employee_id,
        'approved_by': approved_by_id,
        'amount': fields.get('amount', Decimal('0')),
        'currency': fields.get('currency', 'USD'),
        'invoice_number': fields.get('invoice_number', f'DOC-{document_id[:8]}'),
        'description': f"Transaction from document {document_id[:8]}",
        'status': fields.get('status', 'pending'),
        'created_at': fields.get('invoice_date', datetime.now()),
        'approved_at': fields.get('invoice_date') if fields.get('status') == 'approved' else None,
    }
    
    # Insert transaction
    query = """
        INSERT INTO icc_core.transactions (
            transaction_id, transaction_type, vendor_id, employee_id, created_by, approved_by,
            amount, currency, invoice_number, description, status, created_at, approved_at
        ) VALUES (
            %(transaction_id)s, %(transaction_type)s, %(vendor_id)s, %(employee_id)s, 
            %(created_by)s, %(approved_by)s, %(amount)s, %(currency)s, %(invoice_number)s, 
            %(description)s, %(status)s, %(created_at)s, %(approved_at)s
        )
    """
    cursor.execute(query, transaction_data)
    
    # Link document to transaction
    cursor.execute("""
        UPDATE icc_core.documents 
        SET transaction_id = %s 
        WHERE document_id = %s
    """, (transaction_id, document_id))
    
    logger.info(f"✅ Created transaction {transaction_id} from document {document_id[:8]}")
    logger.info(f"   Invoice: {transaction_data['invoice_number']}, Amount: {transaction_data['currency']} {transaction_data['amount']}, Vendor: {fields.get('vendor_name', 'Unknown')}")
    
    return transaction_id


def process_document_only_records(conn):
    """Find and process documents that don't have linked transactions."""
    cursor = conn.cursor()
    
    try:
        # Find documents without transactions (or where transaction doesn't exist)
        cursor.execute("""
            SELECT d.document_id, d.extracted_text, d.file_name
            FROM icc_core.documents d
            LEFT JOIN icc_core.transactions t ON d.transaction_id = t.transaction_id
            WHERE d.extracted_text IS NOT NULL 
              AND d.extracted_text != ''
              AND t.transaction_id IS NULL
            LIMIT 10
        """)
        
        documents = cursor.fetchall()
        
        if not documents:
            return 0
        
        logger.info(f"📄 Found {len(documents)} document-only records to process")
        
        processed = 0
        for doc_id, extracted_text, file_name in documents:
            try:
                # Extract structured fields
                fields = extract_fields_from_invoice(extracted_text)
                
                if not fields.get('invoice_number'):
                    logger.warning(f"⚠️  Could not extract invoice number from {file_name}, skipping")
                    continue
                
                # Create transaction
                create_transaction_from_document(cursor, doc_id, fields)
                processed += 1
                
            except Exception as e:
                logger.error(f"❌ Error processing document {doc_id}: {e}")
                conn.rollback()
                continue
        
        conn.commit()
        return processed
        
    except Exception as e:
        logger.error(f"Error in process_document_only_records: {e}")
        conn.rollback()
        return 0
    finally:
        cursor.close()


def main():
    logger.info("=" * 60)
    logger.info("🚀 DOCUMENT PROCESSOR SERVICE STARTED")
    logger.info("=" * 60)
    logger.info(f"Database: {DB_CONFIG['host']}:{DB_CONFIG['port']}/{DB_CONFIG['database']}")
    logger.info(f"Poll Interval: {POLL_INTERVAL} seconds")
    logger.info("=" * 60)
    
    while True:
        try:
            conn = psycopg2.connect(**DB_CONFIG)
            
            # Process document-only records
            processed = process_document_only_records(conn)
            
            if processed > 0:
                logger.info(f"✨ Processed {processed} document(s) → created transactions → agents will now fraud-check them")
            
            conn.close()
            
        except psycopg2.OperationalError as e:
            logger.error(f"Database connection error: {e}")
            logger.info("Retrying in 10 seconds...")
            time.sleep(10)
            continue
        except Exception as e:
            logger.error(f"Unexpected error: {e}")
        
        time.sleep(POLL_INTERVAL)


if __name__ == '__main__':
    main()

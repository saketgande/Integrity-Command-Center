#!/usr/bin/env python3
"""
Continuous Transaction Generator
Simulates real-time transaction streaming by inserting new transactions every 30 seconds
"""

import psycopg2
import random
import time
from datetime import datetime, timedelta
from decimal import Decimal
import uuid

# Database configuration
DB_CONFIG = {
    'host': 'localhost',
    'port': 5432,
    'database': 'integrity_command_center',
    'user': 'icc_user',
    'password': 'icc_password'
}

# Transaction types and patterns
TRANSACTION_TYPES = ['P2P', 'T&E']
STATUSES = ['pending', 'approved', 'paid', 'rejected']
CURRENCIES = ['USD', 'EUR', 'GBP']

# Fraud injection rates
FRAUD_RATE = 0.10  # 10% of transactions will have fraud indicators

# Data generation mix:
DOCUMENT_ONLY_RATE = 0.20  # 20% document-only (no transaction) - will be processed by document-processor-service
INVOICE_DOCUMENT_RATE = 0.40  # 40% of transactions also get invoice doc; 60% transaction only

def get_random_vendor(cursor):
    """Get a random vendor from database"""
    cursor.execute("SELECT vendor_id FROM icc_core.vendors ORDER BY RANDOM() LIMIT 1")
    result = cursor.fetchone()
    return result[0] if result else None

def get_random_employee(cursor):
    """Get a random employee from database"""
    cursor.execute("SELECT employee_id FROM icc_core.employees ORDER BY RANDOM() LIMIT 1")
    result = cursor.fetchone()
    return result[0] if result else None

def generate_invoice_number():
    """Generate a unique invoice number"""
    return f"INV{datetime.now().strftime('%Y%m%d')}{random.randint(1000, 9999)}"

def should_inject_fraud():
    """Decide if this transaction should have fraud indicators"""
    return random.random() < FRAUD_RATE

def generate_transaction(cursor):
    """Generate a single transaction"""
    
    transaction_type = random.choice(TRANSACTION_TYPES)
    vendor_id = get_random_vendor(cursor)
    employee_id = get_random_employee(cursor)
    approver_id = get_random_employee(cursor)
    
    if not vendor_id or not employee_id:
        print("Warning: Missing vendor or employee data")
        return None
    
    # Generate base transaction
    amount = Decimal(random.uniform(100, 50000)).quantize(Decimal('0.01'))
    invoice_number = generate_invoice_number()
    currency = random.choice(CURRENCIES)
    status = random.choices(STATUSES, weights=[0.3, 0.5, 0.15, 0.05])[0]
    
    # Inject fraud patterns
    inject_fraud = should_inject_fraud()
    fraud_type = None
    
    if inject_fraud:
        fraud_type = random.choice(['duplicate', 'high_amount', 'rapid_approval', 'sod_violation'])
        
        if fraud_type == 'duplicate':
            # Use an existing invoice number (duplicate) with SAME vendor
            cursor.execute("SELECT invoice_number FROM icc_core.transactions WHERE vendor_id = %s ORDER BY RANDOM() LIMIT 1", (vendor_id,))
            existing = cursor.fetchone()
            if existing:
                invoice_number = existing[0]
                print(f"🚨 Injecting DUPLICATE invoice: {invoice_number} for vendor {vendor_id}")
            else:
                # No existing invoices for this vendor, mark it for future duplicates
                invoice_number = f"DUP-{generate_invoice_number()}"
                print(f"🚨 Creating DUPLICATE seed invoice: {invoice_number}")
        
        elif fraud_type == 'high_amount':
            # Very high amount
            amount = Decimal(random.uniform(80000, 150000)).quantize(Decimal('0.01'))
            print(f"🚨 Injecting HIGH AMOUNT transaction: ${amount}")
        
        elif fraud_type == 'rapid_approval':
            # Approved immediately
            status = 'approved'
            print(f"🚨 Injecting RAPID APPROVAL transaction")
        
        elif fraud_type == 'sod_violation':
            # Same person creates and approves (Segregation of Duties violation)
            approver_id = employee_id
            status = 'approved'
            print(f"🚨 Injecting SOD VIOLATION: Employee {employee_id} created AND approved")
    
    # Calculate timestamps
    created_at = datetime.now()
    created_by = employee_id  # Person who created the transaction
    
    if status == 'approved':
        # Random approval time (1 min to 2 hours)
        if fraud_type == 'rapid_approval':
            approval_delay = random.randint(1, 5)  # 1-5 minutes (very fast)
        elif fraud_type == 'sod_violation':
            approval_delay = random.randint(10, 60)  # Normal time but same person
        else:
            approval_delay = random.randint(1, 120)
        approved_at = created_at + timedelta(minutes=approval_delay)
    else:
        approved_at = None
    
    transaction = {
        'transaction_id': str(uuid.uuid4()),
        'transaction_type': transaction_type,
        'vendor_id': vendor_id,
        'employee_id': created_by,
        'approved_by': approver_id if status == 'approved' else None,
        'amount': amount,
        'currency': currency,
        'invoice_number': invoice_number,
        'description': f'{transaction_type} Transaction - {invoice_number}',
        'status': status,
        'created_at': created_at,
        'approved_at': approved_at
    }
    
    return transaction

def insert_transaction(cursor, transaction):
    """Insert transaction into database"""
    
    query = """
        INSERT INTO icc_core.transactions (
            transaction_id, transaction_type, vendor_id, employee_id, created_by, approved_by,
            amount, currency, invoice_number, description, status, created_at, approved_at
        ) VALUES (
            %(transaction_id)s, %(transaction_type)s, %(vendor_id)s, %(employee_id)s, %(employee_id)s, %(approved_by)s,
            %(amount)s, %(currency)s, %(invoice_number)s, %(description)s, %(status)s, 
            %(created_at)s, %(approved_at)s
        )
    """
    
    cursor.execute(query, transaction)


def should_generate_document_only():
    """Decide if this should be document-only (no transaction row - document processor will create it)."""
    return random.random() < DOCUMENT_ONLY_RATE


def should_attach_invoice_document():
    """Decide if this transaction also gets a linked invoice document (unstructured data)."""
    return random.random() < INVOICE_DOCUMENT_RATE


def generate_standalone_document_data(cursor):
    """Generate data for document-only record (no transaction). Document processor will create transaction from this."""
    # Generate synthetic transaction data
    transaction_type = random.choice(TRANSACTION_TYPES)
    vendor_id = get_random_vendor(cursor)
    employee_id = get_random_employee(cursor)
    
    if not vendor_id or not employee_id:
        return None
    
    amount = Decimal(random.uniform(100, 50000)).quantize(Decimal('0.01'))
    invoice_number = generate_invoice_number()
    currency = random.choice(CURRENCIES)
    status = random.choices(STATUSES, weights=[0.3, 0.5, 0.15, 0.05])[0]
    created_at = datetime.now()
    
    # Fetch details for invoice
    cursor.execute("""
        SELECT vendor_name, address, city, country, tax_id, bank_account
        FROM icc_core.vendors WHERE vendor_id = %s
    """, (vendor_id,))
    vendor = cursor.fetchone()
    vendor_name = vendor[0] if vendor else 'Unknown Vendor'
    
    cursor.execute("""
        SELECT first_name, last_name, email, department
        FROM icc_core.employees WHERE employee_id = %s
    """, (employee_id,))
    employee = cursor.fetchone()
    employee_name = f"{employee[0]} {employee[1]}" if employee else 'Unknown Employee'
    
    return {
        'invoice_number': invoice_number,
        'amount': amount,
        'currency': currency,
        'transaction_type': transaction_type,
        'status': status,
        'vendor_name': vendor_name,
        'vendor_address': f"{vendor[1]}, {vendor[2]}, {vendor[3]}" if vendor and vendor[1] else '',
        'vendor_tax_id': vendor[4] if vendor and vendor[4] else '',
        'vendor_bank': vendor[5] if vendor and vendor[5] else '',
        'employee_name': employee_name,
        'employee_email': employee[2] if employee else '',
        'employee_dept': employee[3] if employee else '',
        'created_at': created_at,
    }


def insert_document_only(cursor, doc_data):
    """Insert document-only record (no transaction_id). Document processor service will create transaction from this."""
    document_id = str(uuid.uuid4())
    file_name = f"{doc_data['invoice_number']}.pdf"
    file_path = f"generated_invoices/{file_name}"
    file_size = random.randint(2000, 15000)
    created_at = doc_data['created_at']
    
    # Generate line items
    num_items = random.randint(2, 5)
    items_text = ""
    item_amounts = []
    for i in range(num_items):
        if i == num_items - 1:
            item_amt = doc_data['amount'] - sum(item_amounts)
        else:
            item_amt = Decimal(random.uniform(float(doc_data['amount']) * 0.15, float(doc_data['amount']) * 0.4)).quantize(Decimal('0.01'))
        item_amounts.append(item_amt)
        item_desc = random.choice([
            'Professional Services', 'Consulting Fee', 'Software License',
            'Equipment Purchase', 'Travel Expense', 'Training Services',
            'Maintenance Fee', 'Support Services', 'Project Milestone Payment'
        ])
        items_text += f"  {i+1}. {item_desc:35} {doc_data['currency']} {item_amt:>12,.2f}\n"
    
    subtotal = doc_data['amount']
    tax_rate = Decimal('0.08')
    tax_amount = (subtotal * tax_rate).quantize(Decimal('0.01'))
    total = subtotal + tax_amount
    
    extracted_text = f"""
═══════════════════════════════════════════════════════════════
                            INVOICE
═══════════════════════════════════════════════════════════════

Invoice Number: {doc_data['invoice_number']}
Invoice Date:   {created_at.strftime('%B %d, %Y')}
Transaction Type: {doc_data['transaction_type']}
Status:         {doc_data['status'].upper()}

───────────────────────────────────────────────────────────────
VENDOR (BILL FROM)
───────────────────────────────────────────────────────────────
{doc_data['vendor_name']}
{doc_data['vendor_address']}
{f"Tax ID: {doc_data['vendor_tax_id']}" if doc_data['vendor_tax_id'] else ''}
{f"Bank Account: {doc_data['vendor_bank']}" if doc_data['vendor_bank'] else ''}

───────────────────────────────────────────────────────────────
BILL TO
───────────────────────────────────────────────────────────────
{doc_data['employee_name']}
Department: {doc_data['employee_dept']}
Email: {doc_data['employee_email']}

───────────────────────────────────────────────────────────────
LINE ITEMS
───────────────────────────────────────────────────────────────
{items_text}
───────────────────────────────────────────────────────────────
Subtotal:                                {doc_data['currency']} {subtotal:>12,.2f}
Tax ({tax_rate*100:.0f}%):                                  {doc_data['currency']} {tax_amount:>12,.2f}
───────────────────────────────────────────────────────────────
TOTAL:                                   {doc_data['currency']} {total:>12,.2f}
═══════════════════════════════════════════════════════════════

Requested by: {doc_data['employee_name']} ({doc_data['employee_dept']})
Approved by:  —
Approved on:  Pending

Payment Terms: Net 30
Due Date: {(created_at + timedelta(days=30)).strftime('%B %d, %Y')}

Notes: Document-only record - transaction will be created by document processor

[Synthetic invoice document - document-only mode]
""".strip()
    
    query = """
        INSERT INTO icc_core.documents (
            document_id, transaction_id, file_path, file_name, file_type, file_size,
            extracted_text, ocr_status, created_at, processed_at
        ) VALUES (
            %s, NULL, %s, %s, %s, %s, %s, %s, %s, %s
        )
    """
    cursor.execute(query, (
        document_id, file_path, file_name, 'pdf', file_size,
        extracted_text, 'processed', created_at, created_at
    ))
    
    return document_id


def insert_invoice_document(cursor, transaction):
    """Insert an invoice document linked to this transaction (same transaction = structured + unstructured). Agents will see the transaction and run fraud checks."""
    document_id = str(uuid.uuid4())
    transaction_id = transaction['transaction_id']
    invoice_number = transaction['invoice_number']
    amount = transaction['amount']
    currency = transaction['currency']
    txn_type = transaction['transaction_type']
    created_at = transaction['created_at']
    status = transaction['status']
    
    # Fetch vendor details
    cursor.execute("""
        SELECT vendor_name, address, city, country, tax_id, bank_account
        FROM icc_core.vendors WHERE vendor_id = %s
    """, (transaction['vendor_id'],))
    vendor = cursor.fetchone()
    vendor_name = vendor[0] if vendor else 'Unknown Vendor'
    vendor_address = f"{vendor[1]}, {vendor[2]}, {vendor[3]}" if vendor and vendor[1] else ''
    vendor_tax_id = vendor[4] if vendor and vendor[4] else ''
    vendor_bank = vendor[5] if vendor and vendor[5] else ''
    
    # Fetch employee (requester) details
    cursor.execute("""
        SELECT first_name, last_name, email, department
        FROM icc_core.employees WHERE employee_id = %s
    """, (transaction['employee_id'],))
    employee = cursor.fetchone()
    employee_name = f"{employee[0]} {employee[1]}" if employee else 'Unknown Employee'
    employee_email = employee[2] if employee else ''
    employee_dept = employee[3] if employee else ''
    
    # Fetch approver details if approved
    approver_name = '—'
    if transaction.get('approved_by'):
        cursor.execute("""
            SELECT first_name, last_name
            FROM icc_core.employees WHERE employee_id = %s
        """, (transaction['approved_by'],))
        approver = cursor.fetchone()
        approver_name = f"{approver[0]} {approver[1]}" if approver else '—'
    
    # Generate realistic invoice line items (3-5 items for variety)
    num_items = random.randint(2, 5)
    item_amounts = []
    items_text = ""
    
    for i in range(num_items):
        if i == num_items - 1:
            # Last item gets remaining amount
            item_amt = amount - sum(item_amounts)
        else:
            # Random portion
            item_amt = Decimal(random.uniform(float(amount) * 0.15, float(amount) * 0.4)).quantize(Decimal('0.01'))
        item_amounts.append(item_amt)
        
        item_desc = random.choice([
            'Professional Services', 'Consulting Fee', 'Software License',
            'Equipment Purchase', 'Travel Expense', 'Training Services',
            'Maintenance Fee', 'Support Services', 'Project Milestone Payment'
        ])
        items_text += f"  {i+1}. {item_desc:35} {currency} {item_amt:>12,.2f}\n"
    
    subtotal = amount
    tax_rate = Decimal('0.08')  # 8% tax
    tax_amount = (subtotal * tax_rate).quantize(Decimal('0.01'))
    total = subtotal + tax_amount
    
    file_name = f"{invoice_number}.pdf"
    file_path = f"generated_invoices/{file_name}"
    file_size = random.randint(2000, 15000)
    
    # Build rich invoice text (like OCR would extract from a real PDF)
    extracted_text = f"""
═══════════════════════════════════════════════════════════════
                            INVOICE
═══════════════════════════════════════════════════════════════

Invoice Number: {invoice_number}
Invoice Date:   {created_at.strftime('%B %d, %Y')}
Transaction Type: {txn_type}
Status:         {status.upper()}

───────────────────────────────────────────────────────────────
VENDOR (BILL FROM)
───────────────────────────────────────────────────────────────
{vendor_name}
{vendor_address}
{f'Tax ID: {vendor_tax_id}' if vendor_tax_id else ''}
{f'Bank Account: {vendor_bank}' if vendor_bank else ''}

───────────────────────────────────────────────────────────────
BILL TO
───────────────────────────────────────────────────────────────
{employee_name}
Department: {employee_dept}
Email: {employee_email}

───────────────────────────────────────────────────────────────
LINE ITEMS
───────────────────────────────────────────────────────────────
{items_text}
───────────────────────────────────────────────────────────────
Subtotal:                                {currency} {subtotal:>12,.2f}
Tax ({tax_rate*100:.0f}%):                                  {currency} {tax_amount:>12,.2f}
───────────────────────────────────────────────────────────────
TOTAL:                                   {currency} {total:>12,.2f}
═══════════════════════════════════════════════════════════════

Requested by: {employee_name} ({employee_dept})
Approved by:  {approver_name}
Approved on:  {transaction['approved_at'].strftime('%B %d, %Y %I:%M %p') if transaction.get('approved_at') else 'Pending'}

Payment Terms: Net 30
Due Date: {(created_at + timedelta(days=30)).strftime('%B %d, %Y')}

Notes: {transaction.get('description', '')}

[Synthetic invoice document generated for fraud detection testing]
""".strip()
    query = """
        INSERT INTO icc_core.documents (
            document_id, transaction_id, file_path, file_name, file_type, file_size,
            extracted_text, ocr_status, created_at, processed_at
        ) VALUES (
            %s, %s, %s, %s, %s, %s, %s, %s, %s, %s
        )
    """
    cursor.execute(query, (
        document_id, transaction_id, file_path, file_name, 'pdf', file_size,
        extracted_text, 'processed', created_at, created_at
    ))

def main():
    """Main streaming loop"""
    
    print("=" * 60)
    print("🚀 CONTINUOUS TRANSACTION GENERATOR STARTED")
    print("=" * 60)
    print(f"Database: {DB_CONFIG['host']}:{DB_CONFIG['port']}/{DB_CONFIG['database']}")
    print(f"Interval: 30 seconds")
    print(f"Batch Size: 5-10 transactions per cycle")
    print(f"Fraud Rate: {FRAUD_RATE * 100}%")
    print(f"Document-only: {DOCUMENT_ONLY_RATE * 100:.0f}%  |  Transactions: {(1-DOCUMENT_ONLY_RATE) * 100:.0f}% (of which {INVOICE_DOCUMENT_RATE * 100:.0f}% get invoice docs)")
    print("=" * 60)
    print()
    
    cycle = 0
    total_generated = 0
    
    try:
        while True:
            cycle += 1
            batch_size = random.randint(5, 10)
            
            print(f"[Cycle {cycle}] {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
            print(f"  Generating {batch_size} transactions...")
            
            conn = psycopg2.connect(**DB_CONFIG)
            cursor = conn.cursor()
            
            tx_count = 0
            doc_count = 0
            doc_only_count = 0
            fraud_count = 0
            
            try:
                for i in range(batch_size):
                    # Decide: document-only OR transaction (with optional invoice doc)
                    if should_generate_document_only():
                        # 20%: Document-only (no transaction) - document processor will create transaction from it
                        doc_data = generate_standalone_document_data(cursor)
                        if doc_data:
                            insert_document_only(cursor, doc_data)
                            doc_only_count += 1
                            total_generated += 1
                    else:
                        # 80%: Create transaction
                        transaction = generate_transaction(cursor)
                        if transaction:
                            insert_transaction(cursor, transaction)
                            tx_count += 1
                            total_generated += 1
                            if '🚨' in str(transaction.get('invoice_number', '')):
                                fraud_count += 1
                            # For 40% of transactions, also link an invoice document (unstructured). Same transaction → agents will fraud-check it.
                            if should_attach_invoice_document():
                                insert_invoice_document(cursor, transaction)
                                doc_count += 1
                
                conn.commit()
                print(f"  ✅ Inserted {tx_count} transactions ({doc_count} with invoice docs) + {doc_only_count} document-only")
                print(f"     → Document-only will be processed by document-processor → then fraud-checked")
                if fraud_count > 0:
                    print(f"  🚨 {fraud_count} with fraud indicators")
                print(f"  📊 Total generated: {total_generated}")
                print()
                
            except Exception as e:
                print(f"  ❌ Error: {e}")
                conn.rollback()
            
            finally:
                cursor.close()
                conn.close()
            
            # Wait 30 seconds before next batch
            print(f"  ⏳ Waiting 30 seconds...")
            print()
            time.sleep(30)
    
    except KeyboardInterrupt:
        print()
        print("=" * 60)
        print("🛑 Generator stopped by user")
        print(f"📊 Total transactions generated: {total_generated}")
        print("=" * 60)
    
    except Exception as e:
        print(f"❌ Fatal error: {e}")

if __name__ == "__main__":
    main()

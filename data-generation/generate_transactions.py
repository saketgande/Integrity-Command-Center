"""
Generate P2P and T&E transactions with fraud patterns injected
"""
from faker import Faker
import uuid
import random
from datetime import datetime, timedelta
from config import (NUM_P2P_TRANSACTIONS, NUM_TE_TRANSACTIONS, 
                    START_DATE, END_DATE, FRAUD_RATES)
from db_helper import get_connection, insert_batch, query_data
import logging
import hashlib

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

fake = Faker()

T_E_CATEGORIES = ['meal', 'hotel', 'airfare', 'car_rental', 'taxi', 'conference', 'supplies']
POLICY_LIMITS = {'meal': 75, 'hotel': 200, 'taxi': 50, 'supplies': 100}


def get_purchase_orders(conn):
    """Get all approved purchase orders"""
    query = """
        SELECT po_id, po_number, vendor_id, buyer_id, total_amount, created_date, approved_date
        FROM icc_core.purchase_orders 
        WHERE status = 'approved'
    """
    results = query_data(conn, query)
    return results


def get_vendor_ids(conn):
    """Get active vendor IDs"""
    query = "SELECT vendor_id FROM icc_core.vendors WHERE status = 'active'"
    results = query_data(conn, query)
    return [r[0] for r in results]


def get_employee_ids(conn):
    """Get active employee IDs"""
    query = "SELECT employee_id FROM icc_core.employees WHERE status = 'active'"
    results = query_data(conn, query)
    return [r[0] for r in results]


def get_employee_roles(conn):
    """Get employee roles for SoD checks"""
    query = "SELECT employee_id, role FROM icc_core.user_roles"
    results = query_data(conn, query)
    
    # Build dict of employee -> list of roles
    employee_roles = {}
    for emp_id, role in results:
        if emp_id not in employee_roles:
            employee_roles[emp_id] = []
        employee_roles[emp_id].append(role)
    
    return employee_roles


def generate_p2p_transactions(purchase_orders, vendor_ids, employee_ids, employee_roles, 
                               num_transactions=NUM_P2P_TRANSACTIONS):
    """Generate P2P transactions linked to purchase orders"""
    logger.info(f"Generating {num_transactions} P2P transactions...")
    
    transactions = []
    duplicate_tracker = {}  # Track for duplicate injection
    
    # Select random POs for transactions
    selected_pos = random.choices(purchase_orders, k=num_transactions)
    
    for i, po in enumerate(selected_pos):
        transaction_id = str(uuid.uuid4())
        invoice_number = f"INV{i+1:08d}"
        po_id, po_number, vendor_id, buyer_id, po_amount, po_created, po_approved = po
        
        # Amount usually matches PO, sometimes varies
        if random.random() < 0.90:
            amount = float(po_amount)
        else:
            variance = random.uniform(-0.05, 0.05)
            amount = round(float(po_amount) * (1 + variance), 2)
        
        currency = 'USD'
        description = fake.sentence()
        status = random.choices(['pending', 'approved', 'paid'], weights=[0.05, 0.15, 0.80])[0]
        
        created_by = buyer_id
        approved_by = None
        created_at = po_approved + timedelta(days=random.randint(1, 10))
        approved_at = None
        paid_at = None
        
        # Set approval times
        if status in ['approved', 'paid']:
            # Normal approval: 1-3 days
            if random.random() > FRAUD_RATES['approval_speed_anomaly']:
                approval_days = random.randint(1, 3)
                approval_hours = random.randint(8, 48)
                approved_at = created_at + timedelta(days=approval_days, hours=random.randint(0, approval_hours))
            else:
                # FRAUD: Suspiciously fast approval (<10 minutes)
                approval_minutes = random.randint(1, 9)
                approved_at = created_at + timedelta(minutes=approval_minutes)
            
            approved_by = random.choice(employee_ids)
            
            # FRAUD: SoD violation (same person creates and approves)
            if random.random() < FRAUD_RATES['sod_violations']:
                # Check if created_by has both buyer and approver roles
                if created_by in employee_roles:
                    if 'buyer' in employee_roles[created_by] and 'approver' in employee_roles[created_by]:
                        approved_by = created_by  # Same person!
        
        if status == 'paid' and approved_at is not None:
            paid_at = approved_at + timedelta(days=random.randint(1, 7))
        
        # FRAUD: Policy violation (amount over threshold)
        if random.random() < FRAUD_RATES['policy_violations']:
            amount = round(random.uniform(10000, 25000), 2)  # Over $10k limit
        
        transaction = (
            transaction_id,
            'P2P',
            invoice_number,
            po_id,
            vendor_id,
            None,  # employee_id (not used for P2P)
            amount,
            currency,
            description,
            None,  # category (not used for P2P)
            status,
            created_by,
            approved_by,
            created_at,
            approved_at,
            paid_at,
            None  # metadata
        )
        transactions.append(transaction)
        
        # Track for duplicate injection
        key = f"{vendor_id}_{invoice_number}"
        duplicate_tracker[key] = transaction
    
    # FRAUD: Inject duplicate invoices
    num_duplicates = int(num_transactions * FRAUD_RATES['duplicate_invoices'])
    logger.info(f"Injecting {num_duplicates} duplicate invoices...")
    
    duplicate_transactions = random.sample(transactions, num_duplicates)
    for orig_txn in duplicate_transactions:
        # Create duplicate with different transaction_id but same invoice_number + vendor
        dup_txn = list(orig_txn)
        dup_txn[0] = str(uuid.uuid4())  # New transaction_id
        # Different date but within partition range (add 10-45 days max)
        new_date = orig_txn[13] + timedelta(days=random.randint(10, 45))
        # Ensure it's before END_DATE
        if new_date > END_DATE:
            new_date = orig_txn[13] + timedelta(days=random.randint(5, 15))
        dup_txn[13] = new_date
        transactions.append(tuple(dup_txn))
    
    logger.info(f"Generated {len(transactions)} P2P transactions (including {num_duplicates} duplicates)")
    return transactions


def generate_te_transactions(employee_ids, num_transactions=NUM_TE_TRANSACTIONS):
    """Generate T&E (Travel & Expense) transactions"""
    logger.info(f"Generating {num_transactions} T&E transactions...")
    
    transactions = []
    
    for i in range(num_transactions):
        transaction_id = str(uuid.uuid4())
        invoice_number = f"EXP{i+1:08d}"
        employee_id = random.choice(employee_ids)
        
        category = random.choice(T_E_CATEGORIES)
        
        # Normal amount within policy
        if category in POLICY_LIMITS:
            policy_limit = POLICY_LIMITS[category]
            if random.random() > FRAUD_RATES['policy_violations']:
                amount = round(random.uniform(10, policy_limit * 0.9), 2)
            else:
                # FRAUD: Over policy limit
                amount = round(random.uniform(policy_limit * 1.2, policy_limit * 2), 2)
        else:
            amount = round(random.uniform(50, 500), 2)
        
        currency = 'USD'
        description = f"{category.replace('_', ' ').title()} expense - {fake.city()}"
        status = random.choices(['pending', 'approved', 'paid'], weights=[0.10, 0.20, 0.70])[0]
        
        created_by = employee_id
        created_at = fake.date_time_between(start_date=START_DATE, end_date=END_DATE)
        
        approved_by = None
        approved_at = None
        paid_at = None
        
        if status in ['approved', 'paid']:
            approved_by = random.choice(employee_ids)
            approved_at = created_at + timedelta(days=random.randint(1, 5))
        
        if status == 'paid':
            paid_at = approved_at + timedelta(days=random.randint(1, 10))
        
        transaction = (
            transaction_id,
            'T&E',
            invoice_number,
            None,  # po_id (not used for T&E)
            None,  # vendor_id (not used for T&E)
            employee_id,
            amount,
            currency,
            description,
            category,
            status,
            created_by,
            approved_by,
            created_at,
            approved_at,
            paid_at,
            None  # metadata
        )
        transactions.append(transaction)
    
    # FRAUD: Inject duplicate expenses (same receipt submitted twice)
    num_duplicates = int(num_transactions * FRAUD_RATES['duplicate_invoices'])
    logger.info(f"Injecting {num_duplicates} duplicate expenses...")
    
    duplicate_transactions = random.sample(transactions, num_duplicates)
    for orig_txn in duplicate_transactions:
        dup_txn = list(orig_txn)
        dup_txn[0] = str(uuid.uuid4())
        dup_txn[2] = f"EXP{len(transactions)+1:08d}"  # Different expense number
        # Different date but within range (add 7-30 days max)
        new_date = orig_txn[13] + timedelta(days=random.randint(7, 30))
        if new_date > END_DATE:
            new_date = orig_txn[13] + timedelta(days=random.randint(3, 10))
        dup_txn[13] = new_date
        transactions.append(tuple(dup_txn))
    
    logger.info(f"Generated {len(transactions)} T&E transactions (including {num_duplicates} duplicates)")
    return transactions


def load_transactions():
    """Load all transactions into database"""
    conn = get_connection()
    try:
        # Get reference data
        purchase_orders = get_purchase_orders(conn)
        vendor_ids = get_vendor_ids(conn)
        employee_ids = get_employee_ids(conn)
        employee_roles = get_employee_roles(conn)
        
        logger.info(f"Found {len(purchase_orders)} POs, {len(vendor_ids)} vendors, {len(employee_ids)} employees")
        
        # Generate P2P transactions
        p2p_transactions = generate_p2p_transactions(
            purchase_orders, vendor_ids, employee_ids, employee_roles
        )
        
        # Generate T&E transactions
        te_transactions = generate_te_transactions(employee_ids)
        
        # Combine all transactions
        all_transactions = p2p_transactions + te_transactions
        
        # Insert into database
        columns = [
            'transaction_id', 'transaction_type', 'invoice_number', 'po_id', 'vendor_id',
            'employee_id', 'amount', 'currency', 'description', 'category', 'status',
            'created_by', 'approved_by', 'created_at', 'approved_at', 'paid_at', 'metadata'
        ]
        
        insert_batch(conn, 'icc_core.transactions', columns, all_transactions, batch_size=1000)
        
        logger.info(f"✅ Loaded {len(all_transactions)} transactions into database")
        logger.info(f"   - P2P: {len(p2p_transactions)}")
        logger.info(f"   - T&E: {len(te_transactions)}")
        
        return all_transactions
        
    finally:
        conn.close()


if __name__ == '__main__':
    transactions = load_transactions()
    print(f"\n✅ Successfully generated {len(transactions)} transactions")

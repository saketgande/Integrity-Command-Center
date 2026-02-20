"""
Generate purchase orders and goods receipts
"""
from faker import Faker
import uuid
import random
from datetime import datetime, timedelta
from config import NUM_PURCHASE_ORDERS, START_DATE, END_DATE
from db_helper import get_connection, insert_batch, query_data
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

fake = Faker()


def get_vendor_ids(conn):
    """Get all vendor IDs from database"""
    query = "SELECT vendor_id FROM icc_core.vendors WHERE status = 'active'"
    results = query_data(conn, query)
    return [r[0] for r in results]


def get_employee_ids(conn):
    """Get all employee IDs from database"""
    query = "SELECT employee_id FROM icc_core.employees WHERE status = 'active'"
    results = query_data(conn, query)
    return [r[0] for r in results]


def generate_purchase_orders(vendor_ids, employee_ids, num_pos=NUM_PURCHASE_ORDERS):
    """Generate purchase orders"""
    logger.info(f"Generating {num_pos} purchase orders...")
    
    purchase_orders = []
    
    for i in range(num_pos):
        po_id = str(uuid.uuid4())
        po_number = f"PO{i+1:08d}"
        vendor_id = random.choice(vendor_ids)
        buyer_id = random.choice(employee_ids)
        
        # Amount between $100 and $50,000
        amount = round(random.uniform(100, 50000), 2)
        currency = 'USD'
        
        # 95% approved, 5% pending
        if random.random() < 0.95:
            status = 'approved'
            approved_by = random.choice(employee_ids)
        else:
            status = 'pending'
            approved_by = None
        
        created_by = buyer_id
        created_date = fake.date_time_between(start_date=START_DATE, end_date=END_DATE)
        
        # Approved 1-7 days after creation
        if status == 'approved':
            approved_date = created_date + timedelta(days=random.randint(1, 7))
        else:
            approved_date = None
        
        po = (
            po_id,
            po_number,
            vendor_id,
            buyer_id,
            amount,
            currency,
            status,
            created_by,
            approved_by,
            created_date,
            approved_date
        )
        purchase_orders.append(po)
    
    logger.info(f"Generated {len(purchase_orders)} purchase orders")
    return purchase_orders


def generate_goods_receipts(purchase_orders, employee_ids):
    """Generate goods receipts for approved POs"""
    logger.info(f"Generating goods receipts...")
    
    goods_receipts = []
    
    # Create GRN for 90% of approved POs
    approved_pos = [po for po in purchase_orders if po[6] == 'approved']
    pos_with_grn = random.sample(approved_pos, int(len(approved_pos) * 0.9))
    
    for i, po in enumerate(pos_with_grn):
        grn_id = str(uuid.uuid4())
        grn_number = f"GRN{i+1:08d}"
        po_id = po[0]
        po_amount = po[4]
        
        # 95% match PO amount, 5% mismatch (for fraud detection)
        if random.random() < 0.95:
            amount = po_amount
        else:
            # Mismatch: +/- 5-20%
            variance = random.uniform(0.05, 0.20)
            if random.random() < 0.5:
                amount = round(po_amount * (1 + variance), 2)
            else:
                amount = round(po_amount * (1 - variance), 2)
        
        quantity_received = random.randint(1, 1000)
        currency = 'USD'
        
        # Receipt 3-14 days after PO approval
        po_approved_date = po[10]
        receipt_date = po_approved_date + timedelta(days=random.randint(3, 14))
        
        # Received by: use actual employee (buyer or random employee)
        received_by = random.choice([po[3]] + employee_ids)  # buyer or random employee
        notes = fake.sentence() if random.random() < 0.2 else None
        
        grn = (
            grn_id,
            grn_number,
            po_id,
            quantity_received,
            amount,
            currency,
            receipt_date,
            received_by,
            notes
        )
        goods_receipts.append(grn)
    
    logger.info(f"Generated {len(goods_receipts)} goods receipts")
    return goods_receipts


def load_purchase_orders_and_grns():
    """Load POs and GRNs into database"""
    conn = get_connection()
    try:
        # Get vendor and employee IDs
        vendor_ids = get_vendor_ids(conn)
        employee_ids = get_employee_ids(conn)
        
        logger.info(f"Found {len(vendor_ids)} vendors and {len(employee_ids)} employees")
        
        # Generate and insert POs
        purchase_orders = generate_purchase_orders(vendor_ids, employee_ids)
        
        po_columns = [
            'po_id', 'po_number', 'vendor_id', 'buyer_id', 'total_amount', 
            'currency', 'status', 'created_by', 'approved_by', 'created_date', 'approved_date'
        ]
        insert_batch(conn, 'icc_core.purchase_orders', po_columns, purchase_orders)
        
        # Generate and insert GRNs
        goods_receipts = generate_goods_receipts(purchase_orders, employee_ids)
        
        grn_columns = [
            'grn_id', 'grn_number', 'po_id', 'quantity_received', 'amount', 
            'currency', 'receipt_date', 'received_by', 'notes'
        ]
        insert_batch(conn, 'icc_core.goods_receipts', grn_columns, goods_receipts)
        
        logger.info(f"✅ Loaded {len(purchase_orders)} POs and {len(goods_receipts)} GRNs into database")
        
        return purchase_orders, goods_receipts
        
    finally:
        conn.close()


if __name__ == '__main__':
    pos, grns = load_purchase_orders_and_grns()
    print(f"\n✅ Successfully generated {len(pos)} purchase orders and {len(grns)} goods receipts")

"""
Generate vendor master data
"""
from faker import Faker
import uuid
from datetime import datetime, timedelta
import random
from config import NUM_VENDORS
from db_helper import get_connection, insert_batch
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

fake = Faker()


def generate_vendors(num_vendors=NUM_VENDORS):
    """Generate vendor master data"""
    logger.info(f"Generating {num_vendors} vendors...")
    
    vendors = []
    vendor_names = set()
    
    # Ensure unique vendor names
    while len(vendor_names) < num_vendors:
        vendor_names.add(fake.company())
    
    vendor_names = list(vendor_names)
    
    for i, name in enumerate(vendor_names):
        vendor_id = str(uuid.uuid4())
        vendor_code = f"VEN{i+1:05d}"
        
        # 95% active, 5% suspended/blacklisted
        status_choice = random.random()
        if status_choice < 0.95:
            status = 'active'
        elif status_choice < 0.98:
            status = 'suspended'
        else:
            status = 'blacklisted'
        
        created_date = fake.date_time_between(start_date='-2y', end_date='-30d')
        
        vendor = (
            vendor_id,
            vendor_code,
            name,
            fake.street_address(),
            fake.city(),
            fake.country(),
            fake.iban(),
            fake.bothify('??########'),  # Tax ID
            status,
            created_date,
            created_date
        )
        vendors.append(vendor)
    
    logger.info(f"Generated {len(vendors)} vendors")
    return vendors


def load_vendors():
    """Load vendors into database"""
    vendors = generate_vendors()
    
    conn = get_connection()
    try:
        columns = [
            'vendor_id', 'vendor_code', 'vendor_name', 'address', 'city', 
            'country', 'bank_account', 'tax_id', 'status', 'created_date', 'updated_date'
        ]
        
        insert_batch(conn, 'icc_core.vendors', columns, vendors)
        
        logger.info(f"✅ Loaded {len(vendors)} vendors into database")
        
        # Return vendor IDs for use in other scripts
        return [v[0] for v in vendors]
        
    finally:
        conn.close()


if __name__ == '__main__':
    vendor_ids = load_vendors()
    print(f"\n✅ Successfully generated {len(vendor_ids)} vendors")

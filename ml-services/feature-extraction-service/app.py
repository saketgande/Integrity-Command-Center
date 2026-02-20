"""
Feature Extraction Service
Computes ML features for fraud detection from transaction data
"""

import os
import time
import asyncio
import psycopg2
from psycopg2 import sql
from psycopg2.extras import RealDictCursor
from datetime import datetime, timedelta
from typing import Dict, List, Optional
import logging

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Database configuration
DB_CONFIG = {
    'host': os.getenv('DB_HOST', 'postgres'),
    'port': int(os.getenv('DB_PORT', 5432)),
    'database': os.getenv('DB_NAME', 'integrity_command_center'),
    'user': os.getenv('DB_USER', 'icc_user'),
    'password': os.getenv('DB_PASSWORD', 'icc_password')
}

# Processing configuration
BATCH_SIZE = int(os.getenv('BATCH_SIZE', 100))
POLLING_INTERVAL = int(os.getenv('POLLING_INTERVAL', 10))  # seconds


def connect_db():
    """Create database connection"""
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        conn.autocommit = False
        logger.info("Database connection established")
        return conn
    except Exception as e:
        logger.error(f"Database connection failed: {e}")
        raise


def get_transactions_needing_features(conn) -> List[Dict]:
    """Get transactions that need feature extraction"""
    query = """
        SELECT 
            t.transaction_id,
            t.transaction_type,
            t.invoice_number,
            t.amount,
            t.currency,
            t.vendor_id,
            t.employee_id,
            t.created_by,
            t.approved_by,
            t.created_at,
            t.approved_at,
            t.paid_at,
            t.status
        FROM icc_core.transactions t
        LEFT JOIN icc_analytics.invoice_features f 
            ON t.transaction_id = f.transaction_id
        WHERE t.created_at > NOW() - INTERVAL '10 minutes'
          AND (f.transaction_id IS NULL OR f.updated_at IS NULL OR f.updated_at < t.created_at)
        ORDER BY t.created_at ASC
        LIMIT %s
    """
    
    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        cur.execute(query, (BATCH_SIZE,))
        return cur.fetchall()


def calculate_vendor_features(conn, vendor_id, current_date) -> Dict:
    """Calculate vendor-specific features"""
    query = """
        SELECT 
            COUNT(*) as transaction_count,
            AVG(amount) as avg_amount,
            STDDEV(amount) as std_dev_amount,
            MIN(created_at) as first_transaction_date,
            MAX(created_at) as last_transaction_date,
            COUNT(DISTINCT invoice_number) as unique_invoice_count
        FROM icc_core.transactions
        WHERE vendor_id = %s
          AND created_at < %s
          AND created_at > %s - INTERVAL '30 days'
    """
    
    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        cur.execute(query, (vendor_id, current_date, current_date))
        result = cur.fetchone()
        
        if not result or result['transaction_count'] == 0:
            return {
                'vendor_transaction_count': 0,
                'avg_transaction_amount': 0,
                'days_since_last_transaction': None,
                'unique_invoice_count': 0
            }
        
        days_since_last = None
        if result['last_transaction_date']:
            days_since_last = (current_date - result['last_transaction_date']).days
        
        return {
            'vendor_transaction_count': result['transaction_count'] or 0,
            'avg_transaction_amount': float(result['avg_amount']) if result['avg_amount'] else 0,
            'days_since_last_transaction': days_since_last,
            'unique_invoice_count': result['unique_invoice_count'] or 0
        }


def calculate_z_score(conn, vendor_id, amount) -> Optional[float]:
    """Calculate Z-score for transaction amount"""
    query = """
        SELECT 
            AVG(amount) as avg_amount,
            STDDEV(amount) as std_dev
        FROM icc_core.transactions
        WHERE vendor_id = %s
          AND amount IS NOT NULL
    """
    
    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        cur.execute(query, (vendor_id,))
        result = cur.fetchone()
        
        if not result or not result['std_dev'] or result['std_dev'] == 0:
            return 0.0
        
        avg = float(result['avg_amount'])
        std = float(result['std_dev'])
        
        z_score = (amount - avg) / std
        return round(z_score, 4)


def check_duplicate(conn, invoice_number, vendor_id, transaction_id) -> bool:
    """Check if invoice is a duplicate"""
    query = """
        SELECT COUNT(*) as count
        FROM icc_core.transactions
        WHERE invoice_number = %s
          AND vendor_id = %s
          AND transaction_id != %s
    """
    
    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        cur.execute(query, (invoice_number, vendor_id, transaction_id))
        result = cur.fetchone()
        return result['count'] > 0 if result else False


def calculate_approval_time(created_at, approved_at) -> Optional[int]:
    """Calculate approval time in minutes"""
    if not created_at or not approved_at:
        return None
    
    delta = approved_at - created_at
    return int(delta.total_seconds() / 60)


def check_sod_violation(created_by, approved_by) -> bool:
    """Check for Segregation of Duties violation"""
    if not created_by or not approved_by:
        return False
    return created_by == approved_by


def calculate_vendor_concentration(conn, vendor_id, employee_id) -> float:
    """Calculate buyer-vendor concentration score"""
    query = """
        SELECT 
            COUNT(*) as buyer_vendor_count,
            (SELECT COUNT(*) FROM icc_core.transactions WHERE employee_id = %s) as buyer_total
        FROM icc_core.transactions
        WHERE vendor_id = %s
          AND employee_id = %s
    """
    
    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        cur.execute(query, (employee_id, vendor_id, employee_id))
        result = cur.fetchone()
        
        if not result or result['buyer_total'] == 0:
            return 0.0
        
        concentration = (result['buyer_vendor_count'] / result['buyer_total']) * 100
        return round(concentration, 2)


def extract_features(conn, transaction: Dict) -> Dict:
    """Extract all features for a transaction"""
    transaction_id = transaction['transaction_id']
    vendor_id = transaction['vendor_id']
    employee_id = transaction['employee_id']
    amount = float(transaction['amount']) if transaction['amount'] else 0
    created_at = transaction['created_at']
    
    logger.info(f"Extracting features for transaction {transaction_id}")
    
    # Vendor features
    vendor_features = calculate_vendor_features(conn, vendor_id, created_at)
    
    # Z-score
    z_score = calculate_z_score(conn, vendor_id, amount)
    
    # Duplicate check
    is_duplicate = check_duplicate(
        conn, 
        transaction['invoice_number'], 
        vendor_id, 
        transaction_id
    )
    
    # Approval time
    approval_time = calculate_approval_time(
        transaction['created_at'],
        transaction['approved_at']
    )
    
    # Fast approval anomaly (< 10 minutes)
    approval_speed_anomaly = (
        approval_time is not None and approval_time < 10
    )
    
    # SoD violation
    sod_violation = check_sod_violation(
        transaction['created_by'],
        transaction['approved_by']
    )
    
    # Concentration scores
    vendor_concentration = calculate_vendor_concentration(
        conn, vendor_id, employee_id
    )
    
    # Frequency anomaly (more than 50 transactions in 30 days)
    frequency_anomaly = vendor_features['vendor_transaction_count'] > 50
    
    return {
        'transaction_id': transaction_id,
        'amount': amount,
        'vendor_transaction_count': vendor_features['vendor_transaction_count'],
        'avg_transaction_amount': vendor_features['avg_transaction_amount'],
        'days_since_last_transaction': vendor_features['days_since_last_transaction'],
        'unique_invoice_count': vendor_features['unique_invoice_count'],
        'z_score': z_score,
        'is_duplicate': is_duplicate,
        'approval_time_minutes': approval_time,
        'approval_speed_anomaly': approval_speed_anomaly,
        'sod_violation': sod_violation,
        'vendor_concentration_score': vendor_concentration,
        'frequency_anomaly': frequency_anomaly,
        'updated_at': datetime.now()
    }


def save_features(conn, features: Dict):
    """Save extracted features to database"""
    query = """
        INSERT INTO icc_analytics.invoice_features (
            transaction_id,
            amount,
            vendor_transaction_count,
            avg_transaction_amount,
            days_since_last_transaction,
            unique_invoice_count,
            z_score,
            is_duplicate,
            approval_time_minutes,
            approval_speed_anomaly,
            sod_violation,
            vendor_concentration_score,
            frequency_anomaly,
            updated_at
        ) VALUES (
            %(transaction_id)s,
            %(amount)s,
            %(vendor_transaction_count)s,
            %(avg_transaction_amount)s,
            %(days_since_last_transaction)s,
            %(unique_invoice_count)s,
            %(z_score)s,
            %(is_duplicate)s,
            %(approval_time_minutes)s,
            %(approval_speed_anomaly)s,
            %(sod_violation)s,
            %(vendor_concentration_score)s,
            %(frequency_anomaly)s,
            %(updated_at)s
        )
        ON CONFLICT (transaction_id)
        DO UPDATE SET
            amount = EXCLUDED.amount,
            vendor_transaction_count = EXCLUDED.vendor_transaction_count,
            avg_transaction_amount = EXCLUDED.avg_transaction_amount,
            days_since_last_transaction = EXCLUDED.days_since_last_transaction,
            unique_invoice_count = EXCLUDED.unique_invoice_count,
            z_score = EXCLUDED.z_score,
            is_duplicate = EXCLUDED.is_duplicate,
            approval_time_minutes = EXCLUDED.approval_time_minutes,
            approval_speed_anomaly = EXCLUDED.approval_speed_anomaly,
            sod_violation = EXCLUDED.sod_violation,
            vendor_concentration_score = EXCLUDED.vendor_concentration_score,
            frequency_anomaly = EXCLUDED.frequency_anomaly,
            updated_at = EXCLUDED.updated_at
    """
    
    with conn.cursor() as cur:
        cur.execute(query, features)
    conn.commit()


async def process_features():
    """Main feature extraction loop"""
    conn = connect_db()
    
    try:
        while True:
            try:
                transactions = get_transactions_needing_features(conn)
                
                if not transactions:
                    logger.debug("No transactions need feature extraction")
                    await asyncio.sleep(POLLING_INTERVAL)
                    continue
                
                logger.info(f"Processing {len(transactions)} transactions")
                
                for transaction in transactions:
                    try:
                        features = extract_features(conn, transaction)
                        save_features(conn, features)
                        logger.info(f"Features saved for transaction {features['transaction_id']}")
                    except Exception as e:
                        logger.error(f"Error processing transaction {transaction['transaction_id']}: {e}")
                        conn.rollback()
                
                logger.info("Feature extraction batch complete")
                
            except Exception as e:
                logger.error(f"Error in feature extraction loop: {e}")
                conn.rollback()
            
            await asyncio.sleep(POLLING_INTERVAL)
            
    finally:
        conn.close()
        logger.info("Database connection closed")


if __name__ == "__main__":
    logger.info("Starting Feature Extraction Service")
    logger.info(f"Database: {DB_CONFIG['host']}:{DB_CONFIG['port']}/{DB_CONFIG['database']}")
    logger.info(f"Batch size: {BATCH_SIZE}, Polling interval: {POLLING_INTERVAL}s")
    
    asyncio.run(process_features())

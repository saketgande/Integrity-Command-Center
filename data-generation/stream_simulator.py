#!/usr/bin/env python3
"""
Transaction Stream Simulator
Replays existing transactions as real-time data stream
"""

import psycopg2
from psycopg2.extras import RealDictCursor
import time
from datetime import datetime
import argparse

# Database configuration
DB_CONFIG = {
    'host': 'localhost',
    'port': 5432,
    'database': 'integrity_command_center',
    'user': 'icc_user',
    'password': 'icc_password'
}

def connect_db():
    """Connect to PostgreSQL database"""
    return psycopg2.connect(**DB_CONFIG)

def get_historical_transactions(conn, limit=None):
    """Fetch historical transactions to replay"""
    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        query = """
            SELECT 
                transaction_id,
                transaction_type,
                invoice_number,
                po_id,
                vendor_id,
                employee_id,
                amount,
                currency,
                description,
                category,
                status,
                created_by,
                approved_by,
                approved_at,
                paid_at,
                metadata
            FROM icc_core.transactions
            ORDER BY created_at ASC
        """
        if limit:
            query += f" LIMIT {limit}"
        
        cur.execute(query)
        return cur.fetchall()

def stream_transaction(conn, transaction, delay_ms=100):
    """Insert transaction with current timestamp to simulate real-time data"""
    with conn.cursor() as cur:
        # Insert with current timestamp
        insert_query = """
            INSERT INTO icc_core.transactions (
                transaction_id,
                transaction_type,
                invoice_number,
                po_id,
                vendor_id,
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
                metadata
            ) VALUES (
                gen_random_uuid(),  -- New UUID for replayed transaction
                %(transaction_type)s,
                %(invoice_number)s,
                %(po_id)s,
                %(vendor_id)s,
                %(employee_id)s,
                %(amount)s,
                %(currency)s,
                %(description)s,
                %(category)s,
                %(status)s,
                %(created_by)s,
                %(approved_by)s,
                NOW(),  -- Current timestamp
                CASE WHEN %(approved_at)s IS NOT NULL THEN NOW() ELSE NULL END,
                CASE WHEN %(paid_at)s IS NOT NULL THEN NOW() + INTERVAL '1 hour' ELSE NULL END,
                %(metadata)s
            )
            ON CONFLICT DO NOTHING
        """
        
        cur.execute(insert_query, transaction)
        conn.commit()
    
    # Delay to simulate streaming speed
    time.sleep(delay_ms / 1000.0)

def clear_recent_transactions(conn):
    """Clear transactions from last hour to allow replay"""
    print("⚠️  Clearing recent transactions to allow fresh replay...")
    with conn.cursor() as cur:
        cur.execute("""
            DELETE FROM icc_core.transactions 
            WHERE created_at > NOW() - INTERVAL '1 hour'
        """)
        deleted = cur.rowcount
        conn.commit()
    print(f"✓ Cleared {deleted} recent transactions")

def clear_recent_alerts(conn):
    """Clear recent alerts to allow fresh detection"""
    print("⚠️  Clearing recent alerts...")
    with conn.cursor() as cur:
        cur.execute("""
            DELETE FROM icc_core.alerts 
            WHERE created_at > NOW() - INTERVAL '1 hour'
        """)
        deleted = cur.rowcount
        conn.commit()
    print(f"✓ Cleared {deleted} recent alerts")

def main():
    parser = argparse.ArgumentParser(description='Stream historical transactions as real-time data')
    parser.add_argument('--count', type=int, default=1000, help='Number of transactions to stream (default: 1000)')
    parser.add_argument('--delay', type=int, default=100, help='Delay between transactions in milliseconds (default: 100ms)')
    parser.add_argument('--batch-size', type=int, default=10, help='Process in batches (default: 10)')
    parser.add_argument('--no-clear', action='store_true', help='Do not clear recent data before streaming')
    
    args = parser.parse_args()
    
    print("=" * 60)
    print("Transaction Stream Simulator")
    print("=" * 60)
    print(f"Configuration:")
    print(f"  - Transactions to stream: {args.count}")
    print(f"  - Delay between transactions: {args.delay}ms")
    print(f"  - Batch size: {args.batch_size}")
    print(f"  - Clear recent data: {not args.no_clear}")
    print("=" * 60)
    
    conn = connect_db()
    
    try:
        # Clear recent data if requested
        if not args.no_clear:
            clear_recent_alerts(conn)
            clear_recent_transactions(conn)
            print()
        
        # Fetch historical transactions
        print(f"📥 Fetching {args.count} historical transactions...")
        transactions = get_historical_transactions(conn, limit=args.count)
        total = len(transactions)
        print(f"✓ Loaded {total} transactions")
        print()
        
        # Stream transactions
        print(f"🚀 Starting transaction stream...")
        print(f"   (Processing {args.batch_size} at a time, {args.delay}ms delay)")
        print()
        
        start_time = time.time()
        
        for i, txn in enumerate(transactions, 1):
            stream_transaction(conn, txn, delay_ms=args.delay)
            
            # Progress update every batch
            if i % args.batch_size == 0:
                elapsed = time.time() - start_time
                rate = i / elapsed if elapsed > 0 else 0
                remaining = (total - i) / rate if rate > 0 else 0
                
                print(f"Progress: {i}/{total} ({i*100//total}%) | "
                      f"Rate: {rate:.1f} txn/s | "
                      f"ETA: {remaining:.0f}s")
        
        elapsed = time.time() - start_time
        print()
        print("=" * 60)
        print(f"✅ Stream complete!")
        print(f"   - Total transactions: {total}")
        print(f"   - Time elapsed: {elapsed:.1f}s")
        print(f"   - Average rate: {total/elapsed:.1f} transactions/second")
        print("=" * 60)
        print()
        print("💡 Next steps:")
        print("   1. Check alerts: SELECT COUNT(*) FROM icc_core.alerts;")
        print("   2. Check risk narratives: SELECT COUNT(*) FROM icc_analytics.risk_narratives;")
        print("   3. Monitor agent logs: docker logs -f icc-compliance-agent")
        
    except KeyboardInterrupt:
        print("\n\n⚠️  Stream interrupted by user")
    except Exception as e:
        print(f"\n❌ Error: {e}")
        raise
    finally:
        conn.close()

if __name__ == '__main__':
    main()

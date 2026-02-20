"""
Database helper functions
"""
import psycopg2
from psycopg2.extras import execute_batch
from config import DB_CONFIG
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def get_connection():
    """Get database connection"""
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        return conn
    except Exception as e:
        logger.error(f"Failed to connect to database: {e}")
        raise


def insert_batch(conn, table, columns, data, batch_size=1000):
    """
    Insert data in batches
    
    Args:
        conn: Database connection
        table: Table name (e.g., 'icc_core.vendors')
        columns: List of column names
        data: List of tuples with data
        batch_size: Batch size for insertion
    """
    cursor = conn.cursor()
    
    # Build INSERT query
    cols = ', '.join(columns)
    placeholders = ', '.join(['%s'] * len(columns))
    query = f"INSERT INTO {table} ({cols}) VALUES ({placeholders})"
    
    try:
        execute_batch(cursor, query, data, page_size=batch_size)
        conn.commit()
        logger.info(f"Inserted {len(data)} rows into {table}")
    except Exception as e:
        conn.rollback()
        logger.error(f"Failed to insert into {table}: {e}")
        raise
    finally:
        cursor.close()


def query_data(conn, query):
    """Execute SELECT query and return results"""
    cursor = conn.cursor()
    try:
        cursor.execute(query)
        results = cursor.fetchall()
        return results
    finally:
        cursor.close()


def execute_query(conn, query):
    """Execute non-SELECT query"""
    cursor = conn.cursor()
    try:
        cursor.execute(query)
        conn.commit()
    except Exception as e:
        conn.rollback()
        logger.error(f"Failed to execute query: {e}")
        raise
    finally:
        cursor.close()

"""
Database configuration for data generation
"""

DB_CONFIG = {
    'host': 'localhost',
    'port': 5432,
    'database': 'integrity_command_center',
    'user': 'icc_user',
    'password': 'icc_password'
}

# Data generation parameters
NUM_VENDORS = 200
NUM_EMPLOYEES = 100
NUM_PURCHASE_ORDERS = 15000
NUM_P2P_TRANSACTIONS = 20000
NUM_TE_TRANSACTIONS = 10000
NUM_INVOICE_PDFS = 5000

# Fraud injection rates
FRAUD_RATES = {
    'duplicate_invoices': 0.05,  # 5%
    'policy_violations': 0.03,   # 3%
    'sod_violations': 0.02,      # 2%
    'three_way_mismatch': 0.02,  # 2%
    'approval_speed_anomaly': 0.01,  # 1%
    'concentration_patterns': 0.03,  # 3%
    'statistical_anomalies': 0.03    # 3%
}

# Date ranges
from datetime import datetime, timedelta

END_DATE = datetime(2025, 1, 31)  # End of January 2025
START_DATE = END_DATE - timedelta(days=180)  # 6 months of data (Aug 2024 - Jan 2025)

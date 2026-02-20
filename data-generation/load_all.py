"""
Main script to generate and load all synthetic data
Run this script to populate the database with test data
"""
import sys
import time
import logging
from datetime import datetime

# Import all generation modules
import generate_vendors
import generate_employees
import generate_purchase_orders
import generate_transactions
import generate_invoice_pdfs
from db_helper import get_connection, execute_query

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


def print_banner(text):
    """Print a banner"""
    print("\n" + "=" * 80)
    print(f"  {text}")
    print("=" * 80 + "\n")


def update_feature_store():
    """Initialize feature store tables"""
    logger.info("Updating feature store tables...")
    
    conn = get_connection()
    try:
        # Update vendor features
        execute_query(conn, "SELECT icc_analytics.update_vendor_features();")
        logger.info("✅ Updated vendor_features")
        
        # Update behavioral features
        execute_query(conn, "SELECT icc_analytics.update_behavioral_features();")
        logger.info("✅ Updated behavioral_features")
        
    except Exception as e:
        logger.error(f"Failed to update feature store: {e}")
    finally:
        conn.close()


def main():
    """Main execution function"""
    start_time = time.time()
    
    print_banner("INTEGRITY COMMAND CENTER - DATA GENERATION")
    print(f"Start Time: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
    
    try:
        # Phase 1: Generate vendors
        print_banner("Phase 1: Generating Vendors")
        vendor_ids = generate_vendors.load_vendors()
        logger.info(f"✅ Phase 1 Complete: {len(vendor_ids)} vendors loaded\n")
        time.sleep(1)
        
        # Phase 2: Generate employees and roles
        print_banner("Phase 2: Generating Employees & User Roles")
        employee_ids = generate_employees.load_employees()
        logger.info(f"✅ Phase 2 Complete: {len(employee_ids)} employees loaded\n")
        time.sleep(1)
        
        # Phase 3: Generate purchase orders and goods receipts
        print_banner("Phase 3: Generating Purchase Orders & Goods Receipts")
        pos, grns = generate_purchase_orders.load_purchase_orders_and_grns()
        logger.info(f"✅ Phase 3 Complete: {len(pos)} POs and {len(grns)} GRNs loaded\n")
        time.sleep(1)
        
        # Phase 4: Generate transactions (P2P and T&E) with fraud patterns
        print_banner("Phase 4: Generating Transactions (with Fraud Patterns)")
        transactions = generate_transactions.load_transactions()
        logger.info(f"✅ Phase 4 Complete: {len(transactions)} transactions loaded\n")
        time.sleep(1)
        
        # Phase 5: Generate invoice PDFs
        print_banner("Phase 5: Generating Invoice PDFs")
        documents = generate_invoice_pdfs.generate_invoice_pdfs()
        logger.info(f"✅ Phase 5 Complete: {len(documents)} documents generated\n")
        time.sleep(1)
        
        # Phase 6: Update feature store
        print_banner("Phase 6: Initializing Feature Store")
        update_feature_store()
        logger.info(f"✅ Phase 6 Complete: Feature store initialized\n")
        
        # Summary
        elapsed_time = time.time() - start_time
        print_banner("DATA GENERATION COMPLETE")
        
        print("📊 Summary:")
        print(f"   Vendors: {len(vendor_ids)}")
        print(f"   Employees: {len(employee_ids)}")
        print(f"   Purchase Orders: {len(pos)}")
        print(f"   Goods Receipts: {len(grns)}")
        print(f"   Transactions: {len(transactions)}")
        print(f"   Documents: {len(documents)}")
        print(f"\n⏱️  Total Time: {elapsed_time:.2f} seconds")
        print(f"✅ Phase 2: Synthetic Data Generation - COMPLETE\n")
        
        print("Next Steps:")
        print("  → Verify data: docker exec -it icc-postgres psql -U icc_user -d integrity_command_center")
        print("  → Check counts: SELECT 'transactions' as table, COUNT(*) FROM icc_core.transactions;")
        print("  → Phase 3: Build API Gateway and Connectors\n")
        
        return 0
        
    except Exception as e:
        logger.error(f"❌ Data generation failed: {e}", exc_info=True)
        return 1


if __name__ == '__main__':
    sys.exit(main())

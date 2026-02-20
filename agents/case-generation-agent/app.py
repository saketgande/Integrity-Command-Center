#!/usr/bin/env python3
"""
Case Generation Agent
Monitors alerts and automatically creates investigation cases with smart assignment
"""

import os
import time
import logging
import psycopg2
from psycopg2.extras import DictCursor
from datetime import datetime
from typing import List, Dict, Optional, Tuple
import json

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Database configuration
DB_HOST = os.getenv('DB_HOST', 'postgres')
DB_PORT = os.getenv('DB_PORT', '5432')
DB_NAME = os.getenv('DB_NAME', 'integrity_command_center')
DB_USER = os.getenv('DB_USER', 'icc_user')
DB_PASSWORD = os.getenv('DB_PASSWORD', 'icc_password')

# Case generation thresholds
ALERT_THRESHOLD = int(os.getenv('ALERT_THRESHOLD', '3'))  # Min alerts to create case
CRITICAL_AUTO_CASE = bool(os.getenv('CRITICAL_AUTO_CASE', 'true'))
HIGH_ANOMALY_THRESHOLD = int(os.getenv('HIGH_ANOMALY_THRESHOLD', '85'))
CHECK_INTERVAL = int(os.getenv('CHECK_INTERVAL', '60'))  # seconds


def get_db_connection():
    """Create database connection"""
    return psycopg2.connect(
        host=DB_HOST,
        port=DB_PORT,
        dbname=DB_NAME,
        user=DB_USER,
        password=DB_PASSWORD
    )


def find_uncased_alerts(cursor) -> List[Dict]:
    """Find alerts that aren't assigned to any case yet"""
    query = """
        SELECT 
            a.alert_id,
            a.agent_type,
            a.alert_type,
            a.title,
            a.severity,
            a.risk_score,
            a.description,
            a.entity_id,
            a.entity_type,
            a.rule_violations,
            a.status,
            a.created_at,
            t.invoice_number,
            t.amount,
            t.vendor_id,
            t.employee_id,
            v.vendor_name,
            e.first_name || ' ' || e.last_name as employee_name
        FROM icc_core.alerts a
        LEFT JOIN icc_core.transactions t ON a.entity_id = t.transaction_id
        LEFT JOIN icc_core.vendors v ON t.vendor_id = v.vendor_id
        LEFT JOIN icc_core.employees e ON t.employee_id = e.employee_id
        WHERE a.case_id IS NULL
          AND a.status = 'open'
          AND a.entity_type = 'transaction'
        ORDER BY a.created_at DESC
    """
    cursor.execute(query)
    return [dict(row) for row in cursor.fetchall()]


def group_related_alerts(alerts: List[Dict]) -> List[List[Dict]]:
    """Group related alerts that should be in the same case"""
    groups = []
    
    # Group by entity_id (same transaction)
    entity_groups = {}
    for alert in alerts:
        entity_id = str(alert['entity_id'])
        if entity_id not in entity_groups:
            entity_groups[entity_id] = []
        entity_groups[entity_id].append(alert)
    
    # Create cases for groups with multiple alerts or critical single alerts
    for entity_id, alert_group in entity_groups.items():
        if len(alert_group) >= ALERT_THRESHOLD:
            groups.append(alert_group)
        elif CRITICAL_AUTO_CASE and any(a['severity'] == 'critical' for a in alert_group):
            groups.append(alert_group)
        elif any(a['risk_score'] >= HIGH_ANOMALY_THRESHOLD for a in alert_group):
            groups.append(alert_group)
    
    # Also group by vendor for vendor concentration issues
    vendor_alerts = {}
    for alert in alerts:
        if alert.get('vendor_id') and 'vendor' in alert.get('alert_type', '').lower():
            vendor_id = str(alert['vendor_id'])
            if vendor_id not in vendor_alerts:
                vendor_alerts[vendor_id] = []
            vendor_alerts[vendor_id].append(alert)
    
    for vendor_id, alert_group in vendor_alerts.items():
        if len(alert_group) >= 2:  # Vendor pattern with multiple alerts
            groups.append(alert_group)
    
    return groups


def determine_fraud_type(alerts: List[Dict]) -> Tuple[str, str]:
    """Determine primary fraud type and alert type from alert group"""
    fraud_type_map = {
        'policy_fraud': 'policy_violation',
        'high_vendor_risk': 'vendor_risk',
        'vendor_concentration': 'vendor_risk',
        'buyer_concentration': 'buyer_risk',
        'isolation_forest_anomaly': 'ml_anomaly',
        'unusual_amount': 'high_value',
        'pattern_anomaly': 'pattern_based'
    }
    
    # Count alert types
    alert_types = {}
    for alert in alerts:
        alert_type = alert['alert_type']
        alert_types[alert_type] = alert_types.get(alert_type, 0) + 1
    
    # Get most common alert type
    primary_alert_type = max(alert_types, key=alert_types.get) if alert_types else 'general'
    primary_fraud_type = fraud_type_map.get(primary_alert_type, 'general')
    
    return primary_fraud_type, primary_alert_type


def calculate_case_priority(alerts: List[Dict]) -> int:
    """Calculate case priority (1-5) based on alerts"""
    max_risk = max((a['risk_score'] for a in alerts), default=0)
    has_critical = any(a['severity'] == 'critical' for a in alerts)
    has_high = any(a['severity'] == 'high' for a in alerts)
    alert_count = len(alerts)
    
    if has_critical or max_risk >= 90:
        return 5  # Critical
    elif max_risk >= 80 or (has_high and alert_count >= 5):
        return 4  # High
    elif max_risk >= 60 or alert_count >= 3:
        return 3  # Medium
    elif max_risk >= 40:
        return 2  # Low
    else:
        return 1  # Very Low


def find_best_analyst(cursor, fraud_type: str, alert_type: str, risk_score: int) -> Optional[str]:
    """Find best analyst for assignment using database function"""
    try:
        query = """
            SELECT employee_id, analyst_name, specialization_type, match_score
            FROM icc_core.find_best_analyst(%s, %s, %s)
        """
        cursor.execute(query, (fraud_type, alert_type, risk_score))
        result = cursor.fetchone()
        
        if result:
            logger.info(f"Found analyst: {result['analyst_name']} (specialization: {result['specialization_type']}, score: {result['match_score']})")
            return str(result['employee_id'])
        
        logger.warning(f"No analyst found for fraud_type={fraud_type}, alert_type={alert_type}")
        return None
    except Exception as e:
        logger.error(f"Error finding analyst: {e}")
        return None


def generate_case_title(alerts: List[Dict]) -> str:
    """Generate descriptive case title"""
    primary_alert = max(alerts, key=lambda a: a['risk_score'])
    alert_count = len(alerts)
    
    if alert_count == 1:
        return f"{primary_alert['title']}"
    else:
        fraud_desc = primary_alert['alert_type'].replace('_', ' ').title()
        entity_info = primary_alert.get('invoice_number') or primary_alert.get('vendor_name') or 'Transaction'
        return f"Multiple Alerts: {fraud_desc} - {entity_info} (+{alert_count-1} more)"


def generate_case_description(alerts: List[Dict]) -> str:
    """Generate detailed case description"""
    lines = [
        f"Case automatically generated from {len(alerts)} related alert(s).",
        "",
        "Alert Summary:"
    ]
    
    for i, alert in enumerate(alerts, 1):
        lines.append(f"{i}. [{alert['severity'].upper()}] {alert['title']} (Risk: {alert['risk_score']}%)")
        if alert.get('vendor_name'):
            lines.append(f"   Vendor: {alert['vendor_name']}")
        if alert.get('employee_name'):
            lines.append(f"   Employee: {alert['employee_name']}")
        if alert.get('amount'):
            lines.append(f"   Amount: ${alert['amount']:,.2f}")
        lines.append("")
    
    return "\n".join(lines)


def create_case(cursor, alerts: List[Dict]) -> Optional[str]:
    """Create a new investigation case with auto-assignment"""
    try:
        # Determine fraud type and find best analyst
        fraud_type, alert_type = determine_fraud_type(alerts)
        max_risk_score = max((a['risk_score'] for a in alerts), default=0)
        priority = calculate_case_priority(alerts)
        
        # Find best analyst (with its own try/except)
        assigned_to = None
        try:
            assigned_to = find_best_analyst(cursor, fraud_type, alert_type, max_risk_score)
        except Exception as e:
            logger.error(f"Error finding analyst (continuing without assignment): {e}")
            # Continue without assignment rather than failing
        
        # Generate case details
        title = generate_case_title(alerts)
        description = generate_case_description(alerts)
        # Keep alert_ids as UUIDs not strings for psycopg2 to handle properly
        alert_ids = [a['alert_id'] for a in alerts]  # Already UUID type from database
        
        # Generate case number - use existing format CASE-YYYY-NNNNNN
        try:
            import datetime
            year = datetime.datetime.now().year
            cursor.execute("""
                SELECT COALESCE(MAX(CAST(SUBSTRING(case_number FROM LENGTH(case_number) - 5) AS INTEGER)), 0) + 1 
                FROM icc_core.cases 
                WHERE case_number LIKE 'CASE-%'
            """)
            next_num = cursor.fetchone()[0]
            case_number = f"CASE-{year}-{next_num:06d}"
        except Exception as e:
            logger.error(f"Error generating case number, using timestamp: {e}")
            import time
            case_number = f"CASE-{int(time.time())}"
        
        # Insert case
        insert_query = """
            INSERT INTO icc_core.cases 
            (case_number, title, description, case_type, status, priority, assigned_to, related_alerts, created_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s::uuid[], CURRENT_TIMESTAMP)
            RETURNING case_id
        """
        cursor.execute(insert_query, (
            case_number,
            title,
            description,
            fraud_type,
            'in_progress' if assigned_to else 'open',
            priority,
            assigned_to,
            alert_ids
        ))
        
        case_id = cursor.fetchone()[0]
        
        # Update alerts with case_id
        update_alerts_query = """
            UPDATE icc_core.alerts
            SET case_id = %s
            WHERE alert_id = ANY(%s::uuid[])
        """
        cursor.execute(update_alerts_query, (case_id, alert_ids))
        
        # Record assignment history if assigned
        if assigned_to:
            try:
                # Find matching rule
                rule_query = """
                    SELECT rule_id, rule_name
                    FROM icc_core.assignment_rules
                    WHERE fraud_type = %s
                      AND (alert_type = %s OR alert_type IS NULL)
                      AND %s BETWEEN min_risk_score AND max_risk_score
                      AND is_active = true
                    ORDER BY alert_type DESC NULLS LAST
                    LIMIT 1
                """
                cursor.execute(rule_query, (fraud_type, alert_type, max_risk_score))
                rule = cursor.fetchone()
                rule_id = rule[0] if rule else None
                rule_name = rule[1] if rule else "Auto-assignment fallback"
                
                assignment_reason = f"Auto-assigned based on rule: {rule_name} (fraud_type={fraud_type}, alert_type={alert_type}, risk_score={max_risk_score})"
                
                history_query = """
                    INSERT INTO icc_core.case_assignment_history
                    (case_id, assigned_to, assignment_reason, rule_id, assigned_at, reassignment)
                    VALUES (%s, %s, %s, %s, CURRENT_TIMESTAMP, false)
                """
                cursor.execute(history_query, (case_id, assigned_to, assignment_reason, rule_id))
                
                # Update assigned_at timestamp
                cursor.execute("UPDATE icc_core.cases SET assigned_at = CURRENT_TIMESTAMP WHERE case_id = %s", (case_id,))
            except Exception as e:
                logger.error(f"Error recording assignment history (case still created): {e}")
        
        logger.info(f"Created case {case_number} (ID: {case_id}) with {len(alerts)} alerts, priority={priority}, assigned_to={assigned_to}, fraud_type={fraud_type}")
        return str(case_id)
        
    except Exception as e:
        logger.error(f"Error creating case: {e}", exc_info=True)
        raise  # Re-raise so caller can handle rollback


def process_alerts():
    """Main processing loop"""
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(cursor_factory=DictCursor)
        
        # Find uncased alerts
        alerts = find_uncased_alerts(cursor)
        logger.info(f"Found {len(alerts)} uncased alerts")
        
        if not alerts:
            cursor.close()
            conn.close()
            return
        
        # Group related alerts
        alert_groups = group_related_alerts(alerts)
        logger.info(f"Grouped into {len(alert_groups)} potential cases")
        
        # Create cases
        created_count = 0
        for group in alert_groups:
            try:
                case_id = create_case(cursor, group)
                if case_id:
                    created_count += 1
                    conn.commit()  # Commit after each successful case
            except Exception as e:
                logger.error(f"Error creating individual case: {e}")
                conn.rollback()  # Rollback this case but continue
                continue
        
        logger.info(f"Successfully created {created_count} new cases")
        
    except Exception as e:
        logger.error(f"Error in process_alerts: {e}", exc_info=True)
        if conn:
            conn.rollback()
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


def main():
    """Main entry point"""
    logger.info("Case Generation Agent starting...")
    logger.info(f"Configuration: ALERT_THRESHOLD={ALERT_THRESHOLD}, CHECK_INTERVAL={CHECK_INTERVAL}s")
    
    # Wait for database to be ready
    time.sleep(10)
    
    while True:
        try:
            logger.info("Checking for new alerts to process...")
            process_alerts()
        except Exception as e:
            logger.error(f"Error in main loop: {e}", exc_info=True)
        
        time.sleep(CHECK_INTERVAL)


if __name__ == "__main__":
    main()

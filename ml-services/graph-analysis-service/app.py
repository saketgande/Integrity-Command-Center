#!/usr/bin/env python3
"""
Graph-Based Fraud Detection Service
Builds transaction network graph and detects fraud rings, collusion patterns, and suspicious clusters
"""

import os
import sys
import time
import logging
from datetime import datetime, timedelta
from typing import List, Dict, Set, Tuple
import psycopg2
from psycopg2.extras import RealDictCursor
from neo4j import GraphDatabase
import networkx as nx
from collections import defaultdict

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
log = logging.getLogger(__name__)

# Database configuration
DB_CONFIG = {
    'host': os.getenv('DB_HOST', 'localhost'),
    'port': int(os.getenv('DB_PORT', 5432)),
    'database': os.getenv('DB_NAME', 'integrity_command_center'),
    'user': os.getenv('DB_USER', 'icc_user'),
    'password': os.getenv('DB_PASSWORD', 'icc_password')
}

# Neo4j configuration
NEO4J_URI = os.getenv('NEO4J_URI', 'bolt://localhost:7687')
NEO4J_USER = os.getenv('NEO4J_USER', 'neo4j')
NEO4J_PASSWORD = os.getenv('NEO4J_PASSWORD', 'frauddetection123')

# Analysis parameters
LOOKBACK_DAYS = int(os.getenv('LOOKBACK_DAYS', 90))
MIN_CLUSTER_SIZE = int(os.getenv('MIN_CLUSTER_SIZE', 3))
COLLUSION_THRESHOLD = int(os.getenv('COLLUSION_THRESHOLD', 5))


class GraphFraudDetector:
    """Main class for graph-based fraud detection"""
    
    def __init__(self):
        self.neo4j_driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))
        log.info(f"Connected to Neo4j at {NEO4J_URI}")
    
    def close(self):
        self.neo4j_driver.close()
    
    # ========================================================================
    # STEP 1: BUILD GRAPH FROM TRANSACTIONS
    # ========================================================================
    
    def build_graph_from_postgres(self, pg_conn):
        """Import transactions from PostgreSQL into Neo4j graph"""
        log.info("Building transaction graph from PostgreSQL...")
        
        # Get recent transactions
        with pg_conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute("""
                SELECT 
                    t.transaction_id,
                    t.transaction_type,
                    t.invoice_number,
                    t.amount,
                    t.currency,
                    t.vendor_id,
                    t.employee_id,
                    t.approved_by,
                    t.status,
                    t.created_at,
                    COALESCE(v.vendor_name, 'Unknown') as vendor_name,
                    COALESCE(e.first_name || ' ' || e.last_name, 'Unknown') as employee_name,
                    COALESCE(a.first_name || ' ' || a.last_name, 'Unknown') as approver_name
                FROM icc_core.transactions t
                LEFT JOIN icc_core.vendors v ON t.vendor_id = v.vendor_id
                LEFT JOIN icc_core.employees e ON t.employee_id = e.employee_id
                LEFT JOIN icc_core.employees a ON t.approved_by = a.employee_id
                WHERE t.created_at > NOW() - INTERVAL '%s days'
                ORDER BY t.created_at DESC
                LIMIT 10000
            """ % LOOKBACK_DAYS)
            
            transactions = cur.fetchall()
        
        log.info(f"Fetched {len(transactions)} transactions from PostgreSQL")
        
        # Import to Neo4j
        with self.neo4j_driver.session() as session:
            # Clear existing graph (for fresh import)
            session.run("MATCH (n) DETACH DELETE n")
            log.info("Cleared existing Neo4j graph")
            
            # Create nodes and relationships
            for txn in transactions:
                session.run("""
                    // Create or merge Vendor node
                    MERGE (v:Vendor {id: $vendor_id})
                    SET v.name = $vendor_name
                    
                    // Create or merge Employee node
                    MERGE (e:Employee {id: $employee_id})
                    SET e.name = $employee_name
                    
                    // Create or merge Approver node (if exists)
                    WITH v, e
                    OPTIONAL MATCH (a:Employee {id: $approved_by})
                    
                    // Create Invoice node
                    CREATE (i:Invoice {
                        id: $transaction_id,
                        number: $invoice_number,
                        amount: $amount,
                        currency: $currency,
                        status: $status,
                        created_at: $created_at
                    })
                    
                    // Create relationships
                    MERGE (e)-[:SUBMITTED]->(i)
                    MERGE (i)-[:PAID_TO]->(v)
                    
                    // Create approval relationship if approver exists
                    FOREACH (approver IN CASE WHEN $approved_by IS NOT NULL THEN [1] ELSE [] END |
                        MERGE (ap:Employee {id: $approved_by})
                        SET ap.name = $approver_name
                        MERGE (ap)-[:APPROVED]->(i)
                    )
                """, 
                    vendor_id=str(txn['vendor_id']),
                    vendor_name=txn['vendor_name'],
                    employee_id=str(txn['employee_id']),
                    employee_name=txn['employee_name'],
                    approved_by=str(txn['approved_by']) if txn['approved_by'] else None,
                    approver_name=txn.get('approver_name'),
                    transaction_id=str(txn['transaction_id']),
                    invoice_number=txn['invoice_number'],
                    amount=float(txn['amount']),
                    currency=txn['currency'],
                    status=txn['status'],
                    created_at=txn['created_at'].isoformat()
                )
        
        log.info(f"Imported {len(transactions)} transactions to Neo4j graph")
        return len(transactions)
    
    # ========================================================================
    # STEP 2: DETECT FRAUD RINGS
    # ========================================================================
    
    def detect_fraud_rings(self) -> List[Dict]:
        """Detect tightly connected communities that might indicate fraud rings"""
        log.info("Detecting fraud rings using community detection...")
        
        fraud_rings = []
        
        with self.neo4j_driver.session() as session:
            # Find communities of employees and vendors with high transaction frequency
            result = session.run("""
                // Find employee-vendor pairs with multiple transactions
                MATCH (e:Employee)-[:SUBMITTED]->(i:Invoice)-[:PAID_TO]->(v:Vendor)
                WITH e, v, COUNT(i) as transaction_count, SUM(i.amount) as total_amount
                WHERE transaction_count >= $threshold
                
                // Calculate suspicion score
                WITH e, v, transaction_count, total_amount,
                     transaction_count * 10 + (total_amount / 10000) as suspicion_score
                WHERE suspicion_score > 50
                
                RETURN 
                    e.id as employee_id,
                    e.name as employee_name,
                    v.id as vendor_id,
                    v.name as vendor_name,
                    transaction_count,
                    total_amount,
                    suspicion_score
                ORDER BY suspicion_score DESC
                LIMIT 20
            """, threshold=COLLUSION_THRESHOLD)
            
            for record in result:
                fraud_rings.append({
                    'type': 'employee_vendor_collusion',
                    'employee_id': record['employee_id'],
                    'employee_name': record['employee_name'],
                    'vendor_id': record['vendor_id'],
                    'vendor_name': record['vendor_name'],
                    'transaction_count': record['transaction_count'],
                    'total_amount': float(record['total_amount']),
                    'risk_score': min(float(record['suspicion_score']), 100.0)
                })
        
        log.info(f"Detected {len(fraud_rings)} potential fraud rings")
        return fraud_rings
    
    # ========================================================================
    # STEP 3: DETECT CIRCULAR PAYMENTS
    # ========================================================================
    
    def detect_circular_payments(self) -> List[Dict]:
        """Detect circular payment patterns (A → B → C → A)"""
        log.info("Detecting circular payment patterns...")
        
        circular_patterns = []
        
        with self.neo4j_driver.session() as session:
            # Find circular paths through vendors
            result = session.run("""
                MATCH path = (v1:Vendor)<-[:PAID_TO]-(i1:Invoice)<-[:SUBMITTED]-(e:Employee)
                             -[:SUBMITTED]->(i2:Invoice)-[:PAID_TO]->(v2:Vendor)
                             <-[:PAID_TO]-(i3:Invoice)<-[:SUBMITTED]-(e2:Employee)
                             -[:SUBMITTED]->(i4:Invoice)-[:PAID_TO]->(v1)
                WHERE v1 <> v2
                  AND i1.created_at > datetime() - duration({days: 30})
                WITH v1, v2, e, e2, 
                     COUNT(DISTINCT i1) as path_length,
                     SUM(i1.amount + i2.amount) as total_flow
                WHERE path_length >= 3
                RETURN 
                    v1.name as start_vendor,
                    v2.name as intermediate_vendor,
                    e.name as employee1,
                    e2.name as employee2,
                    path_length,
                    total_flow,
                    path_length * 20 as risk_score
                LIMIT 10
            """)
            
            for record in result:
                circular_patterns.append({
                    'type': 'circular_payment',
                    'start_vendor': record['start_vendor'],
                    'intermediate_vendor': record['intermediate_vendor'],
                    'employees': [record['employee1'], record['employee2']],
                    'path_length': record['path_length'],
                    'total_amount': float(record['total_flow']),
                    'risk_score': min(record['risk_score'], 100)
                })
        
        log.info(f"Detected {len(circular_patterns)} circular payment patterns")
        return circular_patterns
    
    # ========================================================================
    # STEP 4: DETECT APPROVAL ANOMALIES
    # ========================================================================
    
    def detect_approval_anomalies(self) -> List[Dict]:
        """Detect suspicious approval patterns (same approver for many vendors)"""
        log.info("Detecting approval anomalies...")
        
        anomalies = []
        
        with self.neo4j_driver.session() as session:
            result = session.run("""
                MATCH (approver:Employee)-[:APPROVED]->(i:Invoice)-[:PAID_TO]->(v:Vendor)
                WITH approver, 
                     COUNT(DISTINCT v) as vendor_count,
                     COUNT(i) as approval_count,
                     SUM(i.amount) as total_approved
                WHERE vendor_count >= 5 AND approval_count >= 10
                
                RETURN 
                    approver.id as approver_id,
                    approver.name as approver_name,
                    vendor_count,
                    approval_count,
                    total_approved,
                    (vendor_count * 5 + approval_count * 2) as risk_score
                ORDER BY risk_score DESC
                LIMIT 10
            """)
            
            for record in result:
                anomalies.append({
                    'type': 'approval_concentration',
                    'approver_id': record['approver_id'],
                    'approver_name': record['approver_name'],
                    'vendor_count': record['vendor_count'],
                    'approval_count': record['approval_count'],
                    'total_approved': float(record['total_approved']),
                    'risk_score': min(record['risk_score'], 100)
                })
        
        log.info(f"Detected {len(anomalies)} approval anomalies")
        return anomalies
    
    # ========================================================================
    # STEP 5: CALCULATE ENTITY RISK SCORES
    # ========================================================================
    
    def calculate_entity_risk_scores(self, entity_id: str, entity_type: str) -> Dict:
        """Calculate graph-based risk score for an entity"""
        
        with self.neo4j_driver.session() as session:
            if entity_type == 'employee':
                result = session.run("""
                    MATCH (e:Employee {id: $entity_id})
                    OPTIONAL MATCH (e)-[:SUBMITTED]->(i:Invoice)-[:PAID_TO]->(v:Vendor)
                    WITH e, COUNT(DISTINCT v) as vendor_count, COUNT(i) as transaction_count,
                         SUM(i.amount) as total_amount
                    
                    // Calculate centrality
                    OPTIONAL MATCH (e)-[r]-()
                    WITH e, vendor_count, transaction_count, total_amount, COUNT(r) as degree_centrality
                    
                    // Calculate risk factors
                    WITH e, vendor_count, transaction_count, total_amount, degree_centrality,
                         CASE WHEN vendor_count > 10 THEN 30 ELSE vendor_count * 3 END as vendor_risk,
                         CASE WHEN transaction_count > 50 THEN 40 ELSE transaction_count * 0.8 END as volume_risk,
                         CASE WHEN degree_centrality > 100 THEN 30 ELSE degree_centrality * 0.3 END as centrality_risk
                    
                    RETURN 
                        e.name as entity_name,
                        vendor_count,
                        transaction_count,
                        total_amount,
                        degree_centrality,
                        vendor_risk + volume_risk + centrality_risk as graph_risk_score
                """, entity_id=entity_id)
                
            elif entity_type == 'vendor':
                result = session.run("""
                    MATCH (v:Vendor {id: $entity_id})
                    OPTIONAL MATCH (e:Employee)-[:SUBMITTED]->(i:Invoice)-[:PAID_TO]->(v)
                    WITH v, COUNT(DISTINCT e) as employee_count, COUNT(i) as transaction_count,
                         SUM(i.amount) as total_amount
                    
                    // Calculate risk
                    WITH v, employee_count, transaction_count, total_amount,
                         CASE WHEN employee_count = 1 THEN 40 WHEN employee_count = 2 THEN 25 ELSE 0 END as concentration_risk,
                         CASE WHEN transaction_count > 100 THEN 30 ELSE transaction_count * 0.3 END as volume_risk
                    
                    RETURN 
                        v.name as entity_name,
                        employee_count,
                        transaction_count,
                        total_amount,
                        concentration_risk + volume_risk as graph_risk_score
                """, entity_id=entity_id)
            else:
                return {'error': 'Invalid entity type'}
            
            record = result.single()
            if record:
                return {
                    'entity_name': record['entity_name'],
                    'graph_risk_score': min(float(record['graph_risk_score']), 100.0),
                    'metrics': {
                        'transaction_count': record.get('transaction_count', 0),
                        'total_amount': float(record.get('total_amount', 0)),
                        'connections': record.get('employee_count') or record.get('vendor_count', 0)
                    }
                }
            else:
                return {'graph_risk_score': 0.0, 'error': 'Entity not found'}
    
    # ========================================================================
    # STEP 6: COMMUNITY DETECTION
    # ========================================================================
    
    def detect_suspicious_communities(self) -> List[Dict]:
        """Detect tightly connected communities that may indicate organized fraud"""
        log.info("Running community detection...")
        
        communities = []
        
        with self.neo4j_driver.session() as session:
            # Get all employees and their vendor connections
            result = session.run("""
                MATCH (e:Employee)-[:SUBMITTED]->(i:Invoice)-[:PAID_TO]->(v:Vendor)
                RETURN e.id as employee_id, v.id as vendor_id, COUNT(i) as weight
            """)
            
            # Build NetworkX graph for community detection
            G = nx.Graph()
            edges = []
            for record in result:
                edges.append((record['employee_id'], record['vendor_id'], record['weight']))
                G.add_edge(record['employee_id'], record['vendor_id'], weight=record['weight'])
            
            if G.number_of_nodes() > 0:
                # Use Louvain method for community detection
                try:
                    from networkx.algorithms import community as nx_community
                    communities_detected = nx_community.louvain_communities(G, seed=42)
                    
                    for idx, comm in enumerate(communities_detected):
                        if len(comm) >= MIN_CLUSTER_SIZE:
                            # Calculate community suspicion score
                            subgraph = G.subgraph(comm)
                            density = nx.density(subgraph)
                            avg_degree = sum(dict(subgraph.degree()).values()) / len(comm)
                            
                            suspicion_score = (
                                len(comm) * 10 +  # Size factor
                                density * 50 +    # Density factor
                                avg_degree * 5    # Connectivity factor
                            )
                            
                            if suspicion_score > 30:
                                communities.append({
                                    'community_id': idx + 1,
                                    'members': list(comm),
                                    'size': len(comm),
                                    'density': round(density, 3),
                                    'avg_degree': round(avg_degree, 2),
                                    'risk_score': min(suspicion_score, 100)
                                })
                except ImportError:
                    log.warning("NetworkX community detection not available, skipping")
        
        log.info(f"Detected {len(communities)} suspicious communities")
        return communities


def save_graph_insights_to_postgres(pg_conn, insights: Dict):
    """Save graph analysis results back to PostgreSQL"""
    
    try:
        with pg_conn.cursor() as cur:
            # Create graph_insights table if not exists
            cur.execute("""
                CREATE TABLE IF NOT EXISTS icc_analytics.graph_insights (
                    insight_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                    insight_type VARCHAR(50) NOT NULL,
                    entity_id UUID,
                    entity_type VARCHAR(50),
                    risk_score NUMERIC(5,2),
                    details JSONB,
                    detected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """)
            pg_conn.commit()
            
            # Insert fraud rings
            for ring in insights.get('fraud_rings', []):
                try:
                    cur.execute("""
                        INSERT INTO icc_analytics.graph_insights 
                        (insight_type, entity_id, entity_type, risk_score, details)
                        VALUES ('fraud_ring', %s, 'employee', %s, %s)
                    """, (ring.get('employee_id'), ring['risk_score'], 
                          psycopg2.extras.Json(ring)))
                    pg_conn.commit()
                except Exception as e:
                    pg_conn.rollback()
                    log.warning(f"Failed to insert fraud ring: {e}")
            
            # Insert circular patterns
            for pattern in insights.get('circular_patterns', []):
                try:
                    cur.execute("""
                        INSERT INTO icc_analytics.graph_insights 
                        (insight_type, risk_score, details)
                        VALUES ('circular_payment', %s, %s)
                    """, (pattern['risk_score'], psycopg2.extras.Json(pattern)))
                    pg_conn.commit()
                except Exception as e:
                    pg_conn.rollback()
                    log.warning(f"Failed to insert circular pattern: {e}")
            
            # Insert approval anomalies
            for anomaly in insights.get('approval_anomalies', []):
                try:
                    cur.execute("""
                        INSERT INTO icc_analytics.graph_insights 
                        (insight_type, entity_id, entity_type, risk_score, details)
                        VALUES ('approval_anomaly', %s, 'employee', %s, %s)
                    """, (anomaly.get('approver_id'), anomaly['risk_score'], 
                          psycopg2.extras.Json(anomaly)))
                    pg_conn.commit()
                except Exception as e:
                    pg_conn.rollback()
                    log.warning(f"Failed to insert approval anomaly: {e}")
            
            # Insert communities
            for comm in insights.get('communities', []):
                try:
                    cur.execute("""
                        INSERT INTO icc_analytics.graph_insights 
                        (insight_type, risk_score, details)
                        VALUES ('suspicious_community', %s, %s)
                    """, (comm['risk_score'], psycopg2.extras.Json(comm)))
                    pg_conn.commit()
                except Exception as e:
                    pg_conn.rollback()
                    log.warning(f"Failed to insert community: {e}")
            
            log.info("Saved graph insights to PostgreSQL")
    except Exception as e:
        pg_conn.rollback()
        log.error(f"Failed to save graph insights: {e}")


def main():
    """Main analysis loop"""
    log.info("Starting Graph-Based Fraud Detection Service")
    
    # Initialize
    detector = GraphFraudDetector()
    
    try:
        while True:
            log.info("=" * 60)
            log.info("Starting graph analysis cycle")
            
            # Connect to PostgreSQL
            pg_conn = psycopg2.connect(**DB_CONFIG)
            
            try:
                # Step 1: Build/update graph
                txn_count = detector.build_graph_from_postgres(pg_conn)
                log.info(f"Graph built with {txn_count} transactions")
                
                # Step 2: Detect fraud rings
                fraud_rings = detector.detect_fraud_rings()
                log.info(f"Found {len(fraud_rings)} fraud rings")
                
                # Step 3: Detect circular payments
                circular_patterns = detector.detect_circular_payments()
                log.info(f"Found {len(circular_patterns)} circular patterns")
                
                # Step 4: Detect approval anomalies
                approval_anomalies = detector.detect_approval_anomalies()
                log.info(f"Found {len(approval_anomalies)} approval anomalies")
                
                # Step 5: Detect communities
                communities = detector.detect_suspicious_communities()
                log.info(f"Found {len(communities)} suspicious communities")
                
                # Step 6: Save insights to PostgreSQL
                insights = {
                    'fraud_rings': fraud_rings,
                    'circular_patterns': circular_patterns,
                    'approval_anomalies': approval_anomalies,
                    'communities': communities
                }
                save_graph_insights_to_postgres(pg_conn, insights)
                
                # Summary
                log.info(f"Analysis complete: {len(fraud_rings)} rings, "
                        f"{len(circular_patterns)} circular, "
                        f"{len(approval_anomalies)} approval anomalies, "
                        f"{len(communities)} communities")
                
            finally:
                pg_conn.close()
            
            # Wait before next cycle (run every 5 minutes)
            log.info("Sleeping for 5 minutes...")
            time.sleep(300)
            
    except KeyboardInterrupt:
        log.info("Shutting down gracefully...")
    except Exception as e:
        log.error(f"Fatal error: {e}", exc_info=True)
    finally:
        detector.close()


if __name__ == "__main__":
    main()

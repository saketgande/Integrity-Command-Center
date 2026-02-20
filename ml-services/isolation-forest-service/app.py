import os
import json
import time
import asyncio
import psycopg2
import numpy as np
import pandas as pd
import requests
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Optional, List, Dict
from prometheus_client import Counter, Histogram, Gauge, generate_latest
from fastapi.responses import Response
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
import joblib
from datetime import datetime

# Environment configuration
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = os.getenv("DB_PORT", "5432")
DB_NAME = os.getenv("DB_NAME", "integrity_command_center")
DB_USER = os.getenv("DB_USER", "icc_user")
DB_PASSWORD = os.getenv("DB_PASSWORD", "icc_password")
POLLING_INTERVAL = int(os.getenv("POLLING_INTERVAL", "30"))  # 30 seconds
BATCH_SIZE = int(os.getenv("BATCH_SIZE", "100"))
CONTAMINATION = float(os.getenv("CONTAMINATION", "0.1"))  # 10% expected anomalies
ANOMALY_THRESHOLD = float(os.getenv("ANOMALY_THRESHOLD", "-0.5"))  # Decision function threshold
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://host.docker.internal:11434")  # Ollama service URL

# FastAPI app
app = FastAPI(title="Isolation Forest Service", version="1.0.0")

# Prometheus metrics
transactions_processed = Counter('isolation_forest_transactions_processed_total', 'Total transactions processed')
anomalies_detected = Counter('isolation_forest_anomalies_detected_total', 'Total anomalies detected')
model_training_counter = Counter('isolation_forest_model_training_total', 'Total model training runs')
processing_duration = Histogram('isolation_forest_processing_duration_seconds', 'Processing duration')
last_anomaly_score = Gauge('isolation_forest_last_anomaly_score', 'Last anomaly score')

# Global model and scaler
isolation_forest_model = None
feature_scaler = None
model_trained = False

def get_db_connection():
    """Create database connection"""
    return psycopg2.connect(
        host=DB_HOST,
        port=DB_PORT,
        database=DB_NAME,
        user=DB_USER,
        password=DB_PASSWORD
    )

def extract_features(row: Dict) -> List[float]:
    """Extract numerical features from transaction data"""
    features = [
        float(row.get('amount') or 0),
        float(row.get('vendor_transaction_count') or 0),
        float(row.get('vendor_avg_amount') or 0),
        float(row.get('vendor_std_dev') or 0),
        float(row.get('vendor_risk_score') or 0),
        float(row.get('concentration') or 0),
        float(row.get('approval_speed_seconds') or 0),
        float(row.get('days_since_last_transaction') or 0),
        1.0 if row.get('is_weekend', False) else 0.0,
        1.0 if row.get('after_hours', False) else 0.0,
    ]
    return features

def train_model():
    """Train Isolation Forest model on historical data"""
    global isolation_forest_model, feature_scaler, model_trained
    
    try:
        print("Training Isolation Forest model...")
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Fetch training data (last 30 days of transactions with features)
        query = """
            SELECT 
                t.amount,
                vf.transaction_count_30d as vendor_transaction_count,
                vf.avg_amount as vendor_avg_amount,
                vf.std_dev_amount as vendor_std_dev,
                vf.risk_score as vendor_risk_score,
                bf.concentration,
                EXTRACT(EPOCH FROM (t.approved_at - t.created_at)) as approval_speed_seconds,
                EXTRACT(DAY FROM (t.created_at - LAG(t.created_at) OVER (PARTITION BY t.vendor_id ORDER BY t.created_at))) as days_since_last_transaction,
                EXTRACT(DOW FROM t.created_at) IN (0, 6) as is_weekend,
                EXTRACT(HOUR FROM t.created_at) NOT BETWEEN 8 AND 18 as after_hours
            FROM icc_core.transactions t
            LEFT JOIN icc_analytics.vendor_features vf ON t.vendor_id = vf.vendor_id
            LEFT JOIN icc_analytics.behavioral_features bf ON t.created_by = bf.buyer_id AND t.vendor_id = bf.vendor_id
            WHERE t.created_at > NOW() - INTERVAL '30 days'
            ORDER BY t.created_at DESC
            LIMIT 5000
        """
        
        cursor.execute(query)
        rows = cursor.fetchall()
        columns = [desc[0] for desc in cursor.description]
        
        cursor.close()
        conn.close()
        
        if len(rows) < 100:
            print(f"Insufficient training data: {len(rows)} rows. Need at least 100.")
            return False
        
        # Convert to pandas DataFrame
        df = pd.DataFrame(rows, columns=columns)
        df = df.fillna(0)  # Handle null values
        
        # Prepare features
        X = df.values
        
        # Standardize features
        feature_scaler = StandardScaler()
        X_scaled = feature_scaler.fit_transform(X)
        
        # Train Isolation Forest
        isolation_forest_model = IsolationForest(
            contamination=CONTAMINATION,
            random_state=42,
            n_estimators=100,
            max_samples='auto',
            n_jobs=-1
        )
        
        isolation_forest_model.fit(X_scaled)
        
        model_trained = True
        model_training_counter.inc()
        print(f"Model trained successfully on {len(rows)} transactions")
        
        # Save model and scaler
        joblib.dump(isolation_forest_model, '/tmp/isolation_forest_model.pkl')
        joblib.dump(feature_scaler, '/tmp/feature_scaler.pkl')
        
        return True
        
    except Exception as e:
        print(f"Error training model: {e}")
        return False

def predict_anomaly(features: List[float]) -> tuple:
    """Predict if transaction is anomalous"""
    global isolation_forest_model, feature_scaler, model_trained
    
    if not model_trained:
        return 0.0, False
    
    try:
        # Standardize features
        features_array = np.array([features])
        features_scaled = feature_scaler.transform(features_array)
        
        # Predict (returns -1 for anomalies, 1 for normal)
        prediction = isolation_forest_model.predict(features_scaled)[0]
        
        # Get anomaly score (more negative = more anomalous)
        score = isolation_forest_model.decision_function(features_scaled)[0]
        
        # Normalize score to 0-100 (higher = more anomalous)
        # decision_function typically ranges from -0.5 to 0.5
        normalized_score = max(0, min(100, (0.5 - score) * 100))
        
        is_anomaly = prediction == -1 or score < ANOMALY_THRESHOLD
        
        last_anomaly_score.set(normalized_score)
        
        return normalized_score, is_anomaly
        
    except Exception as e:
        print(f"Error predicting anomaly: {e}")
        return 0.0, False

def generate_llm_narrative(cursor, alert_id: str, transaction_id: str, transaction: Dict, anomaly_score: float, features: List[float]):
    """Generate LLM narrative for the ML anomaly alert"""
    try:
        # Build context for LLM
        feature_names = [
            'amount', 'vendor_transaction_count', 'vendor_avg_amount', 
            'vendor_std_dev', 'vendor_risk_score', 'concentration',
            'approval_speed_seconds', 'days_since_last_transaction',
            'is_weekend', 'after_hours'
        ]
        
        feature_analysis = []
        for i, (name, value) in enumerate(zip(feature_names, features)):
            if name == 'is_weekend' or name == 'after_hours':
                if value == 1.0:
                    feature_analysis.append(f"- Transaction occurred {'on weekend' if name == 'is_weekend' else 'after business hours'}")
            elif value > 0:
                feature_analysis.append(f"- {name.replace('_', ' ').title()}: {value:.2f}")
        
        prompt = f"""Analyze this suspicious transaction detected by our Isolation Forest ML model:

Transaction Details:
- Invoice: {transaction.get('invoice_number', 'N/A')}
- Amount: ${transaction.get('amount', 0):,.2f}
- Anomaly Score: {anomaly_score:.1f}/100 (higher = more suspicious)

Key Features Analyzed:
{chr(10).join(feature_analysis)}

The Isolation Forest algorithm detected this transaction as statistically anomalous compared to normal patterns. 

Provide a brief (3-4 sentences) risk assessment explaining:
1. Why this transaction is flagged as anomalous
2. What specific patterns or behaviors are unusual
3. Recommended action for investigators"""

        # Call Ollama API
        response = requests.post(
            f"{OLLAMA_URL}/api/generate",
            json={
                "model": "llama3.2:1b",
                "prompt": prompt,
                "stream": False,
                "options": {
                    "temperature": 0.7,
                    "top_p": 0.9,
                    "num_predict": 300
                }
            },
            timeout=30
        )
        
        if response.status_code == 200:
            narrative = response.json().get('response', '').strip()
            
            if narrative:
                # Save narrative to database
                narrative_query = """
                    INSERT INTO icc_analytics.risk_narratives 
                    (alert_id, narrative, generated_by, created_at)
                    VALUES (%s, %s, %s, CURRENT_TIMESTAMP)
                    ON CONFLICT (alert_id) DO UPDATE SET
                        narrative = EXCLUDED.narrative,
                        generated_by = EXCLUDED.generated_by,
                        created_at = CURRENT_TIMESTAMP
                """
                cursor.execute(narrative_query, (alert_id, narrative, 'isolation-forest-llm'))
                print(f"Generated LLM narrative for alert {alert_id}")
        else:
            print(f"Ollama API error: {response.status_code}")
            
    except Exception as e:
        print(f"Error generating LLM narrative: {e}")

def process_transactions():
    """Poll and process transactions for anomaly detection"""
    start_time = time.time()
    
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Fetch recent transactions without anomaly scores
        query = """
            SELECT 
                t.transaction_id,
                t.amount,
                t.vendor_id,
                t.employee_id,
                t.invoice_number,
                vf.transaction_count_30d as vendor_transaction_count,
                vf.avg_amount as vendor_avg_amount,
                vf.std_dev_amount as vendor_std_dev,
                vf.risk_score as vendor_risk_score,
                bf.concentration,
                EXTRACT(EPOCH FROM (t.approved_at - t.created_at)) as approval_speed_seconds,
                0 as days_since_last_transaction,
                EXTRACT(DOW FROM t.created_at) IN (0, 6) as is_weekend,
                EXTRACT(HOUR FROM t.created_at) NOT BETWEEN 8 AND 18 as after_hours
            FROM icc_core.transactions t
            LEFT JOIN icc_analytics.vendor_features vf ON t.vendor_id = vf.vendor_id
            LEFT JOIN icc_analytics.behavioral_features bf ON t.created_by = bf.buyer_id AND t.vendor_id = bf.vendor_id
            LEFT JOIN icc_analytics.invoice_features if_table ON t.transaction_id = if_table.transaction_id
            WHERE t.created_at > NOW() - INTERVAL '5 minutes'
              AND (if_table.anomaly_score IS NULL OR if_table.anomaly_score = 0)
            ORDER BY t.created_at ASC
            LIMIT %s
        """
        
        cursor.execute(query, (BATCH_SIZE,))
        rows = cursor.fetchall()
        columns = [desc[0] for desc in cursor.description]
        
        if not rows:
            cursor.close()
            conn.close()
            return
        
        print(f"Processing {len(rows)} transactions for anomaly detection")
        
        for row in rows:
            row_dict = dict(zip(columns, row))
            transaction_id = row_dict['transaction_id']
            
            # Extract features
            features = extract_features(row_dict)
            
            # Predict anomaly
            anomaly_score, is_anomaly = predict_anomaly(features)
            
            # Convert numpy bool to Python bool
            is_anomaly = bool(is_anomaly)
            
            # Update invoice_features table
            update_query = """
                INSERT INTO icc_analytics.invoice_features 
                (transaction_id, anomaly_score, is_anomaly, updated_at)
                VALUES (%s, %s, %s, CURRENT_TIMESTAMP)
                ON CONFLICT (transaction_id)
                DO UPDATE SET 
                    anomaly_score = EXCLUDED.anomaly_score,
                    is_anomaly = EXCLUDED.is_anomaly,
                    updated_at = CURRENT_TIMESTAMP
            """
            
            cursor.execute(update_query, (transaction_id, anomaly_score, is_anomaly))
            
            # Create alert if anomaly detected
            if is_anomaly:
                try:
                    alert_query = """
                        INSERT INTO icc_core.alerts 
                        (agent_type, alert_type, severity, risk_score, title, description, entity_id, entity_type, rule_violations, status, created_at)
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s, CURRENT_TIMESTAMP)
                        ON CONFLICT DO NOTHING
                    """
                    
                    severity = 'critical' if anomaly_score > 85 else 'high' if anomaly_score > 75 else 'medium'
                    title = f"ML Anomaly Detected (Score: {anomaly_score:.0f})"
                    description = f"Isolation Forest detected anomalous transaction pattern (Anomaly Score: {anomaly_score:.1f})"
                    
                    violations = json.dumps({
                        'anomaly_score': anomaly_score,
                        'model': 'IsolationForest',
                        'contamination': CONTAMINATION,
                        'invoice_number': row_dict.get('invoice_number'),
                        'amount': str(row_dict.get('amount', 0))
                    })
                    
                    cursor.execute(alert_query, (
                        'ml_fraud_prediction',
                        'isolation_forest_anomaly',
                        severity,
                        anomaly_score,
                        title,
                        description,
                        transaction_id,
                        'transaction',
                        violations,
                        'open'
                    ))
                    
                    # Get the created alert_id by querying back
                    cursor.execute("""
                        SELECT alert_id FROM icc_core.alerts 
                        WHERE entity_id = %s AND alert_type = 'isolation_forest_anomaly' 
                        ORDER BY created_at DESC LIMIT 1
                    """, (transaction_id,))
                    alert_row = cursor.fetchone()
                    
                    if alert_row:
                        alert_id = alert_row[0]
                        # Generate LLM narrative for this alert
                        generate_llm_narrative(cursor, alert_id, transaction_id, row_dict, anomaly_score, features)
                    
                    anomalies_detected.inc()
                    print(f"Anomaly detected: {transaction_id} (score: {anomaly_score:.1f})")
                except Exception as alert_error:
                    print(f"Failed to create alert for {transaction_id}: {alert_error}")
            
            transactions_processed.inc()
        
        conn.commit()
        cursor.close()
        conn.close()
        
        duration = time.time() - start_time
        processing_duration.observe(duration)
        print(f"Processed {len(rows)} transactions in {duration:.2f}s")
        
    except Exception as e:
        print(f"Error processing transactions: {e}")

@app.on_event("startup")
async def startup_event():
    """Train model on startup"""
    print("Isolation Forest Service starting...")
    
    # Try to load existing model
    try:
        global isolation_forest_model, feature_scaler, model_trained
        isolation_forest_model = joblib.load('/tmp/isolation_forest_model.pkl')
        feature_scaler = joblib.load('/tmp/feature_scaler.pkl')
        model_trained = True
        print("Loaded existing model from disk")
    except:
        print("No existing model found, training new model...")
        train_model()
    
    # Start background processing
    asyncio.create_task(background_processing())

async def background_processing():
    """Background task for continuous processing"""
    await asyncio.sleep(10)  # Wait 10 seconds on startup
    
    while True:
        try:
            process_transactions()
        except Exception as e:
            print(f"Error in background processing: {e}")
        
        await asyncio.sleep(POLLING_INTERVAL)

@app.get("/health")
def health_check():
    """Health check endpoint"""
    return {
        "status": "UP",
        "service": "isolation-forest-service",
        "port": 8103,
        "model_trained": model_trained,
        "timestamp": datetime.now().isoformat()
    }

@app.get("/metrics")
def metrics():
    """Prometheus metrics endpoint"""
    return Response(content=generate_latest(), media_type="text/plain")

@app.post("/train")
def train_model_endpoint():
    """Manually trigger model training"""
    success = train_model()
    return {
        "status": "success" if success else "failed",
        "model_trained": model_trained,
        "timestamp": datetime.now().isoformat()
    }

class PredictRequest(BaseModel):
    transaction_id: str
    amount: float
    vendor_transaction_count: Optional[float] = 0
    vendor_avg_amount: Optional[float] = 0
    vendor_std_dev: Optional[float] = 0
    vendor_risk_score: Optional[float] = 0
    concentration: Optional[float] = 0
    approval_speed_seconds: Optional[float] = 0
    days_since_last_transaction: Optional[float] = 0
    is_weekend: Optional[bool] = False
    after_hours: Optional[bool] = False

@app.post("/predict")
def predict_endpoint(request: PredictRequest):
    """Manually predict anomaly for a transaction"""
    if not model_trained:
        raise HTTPException(status_code=503, detail="Model not trained yet")
    
    features = extract_features(request.dict())
    anomaly_score, is_anomaly = predict_anomaly(features)
    
    return {
        "transaction_id": request.transaction_id,
        "anomaly_score": anomaly_score,
        "is_anomaly": is_anomaly,
        "timestamp": datetime.now().isoformat()
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8103)

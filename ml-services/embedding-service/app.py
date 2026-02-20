"""
Embedding Service - Generates vector embeddings from document text
"""
import os
import logging
import time
import json
import re
from typing import Optional, List, Dict
from datetime import datetime, timedelta

import psycopg2
from psycopg2.extras import RealDictCursor
import numpy as np
from sentence_transformers import SentenceTransformer
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from prometheus_client import Counter, Histogram, generate_latest, CONTENT_TYPE_LATEST
from fastapi.responses import Response

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Environment variables
DB_HOST = os.getenv("DB_HOST", "icc-postgres")
DB_PORT = os.getenv("DB_PORT", "5432")
DB_NAME = os.getenv("DB_NAME", "integrity_command_center")
DB_USER = os.getenv("DB_USER", "icc_user")
DB_PASSWORD = os.getenv("DB_PASSWORD", "icc_password")
POLLING_INTERVAL = int(os.getenv("POLLING_INTERVAL", "10"))  # seconds
BATCH_SIZE = int(os.getenv("BATCH_SIZE", "50"))
MODEL_NAME = os.getenv("MODEL_NAME", "all-MiniLM-L6-v2")  # 384-dim embeddings

# Prometheus metrics
embeddings_generated_total = Counter('embeddings_generated_total', 'Total embeddings generated')
embeddings_errors_total = Counter('embeddings_errors_total', 'Total embedding generation errors')
embedding_duration = Histogram('embedding_duration_seconds', 'Embedding generation duration')
embedding_batch_size = Histogram('embedding_batch_size', 'Number of documents per batch')

# Load the embedding model at startup
logger.info(f"Loading embedding model: {MODEL_NAME}")
model = SentenceTransformer(MODEL_NAME)
logger.info(f"Model loaded. Embedding dimension: {model.get_sentence_embedding_dimension()}")

# FastAPI app
app = FastAPI(title="Embedding Service", version="1.0.0")

# Database connection
def get_db_connection():
    """Get PostgreSQL database connection"""
    try:
        conn = psycopg2.connect(
            host=DB_HOST,
            port=DB_PORT,
            database=DB_NAME,
            user=DB_USER,
            password=DB_PASSWORD
        )
        return conn
    except Exception as e:
        logger.error(f"Database connection error: {e}")
        raise

def generate_embedding(text: str) -> List[float]:
    """
    Generate embedding vector from text
    
    Args:
        text: Input text
        
    Returns:
        Embedding vector as list of floats
    """
    try:
        # Truncate text if too long (model limit is typically 512 tokens)
        max_length = 5000  # characters
        if len(text) > max_length:
            text = text[:max_length]
            logger.debug(f"Truncated text to {max_length} characters")
        
        # Generate embedding
        embedding = model.encode(text, convert_to_numpy=True)
        
        # Convert to list for PostgreSQL
        return embedding.tolist()
    
    except Exception as e:
        logger.error(f"Embedding generation error: {e}")
        raise

def compute_layout_signature(text: str) -> str:
    """
    Compute layout signature for document similarity detection
    
    Args:
        text: OCR extracted text
        
    Returns:
        JSON string with layout characteristics
    """
    try:
        signature = {}
        
        # Basic metrics
        signature['text_length'] = len(text)
        signature['line_count'] = len(text.split('\n'))
        signature['word_count'] = len(text.split())
        
        # Character distribution
        signature['alpha_ratio'] = sum(c.isalpha() for c in text) / max(len(text), 1)
        signature['digit_ratio'] = sum(c.isdigit() for c in text) / max(len(text), 1)
        signature['whitespace_ratio'] = sum(c.isspace() for c in text) / max(len(text), 1)
        
        # Keyword positions (normalized 0-1)
        keywords = ['invoice', 'total', 'amount', 'date', 'due', 'tax', 'subtotal', 'balance']
        keyword_positions = {}
        
        text_lower = text.lower()
        for keyword in keywords:
            pos = text_lower.find(keyword)
            if pos != -1:
                keyword_positions[keyword] = round(pos / max(len(text), 1), 3)
        
        signature['keyword_positions'] = keyword_positions
        
        # Structure indicators
        signature['has_table_structure'] = bool(re.search(r'\s{3,}', text))  # Multiple spaces suggest tabular data
        signature['currency_symbols'] = text.count('$') + text.count('€') + text.count('£')
        signature['number_count'] = len(re.findall(r'\d+\.?\d*', text))
        
        # Convert to JSON string
        return json.dumps(signature, sort_keys=True)
    
    except Exception as e:
        logger.error(f"Error computing layout signature: {e}")
        return "{}"

def process_documents_without_embeddings():
    """
    Poll database for documents with OCR text but no embeddings
    """
    conn = None
    try:
        conn = get_db_connection()
        cur = conn.cursor(cursor_factory=RealDictCursor)
        
        # Find documents with OCR text but no embedding (processed in last 5 minutes)
        query = """
            SELECT d.document_id, d.extracted_text
            FROM icc_core.documents d
            LEFT JOIN icc_core.document_embeddings de ON d.document_id = de.document_id
            WHERE d.extracted_text IS NOT NULL
              AND d.extracted_text NOT LIKE 'OCR_ERROR:%'
              AND de.document_id IS NULL
              AND d.processed_at > NOW() - INTERVAL '5 minutes'
            ORDER BY d.processed_at ASC
            LIMIT %s
        """
        
        cur.execute(query, (BATCH_SIZE,))
        documents = cur.fetchall()
        
        if not documents:
            logger.debug("No documents need embeddings")
            embedding_batch_size.observe(0)
            return 0
        
        logger.info(f"Found {len(documents)} documents to generate embeddings for")
        embedding_batch_size.observe(len(documents))
        
        processed_count = 0
        for doc in documents:
            doc_id = doc['document_id']
            ocr_text = doc['extracted_text']
            
            try:
                # Generate embedding
                start_time = time.time()
                embedding_vector = generate_embedding(ocr_text)
                duration = time.time() - start_time
                
                embedding_duration.observe(duration)
                
                # Compute layout signature
                layout_sig = compute_layout_signature(ocr_text)
                
                # Insert embedding into database
                insert_embedding_query = """
                    INSERT INTO icc_core.document_embeddings 
                    (document_id, embedding, model_name, created_at)
                    VALUES (%s, %s, %s, CURRENT_TIMESTAMP)
                    ON CONFLICT (document_id) 
                    DO UPDATE SET 
                        embedding = EXCLUDED.embedding,
                        model_name = EXCLUDED.model_name,
                        created_at = CURRENT_TIMESTAMP
                """
                
                # Convert list to PostgreSQL vector format
                vector_str = '[' + ','.join(map(str, embedding_vector)) + ']'
                
                cur.execute(insert_embedding_query, (doc_id, vector_str, MODEL_NAME))
                
                # Update document metadata with layout signature
                update_metadata_query = """
                    UPDATE icc_core.document_metadata
                    SET layout_signature = %s
                    WHERE document_id = %s
                """
                
                cur.execute(update_metadata_query, (layout_sig, doc_id))
                
                embeddings_generated_total.inc()
                processed_count += 1
                
                logger.info(f"Generated embedding for document {doc_id} in {duration:.2f}s")
                
            except Exception as e:
                logger.error(f"Failed to generate embedding for document {doc_id}: {e}")
                embeddings_errors_total.inc()
        
        conn.commit()
        logger.info(f"Batch complete: {processed_count}/{len(documents)} embeddings generated")
        return processed_count
        
    except Exception as e:
        logger.error(f"Batch processing error: {e}")
        if conn:
            conn.rollback()
        return 0
    finally:
        if conn:
            conn.close()

# Background polling task
import asyncio
from contextlib import asynccontextmanager

polling_task = None

async def poll_documents():
    """Background task to continuously poll for documents needing embeddings"""
    logger.info(f"Starting embedding polling (every {POLLING_INTERVAL}s)")
    while True:
        try:
            process_documents_without_embeddings()
        except Exception as e:
            logger.error(f"Polling error: {e}")
        
        await asyncio.sleep(POLLING_INTERVAL)

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifespan context manager for startup/shutdown"""
    # Startup
    global polling_task
    polling_task = asyncio.create_task(poll_documents())
    logger.info("Embedding Service started")
    yield
    # Shutdown
    if polling_task:
        polling_task.cancel()
    logger.info("Embedding Service stopped")

app = FastAPI(title="Embedding Service", version="1.0.0", lifespan=lifespan)

# Health check endpoint
@app.get("/health")
async def health_check():
    """Health check endpoint"""
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute("SELECT 1")
        conn.close()
        return {
            "status": "UP",
            "service": "embedding-service",
            "port": 8102,
            "model": MODEL_NAME,
            "dimension": model.get_sentence_embedding_dimension(),
            "database": "connected"
        }
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Service unhealthy: {e}")

# Metrics endpoint
@app.get("/metrics")
async def metrics():
    """Prometheus metrics endpoint"""
    return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)

# Manual embedding generation endpoint
class EmbedRequest(BaseModel):
    text: str

@app.post("/embed")
async def embed_text(request: EmbedRequest):
    """Generate embedding for given text"""
    try:
        start_time = time.time()
        embedding = generate_embedding(request.text)
        duration = time.time() - start_time
        
        return {
            "embedding": embedding,
            "dimension": len(embedding),
            "duration_seconds": duration,
            "model": MODEL_NAME
        }
    except Exception as e:
        logger.error(f"Embedding generation error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Document-specific embedding endpoint
class DocumentEmbedRequest(BaseModel):
    document_id: str

@app.post("/embed-document")
async def embed_document(request: DocumentEmbedRequest):
    """Generate embedding for a specific document"""
    try:
        conn = get_db_connection()
        cur = conn.cursor(cursor_factory=RealDictCursor)
        
        # Get document OCR text
        cur.execute(
            "SELECT document_id, extracted_text FROM icc_core.documents WHERE document_id = %s",
            (request.document_id,)
        )
        doc = cur.fetchone()
        
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found")
        
        if not doc['extracted_text']:
            raise HTTPException(status_code=400, detail="Document has no OCR text")
        
        # Generate embedding
        embedding = generate_embedding(doc['extracted_text'])
        vector_str = '[' + ','.join(map(str, embedding)) + ']'
        
        # Compute layout signature
        layout_sig = compute_layout_signature(doc['extracted_text'])
        
        # Insert embedding into database
        cur.execute(
            """
            INSERT INTO icc_core.document_embeddings 
            (document_id, embedding, model_name, created_at)
            VALUES (%s, %s, %s, CURRENT_TIMESTAMP)
            ON CONFLICT (document_id) 
            DO UPDATE SET 
                embedding = EXCLUDED.embedding,
                model_name = EXCLUDED.model_name,
                created_at = CURRENT_TIMESTAMP
            """,
            (request.document_id, vector_str, MODEL_NAME)
        )
        
        # Update metadata with layout signature
        cur.execute(
            "UPDATE icc_core.document_metadata SET layout_signature = %s WHERE document_id = %s",
            (layout_sig, request.document_id)
        )
        
        conn.commit()
        conn.close()
        
        embeddings_generated_total.inc()
        
        return {
            "document_id": request.document_id,
            "status": "embedded",
            "dimension": len(embedding),
            "model": MODEL_NAME,
            "layout_signature": json.loads(layout_sig)
        }
        
    except Exception as e:
        logger.error(f"Document embedding error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8102)

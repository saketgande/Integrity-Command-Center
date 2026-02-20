"""
OCR Service - Extracts text from invoice PDFs using Tesseract
"""
import os
import logging
import time
import re
from typing import Optional, Dict, Tuple
from datetime import datetime, timedelta
from decimal import Decimal

import psycopg2
from psycopg2.extras import RealDictCursor
import pytesseract
from pdf2image import convert_from_path
from PIL import Image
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
MISMATCH_THRESHOLD = float(os.getenv("MISMATCH_THRESHOLD", "1.0"))  # $1 threshold

# Prometheus metrics
ocr_processed_total = Counter('ocr_processed_total', 'Total documents processed by OCR')
ocr_errors_total = Counter('ocr_errors_total', 'Total OCR processing errors')
ocr_duration = Histogram('ocr_duration_seconds', 'OCR processing duration')
ocr_batch_size = Histogram('ocr_batch_size', 'Number of documents per batch')
ocr_mismatches_total = Counter('ocr_mismatches_total', 'Total OCR amount mismatches detected')

# FastAPI app
app = FastAPI(title="OCR Service", version="1.0.0")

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

def extract_text_from_pdf(file_path: str) -> Tuple[str, float]:
    """
    Extract text from PDF using Tesseract OCR
    
    Args:
        file_path: Path to the PDF file
        
    Returns:
        Tuple of (extracted text, average confidence score)
    """
    try:
        # Convert PDF to images
        images = convert_from_path(file_path, dpi=200)
        
        # Extract text from each page with confidence scores
        text_parts = []
        confidence_scores = []
        
        for i, image in enumerate(images):
            # Run OCR on the image with detailed data
            data = pytesseract.image_to_data(image, lang='eng', output_type=pytesseract.Output.DICT)
            
            # Calculate page confidence (average of word confidences > 0)
            page_confidences = [int(conf) for conf in data['conf'] if int(conf) > 0]
            if page_confidences:
                confidence_scores.append(sum(page_confidences) / len(page_confidences))
            
            # Get text for this page
            text = pytesseract.image_to_string(image, lang='eng')
            text_parts.append(text)
            logger.debug(f"Processed page {i+1}/{len(images)}")
        
        # Combine all pages
        full_text = "\n\n".join(text_parts)
        
        # Calculate average confidence across all pages
        avg_confidence = sum(confidence_scores) / len(confidence_scores) if confidence_scores else 0.0
        
        return full_text.strip(), round(avg_confidence, 2)
    
    except Exception as e:
        logger.error(f"OCR extraction error for {file_path}: {e}")
        raise

def parse_invoice_fields(text: str) -> Dict[str, Optional[str]]:
    """
    Parse invoice fields from OCR text using regex patterns
    
    Args:
        text: OCR extracted text
        
    Returns:
        Dictionary with invoice_number, amount, date, vendor
    """
    fields = {
        'invoice_number': None,
        'amount': None,
        'date': None,
        'vendor': None
    }
    
    try:
        # Invoice number patterns
        invoice_patterns = [
            r'invoice\s*#?\s*:?\s*([A-Z0-9-]+)',
            r'inv\s*#?\s*:?\s*([A-Z0-9-]+)',
            r'invoice\s+number\s*:?\s*([A-Z0-9-]+)',
            r'#\s*([A-Z0-9]{5,})',
        ]
        
        for pattern in invoice_patterns:
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                fields['invoice_number'] = match.group(1).strip()
                break
        
        # Amount patterns (looking for total, amount due, etc.)
        amount_patterns = [
            r'total\s*:?\s*\$?\s*([\d,]+\.?\d{0,2})',
            r'amount\s+due\s*:?\s*\$?\s*([\d,]+\.?\d{0,2})',
            r'total\s+amount\s*:?\s*\$?\s*([\d,]+\.?\d{0,2})',
            r'grand\s+total\s*:?\s*\$?\s*([\d,]+\.?\d{0,2})',
        ]
        
        for pattern in amount_patterns:
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                amount_str = match.group(1).replace(',', '')
                fields['amount'] = amount_str
                break
        
        # Date patterns
        date_patterns = [
            r'date\s*:?\s*(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})',
            r'invoice\s+date\s*:?\s*(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})',
            r'(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})',
        ]
        
        for pattern in date_patterns:
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                fields['date'] = match.group(1).strip()
                break
        
        # Vendor name (usually near top, before "invoice")
        vendor_pattern = r'^([A-Za-z\s&,\.]+)(?=\n.*invoice)'
        match = re.search(vendor_pattern, text, re.IGNORECASE | re.MULTILINE)
        if match:
            vendor_name = match.group(1).strip()
            # Clean up vendor name (remove extra whitespace, limit length)
            vendor_name = ' '.join(vendor_name.split())
            if len(vendor_name) < 100:  # Reasonable vendor name length
                fields['vendor'] = vendor_name
        
        logger.info(f"Parsed fields: invoice={fields['invoice_number']}, amount={fields['amount']}, date={fields['date']}, vendor={fields['vendor'][:50] if fields['vendor'] else None}")
        
    except Exception as e:
        logger.error(f"Error parsing invoice fields: {e}")
    
    return fields

def process_unprocessed_documents():
    """
    Poll database for documents without OCR text and process them
    """
    conn = None
    try:
        conn = get_db_connection()
        cur = conn.cursor(cursor_factory=RealDictCursor)
        
        # Find documents without OCR text (uploaded in last 5 minutes)
        query = """
            SELECT d.document_id, d.file_path, d.file_name, d.transaction_id
            FROM icc_core.documents d
            WHERE d.extracted_text IS NULL
              AND d.created_at > NOW() - INTERVAL '5 minutes'
            ORDER BY d.created_at ASC
            LIMIT %s
        """
        
        cur.execute(query, (BATCH_SIZE,))
        documents = cur.fetchall()
        
        if not documents:
            logger.debug("No unprocessed documents found")
            ocr_batch_size.observe(0)
            return 0
        
        logger.info(f"Found {len(documents)} documents to process")
        ocr_batch_size.observe(len(documents))
        
        processed_count = 0
        for doc in documents:
            doc_id = doc['document_id']
            file_path = doc['file_path']
            transaction_id = doc['transaction_id']
            
            try:
                # Extract text using OCR with confidence score
                start_time = time.time()
                ocr_text, confidence = extract_text_from_pdf(file_path)
                duration = time.time() - start_time
                
                ocr_duration.observe(duration)
                
                # Parse invoice fields
                parsed_fields = parse_invoice_fields(ocr_text)
                
                # Update document with OCR text
                update_doc_query = """
                    UPDATE icc_core.documents
                    SET extracted_text = %s,
                        processed_at = CURRENT_TIMESTAMP
                    WHERE document_id = %s
                """
                cur.execute(update_doc_query, (ocr_text, doc_id))
                
                # Update or insert document metadata with OCR confidence
                update_metadata_query = """
                    INSERT INTO icc_core.document_metadata 
                    (document_id, file_hash, ocr_confidence, created_at)
                    VALUES (%s, %s, %s, CURRENT_TIMESTAMP)
                    ON CONFLICT (document_id) 
                    DO UPDATE SET 
                        ocr_confidence = EXCLUDED.ocr_confidence
                """
                # Use a temporary hash if not available (will be updated by document connector)
                temp_hash = f"temp_{doc_id}"
                cur.execute(update_metadata_query, (doc_id, temp_hash, confidence))
                
                # Check for amount mismatch if transaction exists
                if transaction_id and parsed_fields['amount']:
                    try:
                        ocr_amount = Decimal(parsed_fields['amount'])
                        
                        # Get transaction amount
                        cur.execute("""
                            SELECT amount, invoice_number 
                            FROM icc_core.transactions 
                            WHERE transaction_id = %s
                        """, (transaction_id,))
                        
                        transaction = cur.fetchone()
                        
                        if transaction and transaction['amount']:
                            trans_amount = Decimal(str(transaction['amount']))
                            amount_diff = abs(ocr_amount - trans_amount)
                            
                            # If mismatch exceeds threshold, create alert
                            if amount_diff > Decimal(str(MISMATCH_THRESHOLD)):
                                logger.warning(f"Amount mismatch detected for doc {doc_id}: OCR=${ocr_amount}, Transaction=${trans_amount}")
                                
                                # Create alert
                                alert_query = """
                                    INSERT INTO icc_core.alerts 
                                    (alert_type, severity, risk_score, description, entity_id, entity_type, rule_violations, created_at)
                                    VALUES (%s, %s, %s, %s, %s, %s, %s, CURRENT_TIMESTAMP)
                                """
                                
                                description = f"OCR amount mismatch: OCR extracted ${ocr_amount} but transaction shows ${trans_amount} (diff: ${amount_diff})"
                                rule_violations = {
                                    'ocr_amount': str(ocr_amount),
                                    'transaction_amount': str(trans_amount),
                                    'difference': str(amount_diff),
                                    'invoice_number_ocr': parsed_fields.get('invoice_number'),
                                    'invoice_number_trans': transaction.get('invoice_number'),
                                    'ocr_confidence': float(confidence)
                                }
                                
                                import json
                                cur.execute(alert_query, (
                                    'ocr_mismatch',
                                    'medium',
                                    75.0,  # Risk score
                                    description,
                                    str(doc_id),
                                    'document',
                                    json.dumps(rule_violations)
                                ))
                                
                                ocr_mismatches_total.inc()
                                logger.info(f"Created OCR mismatch alert for document {doc_id}")
                    
                    except (ValueError, TypeError) as e:
                        logger.error(f"Error checking amount mismatch for {doc_id}: {e}")
                
                # Notify that document has been processed
                cur.execute("SELECT pg_notify('document_processed', %s)", (str(doc_id),))
                
                ocr_processed_total.inc()
                processed_count += 1
                
                logger.info(f"Processed document {doc_id} in {duration:.2f}s ({len(ocr_text)} chars, confidence: {confidence}%)")
                
            except Exception as e:
                logger.error(f"Failed to process document {doc_id}: {e}")
                ocr_errors_total.inc()
                
                # Update with error status
                error_query = """
                    UPDATE icc_core.documents
                    SET extracted_text = %s,
                        processed_at = CURRENT_TIMESTAMP
                    WHERE document_id = %s
                """
                cur.execute(error_query, (f"OCR_ERROR: {str(e)}", doc_id))
        
        conn.commit()
        logger.info(f"Batch complete: {processed_count}/{len(documents)} documents processed")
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
    """Background task to continuously poll for unprocessed documents"""
    logger.info(f"Starting document polling (every {POLLING_INTERVAL}s)")
    while True:
        try:
            process_unprocessed_documents()
        except Exception as e:
            logger.error(f"Polling error: {e}")
        
        await asyncio.sleep(POLLING_INTERVAL)

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifespan context manager for startup/shutdown"""
    # Startup
    global polling_task
    polling_task = asyncio.create_task(poll_documents())
    logger.info("OCR Service started")
    yield
    # Shutdown
    if polling_task:
        polling_task.cancel()
    logger.info("OCR Service stopped")

app = FastAPI(title="OCR Service", version="1.0.0", lifespan=lifespan)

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
            "service": "ocr-service",
            "port": 8101,
            "database": "connected"
        }
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Database connection failed: {e}")

# Metrics endpoint
@app.get("/metrics")
async def metrics():
    """Prometheus metrics endpoint"""
    return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)

# Manual processing endpoint
class ProcessRequest(BaseModel):
    document_id: str

@app.post("/process")
async def process_document(request: ProcessRequest):
    """Manually trigger OCR processing for a specific document"""
    try:
        conn = get_db_connection()
        cur = conn.cursor(cursor_factory=RealDictCursor)
        
        # Get document
        cur.execute(
            "SELECT document_id, file_path, transaction_id FROM icc_core.documents WHERE document_id = %s",
            (request.document_id,)
        )
        doc = cur.fetchone()
        
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found")
        
        # Extract text with confidence
        ocr_text, confidence = extract_text_from_pdf(doc['file_path'])
        
        # Parse fields
        parsed_fields = parse_invoice_fields(ocr_text)
        
        # Update document
        cur.execute(
            "UPDATE icc_core.documents SET extracted_text = %s, processed_at = CURRENT_TIMESTAMP WHERE document_id = %s",
            (ocr_text, request.document_id)
        )
        
        # Update metadata
        temp_hash = f"temp_{request.document_id}"
        cur.execute("""
            INSERT INTO icc_core.document_metadata 
            (document_id, file_hash, ocr_confidence, created_at)
            VALUES (%s, %s, %s, CURRENT_TIMESTAMP)
            ON CONFLICT (document_id) 
            DO UPDATE SET ocr_confidence = EXCLUDED.ocr_confidence
        """, (request.document_id, temp_hash, confidence))
        
        cur.execute("SELECT pg_notify('document_processed', %s)", (str(request.document_id),))
        
        conn.commit()
        conn.close()
        
        ocr_processed_total.inc()
        
        return {
            "document_id": request.document_id,
            "status": "processed",
            "text_length": len(ocr_text),
            "confidence": confidence,
            "parsed_fields": parsed_fields
        }
        
    except Exception as e:
        logger.error(f"Manual processing error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8101)

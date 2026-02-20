"""
Generate fake invoice PDFs with OCR-readable text
"""
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.lib import colors
from faker import Faker
import uuid
import random
import os
import hashlib
from datetime import datetime, timedelta
from config import NUM_INVOICE_PDFS, FRAUD_RATES
from db_helper import get_connection, insert_batch, query_data
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

fake = Faker()


def get_sample_transactions(conn, limit=NUM_INVOICE_PDFS):
    """Get sample transactions for PDF generation"""
    query = f"""
        SELECT transaction_id, transaction_type, invoice_number, vendor_id, amount, 
               created_at, description
        FROM icc_core.transactions
        WHERE transaction_type = 'P2P'
        ORDER BY RANDOM()
        LIMIT {limit}
    """
    results = query_data(conn, query)
    return results


def get_vendor_info(conn, vendor_id):
    """Get vendor information"""
    query = f"""
        SELECT vendor_name, address, city, country
        FROM icc_core.vendors
        WHERE vendor_id = '{vendor_id}'
    """
    results = query_data(conn, query)
    if results:
        return results[0]
    return (f"Vendor {vendor_id[:8]}", "Unknown Address", "Unknown City", "Unknown Country")


def generate_invoice_pdf(transaction, vendor_info, output_path):
    """Generate a single invoice PDF"""
    txn_id, txn_type, invoice_num, vendor_id, amount, created_at, description = transaction
    vendor_name, address, city, country = vendor_info
    
    # Create PDF
    doc = SimpleDocTemplate(output_path, pagesize=letter)
    story = []
    styles = getSampleStyleSheet()
    
    # Title
    title = Paragraph(f"<b>INVOICE</b>", styles['Title'])
    story.append(title)
    story.append(Spacer(1, 0.2*inch))
    
    # Invoice details
    invoice_details = [
        ['Invoice Number:', invoice_num],
        ['Date:', created_at.strftime('%Y-%m-%d')],
        ['Due Date:', (created_at + timedelta(days=30)).strftime('%Y-%m-%d')],
    ]
    
    t = Table(invoice_details, colWidths=[2*inch, 3*inch])
    t.setStyle(TableStyle([
        ('FONTNAME', (0, 0), (-1, -1), 'Helvetica'),
        ('FONTSIZE', (0, 0), (-1, -1), 10),
        ('ALIGN', (0, 0), (0, -1), 'RIGHT'),
    ]))
    story.append(t)
    story.append(Spacer(1, 0.3*inch))
    
    # Vendor info
    vendor_para = Paragraph(f"<b>From:</b><br/>{vendor_name}<br/>{address}<br/>{city}, {country}", 
                           styles['Normal'])
    story.append(vendor_para)
    story.append(Spacer(1, 0.3*inch))
    
    # Line items
    items = [
        ['Description', 'Quantity', 'Unit Price', 'Amount'],
        [description[:50], '1', f'${amount:.2f}', f'${amount:.2f}']
    ]
    
    t = Table(items, colWidths=[3*inch, 1*inch, 1.5*inch, 1.5*inch])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 12),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
        ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
        ('GRID', (0, 0), (-1, -1), 1, colors.black),
    ]))
    story.append(t)
    story.append(Spacer(1, 0.3*inch))
    
    # Total
    total_para = Paragraph(f"<b>Total Amount: ${amount:.2f}</b>", styles['Heading2'])
    story.append(total_para)
    
    # Build PDF
    doc.build(story)


def compute_file_hash(file_path):
    """Compute SHA-256 hash of file"""
    sha256_hash = hashlib.sha256()
    with open(file_path, "rb") as f:
        for byte_block in iter(lambda: f.read(4096), b""):
            sha256_hash.update(byte_block)
    return sha256_hash.hexdigest()


def generate_invoice_pdfs():
    """Generate invoice PDFs for sample transactions"""
    logger.info(f"Generating {NUM_INVOICE_PDFS} invoice PDFs...")
    
    # Create output directory
    output_dir = 'generated_invoices'
    os.makedirs(output_dir, exist_ok=True)
    
    conn = get_connection()
    try:
        # Get sample transactions
        transactions = get_sample_transactions(conn)
        logger.info(f"Selected {len(transactions)} transactions for PDF generation")
        
        documents = []
        document_metadata = []
        duplicate_tracker = {}
        
        for i, transaction in enumerate(transactions):
            txn_id, txn_type, invoice_num, vendor_id, amount, created_at, description = transaction
            
            # Get vendor info
            vendor_info = get_vendor_info(conn, vendor_id)
            
            # Generate PDF
            file_name = f"{invoice_num}.pdf"
            file_path = os.path.join(output_dir, file_name)
            
            generate_invoice_pdf(transaction, vendor_info, file_path)
            
            # Compute file hash
            file_hash = compute_file_hash(file_path)
            file_size = os.path.getsize(file_path)
            
            # Create document record
            document_id = str(uuid.uuid4())
            
            # OCR extracted text (simulate - in real system, OCR service would do this)
            extracted_text = f"Invoice {invoice_num} {vendor_info[0]} Amount ${amount:.2f} Date {created_at.strftime('%Y-%m-%d')}"
            
            document = (
                document_id,
                txn_id,
                file_path,
                file_name,
                'pdf',
                file_size,
                extracted_text,
                'processed',  # Already "processed" since we generated the text
                datetime.now(),
                datetime.now()
            )
            documents.append(document)
            
            # OCR confidence (random 85-99%)
            ocr_confidence = round(random.uniform(85, 99), 2)
            
            # Layout signature (simplified)
            layout_signature = f"lines:{random.randint(10,30)}_words:{random.randint(50,150)}"
            
            metadata = (
                str(uuid.uuid4()),
                document_id,
                file_hash,
                ocr_confidence,
                layout_signature,
                'data_generation',
                None,  # uploaded_by
                datetime.now()
            )
            document_metadata.append(metadata)
            
            # Track for duplicate injection
            duplicate_tracker[invoice_num] = (document, metadata, file_path)
            
            if (i + 1) % 500 == 0:
                logger.info(f"Generated {i + 1}/{len(transactions)} PDFs...")
        
        # FRAUD: Inject duplicate documents (same file hash)
        num_duplicates = int(len(transactions) * FRAUD_RATES['duplicate_invoices'])
        logger.info(f"Injecting {num_duplicates} duplicate documents...")
        
        duplicate_invoices = random.sample(list(duplicate_tracker.keys()), 
                                          min(num_duplicates, len(duplicate_tracker)))
        
        for invoice_num in duplicate_invoices:
            orig_doc, orig_meta, orig_path = duplicate_tracker[invoice_num]
            
            # Create new document record with same file_hash (duplicate!)
            dup_doc_id = str(uuid.uuid4())
            dup_doc = list(orig_doc)
            dup_doc[0] = dup_doc_id
            dup_doc[8] = datetime.now()  # Different upload date
            documents.append(tuple(dup_doc))
            
            # Same file hash - this is how we detect duplicates
            dup_meta = list(orig_meta)
            dup_meta[0] = str(uuid.uuid4())
            dup_meta[1] = dup_doc_id
            # Keep same file_hash (dup_meta[2]) - duplicate!
            document_metadata.append(tuple(dup_meta))
        
        # Insert into database
        doc_columns = [
            'document_id', 'transaction_id', 'file_path', 'file_name', 'file_type',
            'file_size', 'extracted_text', 'ocr_status', 'created_at', 'processed_at'
        ]
        insert_batch(conn, 'icc_core.documents', doc_columns, documents)
        
        meta_columns = [
            'metadata_id', 'document_id', 'file_hash', 'ocr_confidence',
            'layout_signature', 'upload_source', 'uploaded_by', 'created_at'
        ]
        insert_batch(conn, 'icc_core.document_metadata', meta_columns, document_metadata)
        
        logger.info(f"✅ Generated {len(documents)} document records (including {num_duplicates} duplicates)")
        
        return documents
        
    finally:
        conn.close()


if __name__ == '__main__':
    documents = generate_invoice_pdfs()
    print(f"\n✅ Successfully generated {len(documents)} invoice PDFs")

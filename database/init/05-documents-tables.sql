-- Documents and embeddings tables

-- Documents table
CREATE TABLE icc_core.documents (
    document_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    transaction_id UUID, -- References transactions but not FK due to partitioning
    file_path TEXT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(50), -- pdf, jpg, png
    file_size INTEGER,
    extracted_text TEXT, -- OCR extracted text
    ocr_status VARCHAR(20) DEFAULT 'pending', -- pending, processed, failed
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    processed_at TIMESTAMP
);

-- Document metadata table (for advanced fraud detection)
CREATE TABLE icc_core.document_metadata (
    metadata_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id UUID REFERENCES icc_core.documents(document_id) ON DELETE CASCADE,
    file_hash VARCHAR(64) NOT NULL, -- SHA-256 hash for exact duplicate detection
    ocr_confidence DECIMAL(5,2), -- OCR confidence score 0-100
    layout_signature TEXT, -- Document layout characteristics
    upload_source VARCHAR(50), -- email, web_upload, api
    uploaded_by UUID REFERENCES icc_core.employees(employee_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(file_hash) -- Prevent exact duplicates
);

-- Document embeddings table (pgvector)
CREATE TABLE icc_core.document_embeddings (
    embedding_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id UUID REFERENCES icc_core.documents(document_id) ON DELETE CASCADE,
    embedding vector(384), -- 384-dimensional vector for all-MiniLM-L6-v2 model
    model_name VARCHAR(100) DEFAULT 'all-MiniLM-L6-v2',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(document_id)
);

-- Indexes for documents
CREATE INDEX idx_documents_transaction ON icc_core.documents(transaction_id);
CREATE INDEX idx_documents_status ON icc_core.documents(ocr_status);
CREATE INDEX idx_documents_created ON icc_core.documents USING BRIN(created_at);
CREATE INDEX idx_document_hash ON icc_core.document_metadata(file_hash);
CREATE INDEX idx_metadata_document ON icc_core.document_metadata(document_id);

-- IVFFlat index for vector similarity search (pgvector)
CREATE INDEX idx_embeddings_vector ON icc_core.document_embeddings 
USING ivfflat (embedding vector_cosine_ops) 
WITH (lists = 100);

CREATE INDEX idx_embeddings_document ON icc_core.document_embeddings(document_id);

COMMENT ON TABLE icc_core.documents IS 'Uploaded documents (invoices, receipts, contracts)';
COMMENT ON TABLE icc_core.document_metadata IS 'Document metadata for fraud detection';
COMMENT ON TABLE icc_core.document_embeddings IS 'Vector embeddings for document similarity search';

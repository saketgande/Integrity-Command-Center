-- Enable required PostgreSQL extensions

-- pgvector for document embeddings and similarity search
CREATE EXTENSION IF NOT EXISTS vector;

-- TimescaleDB for time-series optimization
CREATE EXTENSION IF NOT EXISTS timescaledb;

-- Additional useful extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Note: pg_cron removed - using Spring Scheduler instead for automated tasks

-- Verify extensions
SELECT extname, extversion FROM pg_extension WHERE extname IN ('vector', 'timescaledb', 'uuid-ossp', 'pg_trgm');

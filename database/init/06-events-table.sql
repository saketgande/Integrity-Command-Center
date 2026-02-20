-- Events table (TimescaleDB hypertable for high-volume event logging)

CREATE TABLE icc_events.events (
    event_id BIGSERIAL,
    event_type VARCHAR(50) NOT NULL, -- transaction_created, alert_generated, case_assigned, etc.
    entity_type VARCHAR(50), -- transaction, document, alert, case
    entity_id UUID,
    payload JSONB NOT NULL, -- Event data
    source VARCHAR(50), -- connector, agent, user
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (event_id, created_at)
);

-- Convert to TimescaleDB hypertable (partitioned by time automatically)
SELECT create_hypertable('icc_events.events', 'created_at', 
    chunk_time_interval => INTERVAL '1 hour',
    if_not_exists => TRUE
);

-- Create indexes
CREATE INDEX idx_events_type ON icc_events.events(event_type, created_at DESC);
CREATE INDEX idx_events_entity ON icc_events.events(entity_type, entity_id);
CREATE INDEX idx_events_source ON icc_events.events(source);
CREATE INDEX idx_events_created ON icc_events.events(created_at DESC);

-- GIN index for JSONB payload queries
CREATE INDEX idx_events_payload ON icc_events.events USING GIN(payload);

-- Note: Compression and retention policies commented out for compatibility
-- Can be enabled manually if needed:
-- ALTER TABLE icc_events.events SET (timescaledb.compress);
-- SELECT add_compression_policy('icc_events.events', INTERVAL '7 days');
-- SELECT add_retention_policy('icc_events.events', INTERVAL '2 years');

COMMENT ON TABLE icc_events.events IS 'High-volume event log (TimescaleDB hypertable)';

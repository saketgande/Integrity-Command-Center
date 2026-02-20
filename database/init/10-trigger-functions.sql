-- Trigger functions for PostgreSQL LISTEN/NOTIFY (real-time event propagation)

-- Function to notify on new transaction
CREATE OR REPLACE FUNCTION icc_core.notify_new_transaction()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM pg_notify(
        'new_transaction',
        json_build_object(
            'transaction_id', NEW.transaction_id,
            'transaction_type', NEW.transaction_type,
            'amount', NEW.amount,
            'vendor_id', NEW.vendor_id,
            'created_at', NEW.created_at
        )::text
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger on transactions table
CREATE TRIGGER trg_notify_new_transaction
AFTER INSERT ON icc_core.transactions
FOR EACH ROW
EXECUTE FUNCTION icc_core.notify_new_transaction();

-- Function to notify on new document
CREATE OR REPLACE FUNCTION icc_core.notify_new_document()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM pg_notify(
        'new_document',
        json_build_object(
            'document_id', NEW.document_id,
            'transaction_id', NEW.transaction_id,
            'file_name', NEW.file_name,
            'ocr_status', NEW.ocr_status
        )::text
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger on documents table
CREATE TRIGGER trg_notify_new_document
AFTER INSERT ON icc_core.documents
FOR EACH ROW
EXECUTE FUNCTION icc_core.notify_new_document();

-- Function to notify on document OCR completion
CREATE OR REPLACE FUNCTION icc_core.notify_document_processed()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.ocr_status = 'processed' AND OLD.ocr_status != 'processed' THEN
        PERFORM pg_notify(
            'document_processed',
            json_build_object(
                'document_id', NEW.document_id,
                'transaction_id', NEW.transaction_id
            )::text
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger on documents table for OCR completion
CREATE TRIGGER trg_notify_document_processed
AFTER UPDATE ON icc_core.documents
FOR EACH ROW
EXECUTE FUNCTION icc_core.notify_document_processed();

-- Function to notify on new alert
CREATE OR REPLACE FUNCTION icc_core.notify_new_alert()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM pg_notify(
        'new_alert',
        json_build_object(
            'alert_id', NEW.alert_id,
            'agent_type', NEW.agent_type,
            'alert_type', NEW.alert_type,
            'severity', NEW.severity,
            'risk_score', NEW.risk_score,
            'entity_id', NEW.entity_id
        )::text
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger on alerts table
CREATE TRIGGER trg_notify_new_alert
AFTER INSERT ON icc_core.alerts
FOR EACH ROW
EXECUTE FUNCTION icc_core.notify_new_alert();

-- Function to log events
CREATE OR REPLACE FUNCTION icc_core.log_event(
    p_event_type VARCHAR,
    p_entity_type VARCHAR,
    p_entity_id UUID,
    p_payload JSONB,
    p_source VARCHAR DEFAULT 'system'
)
RETURNS VOID AS $$
BEGIN
    INSERT INTO icc_events.events (event_type, entity_type, entity_id, payload, source)
    VALUES (p_event_type, p_entity_type, p_entity_id, p_payload, p_source);
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION icc_core.notify_new_transaction IS 'Trigger function to notify agents of new transactions';
COMMENT ON FUNCTION icc_core.notify_new_document IS 'Trigger function to notify agents of new documents';
COMMENT ON FUNCTION icc_core.notify_document_processed IS 'Trigger function to notify when OCR completes';
COMMENT ON FUNCTION icc_core.notify_new_alert IS 'Trigger function to notify agents of new alerts';
COMMENT ON FUNCTION icc_core.log_event IS 'Helper function to log events';

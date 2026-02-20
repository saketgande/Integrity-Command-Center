-- Phase 7: Real-time Event Streaming with PostgreSQL NOTIFY
-- This script creates triggers that emit events when alerts are created or updated

-- ============================================================================
-- 1. NOTIFY FUNCTION FOR NEW ALERTS
-- ============================================================================

-- Function to notify when a new alert is created
CREATE OR REPLACE FUNCTION notify_alert_created()
RETURNS TRIGGER AS $$
BEGIN
    -- Send notification with alert details
    PERFORM pg_notify(
        'alert_created',
        json_build_object(
            'alert_id', NEW.alert_id,
            'agent_type', NEW.agent_type,
            'alert_type', NEW.alert_type,
            'title', NEW.title,
            'severity', NEW.severity,
            'risk_score', NEW.risk_score,
            'entity_id', NEW.entity_id,
            'entity_type', NEW.entity_type,
            'status', NEW.status,
            'created_at', NEW.created_at
        )::text
    );
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for new alert insertions
DROP TRIGGER IF EXISTS trigger_alert_created ON icc_core.alerts;
CREATE TRIGGER trigger_alert_created
    AFTER INSERT ON icc_core.alerts
    FOR EACH ROW
    EXECUTE FUNCTION notify_alert_created();

-- ============================================================================
-- 2. NOTIFY FUNCTION FOR ALERT UPDATES
-- ============================================================================

-- Function to notify when alert status/assignment changes
CREATE OR REPLACE FUNCTION notify_alert_updated()
RETURNS TRIGGER AS $$
BEGIN
    -- Only notify if status or critical fields changed
    IF (OLD.status IS DISTINCT FROM NEW.status) OR
       (OLD.risk_score IS DISTINCT FROM NEW.risk_score) THEN
        
        PERFORM pg_notify(
            'alert_updated',
            json_build_object(
                'alert_id', NEW.alert_id,
                'old_status', OLD.status,
                'new_status', NEW.status,
                'old_risk_score', OLD.risk_score,
                'new_risk_score', NEW.risk_score,
                'severity', NEW.severity,
                'updated_at', CURRENT_TIMESTAMP
            )::text
        );
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for alert updates
DROP TRIGGER IF EXISTS trigger_alert_updated ON icc_core.alerts;
CREATE TRIGGER trigger_alert_updated
    AFTER UPDATE ON icc_core.alerts
    FOR EACH ROW
    EXECUTE FUNCTION notify_alert_updated();

-- ============================================================================
-- 3. NOTIFY FUNCTION FOR RISK NARRATIVES
-- ============================================================================

-- Function to notify when risk narrative is generated
CREATE OR REPLACE FUNCTION notify_narrative_created()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM pg_notify(
        'narrative_created',
        json_build_object(
            'narrative_id', NEW.narrative_id,
            'alert_id', NEW.alert_id,
            'generated_by', NEW.generated_by,
            'created_at', NEW.created_at
        )::text
    );
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for new risk narratives
DROP TRIGGER IF EXISTS trigger_narrative_created ON icc_analytics.risk_narratives;
CREATE TRIGGER trigger_narrative_created
    AFTER INSERT ON icc_analytics.risk_narratives
    FOR EACH ROW
    EXECUTE FUNCTION notify_narrative_created();

-- ============================================================================
-- 4. NOTIFY FUNCTION FOR HIGH-RISK TRANSACTIONS
-- ============================================================================

-- Function to notify when high-risk transaction detected
CREATE OR REPLACE FUNCTION notify_high_risk_transaction()
RETURNS TRIGGER AS $$
BEGIN
    -- Only notify for critical/high risk scores
    IF NEW.fraud_score > 70 THEN
        PERFORM pg_notify(
            'high_risk_transaction',
            json_build_object(
                'transaction_id', NEW.transaction_id,
                'fraud_score', NEW.fraud_score,
                'anomaly_score', NEW.anomaly_score,
                'detected_at', NEW.updated_at
            )::text
        );
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for high-risk transactions
DROP TRIGGER IF EXISTS trigger_high_risk_transaction ON icc_analytics.invoice_features;
CREATE TRIGGER trigger_high_risk_transaction
    AFTER INSERT OR UPDATE OF fraud_score ON icc_analytics.invoice_features
    FOR EACH ROW
    EXECUTE FUNCTION notify_high_risk_transaction();

-- ============================================================================
-- 5. VERIFY TRIGGERS
-- ============================================================================

-- List all triggers on alerts table
SELECT 
    trigger_name,
    event_manipulation,
    event_object_table,
    action_statement
FROM information_schema.triggers
WHERE event_object_schema = 'icc_core'
  AND event_object_table = 'alerts'
ORDER BY trigger_name;

-- List active NOTIFY channels
SELECT 
    'alert_created' as channel,
    'Fires when new alert is inserted' as description
UNION ALL
SELECT 
    'alert_updated',
    'Fires when alert status/risk_score changes'
UNION ALL
SELECT 
    'narrative_created',
    'Fires when risk narrative is generated'
UNION ALL
SELECT 
    'high_risk_transaction',
    'Fires when high-risk transaction detected (fraud_score > 70)';

-- ============================================================================
-- 6. TEST TRIGGERS (Optional)
-- ============================================================================

-- Test by inserting a sample alert (uncomment to test)
-- INSERT INTO icc_core.alerts (
--     agent_type, alert_type, title, severity, risk_score,
--     entity_id, entity_type, description, status, rule_violations
-- ) VALUES (
--     'test_agent', 'test_alert', 'Test Notification',
--     'high', 85, uuid_generate_v4(), 'test', 'Testing NOTIFY trigger',
--     'open', '{}'::jsonb
-- );

-- ============================================================================
-- SETUP COMPLETE
-- ============================================================================

\echo 'PostgreSQL NOTIFY triggers created successfully!'
\echo ''
\echo 'Available notification channels:'
\echo '  - alert_created'
\echo '  - alert_updated'
\echo '  - narrative_created'
\echo '  - high_risk_transaction'
\echo ''
\echo 'To listen from psql: LISTEN alert_created;'

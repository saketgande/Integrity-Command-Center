-- Audit table for compliance tracking

CREATE TABLE icc_audit.audit_log (
    audit_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES icc_core.employees(employee_id),
    action VARCHAR(50) NOT NULL, -- login, view_case, update_alert, close_case, etc.
    entity_type VARCHAR(50), -- transaction, alert, case, document
    entity_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address VARCHAR(50),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for audit log
CREATE INDEX idx_audit_user ON icc_audit.audit_log(user_id);
CREATE INDEX idx_audit_action ON icc_audit.audit_log(action);
CREATE INDEX idx_audit_entity ON icc_audit.audit_log(entity_type, entity_id);
CREATE INDEX idx_audit_created ON icc_audit.audit_log(created_at DESC);

-- Function to create audit trail
CREATE OR REPLACE FUNCTION icc_audit.create_audit_entry(
    p_user_id UUID,
    p_action VARCHAR,
    p_entity_type VARCHAR,
    p_entity_id UUID,
    p_old_values JSONB DEFAULT NULL,
    p_new_values JSONB DEFAULT NULL,
    p_ip_address VARCHAR DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    v_audit_id UUID;
BEGIN
    INSERT INTO icc_audit.audit_log (
        user_id, action, entity_type, entity_id, 
        old_values, new_values, ip_address, user_agent
    )
    VALUES (
        p_user_id, p_action, p_entity_type, p_entity_id,
        p_old_values, p_new_values, p_ip_address, p_user_agent
    )
    RETURNING audit_id INTO v_audit_id;
    
    RETURN v_audit_id;
END;
$$ LANGUAGE plpgsql;

COMMENT ON TABLE icc_audit.audit_log IS 'Audit trail for all user actions';
COMMENT ON FUNCTION icc_audit.create_audit_entry IS 'Helper function to create audit entries';

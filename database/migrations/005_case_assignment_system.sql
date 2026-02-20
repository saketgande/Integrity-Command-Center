-- Migration: Case Assignment System
-- Creates tables and rules for automatic case assignment based on fraud types

-- 1. Analyst Specializations Table
CREATE TABLE IF NOT EXISTS icc_core.analyst_specializations (
    specialization_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID NOT NULL REFERENCES icc_core.employees(employee_id) ON DELETE CASCADE,
    specialization_type VARCHAR(100) NOT NULL,
    expertise_level VARCHAR(20) DEFAULT 'intermediate',
    max_concurrent_cases INTEGER DEFAULT 10,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_employee FOREIGN KEY (employee_id) REFERENCES icc_core.employees(employee_id),
    CONSTRAINT chk_expertise CHECK (expertise_level IN ('junior', 'intermediate', 'senior', 'expert'))
);

CREATE INDEX idx_analyst_specializations_employee ON icc_core.analyst_specializations(employee_id);
CREATE INDEX idx_analyst_specializations_type ON icc_core.analyst_specializations(specialization_type);
CREATE INDEX idx_analyst_specializations_active ON icc_core.analyst_specializations(is_active);

-- 2. Assignment Rules Table
CREATE TABLE IF NOT EXISTS icc_core.assignment_rules (
    rule_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    rule_name VARCHAR(100) NOT NULL,
    fraud_type VARCHAR(100) NOT NULL,
    alert_type VARCHAR(100),
    min_risk_score INTEGER DEFAULT 0,
    max_risk_score INTEGER DEFAULT 100,
    required_specialization VARCHAR(100) NOT NULL,
    priority_adjustment INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_risk_score CHECK (min_risk_score >= 0 AND max_risk_score <= 100 AND min_risk_score <= max_risk_score)
);

CREATE INDEX idx_assignment_rules_fraud_type ON icc_core.assignment_rules(fraud_type);
CREATE INDEX idx_assignment_rules_active ON icc_core.assignment_rules(is_active);

-- 3. Case Assignment History Table
CREATE TABLE IF NOT EXISTS icc_core.case_assignment_history (
    history_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    case_id UUID NOT NULL REFERENCES icc_core.cases(case_id) ON DELETE CASCADE,
    assigned_to UUID REFERENCES icc_core.employees(employee_id),
    assigned_by UUID REFERENCES icc_core.employees(employee_id),
    assignment_reason TEXT,
    rule_id UUID REFERENCES icc_core.assignment_rules(rule_id),
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    reassignment BOOLEAN DEFAULT false
);

CREATE INDEX idx_case_assignment_history_case ON icc_core.case_assignment_history(case_id);
CREATE INDEX idx_case_assignment_history_assigned_to ON icc_core.case_assignment_history(assigned_to);
CREATE INDEX idx_case_assignment_history_date ON icc_core.case_assignment_history(assigned_at DESC);

-- 4. Insert Default Assignment Rules
INSERT INTO icc_core.assignment_rules (rule_name, fraud_type, alert_type, min_risk_score, max_risk_score, required_specialization, priority_adjustment, is_active)
VALUES 
    -- Policy Violations
    ('Policy Fraud - High Risk', 'policy_violation', 'policy_fraud', 70, 100, 'compliance_specialist', 1, true),
    ('Policy Fraud - Medium Risk', 'policy_violation', 'policy_fraud', 40, 69, 'compliance_specialist', 0, true),
    
    -- Vendor Risk
    ('High Vendor Risk', 'vendor_risk', 'high_vendor_risk', 60, 100, 'vendor_relations', 1, true),
    ('Vendor Concentration', 'vendor_risk', 'vendor_concentration', 50, 100, 'vendor_relations', 0, true),
    
    -- Buyer/Employee Risk
    ('Buyer Concentration Risk', 'buyer_risk', 'buyer_concentration', 60, 100, 'forensic_analyst', 1, true),
    ('Employee Pattern Fraud', 'employee_pattern', NULL, 50, 100, 'forensic_analyst', 0, true),
    
    -- ML Anomalies
    ('ML Anomaly - Critical', 'ml_anomaly', 'isolation_forest_anomaly', 85, 100, 'data_analyst', 2, true),
    ('ML Anomaly - High', 'ml_anomaly', 'isolation_forest_anomaly', 75, 84, 'data_analyst', 1, true),
    
    -- High Value Transactions
    ('High Value Transaction', 'high_value', NULL, 70, 100, 'senior_investigator', 2, true),
    
    -- Pattern-Based Frauds
    ('Complex Pattern Fraud', 'pattern_based', NULL, 60, 100, 'forensic_analyst', 1, true),
    
    -- Default fallback
    ('General Investigation', 'general', NULL, 0, 100, 'fraud_analyst', 0, true)
ON CONFLICT DO NOTHING;

-- 5. Add specialization data for existing fraud analysts
-- First, let's add specializations to current fraud analysts if they exist
INSERT INTO icc_core.analyst_specializations (employee_id, specialization_type, expertise_level, max_concurrent_cases)
SELECT 
    e.employee_id,
    CASE 
        WHEN e.position ILIKE '%compliance%' THEN 'compliance_specialist'
        WHEN e.position ILIKE '%vendor%' OR e.position ILIKE '%procurement%' THEN 'vendor_relations'
        WHEN e.position ILIKE '%forensic%' THEN 'forensic_analyst'
        WHEN e.position ILIKE '%data%' OR e.position ILIKE '%analyst%' THEN 'data_analyst'
        WHEN e.position ILIKE '%senior%' OR e.position ILIKE '%lead%' THEN 'senior_investigator'
        ELSE 'fraud_analyst'
    END as specialization_type,
    CASE 
        WHEN e.position ILIKE '%senior%' OR e.position ILIKE '%lead%' THEN 'senior'
        WHEN e.position ILIKE '%junior%' THEN 'junior'
        ELSE 'intermediate'
    END as expertise_level,
    CASE 
        WHEN e.position ILIKE '%senior%' OR e.position ILIKE '%lead%' THEN 15
        WHEN e.position ILIKE '%junior%' THEN 5
        ELSE 10
    END as max_concurrent_cases
FROM icc_core.employees e
WHERE e.department = 'Fraud Investigation'
  AND e.status = 'active'
ON CONFLICT DO NOTHING;

-- 6. Create view for analyst workload
CREATE OR REPLACE VIEW icc_core.analyst_workload AS
SELECT 
    e.employee_id,
    e.first_name || ' ' || e.last_name as analyst_name,
    e.position,
    e.department,
    s.specialization_type,
    s.expertise_level,
    s.max_concurrent_cases,
    COUNT(c.case_id) as current_cases,
    COUNT(CASE WHEN c.status IN ('open', 'investigating', 'in_progress') THEN 1 END) as active_cases,
    s.max_concurrent_cases - COUNT(CASE WHEN c.status IN ('open', 'investigating', 'in_progress') THEN 1 END) as available_capacity,
    s.is_active as is_available
FROM icc_core.employees e
LEFT JOIN icc_core.analyst_specializations s ON e.employee_id = s.employee_id
LEFT JOIN icc_core.cases c ON e.employee_id = c.assigned_to 
WHERE e.department = 'Fraud Investigation' 
  AND e.status = 'active'
GROUP BY e.employee_id, e.first_name, e.last_name, e.position, e.department, 
         s.specialization_type, s.expertise_level, s.max_concurrent_cases, s.is_active;

-- 7. Create function to find best analyst for assignment
CREATE OR REPLACE FUNCTION icc_core.find_best_analyst(
    p_fraud_type VARCHAR,
    p_alert_type VARCHAR DEFAULT NULL,
    p_risk_score INTEGER DEFAULT 50
)
RETURNS TABLE (
    employee_id UUID,
    analyst_name TEXT,
    specialization_type VARCHAR,
    expertise_level VARCHAR,
    available_capacity BIGINT,
    match_score INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        aw.employee_id,
        aw.analyst_name,
        aw.specialization_type,
        aw.expertise_level,
        aw.available_capacity,
        -- Calculate match score based on specialization match and capacity
        (CASE 
            WHEN ar.required_specialization = aw.specialization_type THEN 100
            WHEN aw.specialization_type = 'senior_investigator' THEN 80
            WHEN aw.specialization_type = 'fraud_analyst' THEN 60
            ELSE 40
        END + 
        -- Bonus for capacity
        (CASE 
            WHEN aw.available_capacity > 5 THEN 20
            WHEN aw.available_capacity > 2 THEN 10
            WHEN aw.available_capacity > 0 THEN 5
            ELSE 0
        END) +
        -- Bonus for expertise
        (CASE 
            WHEN aw.expertise_level = 'expert' THEN 15
            WHEN aw.expertise_level = 'senior' THEN 10
            WHEN aw.expertise_level = 'intermediate' THEN 5
            ELSE 0
        END)) as match_score
    FROM icc_core.analyst_workload aw
    LEFT JOIN icc_core.assignment_rules ar 
        ON ar.fraud_type = p_fraud_type 
        AND (ar.alert_type = p_alert_type OR ar.alert_type IS NULL)
        AND p_risk_score BETWEEN ar.min_risk_score AND ar.max_risk_score
        AND ar.is_active = true
    WHERE aw.is_available = true
      AND aw.available_capacity > 0
    ORDER BY match_score DESC, aw.available_capacity DESC
    LIMIT 1;
END;
$$ LANGUAGE plpgsql;

-- 8. Grant permissions
GRANT SELECT, INSERT, UPDATE ON icc_core.analyst_specializations TO icc_user;
GRANT SELECT, INSERT, UPDATE ON icc_core.assignment_rules TO icc_user;
GRANT SELECT, INSERT ON icc_core.case_assignment_history TO icc_user;
GRANT SELECT ON icc_core.analyst_workload TO icc_user;
GRANT EXECUTE ON FUNCTION icc_core.find_best_analyst TO icc_user;

-- Migration complete

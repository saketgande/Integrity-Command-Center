-- Materialized views for pre-computed analytics

-- Transaction summary by day and type
CREATE MATERIALIZED VIEW icc_analytics.transaction_summary AS
SELECT 
    DATE_TRUNC('day', created_at) as transaction_date,
    transaction_type,
    COUNT(*) as total_count,
    SUM(amount) as total_amount,
    AVG(amount) as avg_amount,
    MIN(amount) as min_amount,
    MAX(amount) as max_amount,
    STDDEV(amount) as std_dev_amount
FROM icc_core.transactions
GROUP BY DATE_TRUNC('day', created_at), transaction_type;

CREATE UNIQUE INDEX idx_transaction_summary_pk ON icc_analytics.transaction_summary(transaction_date, transaction_type);
CREATE INDEX idx_transaction_summary_date ON icc_analytics.transaction_summary(transaction_date DESC);

-- Vendor risk summary
CREATE MATERIALIZED VIEW icc_analytics.vendor_risk_summary AS
SELECT 
    v.vendor_id,
    v.vendor_name,
    v.status,
    COUNT(t.transaction_id) as transaction_count,
    SUM(t.amount) as total_spend,
    AVG(t.amount) as avg_amount,
    COUNT(a.alert_id) as alert_count,
    COALESCE(AVG(a.risk_score), 0) as avg_risk_score,
    MAX(t.created_at) as last_transaction_date
FROM icc_core.vendors v
LEFT JOIN icc_core.transactions t ON v.vendor_id = t.vendor_id
LEFT JOIN icc_core.alerts a ON a.entity_id = v.vendor_id AND a.entity_type = 'vendor'
GROUP BY v.vendor_id, v.vendor_name, v.status;

CREATE UNIQUE INDEX idx_vendor_risk_summary_pk ON icc_analytics.vendor_risk_summary(vendor_id);
CREATE INDEX idx_vendor_risk_score ON icc_analytics.vendor_risk_summary(avg_risk_score DESC);

-- Approval time analysis
CREATE MATERIALIZED VIEW icc_analytics.approval_time_analysis AS
SELECT 
    DATE_TRUNC('day', created_at) as approval_date,
    e.department,
    transaction_type,
    COUNT(*) as approval_count,
    AVG(EXTRACT(EPOCH FROM (approved_at - created_at))/60) as avg_approval_minutes,
    MIN(EXTRACT(EPOCH FROM (approved_at - created_at))/60) as min_approval_minutes,
    MAX(EXTRACT(EPOCH FROM (approved_at - created_at))/60) as max_approval_minutes
FROM icc_core.transactions t
JOIN icc_core.employees e ON t.approved_by = e.employee_id
WHERE approved_at IS NOT NULL
GROUP BY DATE_TRUNC('day', created_at), e.department, transaction_type;

CREATE INDEX idx_approval_time_date ON icc_analytics.approval_time_analysis(approval_date DESC);
CREATE INDEX idx_approval_time_dept ON icc_analytics.approval_time_analysis(department);

-- Alert summary by type and severity
CREATE MATERIALIZED VIEW icc_analytics.alert_summary AS
SELECT 
    DATE_TRUNC('day', created_at) as alert_date,
    agent_type,
    alert_type,
    severity,
    COUNT(*) as alert_count,
    AVG(risk_score) as avg_risk_score
FROM icc_core.alerts
GROUP BY DATE_TRUNC('day', created_at), agent_type, alert_type, severity;

CREATE INDEX idx_alert_summary_date ON icc_analytics.alert_summary(alert_date DESC);
CREATE INDEX idx_alert_summary_type ON icc_analytics.alert_summary(alert_type);

COMMENT ON MATERIALIZED VIEW icc_analytics.transaction_summary IS 'Daily transaction statistics (refreshed every 30-60 seconds)';
COMMENT ON MATERIALIZED VIEW icc_analytics.vendor_risk_summary IS 'Vendor risk metrics';
COMMENT ON MATERIALIZED VIEW icc_analytics.approval_time_analysis IS 'Approval time statistics by department';
COMMENT ON MATERIALIZED VIEW icc_analytics.alert_summary IS 'Alert statistics by type and severity';

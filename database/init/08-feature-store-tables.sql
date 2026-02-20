-- Feature store tables for ML (pre-computed features for fast inference)

-- Vendor features table
CREATE TABLE icc_analytics.vendor_features (
    vendor_id UUID PRIMARY KEY REFERENCES icc_core.vendors(vendor_id) ON DELETE CASCADE,
    transaction_count_30d INTEGER DEFAULT 0,
    transaction_count_90d INTEGER DEFAULT 0,
    avg_amount DECIMAL(15,2),
    std_dev_amount DECIMAL(15,2),
    min_amount DECIMAL(15,2),
    max_amount DECIMAL(15,2),
    total_spend_30d DECIMAL(15,2),
    total_spend_90d DECIMAL(15,2),
    days_since_last_transaction INTEGER,
    days_since_first_transaction INTEGER,
    duplicate_invoice_count INTEGER DEFAULT 0,
    policy_violation_count INTEGER DEFAULT 0,
    risk_score INTEGER DEFAULT 0 CHECK (risk_score >= 0 AND risk_score <= 100),
    risk_category VARCHAR(20), -- low, medium, high, critical
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Invoice/Transaction features table
CREATE TABLE icc_analytics.invoice_features (
    transaction_id UUID PRIMARY KEY,
    price_delta_percent DECIMAL(10,2), -- % difference from vendor's avg
    z_score DECIMAL(10,4), -- Statistical anomaly score
    is_duplicate BOOLEAN DEFAULT false,
    similarity_max DECIMAL(5,4), -- Highest document similarity score
    frequency_30d INTEGER, -- Vendor's transaction count in last 30 days
    frequency_anomaly BOOLEAN DEFAULT false,
    approval_time_minutes INTEGER, -- Time to approve in minutes
    approval_speed_anomaly BOOLEAN DEFAULT false,
    three_way_match_status VARCHAR(20), -- matched, mismatched, pending
    sod_violation BOOLEAN DEFAULT false,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Behavioral features (buyer-vendor relationships)
CREATE TABLE icc_analytics.behavioral_features (
    buyer_id UUID REFERENCES icc_core.employees(employee_id) ON DELETE CASCADE,
    vendor_id UUID REFERENCES icc_core.vendors(vendor_id) ON DELETE CASCADE,
    transaction_count INTEGER DEFAULT 0,
    total_amount DECIMAL(15,2) DEFAULT 0,
    concentration DECIMAL(5,4), -- % of buyer's total spend with this vendor
    avg_approval_time_minutes INTEGER,
    approval_speed_variance DECIMAL(10,2),
    weekend_transaction_count INTEGER DEFAULT 0,
    after_hours_transaction_count INTEGER DEFAULT 0,
    risk_flag BOOLEAN DEFAULT false,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (buyer_id, vendor_id)
);

-- Indexes for feature tables
CREATE INDEX idx_vendor_features_risk ON icc_analytics.vendor_features(risk_score DESC);
CREATE INDEX idx_vendor_features_updated ON icc_analytics.vendor_features(updated_at);
CREATE INDEX idx_invoice_features_zscore ON icc_analytics.invoice_features(z_score) WHERE z_score > 3;
CREATE INDEX idx_invoice_features_duplicate ON icc_analytics.invoice_features(is_duplicate) WHERE is_duplicate = true;
CREATE INDEX idx_behavioral_concentration ON icc_analytics.behavioral_features(concentration DESC);
CREATE INDEX idx_behavioral_risk ON icc_analytics.behavioral_features(risk_flag) WHERE risk_flag = true;

COMMENT ON TABLE icc_analytics.vendor_features IS 'Pre-computed vendor features for ML models';
COMMENT ON TABLE icc_analytics.invoice_features IS 'Pre-computed transaction features for fraud detection';
COMMENT ON TABLE icc_analytics.behavioral_features IS 'Buyer-vendor relationship features';

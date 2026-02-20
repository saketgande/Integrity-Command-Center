-- Stored procedures for feature store updates (called by pg_cron)

-- Update vendor features
CREATE OR REPLACE FUNCTION icc_analytics.update_vendor_features()
RETURNS VOID AS $$
BEGIN
    -- Update or insert vendor features
    INSERT INTO icc_analytics.vendor_features (
        vendor_id,
        transaction_count_30d,
        transaction_count_90d,
        avg_amount,
        std_dev_amount,
        min_amount,
        max_amount,
        total_spend_30d,
        total_spend_90d,
        days_since_last_transaction,
        days_since_first_transaction,
        duplicate_invoice_count,
        policy_violation_count,
        updated_at
    )
    SELECT 
        v.vendor_id,
        COUNT(t30.transaction_id) as transaction_count_30d,
        COUNT(t90.transaction_id) as transaction_count_90d,
        AVG(tall.amount) as avg_amount,
        STDDEV(tall.amount) as std_dev_amount,
        MIN(tall.amount) as min_amount,
        MAX(tall.amount) as max_amount,
        COALESCE(SUM(t30.amount), 0) as total_spend_30d,
        COALESCE(SUM(t90.amount), 0) as total_spend_90d,
        EXTRACT(DAY FROM (CURRENT_TIMESTAMP - MAX(tall.created_at)))::INTEGER as days_since_last_transaction,
        EXTRACT(DAY FROM (CURRENT_TIMESTAMP - MIN(tall.created_at)))::INTEGER as days_since_first_transaction,
        0 as duplicate_invoice_count, -- Will be updated separately
        0 as policy_violation_count, -- Will be updated separately
        CURRENT_TIMESTAMP as updated_at
    FROM icc_core.vendors v
    LEFT JOIN icc_core.transactions tall ON v.vendor_id = tall.vendor_id
    LEFT JOIN icc_core.transactions t30 ON v.vendor_id = t30.vendor_id 
        AND t30.created_at >= CURRENT_TIMESTAMP - INTERVAL '30 days'
    LEFT JOIN icc_core.transactions t90 ON v.vendor_id = t90.vendor_id 
        AND t90.created_at >= CURRENT_TIMESTAMP - INTERVAL '90 days'
    GROUP BY v.vendor_id
    ON CONFLICT (vendor_id) DO UPDATE SET
        transaction_count_30d = EXCLUDED.transaction_count_30d,
        transaction_count_90d = EXCLUDED.transaction_count_90d,
        avg_amount = EXCLUDED.avg_amount,
        std_dev_amount = EXCLUDED.std_dev_amount,
        min_amount = EXCLUDED.min_amount,
        max_amount = EXCLUDED.max_amount,
        total_spend_30d = EXCLUDED.total_spend_30d,
        total_spend_90d = EXCLUDED.total_spend_90d,
        days_since_last_transaction = EXCLUDED.days_since_last_transaction,
        days_since_first_transaction = EXCLUDED.days_since_first_transaction,
        updated_at = EXCLUDED.updated_at;
        
    -- Update risk scores based on alert counts
    UPDATE icc_analytics.vendor_features vf
    SET 
        policy_violation_count = (
            SELECT COUNT(*) FROM icc_core.alerts 
            WHERE entity_id = vf.vendor_id AND entity_type = 'vendor'
        ),
        risk_score = LEAST(100, (
            SELECT COALESCE(AVG(risk_score)::INTEGER, 0) 
            FROM icc_core.alerts 
            WHERE entity_id = vf.vendor_id AND entity_type = 'vendor'
        )),
        risk_category = CASE
            WHEN (SELECT COALESCE(AVG(risk_score), 0) FROM icc_core.alerts WHERE entity_id = vf.vendor_id) >= 80 THEN 'critical'
            WHEN (SELECT COALESCE(AVG(risk_score), 0) FROM icc_core.alerts WHERE entity_id = vf.vendor_id) >= 60 THEN 'high'
            WHEN (SELECT COALESCE(AVG(risk_score), 0) FROM icc_core.alerts WHERE entity_id = vf.vendor_id) >= 30 THEN 'medium'
            ELSE 'low'
        END;
END;
$$ LANGUAGE plpgsql;

-- Update behavioral features (buyer-vendor relationships)
CREATE OR REPLACE FUNCTION icc_analytics.update_behavioral_features()
RETURNS VOID AS $$
BEGIN
    INSERT INTO icc_analytics.behavioral_features (
        buyer_id,
        vendor_id,
        transaction_count,
        total_amount,
        concentration,
        avg_approval_time_minutes,
        approval_speed_variance,
        weekend_transaction_count,
        after_hours_transaction_count,
        risk_flag,
        updated_at
    )
    SELECT 
        t.created_by as buyer_id,
        t.vendor_id,
        COUNT(*) as transaction_count,
        SUM(t.amount) as total_amount,
        -- Concentration: % of buyer's total spend with this vendor
        (SUM(t.amount) / NULLIF(buyer_totals.total_spend, 0))::DECIMAL(5,4) as concentration,
        AVG(EXTRACT(EPOCH FROM (t.approved_at - t.created_at))/60)::INTEGER as avg_approval_time_minutes,
        STDDEV(EXTRACT(EPOCH FROM (t.approved_at - t.created_at))/60) as approval_speed_variance,
        COUNT(*) FILTER (WHERE EXTRACT(DOW FROM t.created_at) IN (0, 6)) as weekend_transaction_count,
        COUNT(*) FILTER (WHERE EXTRACT(HOUR FROM t.created_at) NOT BETWEEN 8 AND 18) as after_hours_transaction_count,
        CASE 
            WHEN (SUM(t.amount) / NULLIF(buyer_totals.total_spend, 0)) > 0.8 THEN true
            ELSE false
        END as risk_flag,
        CURRENT_TIMESTAMP as updated_at
    FROM icc_core.transactions t
    CROSS JOIN LATERAL (
        SELECT SUM(amount) as total_spend 
        FROM icc_core.transactions 
        WHERE created_by = t.created_by
    ) buyer_totals
    WHERE t.created_by IS NOT NULL 
      AND t.vendor_id IS NOT NULL  -- Only P2P transactions with vendors
    GROUP BY t.created_by, t.vendor_id, buyer_totals.total_spend
    ON CONFLICT (buyer_id, vendor_id) DO UPDATE SET
        transaction_count = EXCLUDED.transaction_count,
        total_amount = EXCLUDED.total_amount,
        concentration = EXCLUDED.concentration,
        avg_approval_time_minutes = EXCLUDED.avg_approval_time_minutes,
        approval_speed_variance = EXCLUDED.approval_speed_variance,
        weekend_transaction_count = EXCLUDED.weekend_transaction_count,
        after_hours_transaction_count = EXCLUDED.after_hours_transaction_count,
        risk_flag = EXCLUDED.risk_flag,
        updated_at = EXCLUDED.updated_at;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION icc_analytics.update_vendor_features IS 'Updates vendor feature store (called by pg_cron every 5 minutes)';
COMMENT ON FUNCTION icc_analytics.update_behavioral_features IS 'Updates buyer-vendor behavioral features';

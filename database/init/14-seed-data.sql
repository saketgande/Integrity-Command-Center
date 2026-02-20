-- Sample data insert for testing (minimal seed data)

-- Insert sample admin user
INSERT INTO icc_core.employees (employee_id, employee_code, first_name, last_name, email, department, position, status)
VALUES 
    ('00000000-0000-0000-0000-000000000001', 'EMP001', 'Admin', 'User', 'admin@icc.com', 'IT', 'System Administrator', 'active');

-- Insert sample user roles
INSERT INTO icc_core.user_roles (employee_id, role, department)
VALUES 
    ('00000000-0000-0000-0000-000000000001', 'admin', 'IT');

-- Insert sample policies
INSERT INTO icc_core.policies (policy_id, policy_name, rule_type, rule_config, department, is_active)
VALUES 
    (uuid_generate_v4(), 'P2P Amount Threshold', 'threshold', '{"max_amount": 10000, "currency": "USD"}'::jsonb, 'all', true),
    (uuid_generate_v4(), 'T&E Meal Limit', 'threshold', '{"max_amount": 75, "category": "meal", "currency": "USD"}'::jsonb, 'all', true),
    (uuid_generate_v4(), 'Required Approval', 'approval', '{"min_amount": 5000, "approver_level": "manager"}'::jsonb, 'all', true);

-- Insert sample vendor
INSERT INTO icc_core.vendors (vendor_id, vendor_code, vendor_name, address, city, country, status)
VALUES 
    ('00000000-0000-0000-0000-000000000002', 'VEN001', 'Sample Vendor Inc', '123 Main St', 'New York', 'USA', 'active');

-- Initialize feature store with sample vendor
INSERT INTO icc_analytics.vendor_features (vendor_id, transaction_count_30d, avg_amount, risk_score, risk_category)
VALUES 
    ('00000000-0000-0000-0000-000000000002', 0, 0, 0, 'low');

-- Grant necessary permissions
GRANT ALL ON ALL TABLES IN SCHEMA icc_core TO icc_user;
GRANT ALL ON ALL TABLES IN SCHEMA icc_events TO icc_user;
GRANT ALL ON ALL TABLES IN SCHEMA icc_analytics TO icc_user;
GRANT ALL ON ALL TABLES IN SCHEMA icc_audit TO icc_user;

GRANT ALL ON ALL SEQUENCES IN SCHEMA icc_core TO icc_user;
GRANT ALL ON ALL SEQUENCES IN SCHEMA icc_events TO icc_user;
GRANT ALL ON ALL SEQUENCES IN SCHEMA icc_analytics TO icc_user;
GRANT ALL ON ALL SEQUENCES IN SCHEMA icc_audit TO icc_user;

GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA icc_core TO icc_user;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA icc_analytics TO icc_user;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA icc_audit TO icc_user;

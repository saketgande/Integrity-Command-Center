-- Create database schemas

-- Core schema: transactional data (vendors, transactions, documents)
CREATE SCHEMA IF NOT EXISTS icc_core;

-- Events schema: event sourcing and audit trail
CREATE SCHEMA IF NOT EXISTS icc_events;

-- Analytics schema: materialized views and feature store
CREATE SCHEMA IF NOT EXISTS icc_analytics;

-- Audit schema: audit logs and compliance tracking
CREATE SCHEMA IF NOT EXISTS icc_audit;

-- Grant permissions
GRANT USAGE ON SCHEMA icc_core TO icc_user;
GRANT USAGE ON SCHEMA icc_events TO icc_user;
GRANT USAGE ON SCHEMA icc_analytics TO icc_user;
GRANT USAGE ON SCHEMA icc_audit TO icc_user;

GRANT ALL ON ALL TABLES IN SCHEMA icc_core TO icc_user;
GRANT ALL ON ALL TABLES IN SCHEMA icc_events TO icc_user;
GRANT ALL ON ALL TABLES IN SCHEMA icc_analytics TO icc_user;
GRANT ALL ON ALL TABLES IN SCHEMA icc_audit TO icc_user;

-- Set search path
ALTER DATABASE integrity_command_center SET search_path TO icc_core, icc_events, icc_analytics, icc_audit, public;

-- Transactions table (partitioned by month for performance)

CREATE TABLE icc_core.transactions (
    transaction_id UUID DEFAULT uuid_generate_v4(),
    transaction_type VARCHAR(10) NOT NULL, -- P2P, T&E
    invoice_number VARCHAR(100),
    po_id UUID REFERENCES icc_core.purchase_orders(po_id),
    vendor_id UUID REFERENCES icc_core.vendors(vendor_id),
    employee_id UUID REFERENCES icc_core.employees(employee_id),
    amount DECIMAL(15,2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'USD',
    description TEXT,
    category VARCHAR(100), -- For T&E: meal, hotel, travel, etc.
    status VARCHAR(20) DEFAULT 'pending', -- pending, approved, paid, rejected
    created_by UUID REFERENCES icc_core.employees(employee_id),
    approved_by UUID REFERENCES icc_core.employees(employee_id),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    approved_at TIMESTAMP,
    paid_at TIMESTAMP,
    metadata JSONB, -- Additional flexible data
    PRIMARY KEY (transaction_id, created_at)
) PARTITION BY RANGE (created_at);

-- Create partitions for current and next 12 months
CREATE TABLE icc_core.transactions_2024_01 PARTITION OF icc_core.transactions
    FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');

CREATE TABLE icc_core.transactions_2024_02 PARTITION OF icc_core.transactions
    FOR VALUES FROM ('2024-02-01') TO ('2024-03-01');

CREATE TABLE icc_core.transactions_2024_03 PARTITION OF icc_core.transactions
    FOR VALUES FROM ('2024-03-01') TO ('2024-04-01');

CREATE TABLE icc_core.transactions_2024_04 PARTITION OF icc_core.transactions
    FOR VALUES FROM ('2024-04-01') TO ('2024-05-01');

CREATE TABLE icc_core.transactions_2024_05 PARTITION OF icc_core.transactions
    FOR VALUES FROM ('2024-05-01') TO ('2024-06-01');

CREATE TABLE icc_core.transactions_2024_06 PARTITION OF icc_core.transactions
    FOR VALUES FROM ('2024-06-01') TO ('2024-07-01');

CREATE TABLE icc_core.transactions_2024_07 PARTITION OF icc_core.transactions
    FOR VALUES FROM ('2024-07-01') TO ('2024-08-01');

CREATE TABLE icc_core.transactions_2024_08 PARTITION OF icc_core.transactions
    FOR VALUES FROM ('2024-08-01') TO ('2024-09-01');

CREATE TABLE icc_core.transactions_2024_09 PARTITION OF icc_core.transactions
    FOR VALUES FROM ('2024-09-01') TO ('2024-10-01');

CREATE TABLE icc_core.transactions_2024_10 PARTITION OF icc_core.transactions
    FOR VALUES FROM ('2024-10-01') TO ('2024-11-01');

CREATE TABLE icc_core.transactions_2024_11 PARTITION OF icc_core.transactions
    FOR VALUES FROM ('2024-11-01') TO ('2024-12-01');

CREATE TABLE icc_core.transactions_2024_12 PARTITION OF icc_core.transactions
    FOR VALUES FROM ('2024-12-01') TO ('2025-01-01');

CREATE TABLE icc_core.transactions_2025_01 PARTITION OF icc_core.transactions
    FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');

CREATE TABLE icc_core.transactions_2025_02 PARTITION OF icc_core.transactions
    FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');

-- Indexes on transactions (will be created on each partition)
CREATE INDEX idx_transactions_invoice ON icc_core.transactions(invoice_number) WHERE invoice_number IS NOT NULL;
CREATE INDEX idx_transactions_vendor ON icc_core.transactions(vendor_id);
CREATE INDEX idx_transactions_employee ON icc_core.transactions(employee_id);
CREATE INDEX idx_transactions_type ON icc_core.transactions(transaction_type);
CREATE INDEX idx_transactions_status ON icc_core.transactions(status);
CREATE INDEX idx_transactions_created ON icc_core.transactions USING BRIN(created_at);
CREATE INDEX idx_transactions_po ON icc_core.transactions(po_id) WHERE po_id IS NOT NULL;

COMMENT ON TABLE icc_core.transactions IS 'All P2P and T&E transactions (partitioned by month)';

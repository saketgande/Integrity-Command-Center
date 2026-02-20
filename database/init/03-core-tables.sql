-- Core master data tables

-- Vendors table
CREATE TABLE icc_core.vendors (
    vendor_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    vendor_code VARCHAR(50) UNIQUE NOT NULL,
    vendor_name VARCHAR(255) NOT NULL,
    address TEXT,
    city VARCHAR(100),
    country VARCHAR(100),
    bank_account VARCHAR(100),
    tax_id VARCHAR(50),
    status VARCHAR(20) DEFAULT 'active', -- active, suspended, blacklisted
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Employees table
CREATE TABLE icc_core.employees (
    employee_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_code VARCHAR(50) UNIQUE NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    department VARCHAR(100),
    position VARCHAR(100),
    manager_id UUID REFERENCES icc_core.employees(employee_id),
    status VARCHAR(20) DEFAULT 'active',
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User roles for Segregation of Duties (SoD) checks
CREATE TABLE icc_core.user_roles (
    user_role_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID REFERENCES icc_core.employees(employee_id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL, -- buyer, approver, receiver, finance
    department VARCHAR(100),
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(employee_id, role)
);

-- Policies table
CREATE TABLE icc_core.policies (
    policy_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    policy_name VARCHAR(255) NOT NULL,
    rule_type VARCHAR(50) NOT NULL, -- threshold, approval, category, vendor
    rule_config JSONB NOT NULL, -- flexible rule configuration
    department VARCHAR(100),
    is_active BOOLEAN DEFAULT true,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Purchase Orders table
CREATE TABLE icc_core.purchase_orders (
    po_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    po_number VARCHAR(100) UNIQUE NOT NULL,
    vendor_id UUID REFERENCES icc_core.vendors(vendor_id),
    buyer_id UUID REFERENCES icc_core.employees(employee_id),
    total_amount DECIMAL(15,2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'USD',
    status VARCHAR(20) DEFAULT 'pending', -- pending, approved, received, closed
    created_by UUID REFERENCES icc_core.employees(employee_id),
    approved_by UUID REFERENCES icc_core.employees(employee_id),
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    approved_date TIMESTAMP
);

-- Goods Receipts table (for 3-way matching)
CREATE TABLE icc_core.goods_receipts (
    grn_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    grn_number VARCHAR(100) UNIQUE NOT NULL,
    po_id UUID REFERENCES icc_core.purchase_orders(po_id),
    quantity_received INTEGER NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'USD',
    receipt_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    received_by UUID REFERENCES icc_core.employees(employee_id),
    notes TEXT
);

-- Create indexes on master tables
CREATE INDEX idx_vendors_status ON icc_core.vendors(status);
CREATE INDEX idx_vendors_code ON icc_core.vendors(vendor_code);
CREATE INDEX idx_employees_code ON icc_core.employees(employee_code);
CREATE INDEX idx_employees_department ON icc_core.employees(department);
CREATE INDEX idx_user_roles_employee ON icc_core.user_roles(employee_id);
CREATE INDEX idx_user_roles_role ON icc_core.user_roles(role);
CREATE INDEX idx_po_vendor ON icc_core.purchase_orders(vendor_id);
CREATE INDEX idx_po_number ON icc_core.purchase_orders(po_number);
CREATE INDEX idx_grn_po ON icc_core.goods_receipts(po_id);
CREATE INDEX idx_grn_number ON icc_core.goods_receipts(grn_number);

COMMENT ON TABLE icc_core.vendors IS 'Master data for vendors/suppliers';
COMMENT ON TABLE icc_core.employees IS 'Master data for employees';
COMMENT ON TABLE icc_core.user_roles IS 'User role assignments for SoD checks';
COMMENT ON TABLE icc_core.policies IS 'Business policy rules configuration';
COMMENT ON TABLE icc_core.purchase_orders IS 'Purchase orders for 3-way matching';
COMMENT ON TABLE icc_core.goods_receipts IS 'Goods receipt notes for 3-way matching';

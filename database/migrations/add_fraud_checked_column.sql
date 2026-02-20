-- Add fraud_checked column to track if transaction has been analyzed by fraud detection agent
-- This prevents re-processing and duplicate metric counting

ALTER TABLE icc_core.transactions 
ADD COLUMN IF NOT EXISTS fraud_checked BOOLEAN DEFAULT FALSE;

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_transactions_fraud_checked 
ON icc_core.transactions(fraud_checked) WHERE fraud_checked = FALSE;

-- Mark all existing transactions as unchecked so they get processed once
UPDATE icc_core.transactions SET fraud_checked = FALSE WHERE fraud_checked IS NULL;

COMMENT ON COLUMN icc_core.transactions.fraud_checked IS 'Indicates if transaction has been analyzed by fraud detection agent';

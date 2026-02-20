-- Add notification tracking columns for P2P and T&E connectors
-- This prevents re-notifying and duplicate metric counting

ALTER TABLE icc_core.transactions 
ADD COLUMN IF NOT EXISTS p2p_notified BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS te_notified BOOLEAN DEFAULT FALSE;

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_transactions_p2p_notified 
ON icc_core.transactions(p2p_notified) WHERE p2p_notified = FALSE AND transaction_type = 'P2P';

CREATE INDEX IF NOT EXISTS idx_transactions_te_notified 
ON icc_core.transactions(te_notified) WHERE te_notified = FALSE AND transaction_type = 'T&E';

COMMENT ON COLUMN icc_core.transactions.p2p_notified IS 'Indicates if transaction has been notified by P2P connector';
COMMENT ON COLUMN icc_core.transactions.te_notified IS 'Indicates if transaction has been notified by T&E connector';

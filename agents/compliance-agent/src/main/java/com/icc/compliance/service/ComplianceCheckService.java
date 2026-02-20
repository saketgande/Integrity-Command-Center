package com.icc.compliance.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.icc.compliance.entity.Alert;
import com.icc.compliance.entity.Policy;
import com.icc.compliance.entity.Transaction;
import com.icc.compliance.repository.AlertRepository;
import com.icc.compliance.repository.PolicyRepository;
import com.icc.compliance.repository.TransactionRepository;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;

@Service
@Slf4j
public class ComplianceCheckService {

    private final TransactionRepository transactionRepository;
    private final PolicyRepository policyRepository;
    private final AlertRepository alertRepository;
    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper = new ObjectMapper();

    // Metrics
    private final Counter checksPerformedCounter;
    private final Counter violationsFoundCounter;
    private final Counter duplicatesFoundCounter;
    private final Counter sodViolationsCounter;
    private final Counter policyViolationsCounter;
    private final Counter fastApprovalsCounter;
    private final Timer checkDurationTimer;

    @Value("${agent.batch.size:1000}")
    private int batchSize;

    @Value("${agent.mismatch.threshold:1.0}")
    private double mismatchThreshold;

    @Value("${agent.fast-approval.threshold:600}")
    private long fastApprovalThreshold; // seconds

    public ComplianceCheckService(
            TransactionRepository transactionRepository,
            PolicyRepository policyRepository,
            AlertRepository alertRepository,
            JdbcTemplate jdbcTemplate,
            MeterRegistry meterRegistry) {
        this.transactionRepository = transactionRepository;
        this.policyRepository = policyRepository;
        this.alertRepository = alertRepository;
        this.jdbcTemplate = jdbcTemplate;

        // Initialize metrics
        this.checksPerformedCounter = Counter.builder("compliance_checks_performed_total")
                .description("Total compliance checks performed")
                .register(meterRegistry);
        this.violationsFoundCounter = Counter.builder("compliance_violations_found_total")
                .description("Total compliance violations found")
                .register(meterRegistry);
        this.duplicatesFoundCounter = Counter.builder("compliance_duplicates_found_total")
                .description("Total duplicate invoices found")
                .register(meterRegistry);
        this.sodViolationsCounter = Counter.builder("compliance_sod_violations_total")
                .description("Total segregation of duties violations")
                .register(meterRegistry);
        this.policyViolationsCounter = Counter.builder("compliance_policy_violations_total")
                .description("Total policy violations")
                .register(meterRegistry);
        this.fastApprovalsCounter = Counter.builder("compliance_fast_approvals_total")
                .description("Total fast approval anomalies")
                .register(meterRegistry);
        this.checkDurationTimer = Timer.builder("compliance_check_duration_seconds")
                .description("Duration of compliance checks")
                .register(meterRegistry);
    }

    @Scheduled(fixedDelayString = "${agent.polling.interval:5000}")
    public void performComplianceChecks() {
        Timer.Sample sample = Timer.start();
        
        try {
            log.debug("Starting compliance checks...");
            
            // Get unchecked transactions from last 5 minutes (for real-time streaming data)
            LocalDateTime since = LocalDateTime.now().minusMinutes(5);
            List<Transaction> transactions = transactionRepository.findUncheckedTransactions(since, batchSize);
            
            if (transactions.isEmpty()) {
                log.debug("No new transactions to check");
                return;
            }
            
            log.info("Checking {} NEW transactions for compliance violations", transactions.size());
            checksPerformedCounter.increment(transactions.size());
            
            // Load active policies
            List<Policy> activePolicies = policyRepository.findActivePolicies();
            
            for (Transaction transaction : transactions) {
                boolean hasViolation = false;
                
                hasViolation |= checkDuplicateInvoice(transaction);
                hasViolation |= checkPolicyViolations(transaction, activePolicies);
                hasViolation |= checkSoDViolation(transaction);
                hasViolation |= checkFastApproval(transaction);
                hasViolation |= checkThreeWayMatch(transaction);
                
                // Only increment counter once per transaction if ANY violation found
                if (hasViolation) {
                    violationsFoundCounter.increment();
                }
                
                // Mark as checked
                transaction.setComplianceChecked(true);
                transactionRepository.save(transaction);
            }
            
            log.info("Compliance checks complete for {} transactions", transactions.size());
            
        } catch (Exception e) {
            log.error("Error performing compliance checks", e);
        } finally {
            sample.stop(checkDurationTimer);
        }
    }

    private boolean checkDuplicateInvoice(Transaction transaction) {
        try {
            if (transaction.getInvoiceNumber() == null || transaction.getVendorId() == null) {
                return false;
            }
            
            long count = transactionRepository.countDuplicateInvoices(
                    transaction.getInvoiceNumber(),
                    transaction.getVendorId()
            );
            
            if (count > 1) {
                log.warn("Duplicate invoice detected: {} for vendor {}", 
                        transaction.getInvoiceNumber(), 
                        transaction.getVendorId());
                
                createAlert(
                        transaction,
                        "duplicate_invoice",
                        "high",
                        85.0,
                        String.format("Duplicate invoice number %s for vendor %s (found %d times)",
                                transaction.getInvoiceNumber(),
                                transaction.getVendorId(),
                                count),
                        Map.of(
                                "invoice_number", transaction.getInvoiceNumber(),
                                "vendor_id", transaction.getVendorId().toString(),
                                "duplicate_count", count
                        )
                );
                
                duplicatesFoundCounter.increment();
                return true; // Violation found
            }
        } catch (Exception e) {
            log.error("Error checking duplicate invoice", e);
        }
        return false; // No violation
    }

    private boolean checkPolicyViolations(Transaction transaction, List<Policy> policies) {
        /**
         * JSONB Policy Rule Engine
         * Evaluates flexible policy rules stored in JSONB format
         * 
         * Supported rule types:
         * - amount_threshold: Check if transaction amount exceeds threshold
         * - approval_required: Check if transaction needs additional approval
         * - vendor_restriction: Check if vendor is allowed
         * - category_limit: Check if category spending is within limits
         */
        boolean hasAnyViolation = false;
        
        try {
            for (Policy policy : policies) {
                if (policy.getRuleConfig() == null || policy.getRuleConfig().trim().isEmpty()) {
                    continue;
                }
                
                // Parse JSONB rule config
                Map<String, Object> ruleConfig = objectMapper.readValue(
                    policy.getRuleConfig(), 
                    new com.fasterxml.jackson.core.type.TypeReference<Map<String, Object>>() {}
                );
                
                String ruleType = policy.getRuleType();
                boolean violated = false;
                String violationDetails = "";
                
                switch (ruleType) {
                    case "amount_threshold":
                        violated = checkAmountThreshold(transaction, ruleConfig);
                        if (violated) {
                            violationDetails = String.format(
                                "Transaction amount $%s exceeds policy threshold $%s for %s",
                                transaction.getAmount(),
                                ruleConfig.get("threshold_amount"),
                                policy.getPolicyName()
                            );
                        }
                        break;
                    
                    case "approval_required":
                        violated = checkApprovalRequired(transaction, ruleConfig);
                        if (violated) {
                            violationDetails = String.format(
                                "Transaction requires %s approval but is missing",
                                ruleConfig.get("required_approval_level")
                            );
                        }
                        break;
                    
                    case "vendor_restriction":
                        violated = checkVendorRestriction(transaction, ruleConfig);
                        if (violated) {
                            violationDetails = String.format(
                                "Vendor %s is restricted by policy %s",
                                transaction.getVendorId(),
                                policy.getPolicyName()
                            );
                        }
                        break;
                    
                    case "category_limit":
                        violated = checkCategoryLimit(transaction, ruleConfig);
                        if (violated) {
                            violationDetails = String.format(
                                "Category spending limit exceeded for %s",
                                transaction.getCategory()
                            );
                        }
                        break;
                    
                    default:
                        log.debug("Unknown rule type: {}", ruleType);
                }
                
                if (violated) {
                    hasAnyViolation = true;
                    log.warn("Policy violation: {} for transaction {}", policy.getPolicyName(), transaction.getTransactionId());
                    
                    createAlert(
                        transaction,
                        "policy_violation",
                        "high",
                        80.0,
                        violationDetails,
                        Map.of(
                            "policy_id", policy.getPolicyId().toString(),
                            "policy_name", policy.getPolicyName(),
                            "rule_type", ruleType,
                            "rule_config", policy.getRuleConfig()
                        )
                    );
                    
                    policyViolationsCounter.increment();
                }
            }
            
        } catch (Exception e) {
            log.error("Error checking policy violations", e);
        }
        
        return hasAnyViolation;
    }
    
    private boolean checkAmountThreshold(Transaction transaction, Map<String, Object> config) {
        try {
            if (transaction.getAmount() == null) {
                return false;
            }
            
            Object thresholdObj = config.get("threshold_amount");
            if (thresholdObj == null) {
                return false;
            }
            
            BigDecimal threshold = new BigDecimal(thresholdObj.toString());
            return transaction.getAmount().compareTo(threshold) > 0;
            
        } catch (Exception e) {
            log.error("Error checking amount threshold", e);
            return false;
        }
    }
    
    private boolean checkApprovalRequired(Transaction transaction, Map<String, Object> config) {
        try {
            Boolean requiresApproval = (Boolean) config.get("requires_approval");
            if (requiresApproval == null || !requiresApproval) {
                return false;
            }
            
            // Check if transaction has required approval
            return transaction.getApprovedBy() == null || transaction.getApprovedAt() == null;
            
        } catch (Exception e) {
            log.error("Error checking approval required", e);
            return false;
        }
    }
    
    private boolean checkVendorRestriction(Transaction transaction, Map<String, Object> config) {
        try {
            @SuppressWarnings("unchecked")
            List<String> restrictedVendors = (List<String>) config.get("restricted_vendor_ids");
            if (restrictedVendors == null || restrictedVendors.isEmpty()) {
                return false;
            }
            
            String vendorIdStr = transaction.getVendorId().toString();
            return restrictedVendors.contains(vendorIdStr);
            
        } catch (Exception e) {
            log.error("Error checking vendor restriction", e);
            return false;
        }
    }
    
    private boolean checkCategoryLimit(Transaction transaction, Map<String, Object> config) {
        try {
            if (transaction.getCategory() == null) {
                return false;
            }
            
            String category = transaction.getCategory();
            @SuppressWarnings("unchecked")
            Map<String, Object> categoryLimits = (Map<String, Object>) config.get("category_limits");
            
            if (categoryLimits == null || !categoryLimits.containsKey(category)) {
                return false;
            }
            
            Object limitObj = categoryLimits.get(category);
            if (limitObj == null) {
                return false;
            }
            
            BigDecimal limit = new BigDecimal(limitObj.toString());
            return transaction.getAmount() != null && transaction.getAmount().compareTo(limit) > 0;
            
        } catch (Exception e) {
            log.error("Error checking category limit", e);
            return false;
        }
    }

    private boolean checkSoDViolation(Transaction transaction) {
        try {
            if (transaction.getCreatedBy() != null && 
                transaction.getApprovedBy() != null &&
                transaction.getCreatedBy().equals(transaction.getApprovedBy())) {
                
                log.warn("Segregation of duties violation: Same user created and approved transaction {}",
                        transaction.getTransactionId());
                
                createAlert(
                        transaction,
                        "sod_violation",
                        "high",
                        80.0,
                        "Segregation of duties violation: Same employee created and approved transaction",
                        Map.of(
                                "employee_id", transaction.getCreatedBy().toString(),
                                "transaction_type", transaction.getTransactionType(),
                                "amount", transaction.getAmount().toString()
                        )
                );
                
                sodViolationsCounter.increment();
                return true;
            }
        } catch (Exception e) {
            log.error("Error checking SoD violation", e);
        }
        return false;
    }

    private boolean checkFastApproval(Transaction transaction) {
        try {
            if (transaction.getCreatedAt() != null && transaction.getApprovedAt() != null) {
                Duration duration = Duration.between(transaction.getCreatedAt(), transaction.getApprovedAt());
                long seconds = duration.getSeconds();
                
                if (seconds < fastApprovalThreshold) {
                    log.warn("Fast approval detected: Transaction {} approved in {} seconds",
                            transaction.getTransactionId(), seconds);
                    
                    createAlert(
                            transaction,
                            "fast_approval",
                            "medium",
                            65.0,
                            String.format("Transaction approved suspiciously fast: %d seconds (threshold: %d seconds)",
                                    seconds, fastApprovalThreshold),
                            Map.of(
                                    "approval_seconds", seconds,
                                    "threshold_seconds", fastApprovalThreshold,
                                    "created_by", transaction.getCreatedBy() != null ? transaction.getCreatedBy().toString() : "unknown",
                                    "approved_by", transaction.getApprovedBy() != null ? transaction.getApprovedBy().toString() : "unknown"
                            )
                    );
                    
                    fastApprovalsCounter.increment();
                    return true;
                }
            }
        } catch (Exception e) {
            log.error("Error checking fast approval", e);
        }
        return false;
    }

    private boolean checkThreeWayMatch(Transaction transaction) {
        try {
            if (transaction.getPoId() == null) {
                return false; // No PO linked
            }
            
            // Query to check three-way match (PO, GRN, Invoice amounts)
            String query = """
                SELECT 
                    po.total_amount as po_amount,
                    gr.total_amount as grn_amount,
                    t.amount as invoice_amount
                FROM icc_core.transactions t
                JOIN icc_core.purchase_orders po ON t.po_id = po.po_id
                LEFT JOIN icc_core.goods_receipts gr ON po.po_id = gr.po_id
                WHERE t.transaction_id = ?
            """;
            
            List<Map<String, Object>> results = jdbcTemplate.queryForList(query, transaction.getTransactionId());
            
            if (!results.isEmpty()) {
                Map<String, Object> result = results.get(0);
                BigDecimal poAmount = (BigDecimal) result.get("po_amount");
                BigDecimal grnAmount = (BigDecimal) result.get("grn_amount");
                BigDecimal invoiceAmount = (BigDecimal) result.get("invoice_amount");
                
                if (poAmount != null && invoiceAmount != null) {
                    BigDecimal diff = poAmount.subtract(invoiceAmount).abs();
                    
                    if (diff.compareTo(BigDecimal.valueOf(mismatchThreshold)) > 0) {
                        log.warn("Three-way match violation: PO={}, GRN={}, Invoice={} for transaction {}",
                                poAmount, grnAmount, invoiceAmount, transaction.getTransactionId());
                        
                        createAlert(
                                transaction,
                                "three_way_mismatch",
                                "high",
                                75.0,
                                String.format("Three-way match violation: PO=$%s, GRN=$%s, Invoice=$%s (diff: $%s)",
                                        poAmount, grnAmount, invoiceAmount, diff),
                                Map.of(
                                        "po_amount", poAmount.toString(),
                                        "grn_amount", grnAmount != null ? grnAmount.toString() : "N/A",
                                        "invoice_amount", invoiceAmount.toString(),
                                        "difference", diff.toString(),
                                        "po_id", transaction.getPoId().toString()
                                )
                        );
                        
                        return true;
                    }
                }
            }
        } catch (Exception e) {
            log.error("Error checking three-way match", e);
        }
        return false;
    }

    private void createAlert(Transaction transaction, String alertType, String severity, 
                            double riskScore, String description, Map<String, Object> violations) {
        try {
            Alert alert = new Alert();
            alert.setAgentType("compliance");
            alert.setAlertType(alertType);
            alert.setSeverity(severity);
            alert.setRiskScore((int) riskScore);
            alert.setTitle(alertType.replace("_", " ").toUpperCase());
            alert.setDescription(description);
            alert.setEntityId(transaction.getTransactionId());
            alert.setEntityType("transaction");
            alert.setRuleViolations(objectMapper.writeValueAsString(violations));
            alert.setStatus("open");
            alert.setCreatedAt(LocalDateTime.now());
            
            alertRepository.save(alert);
            
            // Trigger notification
            jdbcTemplate.execute("SELECT pg_notify('new_alert', '" + alert.getAlertId() + "')");
            
            log.info("Created alert: {} for transaction {}", alertType, transaction.getTransactionId());
            
        } catch (Exception e) {
            log.error("Error creating alert", e);
        }
    }
}

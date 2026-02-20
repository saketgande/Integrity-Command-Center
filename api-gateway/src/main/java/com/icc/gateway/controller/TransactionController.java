package com.icc.gateway.controller;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Serves fraud transaction detail: full transaction, alerts with narratives,
 * and documents (unstructured data) for the fraud detail view.
 */
@RestController
@RequestMapping("/api/transactions")
@RequiredArgsConstructor
@Slf4j
public class TransactionController {

    private final JdbcTemplate jdbcTemplate;

    /**
     * Full fraud detail for a transaction: structured data (transaction + vendor + employee),
     * alerts with narratives, and documents (OCR text). Used by the Fraud Transactions UI.
     */
    @GetMapping("/{id}/fraud-detail")
    public ResponseEntity<Map<String, Object>> getFraudDetail(@PathVariable String id) {
        try {
            Map<String, Object> result = new HashMap<>();

            // 1. Transaction with vendor and employee (structured)
            String txQuery = """
                SELECT 
                    t.transaction_id as "transactionId",
                    t.transaction_type as "transactionType",
                    t.invoice_number as "invoiceNumber",
                    t.amount,
                    t.currency,
                    t.description,
                    t.category,
                    t.status as "transactionStatus",
                    t.created_at as "createdAt",
                    t.approved_at as "approvedAt",
                    t.metadata,
                    v.vendor_id as "vendorId",
                    v.vendor_name as "vendorName",
                    v.vendor_code as "vendorCode",
                    e.employee_id as "employeeId",
                    e.first_name || ' ' || e.last_name as "employeeName",
                    e.department as "employeeDepartment",
                    creator.first_name || ' ' || creator.last_name as "createdByName",
                    approver.first_name || ' ' || approver.last_name as "approvedByName"
                FROM icc_core.transactions t
                LEFT JOIN icc_core.vendors v ON t.vendor_id = v.vendor_id
                LEFT JOIN icc_core.employees e ON t.employee_id = e.employee_id
                LEFT JOIN icc_core.employees creator ON t.created_by = creator.employee_id
                LEFT JOIN icc_core.employees approver ON t.approved_by = approver.employee_id
                WHERE t.transaction_id = ?::uuid
                ORDER BY t.created_at DESC
                LIMIT 1
                """;
            List<Map<String, Object>> txList = jdbcTemplate.queryForList(txQuery, id);
            if (txList.isEmpty()) {
                // Transaction row not found (e.g. deleted or in different partition) - still return alerts and documents
                result.put("transaction", Map.of("transactionId", id, "transactionStatus", "unknown"));
            } else {
                result.put("transaction", txList.get(0));
            }

            // 2. Alerts for this transaction (with narratives)
            String alertsQuery = """
                SELECT 
                    a.alert_id as "alertId",
                    a.agent_type as "agentType",
                    a.alert_type as "alertType",
                    a.title,
                    a.severity,
                    a.risk_score as "riskScore",
                    a.description,
                    a.rule_violations as "ruleViolations",
                    a.status,
                    a.created_at as "createdAt",
                    n.narrative as "narrative",
                    n.generated_by as "narrativeGeneratedBy"
                FROM icc_core.alerts a
                LEFT JOIN icc_analytics.risk_narratives n ON a.alert_id = n.alert_id
                WHERE a.entity_id = ?::uuid AND a.entity_type = 'transaction'
                ORDER BY a.risk_score DESC, a.created_at DESC
                """;
            List<Map<String, Object>> alerts = jdbcTemplate.queryForList(alertsQuery, id);
            result.put("alerts", alerts);
            
            // Calculate weighted composite fraud score
            Map<String, Object> compositeScore = calculateCompositeScore(alerts);
            result.put("compositeScore", compositeScore);

            // 3. Documents for this transaction (unstructured: OCR text, file info)
            String docsQuery = """
                SELECT 
                    document_id as "documentId",
                    file_name as "fileName",
                    file_type as "fileType",
                    file_size as "fileSize",
                    extracted_text as "extractedText",
                    ocr_status as "ocrStatus",
                    created_at as "createdAt"
                FROM icc_core.documents
                WHERE transaction_id = ?::uuid
                ORDER BY created_at DESC
                """;
            List<Map<String, Object>> documents = jdbcTemplate.queryForList(docsQuery, id);
            result.put("documents", documents);

            return ResponseEntity.ok(result);
        } catch (Exception e) {
            log.error("Error fetching fraud detail for transaction {}", id, e);
            return ResponseEntity.internalServerError().build();
        }
    }
    
    /**
     * Calculate weighted composite fraud score from alerts.
     * Uses category weights and multi-detection bonuses.
     */
    private Map<String, Object> calculateCompositeScore(List<Map<String, Object>> alerts) {
        if (alerts.isEmpty()) {
            return Map.of("score", 0, "severity", "none", "breakdown", Map.of());
        }
        
        // Category weights
        double criticalWeight = 0.40;
        double highRiskWeight = 0.30;
        double mlAnomalyWeight = 0.20;
        double predictiveWeight = 0.10;
        
        // Find max score in each category
        double maxCritical = 0;
        double maxHighRisk = 0;
        double maxMlAnomaly = 0;
        double maxPredictive = 0;
        
        int detectionCount = 0;
        boolean hasRuleBased = false;
        boolean hasMlBased = false;
        
        for (Map<String, Object> alert : alerts) {
            String alertType = (String) alert.get("alertType");
            Object riskScoreObj = alert.get("riskScore");
            double riskScore = riskScoreObj != null ? ((Number) riskScoreObj).doubleValue() : 0;
            
            if (riskScore > 0) {
                detectionCount++;
            }
            
            switch (alertType) {
                // Critical fraud patterns
                case "sod_violation":
                case "duplicate_invoice":
                case "duplicate_document":
                    maxCritical = Math.max(maxCritical, riskScore);
                    hasRuleBased = true;
                    break;
                
                // High-risk patterns
                case "policy_violation":
                case "fast_approval":
                case "three_way_mismatch":
                    maxHighRisk = Math.max(maxHighRisk, riskScore);
                    hasRuleBased = true;
                    break;
                
                // ML anomaly detection
                case "isolation_forest_anomaly":
                    maxMlAnomaly = Math.max(maxMlAnomaly, riskScore);
                    hasMlBased = true;
                    break;
                
                // Predictive ML
                case "ml_fraud_prediction":
                    maxPredictive = Math.max(maxPredictive, riskScore);
                    hasMlBased = true;
                    break;
                    
                default:
                    // Unknown alert type - add to high-risk category
                    maxHighRisk = Math.max(maxHighRisk, riskScore);
                    break;
            }
        }
        
        // Step 1: Base score = strongest signal (preserves meaning of individual scores)
        double baseScore = Math.max(
            Math.max(maxCritical, maxHighRisk),
            Math.max(maxMlAnomaly, maxPredictive)
        );
        
        // Step 2: Small fixed bonuses for context (capped at +20)
        double bonus = 0;
        
        // Multiple fraud types detected
        if (detectionCount >= 3) {
            bonus += 10; // +10 for 3+ types
        } else if (detectionCount == 2) {
            bonus += 5; // +5 for 2 types
        }
        
        // Rule + ML agreement
        if (hasRuleBased && hasMlBased) {
            bonus += 10; // +10 when both rule-based and ML agree
        }
        
        // Critical fraud type detected
        if (maxCritical > 0) {
            bonus += 15; // +15 for critical fraud (SoD, duplicate)
        }
        
        // Cap total bonus at +20 (prevent score inflation)
        bonus = Math.min(20, bonus);
        
        // Step 3: Final score = base + bonus
        double finalScore = Math.min(100, baseScore + bonus);
        
        // Determine severity (tied to action)
        String severity;
        if (finalScore >= 75) {
            severity = "critical";  // Immediate action required
        } else if (finalScore >= 60) {
            severity = "high";      // Manual review required
        } else if (finalScore >= 40) {
            severity = "medium";    // Review if time permits
        } else if (finalScore > 0) {
            severity = "low";       // Monitor only
        } else {
            severity = "none";
        }
        
        // Build breakdown
        Map<String, Object> breakdown = new HashMap<>();
        breakdown.put("criticalScore", Math.round(maxCritical * 10) / 10.0);
        breakdown.put("highRiskScore", Math.round(maxHighRisk * 10) / 10.0);
        breakdown.put("mlAnomalyScore", Math.round(maxMlAnomaly * 10) / 10.0);
        breakdown.put("predictiveScore", Math.round(maxPredictive * 10) / 10.0);
        breakdown.put("baseScore", Math.round(baseScore * 10) / 10.0);
        breakdown.put("bonusPoints", Math.round(bonus * 10) / 10.0);
        breakdown.put("detectionCount", detectionCount);
        breakdown.put("hasCriticalFraud", maxCritical > 0);
        breakdown.put("ruleAndMlAgreement", hasRuleBased && hasMlBased);
        
        return Map.of(
            "score", Math.round(finalScore * 10) / 10.0,
            "severity", severity,
            "breakdown", breakdown
        );
    }

    /**
     * List document-only "transactions": transaction_ids that have document(s) but no row in icc_core.transactions.
     * Used by Fraud Transactions → Unstructured list so document-only items (no structured data) appear.
     */
    @GetMapping("/document-only-list")
    public ResponseEntity<List<Map<String, Object>>> getDocumentOnlyList(
            @RequestParam(defaultValue = "200") int limit) {
        try {
            String query = """
                SELECT 
                    d.transaction_id as "transactionId",
                    COUNT(d.document_id) as "alertCount",
                    0 as "maxRiskScore",
                    'document_only' as "alertTypes",
                    MAX(d.created_at) as "latestAlertTime",
                    MIN(d.created_at) as "firstAlertTime",
                    MAX(d.file_name) as "invoiceNumber",
                    NULL::decimal as "amount",
                    'USD' as "currency",
                    'document_only' as "transactionType",
                    'n/a' as "transactionStatus",
                    NULL as "vendorName",
                    NULL as "employeeName",
                    'low' as "overallSeverity"
                FROM icc_core.documents d
                WHERE NOT EXISTS (
                    SELECT 1 FROM icc_core.transactions t WHERE t.transaction_id = d.transaction_id
                )
                GROUP BY d.transaction_id
                ORDER BY MAX(d.created_at) DESC
                LIMIT ?
                """;
            List<Map<String, Object>> list = jdbcTemplate.queryForList(query, limit);
            return ResponseEntity.ok(list);
        } catch (Exception e) {
            log.error("Error fetching document-only list", e);
            return ResponseEntity.internalServerError().build();
        }
    }
}

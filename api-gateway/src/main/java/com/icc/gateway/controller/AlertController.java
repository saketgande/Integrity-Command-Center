package com.icc.gateway.controller;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/alerts")
@RequiredArgsConstructor
@Slf4j
public class AlertController {

    private final JdbcTemplate jdbcTemplate;

    @GetMapping("/recent")
    public ResponseEntity<List<Map<String, Object>>> getRecentAlerts(
            @RequestParam(defaultValue = "50") int limit) {
        try {
            String query = """
                SELECT 
                    a.alert_id as "alertId",
                    a.agent_type as "agentType",
                    a.alert_type as "alertType",
                    a.title,
                    a.severity,
                    a.risk_score as "riskScore",
                    a.description,
                    a.entity_id as "entityId",
                    a.entity_type as "entityType",
                    a.rule_violations as "ruleViolations",
                    a.status,
                    a.created_at as "createdAt",
                    n.narrative as "narrative",
                    n.generated_by as "narrativeGeneratedBy"
                FROM icc_core.alerts a
                LEFT JOIN icc_analytics.risk_narratives n ON a.alert_id = n.alert_id
                ORDER BY a.created_at DESC
                LIMIT ?
            """;
            
            List<Map<String, Object>> alerts = jdbcTemplate.queryForList(query, limit);
            return ResponseEntity.ok(alerts);
        } catch (Exception e) {
            log.error("Error fetching recent alerts", e);
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> getAlertById(@PathVariable String id) {
        try {
            String query = """
                SELECT 
                    a.alert_id as "alertId",
                    a.agent_type as "agentType",
                    a.alert_type as "alertType",
                    a.title,
                    a.severity,
                    a.risk_score as "riskScore",
                    a.description,
                    a.entity_id as "entityId",
                    a.entity_type as "entityType",
                    a.rule_violations as "ruleViolations",
                    a.status,
                    a.created_at as "createdAt"
                FROM icc_core.alerts a
                WHERE a.alert_id = ?::uuid
            """;
            
            List<Map<String, Object>> results = jdbcTemplate.queryForList(query, id);
            
            if (results.isEmpty()) {
                return ResponseEntity.notFound().build();
            }
            
            return ResponseEntity.ok(results.get(0));
        } catch (Exception e) {
            log.error("Error fetching alert by id", e);
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/severity/{severity}")
    public ResponseEntity<List<Map<String, Object>>> getAlertsBySeverity(
            @PathVariable String severity) {
        try {
            String query = """
                SELECT 
                    a.alert_id as "alertId",
                    a.agent_type as "agentType",
                    a.alert_type as "alertType",
                    a.title,
                    a.severity,
                    a.risk_score as "riskScore",
                    a.description,
                    a.entity_id as "entityId",
                    a.entity_type as "entityType",
                    a.rule_violations as "ruleViolations",
                    a.status,
                    a.created_at as "createdAt"
                FROM icc_core.alerts a
                WHERE a.severity = ?
                ORDER BY a.created_at DESC
            """;
            
            List<Map<String, Object>> alerts = jdbcTemplate.queryForList(query, severity);
            return ResponseEntity.ok(alerts);
        } catch (Exception e) {
            log.error("Error fetching alerts by severity", e);
            return ResponseEntity.internalServerError().build();
        }
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<Map<String, Object>> updateAlertStatus(
            @PathVariable String id,
            @RequestBody Map<String, String> request) {
        try {
            String status = request.get("status");
            
            String updateQuery = """
                UPDATE icc_core.alerts
                SET status = ?, updated_at = CURRENT_TIMESTAMP
                WHERE alert_id = ?::uuid
            """;
            
            int updated = jdbcTemplate.update(updateQuery, status, id);
            
            if (updated == 0) {
                return ResponseEntity.notFound().build();
            }
            
            return ResponseEntity.ok(Map.of("success", true, "message", "Alert status updated"));
        } catch (Exception e) {
            log.error("Error updating alert status", e);
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/grouped-by-transaction")
    public ResponseEntity<List<Map<String, Object>>> getGroupedAlerts(
            @RequestParam(defaultValue = "100") int limit,
            @RequestParam(required = false) String dataType) {
        try {
            // dataType: "structured" = transactions with no documents; "unstructured" = only those with documents (no narrative-only)
            String havingClause = "";
            if ("unstructured".equalsIgnoreCase(dataType)) {
                havingClause = """
                HAVING EXISTS (SELECT 1 FROM icc_core.documents d WHERE d.transaction_id = a.entity_id)
                """;
            } else if ("structured".equalsIgnoreCase(dataType)) {
                havingClause = """
                HAVING NOT EXISTS (SELECT 1 FROM icc_core.documents d WHERE d.transaction_id = a.entity_id)
                """;
            }

            String query = """
                SELECT 
                    a.entity_id as "transactionId",
                    COUNT(a.alert_id) as "alertCount",
                    MAX(a.risk_score) as "maxRiskScore",
                    STRING_AGG(DISTINCT a.severity, ', ' ORDER BY a.severity DESC) as "severities",
                    STRING_AGG(DISTINCT a.alert_type, ', ') as "alertTypes",
                    MAX(a.created_at) as "latestAlertTime",
                    MIN(a.created_at) as "firstAlertTime",
                    t.invoice_number as "invoiceNumber",
                    t.amount,
                    t.currency,
                    t.transaction_type as "transactionType",
                    t.status as "transactionStatus",
                    v.vendor_name as "vendorName",
                    e.first_name || ' ' || e.last_name as "employeeName",
                    CASE 
                        WHEN MAX(CASE WHEN a.severity = 'critical' THEN 1 ELSE 0 END) = 1 THEN 'critical'
                        WHEN MAX(CASE WHEN a.severity = 'high' THEN 1 ELSE 0 END) = 1 THEN 'high'
                        WHEN MAX(CASE WHEN a.severity = 'medium' THEN 1 ELSE 0 END) = 1 THEN 'medium'
                        ELSE 'low'
                    END as "overallSeverity"
                FROM icc_core.alerts a
                LEFT JOIN icc_core.transactions t ON a.entity_id = t.transaction_id
                LEFT JOIN icc_core.vendors v ON t.vendor_id = v.vendor_id
                LEFT JOIN icc_core.employees e ON t.employee_id = e.employee_id
                WHERE a.entity_type = 'transaction'
                GROUP BY a.entity_id, t.invoice_number, t.amount, t.currency, 
                         t.transaction_type, t.status, v.vendor_name, e.first_name, e.last_name
                """ + havingClause + """
                ORDER BY MAX(a.created_at) DESC
                LIMIT ?
            """;

            List<Map<String, Object>> groupedAlerts = jdbcTemplate.queryForList(query, limit);
            
            // Note: Composite score calculation is done in TransactionController.getFraudDetail()
            // for individual transactions. Doing it here for the list would be too slow.
            // For now, use maxRiskScore as a proxy for overall risk in the list view.
            
            return ResponseEntity.ok(groupedAlerts);
        } catch (Exception e) {
            log.error("Error fetching grouped alerts", e);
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
        Map<String, Object> breakdown = new java.util.HashMap<>();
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

    @GetMapping("/by-transaction/{transactionId}")
    public ResponseEntity<List<Map<String, Object>>> getAlertsByTransaction(
            @PathVariable String transactionId) {
        try {
            String query = """
                SELECT 
                    a.alert_id as "alertId",
                    a.agent_type as "agentType",
                    a.alert_type as "alertType",
                    a.title,
                    a.severity,
                    a.risk_score as "riskScore",
                    a.description,
                    a.entity_id as "entityId",
                    a.entity_type as "entityType",
                    a.rule_violations as "ruleViolations",
                    a.status,
                    a.created_at as "createdAt",
                    n.narrative as "narrative",
                    n.generated_by as "narrativeGeneratedBy"
                FROM icc_core.alerts a
                LEFT JOIN icc_analytics.risk_narratives n ON a.alert_id = n.alert_id
                WHERE a.entity_id = ?::uuid
                ORDER BY a.severity DESC, a.created_at DESC
            """;
            
            List<Map<String, Object>> alerts = jdbcTemplate.queryForList(query, transactionId);
            return ResponseEntity.ok(alerts);
        } catch (Exception e) {
            log.error("Error fetching alerts by transaction", e);
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/grouped-stats")
    public ResponseEntity<Map<String, Object>> getGroupedStats() {
        try {
            // Count distinct flagged transactions
            String transactionCountQuery = """
                SELECT COUNT(DISTINCT entity_id) as count
                FROM icc_core.alerts
                WHERE entity_type = 'transaction'
            """;
            Long flaggedTransactions = jdbcTemplate.queryForObject(transactionCountQuery, Long.class);
            
            // Count total alerts
            String totalAlertsQuery = """
                SELECT COUNT(*) as count
                FROM icc_core.alerts
                WHERE entity_type = 'transaction'
            """;
            Long totalAlerts = jdbcTemplate.queryForObject(totalAlertsQuery, Long.class);
            
            // Count by severity
            String criticalQuery = """
                SELECT COUNT(DISTINCT entity_id) as count
                FROM icc_core.alerts
                WHERE entity_type = 'transaction' AND severity = 'critical'
            """;
            Long criticalCount = jdbcTemplate.queryForObject(criticalQuery, Long.class);
            
            String highQuery = """
                SELECT COUNT(DISTINCT entity_id) as count
                FROM icc_core.alerts
                WHERE entity_type = 'transaction' AND severity = 'high'
            """;
            Long highCount = jdbcTemplate.queryForObject(highQuery, Long.class);
            
            Map<String, Object> stats = Map.of(
                "flaggedTransactions", flaggedTransactions != null ? flaggedTransactions : 0,
                "totalAlerts", totalAlerts != null ? totalAlerts : 0,
                "criticalCount", criticalCount != null ? criticalCount : 0,
                "highCount", highCount != null ? highCount : 0
            );
            
            return ResponseEntity.ok(stats);
        } catch (Exception e) {
            log.error("Error fetching grouped stats", e);
            return ResponseEntity.internalServerError().build();
        }
    }
}

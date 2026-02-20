package com.icc.casemanagement.service;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.ChatClient;
import org.springframework.ai.chat.ChatResponse;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

@Service
@Slf4j
public class CaseManagementService {

    private final JdbcTemplate jdbcTemplate;
    
    @Autowired(required = false)
    private ChatClient chatClient;

    // Metrics
    private final Counter casesProcessedCounter;
    private final Counter narrativesGeneratedCounter;
    private final Timer narrativeGenerationTimer;

    @Value("${agent.batch.size:100}")
    private int batchSize;

    @Value("${agent.risk.threshold:70.0}")
    private double riskThreshold;

    @Value("${agent.llm.enabled:false}")
    private boolean llmEnabled;

    public CaseManagementService(JdbcTemplate jdbcTemplate, MeterRegistry meterRegistry) {
        this.jdbcTemplate = jdbcTemplate;

        // Initialize metrics
        this.casesProcessedCounter = Counter.builder("cases_processed_total")
                .description("Total cases processed")
                .register(meterRegistry);
        this.narrativesGeneratedCounter = Counter.builder("narratives_generated_total")
                .description("Total risk narratives generated")
                .register(meterRegistry);
        this.narrativeGenerationTimer = Timer.builder("narrative_generation_duration_seconds")
                .description("Duration of narrative generation")
                .register(meterRegistry);
    }

    @Scheduled(fixedDelayString = "${agent.polling.interval:10000}")
    public void processAlerts() {
        try {
            log.debug("Starting case management processing...");
            
            // Get high-risk alerts without narratives (last 10 minutes)
            String query = """
                SELECT 
                    a.alert_id,
                    a.alert_type,
                    a.severity, 
                    a.risk_score,
                    a.description,
                    a.entity_id,
                    a.entity_type,
                    a.rule_violations,
                    a.created_at,
                    t.invoice_number,
                    t.amount,
                    t.vendor_id,
                    t.employee_id,
                    v.vendor_name,
                    CONCAT(e.first_name, ' ', e.last_name) as employee_name
                FROM icc_core.alerts a
                LEFT JOIN icc_core.transactions t ON a.entity_id = t.transaction_id AND a.entity_type = 'transaction'
                LEFT JOIN icc_core.vendors v ON t.vendor_id = v.vendor_id
                LEFT JOIN icc_core.employees e ON t.employee_id = e.employee_id
                WHERE a.status = 'open' 
                  AND a.risk_score >= ?
                  AND a.created_at > NOW() - INTERVAL '10 minutes'
                  AND NOT EXISTS (
                      SELECT 1 FROM icc_analytics.risk_narratives rn 
                      WHERE rn.alert_id = a.alert_id
                  )
                ORDER BY a.risk_score DESC, a.created_at ASC
                LIMIT ?
            """;
            
            List<Map<String, Object>> alerts = jdbcTemplate.queryForList(query, riskThreshold, batchSize);
            
            if (alerts.isEmpty()) {
                log.debug("No alerts need risk narratives");
                return;
            }
            
            log.info("Processing {} high-risk alerts for case management", alerts.size());
            casesProcessedCounter.increment(alerts.size());
            
            for (Map<String, Object> alert : alerts) {
                try {
                    UUID alertId = (UUID) alert.get("alert_id");
                    
                    // Generate risk narrative
                    String narrative = generateRiskNarrative(alert);
                    
                    // Store narrative
                    saveRiskNarrative(alertId, narrative);
                    
                    narrativesGeneratedCounter.increment();
                    
                } catch (Exception e) {
                    log.error("Error processing alert", e);
                }
            }
            
            log.info("Case management processing complete");
            
        } catch (Exception e) {
            log.error("Error in case management processing", e);
        }
    }

    private String generateRiskNarrative(Map<String, Object> alert) {
        Timer.Sample sample = Timer.start();
        String narrative;
        
        try {
            String alertType = (String) alert.get("alert_type");
            // Handle both Integer and BigDecimal for risk_score
            Object riskScoreObj = alert.get("risk_score");
            BigDecimal riskScore = riskScoreObj instanceof BigDecimal 
                ? (BigDecimal) riskScoreObj 
                : BigDecimal.valueOf(((Number) riskScoreObj).doubleValue());
            String description = (String) alert.get("description");
            String invoiceNumber = (String) alert.get("invoice_number");
            // Handle both Integer and BigDecimal for amount
            Object amountObj = alert.get("amount");
            BigDecimal amount = amountObj == null ? null :
                (amountObj instanceof BigDecimal 
                    ? (BigDecimal) amountObj 
                    : BigDecimal.valueOf(((Number) amountObj).doubleValue()));
            String vendorName = (String) alert.get("vendor_name");
            String employeeName = (String) alert.get("employee_name");
            String ruleViolations = alert.get("rule_violations") != null ? alert.get("rule_violations").toString() : null;
            
            if (llmEnabled && chatClient != null) {
                // Use LLM to generate narrative
                narrative = generateLLMNarrative(alertType, riskScore, description, 
                        invoiceNumber, amount, vendorName, employeeName, ruleViolations);
            } else {
                // Use template-based narrative
                narrative = generateTemplateNarrative(alertType, riskScore, description,
                        invoiceNumber, amount, vendorName, employeeName);
            }
            
            log.info("Generated risk narrative for alert type: {}", alertType);
            
        } catch (Exception e) {
            log.error("Error generating risk narrative", e);
            narrative = "Error generating narrative: " + e.getMessage();
        } finally {
            sample.stop(narrativeGenerationTimer);
        }
        
        return narrative;
    }

    private String generateLLMNarrative(String alertType, BigDecimal riskScore, String description,
                                       String invoiceNumber, BigDecimal amount, String vendorName, 
                                       String employeeName, String ruleViolations) {
        try {
            String prompt = String.format("""
                You are a fraud investigation analyst. Generate a concise risk narrative (2-3 sentences) for the following alert:
                
                Alert Type: %s
                Risk Score: %.1f
                Description: %s
                Invoice Number: %s
                Amount: $%s
                Vendor: %s
                Employee: %s
                Rule Violations: %s
                
                Focus on:
                1. What happened
                2. Why it's concerning
                3. Recommended action
                
                Write in professional, investigative tone.
                """,
                    alertType,
                    riskScore.doubleValue(),
                    description,
                    invoiceNumber != null ? invoiceNumber : "N/A",
                    amount != null ? amount.toString() : "N/A",
                    vendorName != null ? vendorName : "Unknown",
                    employeeName != null ? employeeName : "Unknown",
                    ruleViolations != null ? ruleViolations : "N/A"
            );
            
            Message message = new UserMessage(prompt);
            Prompt aiPrompt = new Prompt(List.of(message));
            ChatResponse response = chatClient.call(aiPrompt);
            
            return response.getResult().getOutput().getContent();
            
        } catch (Exception e) {
            log.error("Error generating LLM narrative", e);
            return generateTemplateNarrative(alertType, riskScore, description, 
                    invoiceNumber, amount, vendorName, employeeName);
        }
    }

    private String generateTemplateNarrative(String alertType, BigDecimal riskScore, String description,
                                            String invoiceNumber, BigDecimal amount, String vendorName,
                                            String employeeName) {
        StringBuilder narrative = new StringBuilder();
        
        // Opening statement
        narrative.append(String.format("High-risk alert detected (Risk Score: %.1f%%). ", riskScore.doubleValue()));
        
        // Alert-specific details
        switch (alertType) {
            case "duplicate_invoice":
                narrative.append(String.format(
                        "Duplicate invoice %s has been detected for vendor %s, amount $%s. " +
                        "This suggests potential fraud or system error. " +
                        "Immediate investigation required to verify vendor legitimacy and prevent duplicate payment.",
                        invoiceNumber, vendorName, amount
                ));
                break;
                
            case "sod_violation":
                narrative.append(String.format(
                        "Segregation of duties violation: Employee %s both created and approved transaction " +
                        "(Invoice: %s, Amount: $%s, Vendor: %s). " +
                        "This violates internal controls and increases fraud risk. " +
                        "Review approval workflow and employee access permissions.",
                        employeeName, invoiceNumber, amount, vendorName
                ));
                break;
                
            case "policy_violation":
                narrative.append(String.format(
                        "Policy violation detected for transaction with %s (Invoice: %s, Amount: $%s). " +
                        "Transaction exceeds authorized threshold. " +
                        "Verify proper approvals and business justification before processing payment.",
                        vendorName, invoiceNumber, amount
                ));
                break;
                
            case "ml_fraud_prediction":
                narrative.append(String.format(
                        "Machine learning model flagged transaction with %s (Invoice: %s, Amount: $%s) " +
                        "as high fraud risk based on statistical anomalies and behavioral patterns. " +
                        "Conduct detailed review of transaction context, vendor history, and supporting documentation.",
                        vendorName, invoiceNumber, amount
                ));
                break;
                
            case "three_way_mismatch":
                narrative.append(String.format(
                        "Three-way match failure: Discrepancy detected between Purchase Order, Goods Receipt, " +
                        "and Invoice %s from %s (Amount: $%s). " +
                        "This may indicate overbilling or quantity manipulation. " +
                        "Reconcile documents and verify actual goods/services received.",
                        invoiceNumber, vendorName, amount
                ));
                break;
                
            case "fast_approval":
                narrative.append(String.format(
                        "Suspiciously fast approval detected for transaction with %s (Invoice: %s, Amount: $%s). " +
                        "Rapid approval suggests potential collusion or inadequate review. " +
                        "Verify approval was legitimate and transaction details were properly reviewed.",
                        vendorName, invoiceNumber, amount
                ));
                break;
                
            case "ocr_mismatch":
                narrative.append(String.format(
                        "OCR amount mismatch detected: Scanned invoice %s from %s shows different amount than entered " +
                        "(Entered: $%s). " +
                        "This indicates potential data entry error or invoice tampering. " +
                        "Review original document and verify correct amount.",
                        invoiceNumber, vendorName, amount
                ));
                break;
                
            case "duplicate_document":
                narrative.append(String.format(
                        "Near-duplicate documents detected through ML similarity analysis. " +
                        "Documents show %.1f%% similarity, suggesting potential resubmission or fraud attempt. " +
                        "Compare documents side-by-side and verify legitimacy of both submissions.",
                        riskScore.doubleValue()
                ));
                break;
                
            default:
                narrative.append(description);
                narrative.append(" Review transaction details and take appropriate action based on company policy.");
        }
        
        return narrative.toString();
    }

    private void saveRiskNarrative(UUID alertId, String narrative) {
        try {
            String insertQuery = """
                INSERT INTO icc_analytics.risk_narratives 
                (alert_id, narrative, generated_by, created_at)
                VALUES (?, ?, ?, CURRENT_TIMESTAMP)
            """;
            
            String modelUsed = llmEnabled && chatClient != null ? "llama3.2:1b" : "template";
            
            jdbcTemplate.update(insertQuery, alertId, narrative, modelUsed);
            
            // Trigger notification for new case
            jdbcTemplate.execute("SELECT pg_notify('new_case', '" + alertId + "')");
            
            log.debug("Saved risk narrative for alert: {}", alertId);
            
        } catch (Exception e) {
            log.error("Error saving risk narrative", e);
        }
    }
}

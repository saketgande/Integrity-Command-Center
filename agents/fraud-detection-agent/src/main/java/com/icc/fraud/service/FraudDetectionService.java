package com.icc.fraud.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

@Service
@Slf4j
public class FraudDetectionService {

    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper = new ObjectMapper();

    // Metrics
    private final Counter predictionsCounter;
    private final Counter fraudDetectedCounter;
    private final Counter similarityChecksCounter;
    private final Timer predictionTimer;
    private double lastRiskScore = 0.0;
    
    // Detailed fraud type counters
    private final Counter highValueFraudCounter;
    private final Counter statisticalAnomalyCounter;
    private final Counter duplicateInvoiceCounter;
    private final Counter vendorRiskCounter;
    private final Counter concentrationRiskCounter;

    @Value("${agent.batch.size:1000}")
    private int batchSize;

    @Value("${agent.similarity.threshold:0.95}")
    private double similarityThreshold;

    @Value("${agent.zscore.threshold:3.0}")
    private double zScoreThreshold;

    public FraudDetectionService(JdbcTemplate jdbcTemplate, MeterRegistry meterRegistry) {
        this.jdbcTemplate = jdbcTemplate;

        // Initialize metrics
        this.predictionsCounter = Counter.builder("fraud_predictions_total")
                .description("Total fraud predictions performed")
                .register(meterRegistry);
        this.fraudDetectedCounter = Counter.builder("fraud_detected_total")
                .description("Total fraud cases detected")
                .register(meterRegistry);
        this.similarityChecksCounter = Counter.builder("similarity_checks_total")
                .description("Total document similarity checks")
                .register(meterRegistry);
        this.predictionTimer = Timer.builder("fraud_prediction_duration_seconds")
                .description("Duration of fraud predictions")
                .register(meterRegistry);
        Gauge.builder("fraud_last_risk_score", () -> lastRiskScore)
                .description("Last calculated risk score")
                .register(meterRegistry);
        
        // Detailed fraud type counters
        this.highValueFraudCounter = Counter.builder("fraud_high_value_total")
                .description("High-value transactions detected (>$50K)")
                .register(meterRegistry);
        this.statisticalAnomalyCounter = Counter.builder("fraud_statistical_anomaly_total")
                .description("Statistical anomalies detected (Z-score)")
                .register(meterRegistry);
        this.duplicateInvoiceCounter = Counter.builder("fraud_duplicate_invoice_total")
                .description("Duplicate invoices detected by ML agent")
                .register(meterRegistry);
        this.vendorRiskCounter = Counter.builder("fraud_vendor_risk_total")
                .description("High vendor risk transactions")
                .register(meterRegistry);
        this.concentrationRiskCounter = Counter.builder("fraud_concentration_risk_total")
                .description("Buyer concentration risks detected")
                .register(meterRegistry);
    }

    @Scheduled(fixedDelayString = "${agent.polling.interval:5000}")
    public void detectFraud() {
        Timer.Sample sample = Timer.start();
        
        try {
            log.debug("Starting fraud detection...");
            
            // Get NEW transactions that haven't been checked for fraud yet
            String query = """
                SELECT t.transaction_id, t.amount, t.vendor_id, t.employee_id, 
                       t.invoice_number, t.transaction_type, t.created_at, t.approved_at
                FROM icc_core.transactions t
                LEFT JOIN icc_analytics.invoice_features f ON t.transaction_id = f.transaction_id
                WHERE t.fraud_checked = FALSE
                  AND (f.fraud_score IS NULL OR f.fraud_score = 0)
                ORDER BY t.created_at ASC
                LIMIT ?
            """;
            
            List<Map<String, Object>> transactions = jdbcTemplate.queryForList(query, batchSize);
            
            if (transactions.isEmpty()) {
                log.debug("No new transactions need fraud scoring");
                return;
            }
            
            log.info("Analyzing {} NEW transactions for fraud patterns", transactions.size());
            predictionsCounter.increment(transactions.size());
            
            for (Map<String, Object> transaction : transactions) {
                try {
                    UUID transactionId = (UUID) transaction.get("transaction_id");
                    
                    // Calculate fraud score (ML model simulation)
                    double fraudScore = calculateFraudScore(transaction);
                    
                    // Log high scores for debugging
                    if (fraudScore > 50.0) {
                        log.info("Transaction {} has risk score: {}", transactionId, fraudScore);
                    }
                    
                    // Update invoice features with fraud score
                    updateFraudScore(transactionId, fraudScore);
                    
                    // Mark transaction as checked for fraud
                    markTransactionAsChecked(transactionId);
                    
                    // If high risk, create alert
                    if (fraudScore > 70.0) {
                        lastRiskScore = fraudScore; // Only update gauge for detected frauds
                        createFraudAlert(transaction, fraudScore);
                        fraudDetectedCounter.increment();
                    }
                    
                } catch (Exception e) {
                    log.error("Error analyzing transaction", e);
                }
            }
            
            // Check for similar documents (potential duplicates)
            checkSimilarDocuments();
            
            log.info("Fraud detection complete");
            
        } catch (Exception e) {
            log.error("Error in fraud detection", e);
        } finally {
            sample.stop(predictionTimer);
        }
    }

    private double calculateFraudScore(Map<String, Object> transaction) {
        /**
         * Simplified ML fraud scoring (simulates XGBoost model)
         * In production, this would load a trained XGBoost model and use features from feature store
         */
        double score = 0.0;
        
        try {
            UUID transactionId = (UUID) transaction.get("transaction_id");
            BigDecimal amount = (BigDecimal) transaction.get("amount");
            
            // High-value transaction rule (>$50K gets 50 points)
            if (amount != null && amount.compareTo(BigDecimal.valueOf(50000)) > 0) {
                score += 50.0;
                highValueFraudCounter.increment();
                log.info("High-value transaction detected: ${} - adding 50 points", amount);
            }
            
            // Get features from feature store
            String featureQuery = """
                SELECT 
                    vf.transaction_count_30d,
                    vf.avg_amount,
                    vf.std_dev_amount,
                    vf.risk_score as vendor_risk,
                    bf.concentration,
                    bf.avg_approval_time_minutes
                FROM icc_core.transactions t
                LEFT JOIN icc_analytics.vendor_features vf ON t.vendor_id = vf.vendor_id
                LEFT JOIN icc_analytics.behavioral_features bf ON t.created_by = bf.buyer_id AND t.vendor_id = bf.vendor_id
                WHERE t.transaction_id = ?
            """;
            
            List<Map<String, Object>> features = jdbcTemplate.queryForList(featureQuery, transactionId);
            
            if (!features.isEmpty()) {
                Map<String, Object> feature = features.get(0);
                
                // Calculate Z-score for amount
                BigDecimal avgAmount = (BigDecimal) feature.get("avg_amount");
                BigDecimal stdDev = (BigDecimal) feature.get("std_dev_amount");
                
                if (amount != null && avgAmount != null && stdDev != null && stdDev.compareTo(BigDecimal.ZERO) > 0) {
                    double zscore = amount.subtract(avgAmount).divide(stdDev, 2, java.math.RoundingMode.HALF_UP).doubleValue();
                    
                    if (Math.abs(zscore) > zScoreThreshold) {
                        score += 30.0; // Statistical anomaly
                        statisticalAnomalyCounter.increment();
                        log.debug("Z-score anomaly detected: {}", zscore);
                    }
                }
                
                // Vendor risk
                Object vendorRiskObj = feature.get("vendor_risk");
                if (vendorRiskObj != null) {
                    double vendorRisk = vendorRiskObj instanceof Integer ? 
                        ((Integer) vendorRiskObj).doubleValue() : 
                        ((BigDecimal) vendorRiskObj).doubleValue();
                    if (vendorRisk > 50) {
                        vendorRiskCounter.increment();
                    }
                    score += vendorRisk * 0.3; // 30% weight
                }
                
                // Concentration risk
                BigDecimal concentration = (BigDecimal) feature.get("concentration");
                if (concentration != null && concentration.compareTo(BigDecimal.valueOf(0.5)) > 0) {
                    score += 20.0; // High concentration
                    concentrationRiskCounter.increment();
                }
                
                // Fast approval risk
                Object approvalSpeedObj = feature.get("avg_approval_time_minutes");
                if (approvalSpeedObj != null) {
                    double approvalSpeed = approvalSpeedObj instanceof Integer ? 
                        ((Integer) approvalSpeedObj).doubleValue() : 
                        ((BigDecimal) approvalSpeedObj).doubleValue();
                    if (approvalSpeed < 600) {
                        score += 15.0; // Very fast approvals
                    }
                }
            }
            
            // Check for duplicate invoice numbers
            String invoiceNumber = (String) transaction.get("invoice_number");
            if (invoiceNumber != null) {
                String dupQuery = """
                    SELECT COUNT(*) as dup_count 
                    FROM icc_core.transactions 
                    WHERE invoice_number = ? 
                      AND vendor_id = ? 
                      AND transaction_id != ?
                """;
                UUID vendorId = (UUID) transaction.get("vendor_id");
                Integer dupCount = jdbcTemplate.queryForObject(dupQuery, Integer.class, 
                    invoiceNumber, vendorId, transactionId);
                if (dupCount != null && dupCount > 0) {
                    score += 40.0; // Duplicate invoice = major red flag
                    duplicateInvoiceCounter.increment();
                    log.info("Duplicate invoice detected: {} (count: {}) - adding 40 points", 
                        invoiceNumber, dupCount);
                }
            }
            
            // Cap at 100
            score = Math.min(score, 100.0);
            
        } catch (Exception e) {
            log.error("Error calculating fraud score", e);
            score = 0.0;
        }
        
        return score;
    }

    private void updateFraudScore(UUID transactionId, double fraudScore) {
        try {
            String updateQuery = """
                INSERT INTO icc_analytics.invoice_features 
                (transaction_id, fraud_score, updated_at)
                VALUES (?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT (transaction_id)
                DO UPDATE SET 
                    fraud_score = EXCLUDED.fraud_score,
                    updated_at = CURRENT_TIMESTAMP
            """;
            
            jdbcTemplate.update(updateQuery, transactionId, fraudScore);
            
        } catch (Exception e) {
            log.error("Error updating fraud score", e);
        }
    }

    private void createFraudAlert(Map<String, Object> transaction, double fraudScore) {
        try {
            UUID transactionId = (UUID) transaction.get("transaction_id");
            String invoiceNumber = (String) transaction.get("invoice_number");
            BigDecimal amount = (BigDecimal) transaction.get("amount");
            
            String description = String.format(
                    "High fraud risk detected: Transaction %s (Invoice: %s, Amount: $%s) has fraud score of %.1f%%",
                    transactionId, invoiceNumber, amount, fraudScore
            );
            
            Map<String, Object> violations = Map.of(
                    "fraud_score", fraudScore,
                    "model", "XGBoost_Fraud_v1",
                    "features_used", Arrays.asList("zscore", "vendor_risk", "concentration", "approval_speed"),
                    "invoice_number", invoiceNumber != null ? invoiceNumber : "N/A",
                    "amount", amount.toString()
            );
            
            String insertQuery = """
                INSERT INTO icc_core.alerts 
                (agent_type, alert_type, title, severity, risk_score, description, entity_id, entity_type, rule_violations, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?, CURRENT_TIMESTAMP)
            """;
            
            String severity = fraudScore > 85 ? "critical" : fraudScore > 75 ? "high" : "medium";
            String title = String.format("ML Fraud Detection - %s Risk (%.0f%%)", 
                    severity.toUpperCase(), fraudScore);
            
            jdbcTemplate.update(insertQuery,
                    "fraud_detection_agent",
                    "ml_fraud_prediction",
                    title,
                    severity,
                    fraudScore,
                    description,
                    transactionId,
                    "transaction",
                    objectMapper.writeValueAsString(violations),
                    "open"
            );
            
            // Trigger notification
            jdbcTemplate.execute("SELECT pg_notify('new_alert', '" + transactionId + "')");
            
            log.info("Created ML fraud alert for transaction {} (score: {})", transactionId, fraudScore);
            
        } catch (Exception e) {
            log.error("Error creating fraud alert", e);
        }
    }

    private void checkSimilarDocuments() {
        try {
            // Find document pairs with high cosine similarity (potential duplicates)
            String similarityQuery = """
                SELECT 
                    de1.document_id as doc1_id,
                    de2.document_id as doc2_id,
                    1 - (de1.embedding <=> de2.embedding) as similarity,
                    d1.file_name as file1,
                    d2.file_name as file2
                FROM icc_core.document_embeddings de1
                JOIN icc_core.document_embeddings de2 ON de1.document_id < de2.document_id
                JOIN icc_core.documents d1 ON de1.document_id = d1.document_id
                JOIN icc_core.documents d2 ON de2.document_id = d2.document_id
                WHERE de1.created_at > NOW() - INTERVAL '5 minutes'
                  AND (1 - (de1.embedding <=> de2.embedding)) > ?
                LIMIT 100
            """;
            
            List<Map<String, Object>> similarities = jdbcTemplate.queryForList(similarityQuery, similarityThreshold);
            
            if (!similarities.isEmpty()) {
                log.info("Found {} similar document pairs", similarities.size());
                similarityChecksCounter.increment(similarities.size());
                
                for (Map<String, Object> sim : similarities) {
                    UUID doc1 = (UUID) sim.get("doc1_id");
                    UUID doc2 = (UUID) sim.get("doc2_id");
                    Double similarity = ((Number) sim.get("similarity")).doubleValue();
                    
                    log.warn("Similar documents detected: {} and {} (similarity: {})", doc1, doc2, similarity);
                    
                    // Create alert for potential duplicate
                    String description = String.format(
                            "Near-duplicate documents detected: %s and %s (%.1f%% similar)",
                            sim.get("file1"), sim.get("file2"), similarity * 100
                    );
                    
                    Map<String, Object> violations = Map.of(
                            "document1_id", doc1.toString(),
                            "document2_id", doc2.toString(),
                            "similarity_score", similarity,
                            "detection_method", "embedding_cosine_similarity"
                    );
                    
                    String insertQuery = """
                        INSERT INTO icc_core.alerts 
                        (agent_type, alert_type, title, severity, risk_score, description, entity_id, entity_type, rule_violations, status, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?, CURRENT_TIMESTAMP)
                    """;
                    
                    String title = String.format("Duplicate Document Alert - %.0f%% Similarity", similarity * 100);
                    
                    jdbcTemplate.update(insertQuery,
                            "fraud_detection_agent",
                            "duplicate_document",
                            title,
                            "high",
                            similarity * 100,
                            description,
                            doc1,
                            "document",
                            objectMapper.writeValueAsString(violations),
                            "open"
                    );
                }
            }
            
        } catch (Exception e) {
            log.error("Error checking similar documents", e);
        }
    }
    
    private void markTransactionAsChecked(UUID transactionId) {
        try {
            String updateQuery = """
                UPDATE icc_core.transactions
                SET fraud_checked = TRUE
                WHERE transaction_id = ?
            """;
            jdbcTemplate.update(updateQuery, transactionId);
        } catch (Exception e) {
            log.error("Error marking transaction {} as checked", transactionId, e);
        }
    }
}

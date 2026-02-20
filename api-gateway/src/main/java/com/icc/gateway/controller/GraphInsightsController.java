package com.icc.gateway.controller;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/graph")
@RequiredArgsConstructor
@Slf4j
public class GraphInsightsController {

    private final JdbcTemplate jdbcTemplate;

    @GetMapping("/insights")
    public ResponseEntity<List<Map<String, Object>>> getAllGraphInsights(
            @RequestParam(defaultValue = "50") int limit) {
        try {
            String query = """
                SELECT 
                    insight_id as "insightId",
                    insight_type as "insightType",
                    entity_id as "entityId",
                    entity_type as "entityType",
                    risk_score as "riskScore",
                    details,
                    detected_at as "detectedAt"
                FROM icc_analytics.graph_insights
                ORDER BY detected_at DESC
                LIMIT ?
            """;
            
            List<Map<String, Object>> insights = jdbcTemplate.queryForList(query, limit);
            return ResponseEntity.ok(insights);
        } catch (Exception e) {
            log.error("Error fetching graph insights", e);
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/insights/type/{type}")
    public ResponseEntity<List<Map<String, Object>>> getInsightsByType(
            @PathVariable String type,
            @RequestParam(defaultValue = "50") int limit) {
        try {
            String query = """
                SELECT 
                    insight_id as "insightId",
                    insight_type as "insightType",
                    entity_id as "entityId",
                    entity_type as "entityType",
                    risk_score as "riskScore",
                    details,
                    detected_at as "detectedAt"
                FROM icc_analytics.graph_insights
                WHERE insight_type = ?
                ORDER BY detected_at DESC
                LIMIT ?
            """;
            
            List<Map<String, Object>> insights = jdbcTemplate.queryForList(query, type, limit);
            return ResponseEntity.ok(insights);
        } catch (Exception e) {
            log.error("Error fetching graph insights by type", e);
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/fraud-rings")
    public ResponseEntity<List<Map<String, Object>>> getFraudRings() {
        try {
            String query = """
                SELECT 
                    insight_id as "insightId",
                    risk_score as "riskScore",
                    details,
                    detected_at as "detectedAt"
                FROM icc_analytics.graph_insights
                WHERE insight_type = 'fraud_ring'
                ORDER BY risk_score DESC, detected_at DESC
                LIMIT 20
            """;
            
            List<Map<String, Object>> insights = jdbcTemplate.queryForList(query);
            return ResponseEntity.ok(insights);
        } catch (Exception e) {
            log.error("Error fetching fraud rings", e);
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/communities")
    public ResponseEntity<List<Map<String, Object>>> getSuspiciousCommunities() {
        try {
            String query = """
                SELECT 
                    insight_id as "insightId",
                    risk_score as "riskScore",
                    details,
                    detected_at as "detectedAt"
                FROM icc_analytics.graph_insights
                WHERE insight_type = 'suspicious_community'
                ORDER BY risk_score DESC, detected_at DESC
                LIMIT 10
            """;
            
            List<Map<String, Object>> insights = jdbcTemplate.queryForList(query);
            return ResponseEntity.ok(insights);
        } catch (Exception e) {
            log.error("Error fetching suspicious communities", e);
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/approval-anomalies")
    public ResponseEntity<List<Map<String, Object>>> getApprovalAnomalies() {
        try {
            String query = """
                SELECT 
                    insight_id as "insightId",
                    entity_id as "entityId",
                    risk_score as "riskScore",
                    details,
                    detected_at as "detectedAt"
                FROM icc_analytics.graph_insights
                WHERE insight_type = 'approval_anomaly'
                ORDER BY risk_score DESC, detected_at DESC
                LIMIT 20
            """;
            
            List<Map<String, Object>> insights = jdbcTemplate.queryForList(query);
            return ResponseEntity.ok(insights);
        } catch (Exception e) {
            log.error("Error fetching approval anomalies", e);
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/circular-payments")
    public ResponseEntity<List<Map<String, Object>>> getCircularPayments() {
        try {
            String query = """
                SELECT 
                    insight_id as "insightId",
                    risk_score as "riskScore",
                    details,
                    detected_at as "detectedAt"
                FROM icc_analytics.graph_insights
                WHERE insight_type = 'circular_payment'
                ORDER BY risk_score DESC, detected_at DESC
                LIMIT 20
            """;
            
            List<Map<String, Object>> insights = jdbcTemplate.queryForList(query);
            return ResponseEntity.ok(insights);
        } catch (Exception e) {
            log.error("Error fetching circular payments", e);
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getGraphStats() {
        try {
            String query = """
                SELECT 
                    insight_type as "type",
                    COUNT(*) as "count",
                    AVG(risk_score) as "avgRiskScore",
                    MAX(risk_score) as "maxRiskScore"
                FROM icc_analytics.graph_insights
                GROUP BY insight_type
            """;
            
            List<Map<String, Object>> stats = jdbcTemplate.queryForList(query);
            return ResponseEntity.ok(Map.of(
                "stats", stats,
                "timestamp", System.currentTimeMillis()
            ));
        } catch (Exception e) {
            log.error("Error fetching graph stats", e);
            return ResponseEntity.internalServerError().build();
        }
    }
}

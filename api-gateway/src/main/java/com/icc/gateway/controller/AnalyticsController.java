package com.icc.gateway.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/analytics")
@CrossOrigin(origins = "*")
public class AnalyticsController {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @GetMapping("/metrics")
    public Map<String, Object> getMetrics(@RequestParam(defaultValue = "24h") String timeRange) {
        Map<String, Object> metrics = new HashMap<>();

        try {
            // Calculate time window based on timeRange
            String timeCondition = getTimeCondition(timeRange);

            // Total transactions in time range
            String txQuery = "SELECT COUNT(*) FROM icc_core.transactions WHERE " + timeCondition;
            Long totalTransactions = jdbcTemplate.queryForObject(txQuery, Long.class);
            metrics.put("totalTransactions", totalTransactions != null ? totalTransactions : 0);

            // Unusual transactions (high or critical alerts)
            String unusualQuery = "SELECT COUNT(DISTINCT a.entity_id) " +
                "FROM icc_core.alerts a " +
                "WHERE a.entity_type = 'transaction' " +
                "AND a.severity IN ('high', 'critical') " +
                "AND " + timeCondition.replace("created_at", "a.created_at");
            Long unusualTransactions = jdbcTemplate.queryForObject(unusualQuery, Long.class);
            metrics.put("unusualTransactions", unusualTransactions != null ? unusualTransactions : 0);

            // Verified valid (resolved alerts)
            String verifiedQuery = "SELECT COUNT(*) " +
                "FROM icc_core.alerts " +
                "WHERE status = 'resolved' " +
                "AND " + timeCondition;
            Long verifiedValid = jdbcTemplate.queryForObject(verifiedQuery, Long.class);
            metrics.put("verifiedValid", verifiedValid != null ? verifiedValid : 0);

            // Average processing time (in seconds)
            String processingQuery = "SELECT AVG(EXTRACT(EPOCH FROM (COALESCE(updated_at, created_at) - created_at))) " +
                "FROM icc_core.alerts " +
                "WHERE status IN ('resolved', 'closed') " +
                "AND updated_at IS NOT NULL " +
                "AND " + timeCondition;
            Double avgProcessingTime = jdbcTemplate.queryForObject(processingQuery, Double.class);
            metrics.put("avgProcessingSeconds", avgProcessingTime != null ? avgProcessingTime : 0);

            // Calculate fraud rate
            if (totalTransactions != null && totalTransactions > 0 && unusualTransactions != null) {
                double fraudRate = (unusualTransactions.doubleValue() / totalTransactions.doubleValue()) * 100;
                metrics.put("fraudRate", Math.round(fraudRate * 100.0) / 100.0);
            } else {
                metrics.put("fraudRate", 0.0);
            }

        } catch (Exception e) {
            metrics.put("error", e.getMessage());
        }

        return metrics;
    }

    @GetMapping("/hourly")
    public Map<String, Object> getHourlyData(@RequestParam(defaultValue = "24h") String timeRange) {
        Map<String, Object> response = new HashMap<>();

        try {
            String timeCondition = getTimeCondition(timeRange);
            
            String query = "SELECT " +
                "DATE_TRUNC('hour', a.created_at) as hour, " +
                "COUNT(CASE WHEN a.status = 'resolved' THEN 1 END) as resolved, " +
                "COUNT(CASE WHEN a.severity = 'critical' THEN 1 END) as critical, " +
                "COUNT(CASE WHEN a.status = 'open' THEN 1 END) as open_alerts " +
                "FROM icc_core.alerts a " +
                "WHERE " + timeCondition.replace("created_at", "a.created_at") + " " +
                "GROUP BY DATE_TRUNC('hour', a.created_at) " +
                "ORDER BY hour DESC " +
                "LIMIT 24";

            List<Map<String, Object>> hourlyData = jdbcTemplate.queryForList(query);
            response.put("hourlyData", hourlyData);

        } catch (Exception e) {
            response.put("hourlyData", new ArrayList<>());
            response.put("error", e.getMessage());
        }

        return response;
    }

    @GetMapping("/alert-types")
    public Map<String, Object> getTopAlertTypes(@RequestParam(defaultValue = "24h") String timeRange) {
        Map<String, Object> response = new HashMap<>();

        try {
            String timeCondition = getTimeCondition(timeRange);
            
            String query = "SELECT " +
                "alert_type, " +
                "COUNT(*) as count, " +
                "ROUND((COUNT(*) * 100.0 / SUM(COUNT(*)) OVER ()), 2) as percentage " +
                "FROM icc_core.alerts " +
                "WHERE " + timeCondition + " " +
                "GROUP BY alert_type " +
                "ORDER BY count DESC " +
                "LIMIT 10";

            List<Map<String, Object>> alertTypes = jdbcTemplate.queryForList(query);
            response.put("topAlertTypes", alertTypes);

        } catch (Exception e) {
            response.put("topAlertTypes", new ArrayList<>());
            response.put("error", e.getMessage());
        }

        return response;
    }

    @GetMapping("/verification-status")
    public Map<String, Object> getVerificationStatus() {
        Map<String, Object> response = new HashMap<>();

        try {
            // Get counts by status for today
            String query = """
                SELECT 
                    COUNT(CASE WHEN status = 'resolved' THEN 1 END) as verified_valid,
                    COUNT(CASE WHEN status = 'open' THEN 1 END) as unassigned,
                    COUNT(CASE WHEN severity = 'critical' AND status != 'resolved' THEN 1 END) as confirmed_fraud,
                    COUNT(*) as total
                FROM icc_core.alerts
                WHERE created_at >= CURRENT_DATE
                """;

            Map<String, Object> stats = jdbcTemplate.queryForMap(query);
            
            // Calculate percentages
            Long total = ((Number) stats.get("total")).longValue();
            if (total > 0) {
                Long verifiedValid = ((Number) stats.get("verified_valid")).longValue();
                Long unassigned = ((Number) stats.get("unassigned")).longValue();
                Long confirmedFraud = ((Number) stats.get("confirmed_fraud")).longValue();
                
                stats.put("verifiedValidPercent", Math.round((verifiedValid * 100.0 / total) * 100.0) / 100.0);
                stats.put("unassignedPercent", Math.round((unassigned * 100.0 / total) * 100.0) / 100.0);
                stats.put("confirmedFraudPercent", Math.round((confirmedFraud * 100.0 / total) * 100.0) / 100.0);
            }
            
            response.put("verificationStatus", stats);

        } catch (Exception e) {
            response.put("error", e.getMessage());
        }

        return response;
    }

    @GetMapping("/trends")
    public Map<String, Object> getTrends(@RequestParam(defaultValue = "7d") String timeRange) {
        Map<String, Object> response = new HashMap<>();

        try {
            String intervalString = timeRange.replace("d", " days").replace("h", " hours");
            String query = """
                SELECT 
                    DATE(created_at) as date,
                    COUNT(*) as total_alerts,
                    COUNT(CASE WHEN severity = 'critical' THEN 1 END) as critical_alerts,
                    COUNT(CASE WHEN severity = 'high' THEN 1 END) as high_alerts,
                    COUNT(CASE WHEN status = 'resolved' THEN 1 END) as resolved_alerts
                FROM icc_core.alerts
                WHERE created_at >= NOW() - INTERVAL '%s'
                GROUP BY DATE(created_at)
                ORDER BY date DESC
                """.formatted(intervalString);

            List<Map<String, Object>> trends = jdbcTemplate.queryForList(query);
            response.put("trends", trends);

        } catch (Exception e) {
            response.put("trends", new ArrayList<>());
            response.put("error", e.getMessage());
        }

        return response;
    }

    @GetMapping("/high-risk-entities")
    public Map<String, Object> getHighRiskEntities(@RequestParam(defaultValue = "5") int limit) {
        Map<String, Object> response = new HashMap<>();

        try {
            String query = """
                SELECT 
                    a.entity_id,
                    a.entity_type,
                    COUNT(*) as alert_count,
                    AVG(a.risk_score) as avg_risk_score,
                    MAX(a.risk_score) as max_risk_score,
                    COUNT(CASE WHEN a.severity = 'critical' THEN 1 END) as critical_alerts,
                    COUNT(CASE WHEN a.severity = 'high' THEN 1 END) as high_alerts,
                    MAX(a.created_at) as last_alert,
                    STRING_AGG(DISTINCT a.alert_type, ', ') as alert_types
                FROM icc_core.alerts a
                WHERE a.created_at >= NOW() - INTERVAL '7 days'
                    AND a.entity_type IN ('vendor', 'employee', 'transaction')
                GROUP BY a.entity_id, a.entity_type
                HAVING AVG(a.risk_score) >= 70
                ORDER BY avg_risk_score DESC, alert_count DESC
                LIMIT ?
                """;

            List<Map<String, Object>> entities = jdbcTemplate.queryForList(query, limit);
            response.put("highRiskEntities", entities);

        } catch (Exception e) {
            response.put("highRiskEntities", new ArrayList<>());
            response.put("error", e.getMessage());
        }

        return response;
    }

    private String getTimeCondition(String timeRange) {
        return switch (timeRange) {
            case "24h" -> "created_at >= NOW() - INTERVAL '24 hours'";
            case "7d" -> "created_at >= NOW() - INTERVAL '7 days'";
            case "30d" -> "created_at >= NOW() - INTERVAL '30 days'";
            case "90d" -> "created_at >= NOW() - INTERVAL '90 days'";
            default -> "created_at >= NOW() - INTERVAL '24 hours'";
        };
    }
}

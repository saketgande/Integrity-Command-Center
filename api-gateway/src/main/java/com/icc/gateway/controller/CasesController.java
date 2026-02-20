package com.icc.gateway.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/cases")
@CrossOrigin(origins = "*")
public class CasesController {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @GetMapping
    public Map<String, Object> getCases(
            @RequestParam(defaultValue = "all") String status,
            @RequestParam(defaultValue = "0") int offset,
            @RequestParam(defaultValue = "50") int limit
    ) {
        Map<String, Object> response = new HashMap<>();

        try {
            // Build query based on status filter
            String whereClause = "all".equals(status) ? "" : "WHERE c.status = ?";
            
            String query = """
                SELECT 
                    c.case_id,
                    c.case_number,
                    c.title,
                    c.description,
                    c.status,
                    c.priority,
                    c.assigned_to,
                    c.case_type,
                    c.created_at,
                    e.first_name || ' ' || e.last_name as assigned_to_name,
                    e.position as assigned_to_position,
                    s.specialization_type,
                    COUNT(DISTINCT a.alert_id) as alert_count,
                    SUM(CASE WHEN a.severity = 'critical' THEN 1 ELSE 0 END) as critical_alerts,
                    SUM(CASE WHEN a.severity = 'high' THEN 1 ELSE 0 END) as high_alerts
                FROM icc_core.cases c
                LEFT JOIN icc_core.alerts a ON a.case_id = c.case_id
                LEFT JOIN icc_core.employees e ON c.assigned_to = e.employee_id
                LEFT JOIN icc_core.analyst_specializations s ON e.employee_id = s.employee_id
                """ + whereClause + """
                GROUP BY c.case_id, c.case_number, c.title, c.description, c.status, 
                         c.priority, c.assigned_to, c.case_type, c.created_at, e.first_name, e.last_name, e.position, s.specialization_type
                ORDER BY c.created_at DESC
                LIMIT ? OFFSET ?
                """;

            List<Map<String, Object>> cases;
            if ("all".equals(status)) {
                cases = jdbcTemplate.queryForList(query, limit, offset);
            } else {
                cases = jdbcTemplate.queryForList(query, status, limit, offset);
            }

            // Get total count
            String countQuery = "SELECT COUNT(*) FROM icc_core.cases" + 
                               ("all".equals(status) ? "" : " WHERE status = ?");
            Long totalCount;
            if ("all".equals(status)) {
                totalCount = jdbcTemplate.queryForObject(countQuery, Long.class);
            } else {
                totalCount = jdbcTemplate.queryForObject(countQuery, Long.class, status);
            }

            response.put("cases", cases);
            response.put("total", totalCount != null ? totalCount : 0);
            response.put("offset", offset);
            response.put("limit", limit);

        } catch (Exception e) {
            response.put("cases", new ArrayList<>());
            response.put("total", 0);
            response.put("error", e.getMessage());
        }

        return response;
    }

    @GetMapping("/{caseId}")
    public Map<String, Object> getCaseById(@PathVariable String caseId) {
        Map<String, Object> response = new HashMap<>();

        try {
            String query = """
                SELECT 
                    c.*,
                    COUNT(DISTINCT a.alert_id) as alert_count
                FROM icc_core.cases c
                LEFT JOIN icc_core.alerts a ON a.case_id = c.case_id
                WHERE c.case_id = ?::uuid
                GROUP BY c.case_id
                """;

            List<Map<String, Object>> results = jdbcTemplate.queryForList(query, caseId);
            
            if (!results.isEmpty()) {
                Map<String, Object> caseData = results.get(0);
                
                // Get associated alerts
                String alertsQuery = """
                    SELECT alert_id, alert_type, title, severity, risk_score, status, created_at
                    FROM icc_core.alerts
                    WHERE case_id = ?::uuid
                    ORDER BY created_at DESC
                    """;
                List<Map<String, Object>> alerts = jdbcTemplate.queryForList(alertsQuery, caseId);
                caseData.put("alerts", alerts);
                
                response.put("case", caseData);
            } else {
                response.put("error", "Case not found");
            }

        } catch (Exception e) {
            response.put("error", e.getMessage());
        }

        return response;
    }

    @GetMapping("/stats")
    public Map<String, Object> getCaseStats() {
        Map<String, Object> stats = new HashMap<>();

        try {
            // Total cases
            Long total = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM icc_core.cases", 
                Long.class
            );
            stats.put("total", total != null ? total : 0);

            // Cases by status
            String statusQuery = """
                SELECT status, COUNT(*) as count
                FROM icc_core.cases
                GROUP BY status
                """;
            List<Map<String, Object>> statusCounts = jdbcTemplate.queryForList(statusQuery);
            
            Map<String, Integer> byStatus = new HashMap<>();
            for (Map<String, Object> row : statusCounts) {
                byStatus.put((String) row.get("status"), ((Number) row.get("count")).intValue());
            }
            stats.put("byStatus", byStatus);

            // Cases by priority
            String priorityQuery = """
                SELECT priority, COUNT(*) as count
                FROM icc_core.cases
                GROUP BY priority
                """;
            List<Map<String, Object>> priorityCounts = jdbcTemplate.queryForList(priorityQuery);
            
            Map<String, Integer> byPriority = new HashMap<>();
            for (Map<String, Object> row : priorityCounts) {
                byPriority.put(String.valueOf(row.get("priority")), ((Number) row.get("count")).intValue());
            }
            stats.put("byPriority", byPriority);

            // Average resolution time for closed cases (in hours)
            String resolutionQuery = """
                SELECT AVG(EXTRACT(EPOCH FROM (COALESCE(closed_at, resolved_at, created_at) - created_at)) / 3600) as avg_hours
                FROM icc_core.cases
                WHERE status = 'closed'
                AND closed_at IS NOT NULL
                """;
            Double avgHours = jdbcTemplate.queryForObject(resolutionQuery, Double.class);
            stats.put("avgResolutionHours", avgHours != null ? avgHours : 0);

        } catch (Exception e) {
            stats.put("error", e.getMessage());
        }

        return stats;
    }

    @PostMapping("/{caseId}/assign")
    public Map<String, Object> assignCase(
            @PathVariable String caseId,
            @RequestBody Map<String, String> assignmentData
    ) {
        Map<String, Object> response = new HashMap<>();
        
        try {
            String assignToId = assignmentData.get("assignToId");
            String assignedById = assignmentData.get("assignedById"); // Optional: who assigned it
            
            if (assignToId == null || assignToId.trim().isEmpty()) {
                response.put("error", "assignToId is required");
                return response;
            }
            
            // Update case with assignment
            String updateQuery = """
                UPDATE icc_core.cases
                SET assigned_to = ?::uuid,
                    assigned_by = ?::uuid,
                    assigned_at = CURRENT_TIMESTAMP,
                    status = CASE 
                        WHEN status = 'open' THEN 'in_progress'
                        ELSE status
                    END
                WHERE case_id = ?::uuid
                """;
            
            int rowsUpdated = jdbcTemplate.update(
                updateQuery, 
                assignToId, 
                assignedById != null ? assignedById : assignToId,  // If no assignedBy, use assignTo
                caseId
            );
            
            if (rowsUpdated > 0) {
                // Fetch the updated case details
                String query = """
                    SELECT 
                        c.case_id,
                        c.case_number,
                        c.title,
                        c.status,
                        c.assigned_to,
                        c.assigned_at,
                        e.first_name || ' ' || e.last_name as assigned_to_name,
                        e.position as assigned_to_position
                    FROM icc_core.cases c
                    LEFT JOIN icc_core.employees e ON c.assigned_to = e.employee_id
                    WHERE c.case_id = ?::uuid
                    """;
                
                List<Map<String, Object>> results = jdbcTemplate.queryForList(query, caseId);
                
                if (!results.isEmpty()) {
                    response.put("case", results.get(0));
                    response.put("success", true);
                    response.put("message", "Case successfully assigned");
                }
            } else {
                response.put("error", "Case not found");
                response.put("success", false);
            }
            
        } catch (Exception e) {
            response.put("error", e.getMessage());
            response.put("success", false);
        }
        
        return response;
    }

    @PutMapping("/{caseId}/status")
    public Map<String, Object> updateCaseStatus(
            @PathVariable String caseId,
            @RequestBody Map<String, String> statusData
    ) {
        Map<String, Object> response = new HashMap<>();
        
        try {
            String newStatus = statusData.get("status");
            
            if (newStatus == null || newStatus.trim().isEmpty()) {
                response.put("error", "status is required");
                return response;
            }
            
            // Update case status
            String updateQuery = """
                UPDATE icc_core.cases
                SET status = ?,
                    resolved_at = CASE WHEN ? = 'resolved' THEN CURRENT_TIMESTAMP ELSE resolved_at END,
                    closed_at = CASE WHEN ? = 'closed' THEN CURRENT_TIMESTAMP ELSE closed_at END
                WHERE case_id = ?::uuid
                """;
            
            int rowsUpdated = jdbcTemplate.update(updateQuery, newStatus, newStatus, newStatus, caseId);
            
            if (rowsUpdated > 0) {
                response.put("success", true);
                response.put("message", "Case status updated to: " + newStatus);
            } else {
                response.put("error", "Case not found");
                response.put("success", false);
            }
            
        } catch (Exception e) {
            response.put("error", e.getMessage());
            response.put("success", false);
        }
        
        return response;
    }
}

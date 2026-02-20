package com.icc.gateway.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/stats")
@CrossOrigin(origins = "*")
public class StatsController {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @GetMapping
    public Map<String, Object> getStats() {
        Map<String, Object> stats = new HashMap<>();

        try {
            // Get total transactions
            Long totalTransactions = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM icc_core.transactions", 
                Long.class
            );
            stats.put("totalTransactions", totalTransactions != null ? totalTransactions : 0);

            // Get unusual transactions (count distinct transactions with alerts - may be higher than total if data is stale)
            Long unusualTransactions = jdbcTemplate.queryForObject(
                "SELECT COUNT(DISTINCT entity_id) FROM icc_core.alerts WHERE entity_type = 'transaction'", 
                Long.class
            );
            // Ensure flagged never exceeds total
            if (unusualTransactions != null && totalTransactions != null && unusualTransactions > totalTransactions) {
                unusualTransactions = totalTransactions;
            }
            stats.put("unusualTransactions", unusualTransactions != null ? unusualTransactions : 0);

            // Get verified valid (resolved alerts)
            Long verifiedValid = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM icc_core.alerts WHERE status = 'resolved'", 
                Long.class
            );
            stats.put("verifiedValid", verifiedValid != null ? verifiedValid : 0);

            // Get confirmed fraud (critical alerts)
            Long confirmedFraud = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM icc_core.alerts WHERE severity = 'critical'", 
                Long.class
            );
            stats.put("confirmedFraud", confirmedFraud != null ? confirmedFraud : 0);

            // Get unassigned (open alerts)
            Long unassigned = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM icc_core.alerts WHERE status = 'open'", 
                Long.class
            );
            stats.put("unassigned", unassigned != null ? unassigned : 0);

            // Get total alerts
            Long totalAlerts = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM icc_core.alerts", 
                Long.class
            );
            stats.put("totalAlerts", totalAlerts != null ? totalAlerts : 0);

        } catch (Exception e) {
            // Return zeros if database query fails
            stats.put("totalTransactions", 0);
            stats.put("unusualTransactions", 0);
            stats.put("verifiedValid", 0);
            stats.put("confirmedFraud", 0);
            stats.put("unassigned", 0);
            stats.put("totalAlerts", 0);
        }

        return stats;
    }
}

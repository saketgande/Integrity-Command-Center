package com.icc.casemanagement.controller;

import com.icc.casemanagement.service.CaseManagementService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class HealthController {

    @Autowired
    private CaseManagementService caseManagementService;

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
                "status", "UP",
                "service", "case-management-agent",
                "port", 8093,
                "timestamp", LocalDateTime.now()
        );
    }

    @PostMapping("/trigger-processing")
    public Map<String, Object> triggerProcessing() {
        try {
            caseManagementService.processAlerts();
            return Map.of(
                    "status", "success",
                    "message", "Case management processing triggered",
                    "timestamp", LocalDateTime.now()
            );
        } catch (Exception e) {
            return Map.of(
                    "status", "error",
                    "message", e.getMessage(),
                    "timestamp", LocalDateTime.now()
            );
        }
    }
}

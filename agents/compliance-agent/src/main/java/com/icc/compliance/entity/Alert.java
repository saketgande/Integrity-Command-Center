package com.icc.compliance.entity;

import jakarta.persistence.*;
import lombok.Data;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "alerts", schema = "icc_core")
@Data
public class Alert {
    @Id
    @Column(name = "alert_id")
    @GeneratedValue(strategy = GenerationType.AUTO)
    private UUID alertId;

    @Column(name = "agent_type", length = 50, nullable = false)
    private String agentType; // compliance, fraud, document, graph

    @Column(name = "alert_type", length = 50, nullable = false)
    private String alertType;

    @Column(name = "severity", length = 20, nullable = false)
    private String severity; // low, medium, high, critical

    @Column(name = "risk_score")
    private Integer riskScore; // 0-100

    @Column(name = "title", length = 255, nullable = false)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "entity_id")
    private UUID entityId;

    @Column(name = "entity_type", length = 50)
    private String entityType; // transaction, document, vendor

    @Column(name = "rule_violations", columnDefinition = "JSONB")
    @JdbcTypeCode(SqlTypes.JSON)
    private String ruleViolations; // JSON string

    @Column(name = "status", length = 20)
    private String status; // open, investigating, resolved, false_positive

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "resolved_at")
    private LocalDateTime resolvedAt;

    @Column(name = "resolved_by")
    private UUID resolvedBy;
}

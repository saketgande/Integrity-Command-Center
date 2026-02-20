package com.icc.compliance.entity;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "policies", schema = "icc_core")
@Data
public class Policy {
    @Id
    @Column(name = "policy_id")
    private UUID policyId;

    @Column(name = "policy_name", length = 255)
    private String policyName;

    @Column(name = "rule_type", length = 50)
    private String ruleType;

    @Column(name = "rule_config", columnDefinition = "jsonb")
    private String ruleConfig;

    @Column(name = "department", length = 100)
    private String department;

    @Column(name = "is_active")
    private Boolean isActive;

    @Column(name = "created_date")
    private LocalDateTime createdDate;
    
    @Column(name = "updated_date")
    private LocalDateTime updatedDate;
}

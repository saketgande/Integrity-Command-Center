package com.icc.compliance.entity;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "transactions", schema = "icc_core")
@Data
public class Transaction {
    @Id
    @Column(name = "transaction_id")
    private UUID transactionId;

    @Column(name = "transaction_type", length = 10)
    private String transactionType; // P2P or T&E

    @Column(name = "invoice_number", length = 100)
    private String invoiceNumber;

    @Column(name = "vendor_id")
    private UUID vendorId;

    @Column(name = "employee_id")
    private UUID employeeId;

    @Column(name = "amount", precision = 15, scale = 2)
    private BigDecimal amount;

    @Column(name = "currency", length = 3)
    private String currency;

    @Column(name = "po_id")
    private UUID poId;

    @Column(name = "status", length = 20)
    private String status;

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "approved_by")
    private UUID approvedBy;

    @Column(name = "approved_at")
    private LocalDateTime approvedAt;

    @Column(name = "paid_at")
    private LocalDateTime paidAt;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;
    
    @Column(name = "category", length = 100)
    private String category;
    
    @Column(name = "compliance_checked")
    private Boolean complianceChecked = false;
}

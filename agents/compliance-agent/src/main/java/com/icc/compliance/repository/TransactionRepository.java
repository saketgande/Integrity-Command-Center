package com.icc.compliance.repository;

import com.icc.compliance.entity.Transaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Repository
public interface TransactionRepository extends JpaRepository<Transaction, UUID> {
    
    @Query(value = "SELECT * FROM icc_core.transactions WHERE created_at > :since ORDER BY created_at ASC LIMIT :limit", nativeQuery = true)
    List<Transaction> findRecentTransactions(@Param("since") LocalDateTime since, @Param("limit") int limit);
    
    @Query(value = "SELECT * FROM icc_core.transactions WHERE created_at > :since AND (compliance_checked = FALSE OR compliance_checked IS NULL) ORDER BY created_at ASC LIMIT :limit", nativeQuery = true)
    List<Transaction> findUncheckedTransactions(@Param("since") LocalDateTime since, @Param("limit") int limit);
    
    @Query(value = "SELECT COUNT(*) FROM icc_core.transactions WHERE invoice_number = :invoiceNumber AND vendor_id = :vendorId", nativeQuery = true)
    long countDuplicateInvoices(@Param("invoiceNumber") String invoiceNumber, @Param("vendorId") UUID vendorId);
    
    @Query(value = "SELECT * FROM icc_core.transactions WHERE created_by = approved_by AND approved_by IS NOT NULL AND created_at > :since LIMIT :limit", nativeQuery = true)
    List<Transaction> findSoDViolations(@Param("since") LocalDateTime since, @Param("limit") int limit);
}

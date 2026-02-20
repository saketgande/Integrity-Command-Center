package com.icc.p2p.repository;

import com.icc.p2p.entity.Transaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Repository
public interface TransactionRepository extends JpaRepository<Transaction, UUID> {

    @Query(value = "SELECT * FROM icc_core.transactions " +
            "WHERE transaction_type = 'P2P' " +
            "AND p2p_notified = FALSE " +
            "ORDER BY created_at ASC LIMIT ?1", nativeQuery = true)
    List<Transaction> findRecentP2PTransactions(int limit);

    @Query(value = "SELECT COUNT(*) FROM icc_core.transactions " +
            "WHERE transaction_type = 'P2P' AND p2p_notified = FALSE", nativeQuery = true)
    Long countUnnotifiedP2PTransactions();
}

package com.icc.p2p.service;

import com.icc.p2p.entity.Transaction;
import com.icc.p2p.repository.TransactionRepository;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

@Service
@RequiredArgsConstructor
@Slf4j
public class P2PPollingService {

    private final TransactionRepository transactionRepository;
    private final JdbcTemplate jdbcTemplate;
    private final MeterRegistry meterRegistry;

    @Value("${p2p.batch.size}")
    private int batchSize;

    private Counter processedCounter;
    private Counter errorCounter;
    private Timer pollingTimer;
    private AtomicLong lastPollCount;

    @PostConstruct
    public void init() {
        processedCounter = Counter.builder("p2p.transactions.processed")
                .description("Number of P2P transactions processed")
                .register(meterRegistry);

        errorCounter = Counter.builder("p2p.transactions.errors")
                .description("Number of P2P transaction processing errors")
                .register(meterRegistry);

        pollingTimer = Timer.builder("p2p.polling.duration")
                .description("Duration of P2P polling operations")
                .register(meterRegistry);

        lastPollCount = new AtomicLong(0);
        meterRegistry.gauge("p2p.polling.last.count", lastPollCount);

        log.info("P2P Polling Service initialized with batch size: {}", batchSize);
    }

    @Scheduled(fixedDelayString = "${p2p.polling.interval}")
    @Transactional
    public void pollTransactions() {
        pollingTimer.record(() -> {
            try {
                log.debug("Starting P2P polling cycle");

                // Get ONLY unnotified P2P transactions
                List<Transaction> newTransactions = transactionRepository
                        .findRecentP2PTransactions(batchSize);

                if (!newTransactions.isEmpty()) {
                    log.info("Fetched {} NEW P2P transactions", newTransactions.size());

                    // Process and notify each transaction ONCE
                    for (Transaction txn : newTransactions) {
                        sendNotification(txn.getTransactionId());
                        markAsNotified(txn.getTransactionId());
                        processedCounter.increment();
                    }

                    lastPollCount.set(newTransactions.size());
                } else {
                    log.debug("No new P2P transactions found");
                    lastPollCount.set(0);
                }

            } catch (Exception e) {
                log.error("Error during P2P polling: {}", e.getMessage(), e);
                errorCounter.increment();
            }
        });
    }

    private void sendNotification(UUID transactionId) {
        try {
            // Trigger PostgreSQL NOTIFY for new transaction
            String sql = "SELECT pg_notify('new_transaction', ?::text)";
            jdbcTemplate.execute(sql.replace("?", "'" + transactionId.toString() + "'"));
            log.debug("Sent notification for transaction: {}", transactionId);
        } catch (Exception e) {
            log.error("Failed to send notification for transaction {}: {}", transactionId, e.getMessage());
        }
    }
    
    private void markAsNotified(UUID transactionId) {
        try {
            String sql = "UPDATE icc_core.transactions SET p2p_notified = TRUE WHERE transaction_id = ?";
            jdbcTemplate.update(sql, transactionId);
        } catch (Exception e) {
            log.error("Failed to mark transaction {} as notified: {}", transactionId, e.getMessage());
        }
    }

    public long getProcessedCount() {
        return (long) processedCounter.count();
    }
}

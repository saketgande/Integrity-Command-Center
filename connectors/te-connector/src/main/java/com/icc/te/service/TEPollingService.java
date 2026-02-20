package com.icc.te.service;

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
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

@Service
@RequiredArgsConstructor
@Slf4j
public class TEPollingService {

    private final JdbcTemplate jdbcTemplate;
    private final MeterRegistry meterRegistry;

    @Value("${te.batch.size}")
    private int batchSize;

    private Counter processedCounter;
    private Counter errorCounter;
    private Timer pollingTimer;
    private AtomicLong lastPollCount;

    @PostConstruct
    public void init() {
        processedCounter = Counter.builder("te.transactions.processed")
                .description("Number of T&E transactions processed")
                .register(meterRegistry);

        errorCounter = Counter.builder("te.transactions.errors")
                .description("Number of T&E transaction processing errors")
                .register(meterRegistry);

        pollingTimer = Timer.builder("te.polling.duration")
                .description("Duration of T&E polling operations")
                .register(meterRegistry);

        lastPollCount = new AtomicLong(0);
        meterRegistry.gauge("te.polling.last.count", lastPollCount);

        log.info("T&E Polling Service initialized with batch size: {}", batchSize);
    }

    @Scheduled(fixedDelayString = "${te.polling.interval}")
    @Transactional
    public void pollExpenses() {
        pollingTimer.record(() -> {
            try {
                log.debug("Starting T&E polling cycle");

                // Query ONLY unnotified T&E transactions
                String sql = "SELECT transaction_id FROM icc_core.transactions " +
                        "WHERE transaction_type = 'T&E' " +
                        "AND te_notified = FALSE " +
                        "ORDER BY created_at ASC LIMIT ?";

                List<Map<String, Object>> transactions = jdbcTemplate.queryForList(
                        sql, batchSize);

                if (!transactions.isEmpty()) {
                    log.info("Fetched {} NEW T&E transactions", transactions.size());

                    // Send NOTIFY for each transaction ONCE
                    for (Map<String, Object> txn : transactions) {
                        UUID txnId = (UUID) txn.get("transaction_id");
                        sendNotification(txnId);
                        markAsNotified(txnId);
                        processedCounter.increment();
                    }

                    lastPollCount.set(transactions.size());
                } else {
                    log.debug("No new T&E transactions found");
                    lastPollCount.set(0);
                }

            } catch (Exception e) {
                log.error("Error during T&E polling: {}", e.getMessage(), e);
                errorCounter.increment();
            }
        });
    }

    private void sendNotification(UUID transactionId) {
        try {
            String sql = "SELECT pg_notify('new_expense', ?::text)";
            jdbcTemplate.execute(sql.replace("?", "'" + transactionId.toString() + "'"));
            log.debug("Sent notification for expense: {}", transactionId);
        } catch (Exception e) {
            log.error("Failed to send notification for expense {}: {}", transactionId, e.getMessage());
        }
    }
    
    private void markAsNotified(UUID transactionId) {
        try {
            String sql = "UPDATE icc_core.transactions SET te_notified = TRUE WHERE transaction_id = ?";
            jdbcTemplate.update(sql, transactionId);
        } catch (Exception e) {
            log.error("Failed to mark expense {} as notified: {}", transactionId, e.getMessage());
        }
    }
}

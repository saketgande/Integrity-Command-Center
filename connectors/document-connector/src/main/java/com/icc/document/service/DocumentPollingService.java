package com.icc.document.service;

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
public class DocumentPollingService {

    private final JdbcTemplate jdbcTemplate;
    private final MeterRegistry meterRegistry;

    @Value("${document.batch.size}")
    private int batchSize;

    private Counter processedCounter;
    private Counter errorCounter;
    private Timer pollingTimer;
    private AtomicLong lastPollCount;

    @PostConstruct
    public void init() {
        processedCounter = Counter.builder("document.processed")
                .description("Number of documents processed")
                .register(meterRegistry);

        errorCounter = Counter.builder("document.errors")
                .description("Number of document processing errors")
                .register(meterRegistry);

        pollingTimer = Timer.builder("document.polling.duration")
                .description("Duration of document polling operations")
                .register(meterRegistry);

        lastPollCount = new AtomicLong(0);
        meterRegistry.gauge("document.polling.last.count", lastPollCount);

        log.info("Document Polling Service initialized with batch size: {}", batchSize);
    }

    @Scheduled(fixedDelayString = "${document.polling.interval}")
    @Transactional
    public void pollDocuments() {
        pollingTimer.record(() -> {
            try {
                log.debug("Starting document polling cycle");

                // Query recent documents
                String sql = "SELECT document_id FROM icc_core.documents " +
                        "WHERE uploaded_at > ? " +
                        "ORDER BY uploaded_at DESC LIMIT ?";

                LocalDateTime cutoff = LocalDateTime.now().minusMinutes(5);
                List<Map<String, Object>> documents = jdbcTemplate.queryForList(
                        sql, cutoff, batchSize);

                if (!documents.isEmpty()) {
                    log.info("Fetched {} documents", documents.size());

                    // Send NOTIFY for each document
                    for (Map<String, Object> doc : documents) {
                        UUID docId = (UUID) doc.get("document_id");
                        sendNotification(docId);
                        processedCounter.increment();
                    }

                    lastPollCount.set(documents.size());
                } else {
                    log.debug("No new documents found");
                    lastPollCount.set(0);
                }

            } catch (Exception e) {
                log.error("Error during document polling: {}", e.getMessage(), e);
                errorCounter.increment();
            }
        });
    }

    private void sendNotification(UUID documentId) {
        try {
            String sql = "SELECT pg_notify('new_document', ?::text)";
            jdbcTemplate.execute(sql.replace("?", "'" + documentId.toString() + "'"));
            log.debug("Sent notification for document: {}", documentId);
        } catch (Exception e) {
            log.error("Failed to send notification for document {}: {}", documentId, e.getMessage());
        }
    }
}

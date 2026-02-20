package com.icc.gateway.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.postgresql.PGConnection;
import org.postgresql.PGNotification;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

@Service
@Slf4j
public class NotificationService {

    @Autowired
    private DataSource dataSource;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final Map<String, CopyOnWriteArrayList<SseEmitter>> channelEmitters = new ConcurrentHashMap<>();
    private final ScheduledExecutorService executor = Executors.newScheduledThreadPool(1);
    private volatile boolean listening = false;

    /**
     * Subscribe to real-time notifications for a specific channel
     */
    public SseEmitter subscribe(String channel) {
        log.info("New SSE subscription for channel: {}", channel);
        
        SseEmitter emitter = new SseEmitter(Long.MAX_VALUE); // No timeout
        
        // Add emitter to channel
        channelEmitters.computeIfAbsent(channel, k -> new CopyOnWriteArrayList<>()).add(emitter);
        
        // Start listening if not already
        if (!listening) {
            startListening();
        }
        
        // Remove emitter on completion/timeout/error
        emitter.onCompletion(() -> removeEmitter(channel, emitter));
        emitter.onTimeout(() -> removeEmitter(channel, emitter));
        emitter.onError((e) -> removeEmitter(channel, emitter));
        
        // Send initial connection message
        try {
            emitter.send(SseEmitter.event()
                    .name("connected")
                    .data("{\"message\":\"Connected to " + channel + " notifications\"}"));
        } catch (Exception e) {
            log.error("Error sending initial message", e);
        }
        
        return emitter;
    }

    /**
     * Remove emitter from channel
     */
    private void removeEmitter(String channel, SseEmitter emitter) {
        log.info("Removing SSE emitter from channel: {}", channel);
        CopyOnWriteArrayList<SseEmitter> emitters = channelEmitters.get(channel);
        if (emitters != null) {
            emitters.remove(emitter);
            if (emitters.isEmpty()) {
                channelEmitters.remove(channel);
            }
        }
    }

    /**
     * Start PostgreSQL LISTEN on multiple channels
     */
    private void startListening() {
        listening = true;
        executor.execute(() -> {
            try (Connection conn = dataSource.getConnection()) {
                PGConnection pgConn = conn.unwrap(PGConnection.class);
                
                // Listen to all channels
                try (Statement stmt = conn.createStatement()) {
                    stmt.execute("LISTEN alert_created");
                    stmt.execute("LISTEN alert_updated");
                    stmt.execute("LISTEN narrative_created");
                    stmt.execute("LISTEN high_risk_transaction");
                    log.info("Started listening to PostgreSQL NOTIFY channels");
                }
                
                // Poll for notifications
                while (listening) {
                    PGNotification[] notifications = pgConn.getNotifications(1000); // 1 second timeout
                    
                    if (notifications != null) {
                        for (PGNotification notification : notifications) {
                            handleNotification(notification);
                        }
                    }
                    
                    // Keep connection alive
                    if (!conn.isClosed()) {
                        conn.createStatement().execute("SELECT 1");
                    }
                }
                
            } catch (Exception e) {
                log.error("Error in PostgreSQL LISTEN loop", e);
                listening = false;
                // Retry after 5 seconds
                executor.schedule(this::startListening, 5, TimeUnit.SECONDS);
            }
        });
    }

    /**
     * Handle incoming PostgreSQL notification
     */
    private void handleNotification(PGNotification notification) {
        try {
            String channel = notification.getName();
            String payload = notification.getParameter();
            
            log.info("Received notification on channel '{}': {}", channel, payload);
            
            // Parse JSON payload
            JsonNode data = objectMapper.readTree(payload);
            
            // Broadcast to all subscribers of this channel
            CopyOnWriteArrayList<SseEmitter> emitters = channelEmitters.get(channel);
            if (emitters != null && !emitters.isEmpty()) {
                log.info("Broadcasting to {} subscribers", emitters.size());
                
                for (SseEmitter emitter : emitters) {
                    try {
                        emitter.send(SseEmitter.event()
                                .name(channel)
                                .data(payload));
                    } catch (Exception e) {
                        log.error("Error sending to emitter", e);
                        emitters.remove(emitter);
                    }
                }
            }
            
            // Also broadcast to "all" channel subscribers
            broadcastToAll(channel, data);
            
        } catch (Exception e) {
            log.error("Error handling notification", e);
        }
    }

    /**
     * Broadcast notification to "all" channel subscribers
     */
    private void broadcastToAll(String channel, JsonNode data) {
        CopyOnWriteArrayList<SseEmitter> allEmitters = channelEmitters.get("all");
        if (allEmitters != null && !allEmitters.isEmpty()) {
            try {
                String message = objectMapper.writeValueAsString(Map.of(
                        "channel", channel,
                        "data", data
                ));
                
                for (SseEmitter emitter : allEmitters) {
                    try {
                        emitter.send(SseEmitter.event()
                                .name(channel)
                                .data(message));
                    } catch (Exception e) {
                        log.error("Error broadcasting to 'all' channel", e);
                        allEmitters.remove(emitter);
                    }
                }
            } catch (Exception e) {
                log.error("Error creating broadcast message", e);
            }
        }
    }

    /**
     * Get number of active subscribers per channel
     */
    public Map<String, Integer> getSubscriberCounts() {
        Map<String, Integer> counts = new ConcurrentHashMap<>();
        channelEmitters.forEach((channel, emitters) -> counts.put(channel, emitters.size()));
        return counts;
    }

    /**
     * Stop listening (for graceful shutdown)
     */
    public void stopListening() {
        listening = false;
        executor.shutdown();
        // Close all emitters
        channelEmitters.values().forEach(emitters -> 
            emitters.forEach(emitter -> {
                try {
                    emitter.complete();
                } catch (Exception e) {
                    log.error("Error completing emitter", e);
                }
            })
        );
        channelEmitters.clear();
    }
}

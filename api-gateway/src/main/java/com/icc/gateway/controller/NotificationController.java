package com.icc.gateway.controller;

import com.icc.gateway.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
@Slf4j
public class NotificationController {

    private final NotificationService notificationService;

    /**
     * Subscribe to real-time notifications via Server-Sent Events (SSE)
     * 
     * Usage:
     * - All notifications: GET /api/notifications/stream
     * - Alerts only: GET /api/notifications/stream/alert_created
     * - Updates only: GET /api/notifications/stream/alert_updated
     * - Narratives: GET /api/notifications/stream/narrative_created
     * - High-risk: GET /api/notifications/stream/high_risk_transaction
     * 
     * @param channel Optional channel to subscribe to (defaults to "all")
     * @return SseEmitter for streaming events
     */
    @GetMapping(value = {"/stream", "/stream/{channel}"}, produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamNotifications(@PathVariable(required = false) String channel) {
        String subscribeChannel = (channel != null) ? channel : "all";
        log.info("Client subscribing to notification channel: {}", subscribeChannel);
        return notificationService.subscribe(subscribeChannel);
    }

    /**
     * Get current subscriber counts per channel
     * 
     * @return Map of channel names to subscriber counts
     */
    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getStats() {
        Map<String, Integer> subscriberCounts = notificationService.getSubscriberCounts();
        
        Map<String, Object> stats = Map.of(
            "subscriberCounts", subscriberCounts,
            "totalSubscribers", subscriberCounts.values().stream().mapToInt(Integer::intValue).sum(),
            "activeChannels", subscriberCounts.size()
        );
        
        return ResponseEntity.ok(stats);
    }

    /**
     * Health check for notification service
     */
    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health() {
        Map<String, Integer> subscriberCounts = notificationService.getSubscriberCounts();
        
        return ResponseEntity.ok(Map.of(
            "status", "UP",
            "service", "notification-streaming",
            "subscribers", subscriberCounts.values().stream().mapToInt(Integer::intValue).sum(),
            "channels", Map.of(
                "alert_created", subscriberCounts.getOrDefault("alert_created", 0),
                "alert_updated", subscriberCounts.getOrDefault("alert_updated", 0),
                "narrative_created", subscriberCounts.getOrDefault("narrative_created", 0),
                "high_risk_transaction", subscriberCounts.getOrDefault("high_risk_transaction", 0),
                "all", subscriberCounts.getOrDefault("all", 0)
            )
        ));
    }
}

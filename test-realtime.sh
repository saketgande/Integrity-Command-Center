# Phase 7: Real-time Streaming - Test Script

## Test 1: Check Notification Service Health
echo "=== Test 1: Notification Service Health ==="
curl -s http://localhost:8080/api/notifications/health | python3 -m json.tool
echo ""

## Test 2: Subscribe to SSE Stream (run in background)
echo "=== Test 2: Subscribing to SSE stream (background) ==="
curl -N http://localhost:8080/api/notifications/stream &
SSE_PID=$!
echo "SSE subscription started with PID: $SSE_PID"
sleep 2
echo ""

## Test 3: Insert Test Alert to Trigger NOTIFY
echo "=== Test 3: Inserting test alert to trigger notification ==="
docker exec icc-postgres psql -U icc_user -d integrity_command_center <<'EOF'
-- Insert a test alert that will trigger the NOTIFY
INSERT INTO icc_core.alerts (
    agent_type, alert_type, title, severity, risk_score,
    entity_id, entity_type, description, status, rule_violations
) VALUES (
    'test_realtime_agent',
    'test_notification',
    'REALTIME TEST: Real-time Notification Verification',
    'critical',
    99.5,
    uuid_generate_v4(),
    'test',
    'This is a test alert to verify real-time notifications via PostgreSQL NOTIFY and SSE',
    'open',
    '{"test": true, "real_time": true}'::jsonb
) RETURNING alert_id, title, created_at;
EOF
echo ""

## Test 4: Check if subscribers received the notification
sleep 2
echo "=== Test 4: Check SSE output ==="
echo "SSE stream should have received notification above"
echo ""

## Test 5: Verify trigger worked by checking recent alerts
echo "=== Test 5: Verify alert was created ==="
curl -s "http://localhost:8080/api/alerts/recent?limit=1" | python3 -c "
import sys, json
data = json.load(sys.stdin)
if data:
    alert = data[0]
    print(f\"✅ Latest Alert: {alert['title']}\")
    print(f\"   Severity: {alert['severity']}\")
    print(f\"   Risk Score: {alert['riskScore']}%\")
    print(f\"   Agent: {alert['agentType']}\")
else:
    print('❌ No alerts found')
"
echo ""

## Test 6: Clean up SSE subscription
echo "=== Test 6: Cleanup ==="
kill $SSE_PID 2>/dev/null
echo "SSE subscription terminated"
echo ""

## Test 7: Check subscriber stats
echo "=== Test 7: Final Subscriber Stats ==="
curl -s http://localhost:8080/api/notifications/stats | python3 -m json.tool
echo ""

echo "✅ Phase 7 real-time streaming tests complete!"
echo ""
echo "To manually test SSE in browser:"
echo "1. Open: http://localhost:8080/api/notifications/stream"
echo "2. Insert an alert in the database"
echo "3. Watch for real-time notification in browser"

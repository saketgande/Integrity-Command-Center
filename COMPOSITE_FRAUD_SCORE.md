# Weighted Composite Fraud Score

## Overview

The system now calculates an **Overall Fraud Score** by combining multiple fraud detection scores using intelligent weighting and bonuses. This single score (0-100) helps prioritize which transactions need immediate attention.

## Scoring Formula

```
Overall Score = (
  max(Critical) × 0.40 +
  max(High-Risk) × 0.30 +
  Isolation Forest × 0.20 +
  ML Prediction × 0.10
) × (1 + Bonus)
```

### Category Weights

| Category | Weight | Fraud Types | Reasoning |
|----------|--------|-------------|-----------|
| **Critical** | 40% | • SoD Violation<br>• Duplicate Invoice<br>• Duplicate Document | Known fraud patterns with high certainty |
| **High-Risk** | 30% | • Policy Violation<br>• Fast Approval<br>• Three-Way Mismatch | Serious violations that need review |
| **ML Anomaly** | 20% | • Isolation Forest | Statistical anomaly - may indicate novel fraud |
| **Predictive** | 10% | • ML Fraud Prediction | Predictive model assessment |

### Multi-Detection Bonuses

| Condition | Bonus | Why |
|-----------|-------|-----|
| **2 fraud types detected** | +10% | Multiple patterns suggest higher fraud likelihood |
| **3+ fraud types detected** | +20% | Very suspicious - multiple fraud indicators |
| **Rule + ML agreement** | +15% | Both rule-based AND ML flagged → high confidence |

## Example Calculations

### Example 1: Policy Violation Only

**Detected:**
- Policy Violation: 80

**Calculation:**
```
Critical: 0
High-Risk: 80
ML Anomaly: 0
Predictive: 0

Base = (0 × 0.40) + (80 × 0.30) + (0 × 0.20) + (0 × 0.10)
     = 0 + 24 + 0 + 0 = 24

Bonus = 0% (only 1 detection)

Overall Score = 24 × 1.0 = 24
Severity: LOW
```

### Example 2: Policy Violation + Isolation Forest

**Detected:**
- Policy Violation: 80
- Isolation Forest: 52

**Calculation:**
```
Critical: 0
High-Risk: 80
ML Anomaly: 52
Predictive: 0

Base = (0 × 0.40) + (80 × 0.30) + (52 × 0.20) + (0 × 0.10)
     = 0 + 24 + 10.4 + 0 = 34.4

Bonus = 10% (2 detections) + 15% (rule + ML) = 25%

Overall Score = 34.4 × 1.25 = 43
Severity: MEDIUM
```

### Example 3: Multiple Critical Fraud

**Detected:**
- Duplicate Invoice: 70
- SoD Violation: 90
- Policy Violation: 80
- Isolation Forest: 65

**Calculation:**
```
Critical: 90 (max of duplicate 70, SoD 90)
High-Risk: 80
ML Anomaly: 65
Predictive: 0

Base = (90 × 0.40) + (80 × 0.30) + (65 × 0.20) + (0 × 0.10)
     = 36 + 24 + 13 + 0 = 73

Bonus = 20% (4 detections) + 15% (rule + ML) = 35%

Overall Score = 73 × 1.35 = 98.55 → Capped at 100
Severity: CRITICAL
```

## Severity Levels

| Overall Score | Severity | Recommended Action |
|---------------|----------|-------------------|
| **80-100** | CRITICAL | Immediate investigation required - likely fraud |
| **60-79** | HIGH | Urgent review needed - suspicious patterns |
| **40-59** | MEDIUM | Review within 24 hours - potential issues |
| **1-39** | LOW | Monitor - minor concerns |
| **0** | NONE | No fraud indicators detected |

## Benefits of Composite Scoring

### 1. **Prioritization** ✅
- **Before:** "Which transaction should I review first - the one with policy violation (80) or the one with 3 different fraud types (60, 55, 50)?"
- **After:** Composite score shows the second transaction has higher overall risk due to multiple detections

### 2. **Holistic Risk Assessment** ✅
- Combines rule-based AND ML-based signals
- Recognizes that multiple weak signals can be stronger than one strong signal
- Rewards agreement between different detection methods

### 3. **Better Decision Making** ✅
- **Threshold-based routing:**
  - Score ≥ 80: Auto-escalate to senior reviewer
  - Score 60-79: Standard review queue
  - Score 40-59: Automated checks + sampling
  - Score < 40: Auto-approve with monitoring

### 4. **Audit Trail** ✅
- Shows exactly how the score was calculated
- Breakdown of each category's contribution
- Transparency for compliance/audits

### 5. **Tunable Weights** ✅
- Adjust category weights based on your fraud patterns
- Increase ML weight if you have strong ML models
- Increase critical weight if rule violations are most important

## Frontend Display

The **Overall Fraud Score** appears prominently at the top of the fraud detail view:

```
┌────────────────────────────────────────────┐
│  ┌────┐                                    │
│  │ 89 │  Overall Fraud Score               │
│  └────┘  CRITICAL RISK                     │
│                                            │
│  Weighted Composite Score                  │
│  3 fraud type(s) detected                  │
│  ✓ Rule-based + ML agreement               │
│                                            │
│  [Score Breakdown ▼]                       │
└────────────────────────────────────────────┘
```

Click "Score Breakdown" to see:
- Critical Fraud contribution
- High-Risk Patterns contribution
- ML Anomaly contribution
- Predictive ML contribution
- Base score + bonus calculation

## Configuration

### Adjusting Weights

Edit `TransactionController.java` → `calculateCompositeScore()`:

```java
// Category weights
double criticalWeight = 0.40;  // Adjust this
double highRiskWeight = 0.30;  // And this
double mlAnomalyWeight = 0.20; // And this
double predictiveWeight = 0.10; // And this

// Must sum to 1.0
```

### Adjusting Bonuses

```java
// Multi-detection bonus
if (detectionCount >= 3) {
    bonus = 0.20; // Change this
} else if (detectionCount == 2) {
    bonus = 0.10; // And this
}

// Rule + ML agreement bonus
if (hasRuleBased && hasMlBased) {
    bonus += 0.15; // And this
}
```

### Adjusting Severity Thresholds

```java
String severity;
if (finalScore >= 80) {          // Change these
    severity = "critical";
} else if (finalScore >= 60) {   // thresholds
    severity = "high";
} else if (finalScore >= 40) {   // to match
    severity = "medium";          // your needs
} else if (finalScore > 0) {
    severity = "low";
} else {
    severity = "none";
}
```

## Use Cases

### 1. Automated Routing
```
if (compositeScore >= 80) {
    route → Senior Fraud Analyst
} else if (compositeScore >= 60) {
    route → Fraud Review Queue
} else if (compositeScore >= 40) {
    route → Automated Checks
} else {
    route → Auto-Approve
}
```

### 2. Alert Prioritization
```
Critical alerts: compositeScore >= 80 → Send SMS/Page
High alerts: compositeScore >= 60 → Send email
Medium alerts: compositeScore >= 40 → Dashboard notification
Low alerts: Log only
```

### 3. SLA Management
```
Critical (80+): Review within 1 hour
High (60-79): Review within 4 hours
Medium (40-59): Review within 24 hours
Low (<40): Review within 5 days
```

### 4. Machine Learning Training
Use composite scores as training labels for new ML models:
```
High composite score (70+) → Positive fraud examples
Low composite score (<20) → Negative examples
Medium scores → Unlabeled (harder to classify)
```

## API Response

```json
{
  "transaction": { ... },
  "alerts": [ ... ],
  "documents": [ ... ],
  "compositeScore": {
    "score": 87.3,
    "severity": "critical",
    "breakdown": {
      "critical": 36.0,
      "highRisk": 24.0,
      "mlAnomaly": 13.0,
      "predictive": 0.0,
      "baseScore": 73.0,
      "bonusPercent": 20,
      "detectionCount": 3,
      "ruleAndMlAgreement": true
    }
  }
}
```

## Next Steps

### Enhancements
1. **Historical Score Tracking:** Track how composite scores change over time
2. **Score Explanation:** Natural language explanation of why score is high
3. **Custom Weighting:** Per-tenant weight configuration
4. **Score Trends:** "This transaction's score is 30% higher than similar transactions"
5. **False Positive Learning:** Adjust weights based on false positive rates

### Integrations
1. **Case Management:** Auto-create cases for high composite scores
2. **Email Alerts:** Send alerts when composite score exceeds threshold
3. **Dashboard Widgets:** Show distribution of composite scores
4. **Reporting:** Daily/weekly summaries of high-risk transactions

## Conclusion

### Is This Feature Helpful? **YES!**

**Benefits:**
1. ✅ **Single priority metric** - no more comparing 5 different scores
2. ✅ **Intelligent weighting** - combines multiple signals correctly
3. ✅ **Multi-detection bonus** - rewards when multiple fraud indicators agree
4. ✅ **Rule + ML synergy** - leverages both approaches
5. ✅ **Explainable** - shows how score was calculated
6. ✅ **Actionable** - clear severity levels for decision-making
7. ✅ **Flexible** - weights are configurable for your needs

**Before:** "This transaction has policy violation (80), isolation forest (52), and fast approval (60)... which is worse?"

**After:** "This transaction has composite score 89 (CRITICAL) - escalate immediately!"

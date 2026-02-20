# Composite Fraud Score - UI Guide

## What You'll See

### 1. Fraud Tables (List View)

**Column Header:** "Overall Score" (instead of just "Risk")

**Each Transaction Shows:**

```
┌──────────────────────────────────────────────────────┐
│ Invoice    │ Vendor      │ Amount    │ Overall Score │
├────────────┼─────────────┼───────────┼───────────────┤
│ INV123     │ Acme Corp   │ $26,415   │    ┌────┐    │
│ T&E        │             │ GBP       │    │ 87 │    │ ← Composite Score (bold, colored)
│            │             │           │    └────┘    │
│            │             │           │  3 types +ML │ ← Detection count + ML bonus
└──────────────────────────────────────────────────────┘
```

**Score Colors:**
- **Red (80-100):** CRITICAL - Immediate action required
- **Orange (60-79):** HIGH - Urgent review needed
- **Yellow (40-59):** MEDIUM - Review within 24h
- **Blue (1-39):** LOW - Monitor

**Tooltip on Hover:** Shows:
- "Composite score: 87.3"
- "3 fraud types detected"
- "Rule + ML agreement" (if both detected)
- Breakdown: "Critical: 36 • High-Risk: 24 • ML: 13"

### 2. Detail View (When You Click a Transaction)

**Large Composite Score Card** (appears at top):

```
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║    ┌────────┐                                             ║
║    │   87   │  Overall Fraud Score                        ║
║    │        │  CRITICAL RISK                              ║
║    └────────┘                                             ║
║                                                           ║
║    Weighted Composite Score                               ║
║    3 fraud type(s) detected                               ║
║    ✓ Rule-based + ML agreement                            ║
║                                                           ║
║    [ Score Breakdown ▼ ]  ← Click to expand               ║
╚═══════════════════════════════════════════════════════════╝
```

**Score Breakdown (Expandable):**

```
┌───────────────────────────────────────┬──────────────────────────────────────┐
│ Critical Fraud: 36 (40% weight)       │ High-Risk Patterns: 24 (30% weight)  │
├───────────────────────────────────────┼──────────────────────────────────────┤
│ ML Anomaly: 13 (20% weight)           │ Predictive ML: 0 (10% weight)        │
├───────────────────────────────────────┴──────────────────────────────────────┤
│ Base Score: 73                                                               │
│ + 20% bonus (multiple detections)                                            │
│ = Final Score: 87.6                                                          │
└──────────────────────────────────────────────────────────────────────────────┘
```

## What The Score Means

### Score Interpretation

| Score | Severity | Meaning | Action |
|-------|----------|---------|--------|
| **87** | CRITICAL | Multiple serious fraud indicators detected. Both rules AND ML flagged this. | **Investigate immediately** - likely fraud |
| **73** | HIGH | Strong fraud signals. Multiple patterns or high-severity violations. | **Review urgently** - very suspicious |
| **45** | MEDIUM | Moderate fraud risk. Some concerning patterns but not conclusive. | **Review within 24h** - needs attention |
| **28** | LOW | Minor concerns. Single low-risk indicator or statistical anomaly. | **Monitor** - probably legitimate |

### Example Calculations Shown in UI

#### Example 1: Policy Violation Only (Score: 24)

```
Individual Scores:
• Policy Violation: 80

Calculation Shown:
Critical:    0  (40% weight) = 0
High-Risk:   80 (30% weight) = 24
ML Anomaly:  0  (20% weight) = 0
Predictive:  0  (10% weight) = 0
                              ────
Base Score:                    24
Bonus: 0% (only 1 detection)
                              ────
Final Score: 24 (LOW)
```

**What it means:** Single rule violation. Follow up but not urgent.

#### Example 2: Policy + Isolation Forest (Score: 43)

```
Individual Scores:
• Policy Violation: 80
• Isolation Forest: 52

Calculation Shown:
Critical:    0  (40% weight) = 0
High-Risk:   80 (30% weight) = 24
ML Anomaly:  52 (20% weight) = 10.4
Predictive:  0  (10% weight) = 0
                              ────
Base Score:                    34.4
Bonus: +25% (2 detections + rule/ML agreement)
                              ────
Final Score: 43 (MEDIUM)
```

**What it means:** Rule violation PLUS ML flagged it = higher confidence. Review within 24h.

#### Example 3: Multiple Critical Fraud (Score: 98)

```
Individual Scores:
• Duplicate Invoice: 70
• SoD Violation: 90
• Policy Violation: 80
• Isolation Forest: 65

Calculation Shown:
Critical:    90 (40% weight) = 36  ← SoD is critical
High-Risk:   80 (30% weight) = 24  ← Policy is high-risk
ML Anomaly:  65 (20% weight) = 13  ← ML detected too
Predictive:  0  (10% weight) = 0
                              ────
Base Score:                    73
Bonus: +35% (4 detections + rule/ML agreement)
                              ────
Final Score: 98 (CRITICAL)
```

**What it means:** Multiple serious fraud patterns + ML agreement = very high confidence. **INVESTIGATE IMMEDIATELY.**

## Visual Indicators in Tables

### Detection Count Badge

```
┌────┐
│ 87 │  ← Composite Score (large, bold)
└────┘
3 types +ML  ← Shows number of fraud types + ML bonus
```

**What "3 types +ML" means:**
- **3 types:** Three different fraud detection methods flagged this (e.g., duplicate invoice + policy violation + isolation forest)
- **+ML:** At least one ML-based detector (Isolation Forest or ML Prediction) agreed with rule-based detectors
- This adds **+15% bonus** to the score because multiple independent systems agree = higher confidence

### Hover Tooltips

**On Score Badge:**
```
Composite score: 87.3
3 fraud types detected
Rule + ML agreement
```

**On Detection Count:**
```
Critical: 36  •  High-Risk: 24  •  ML: 13
(Shows contribution from each category)
```

## Why This Is Helpful

### Before Composite Score:

```
Transaction A: Policy Violation (80)
Transaction B: Duplicate Invoice (70), Fast Approval (60), Isolation Forest (52)

Which is worse? 🤔
```

You had to manually compare and decide.

### After Composite Score:

```
Transaction A: Overall Score 24 (LOW)
  • Single detection, no ML agreement

Transaction B: Overall Score 89 (CRITICAL)  ← THIS ONE IS WORSE!
  • 3 detections, rule + ML agreement
  • Critical fraud (28) + High-risk (18) + ML (10) = 56 base
  • +35% bonus (multiple detections + agreement) = 89
```

**Clear answer:** Transaction B is much higher risk despite lower individual scores!

## Sorting & Filtering

### Table Sorting (Future Enhancement)

Click "Overall Score" column header to sort by composite score:
- Highest scores first (most urgent)
- Lowest scores last (least urgent)

### Quick Actions (Future Enhancement)

Based on composite score thresholds:
- **Score ≥ 80:** "Escalate to Senior Analyst" button
- **Score 60-79:** "Add to Review Queue" button
- **Score 40-59:** "Schedule Review" button
- **Score < 40:** "Mark as Low Priority" button

## FAQs

### Q: Why is the composite score different from individual fraud scores?

**A:** The composite score **combines** multiple scores using weights and bonuses:
- Critical fraud patterns weighted 40%
- High-risk patterns weighted 30%
- ML anomalies weighted 20%
- Predictive ML weighted 10%
- Plus bonuses for multiple detections

Example: Policy violation (80) alone = composite score 24 (only 30% weight)

### Q: What does "+ML" mean?

**A:** It means both rule-based detectors (Compliance Agent, Fraud Detection Agent) AND ML-based detectors (Isolation Forest, ML Prediction) flagged this transaction. This agreement between different methods adds **+15% to the score** because it increases confidence.

### Q: Can I customize the weights?

**A:** Yes! Edit `TransactionController.java` or `AlertController.java` → `calculateCompositeScore()` method to adjust:
- Category weights (currently 40/30/20/10)
- Bonus percentages (currently +10/20/15%)
- Severity thresholds (currently 80/60/40)

### Q: Why does a transaction with one high score (80) sometimes have a lower composite score than one with multiple medium scores?

**A:** Because:
1. **Weights matter:** A single high-risk violation (80) × 30% weight = only 24 points
2. **Multiple detections get bonuses:** Three medium scores (50, 50, 50) across different categories = higher base score + bonuses for agreement

This is intentional - multiple independent fraud signals are more reliable than a single signal.

### Q: What if a transaction has no composite score?

**A:** Either:
- No fraud detected (score = 0, severity = none)
- Legacy data (document-only records without transaction row)
- API error (check logs)

## Testing

### How to Verify It's Working

1. **Check Tables:** Look for "Overall Score" column with large colored badges
2. **Hover Over Scores:** Should show tooltip with calculation details
3. **Click Transaction:** Should see large composite score card at top
4. **Expand Breakdown:** Click "Score Breakdown" to see full calculation
5. **Compare:** Transactions with more detections should have higher composite scores

### Expected Behavior

```
Single fraud type (policy violation 80):
  → Composite ≈ 24 (LOW)

Two fraud types (policy 80 + isolation 52):
  → Composite ≈ 43 (MEDIUM)
  → Has "+ML" badge

Three+ fraud types (duplicate 70 + policy 80 + isolation 65):
  → Composite ≈ 89 (CRITICAL)
  → Has "+ML" badge
```

## Rebuild & Deploy

```bash
# Rebuild backend with composite score calculation
docker-compose up -d --build api-gateway

# Rebuild frontend with new UI
docker-compose up -d --build frontend

# Verify
docker-compose logs api-gateway | grep "composite"
docker-compose logs frontend | grep "composite"
```

Then refresh browser and check the Fraud Transactions page!

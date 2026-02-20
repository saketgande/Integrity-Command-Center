# Alert Detail Page - Complete Fraud Analysis

## Overview

The Alert Detail Page provides comprehensive information about individual alerts, including transaction data, fraud analysis, documents, AI narratives, and composite fraud scoring.

## Features

### 1. **Navigation**
- Click any alert from:
  - Dashboard → Recent Alerts table
  - Alerts page → Main alerts table
  - Notifications page → Recent notifications list
- Back button returns to previous page

### 2. **Alert Overview Cards**
- **Severity**: Visual badge showing alert severity (critical, high, medium, low)
- **Risk Score**: Large numeric display with color coding
- **Status**: Current alert status (open, investigating, resolved, closed)
- **Created**: Relative time ("2 hours ago") + full timestamp

### 3. **Tabbed Interface**

#### **Overview Tab**
Shows the main alert information and summary:

- **Alert Information**
  - Alert ID (UUID)
  - Alert Type (formatted, e.g., "Policy Violation")
  - Agent Type (compliance, ml, detection)
  - Entity Type (transaction, vendor, employee)
  - Description

- **AI-Generated Narrative**
  - Full narrative from LLM (Llama 3.2)
  - Shows which model generated it
  - Provides context and recommendations

- **Composite Fraud Score**
  - Overall fraud score (0-100)
  - Severity classification
  - Base score + bonus points breakdown
  - Individual category scores:
    - Critical Fraud Score (SoD violations, duplicates)
    - High Risk Score (policy violations, fast approvals)
    - ML Anomaly Score (Isolation Forest)
    - Predictive Score (ML fraud prediction)
  - Detection indicators:
    - ✓ Critical fraud pattern detected
    - ✓ Rule & ML agreement
    - ✓ Multiple detection types

#### **Transaction Details Tab**
Complete structured transaction information:

- **Transaction Information**
  - Transaction ID
  - Type (P2P, Invoice, Payment)
  - Invoice number
  - Amount (formatted with currency)
  - Status (approved, rejected, pending)
  - Created/Approved timestamps
  - Description

- **Vendor Information**
  - Vendor name
  - Vendor code
  - Vendor ID

- **Employee Information**
  - Employee name
  - Department
  - Created by
  - Approved by

#### **Fraud Analysis Tab**
All detected fraud patterns for this transaction:

- **Detection List**
  - Each fraud pattern shown in a card:
    - Fraud type name
    - Severity badge
    - Individual risk score (0-100)
    - Description
    - AI narrative for this specific detection
    - Rule violations (JSON formatted)

- **Policy Rule Details**
  - Violated policy ID
  - Rule type
  - Policy name
  - Rule configuration (JSON)

#### **Documents Tab**
Associated documents and OCR data:

- **Document Cards**
  - File icon and name
  - File type badge (PDF, PNG, JPEG)
  - File size
  - OCR status (completed, pending, failed)
  - View button
  
- **Extracted Text (OCR)**
  - Full text extracted from documents
  - Truncated with "..." if > 500 characters
  - Scrollable container
  - Searchable content

- **Empty State**
  - Shows when no documents are attached
  - Clear messaging

#### **Timeline Tab**
Chronological view of all fraud detections:

- **Timeline Items**
  - Visual timeline with connecting lines
  - Each detection shows:
    - Icon badge
    - Fraud type
    - Severity badge
    - Description
    - Relative time ("2 hours ago")
    - Risk score
    - Agent type badge
  - Sorted by creation time (newest first)

### 4. **Action Buttons**
- **Export**: Download alert details (header, future implementation)
- **Take Action**: Primary action button for responding to alert

## Data Sources

### Backend Endpoints Used

1. **Get Alert by ID**
   - Endpoint: `GET /api/alerts/{id}`
   - Returns: Single alert with basic details

2. **Get Fraud Detail**
   - Endpoint: `GET /api/transactions/{transactionId}/fraud-detail`
   - Returns: Comprehensive fraud analysis including:
     - Transaction data (with vendor and employee joins)
     - All alerts for this transaction
     - Documents with OCR text
     - Composite fraud score calculation

### Composite Fraud Score Algorithm

The backend calculates a weighted composite score using:

**Category Weights:**
- Critical fraud: 40% (SoD violations, duplicates)
- High risk: 30% (policy violations, fast approvals)
- ML anomaly: 20% (Isolation Forest)
- Predictive: 10% (ML fraud prediction)

**Bonus Points (capped at +20):**
- +5 for 2 detection types
- +10 for 3+ detection types
- +10 for Rule + ML agreement
- +15 for critical fraud pattern

**Formula:**
```
Final Score = min(100, Base Score + Bonus Points)
Base Score = max(all category scores)
```

**Severity Levels:**
- Critical: ≥75 (immediate action required)
- High: ≥60 (manual review required)
- Medium: ≥40 (review if time permits)
- Low: >0 (monitor only)
- None: 0 (no fraud detected)

## UI Design Features

### Color Coding
- **Critical**: Red destructive theme
- **High**: Orange warning theme
- **Medium**: Blue chart theme
- **Low**: Gray muted theme

### Responsive Layout
- Cards adapt to screen size
- Tabs stack on mobile
- Tables scroll horizontally on small screens

### Interactive Elements
- **Hover states** on all clickable items
- **Cursor pointer** for navigation
- **Smooth transitions** between states
- **Loading states** while fetching data

### Visual Hierarchy
- Large fraud scores for quick scanning
- Badges for categorical data
- Separated sections with dividers
- Collapsible/expandable sections via tabs

## Example Use Cases

### 1. Investigating a Policy Violation
1. User sees high-risk alert on dashboard
2. Clicks alert row → Opens detail page
3. **Overview tab**: Reads AI narrative explaining the violation
4. **Transaction Details tab**: Checks amount ($20,670), vendor (Simmons LLC)
5. **Fraud Analysis tab**: Reviews specific policy violated (High Amount Approval Required)
6. **Timeline tab**: Sees this triggered 2 different policy violations
7. Decision: Transaction requires manager approval before processing

### 2. Reviewing a Document Fraud
1. Alert triggered for duplicate invoice
2. Opens alert detail page
3. **Documents tab**: Reviews uploaded invoice PDF
4. Reads OCR extracted text
5. Compares with narrative mentioning another invoice with same number
6. **Fraud Analysis tab**: Confirms "Duplicate Invoice" detection
7. Decision: Block transaction, flag vendor for review

### 3. Understanding Composite Scores
1. Alert shows risk score of 85 (critical)
2. Opens **Overview tab** → Composite Fraud Score
3. Sees breakdown:
   - Base Score: 80 (from policy violation)
   - Bonus: +5 (2 detection types)
   - Final: 85
4. Checks indicators:
   - ✓ Multiple detection types (2)
   - ✗ No critical fraud pattern
   - ✗ No Rule & ML agreement
5. **Fraud Analysis tab**: Confirms 2 policy violations detected
6. Decision: High priority, but not critical fraud pattern

## Technical Implementation

### File Location
```
/app/alerts/[id]/page.tsx
```

### Key Dependencies
- Next.js App Router (dynamic routes)
- React Server Components
- Radix UI Tabs
- Lucide React icons
- date-fns (date formatting)
- shadcn/ui components

### State Management
- `useState` for alert data and fraud details
- `useEffect` for data fetching
- `useRouter` for navigation
- `useParams` for route parameters

### Error Handling
- Loading states while fetching
- "Alert not found" state for invalid IDs
- "No data available" states for missing related data
- Try-catch blocks for API errors

## Future Enhancements

1. **Export Functionality**
   - PDF export of full alert details
   - CSV export for batch analysis
   - Email alert details to team

2. **Action Workflows**
   - Assign to investigator
   - Change status (open → investigating → resolved)
   - Add comments/notes
   - Escalate to supervisor
   - Mark as false positive

3. **Document Viewer**
   - Inline PDF viewer
   - Image preview
   - OCR text highlighting
   - Side-by-side comparison

4. **Related Alerts**
   - Show alerts for same vendor
   - Show alerts for same employee
   - Show alerts with similar patterns
   - Graph visualization of relationships

5. **Risk Score Explanation**
   - Interactive breakdown of score calculation
   - "Why this score?" tooltip
   - Historical score changes
   - Peer comparison (similar transactions)

6. **Real-time Updates**
   - WebSocket connection for live updates
   - Auto-refresh when status changes
   - Notifications for new comments
   - Collaborative investigation mode

## Testing

To test the alert detail page:

1. **Start the system**:
   ```bash
   cd /Users/saketgande/Desktop/Integrity_Command_Center
   ./START_SYSTEM.sh
   ```

2. **Open dashboard**: http://localhost:3003

3. **Click any alert** from:
   - Dashboard Recent Alerts table
   - Alerts page (http://localhost:3003/alerts)
   - Notifications page (http://localhost:3003/notifications)

4. **Verify all tabs load**:
   - Overview (alert info, narrative, composite score)
   - Transaction Details (transaction, vendor, employee)
   - Fraud Analysis (all fraud patterns)
   - Documents (uploaded files + OCR)
   - Timeline (chronological detections)

5. **Test interactions**:
   - Back button navigation
   - Tab switching
   - Responsive layout (resize browser)
   - Data formatting (numbers, dates, JSON)

## API Response Examples

### Alert Detail Response
```json
{
  "alertId": "0722a584-3ab4-40ec-9281-b1af221aad43",
  "agentType": "compliance",
  "alertType": "policy_violation",
  "title": "POLICY VIOLATION",
  "severity": "high",
  "riskScore": 80,
  "description": "Transaction requires manager approval but is missing",
  "entityId": "79f2b5a8-9faf-4d1c-8700-17d5497d8166",
  "entityType": "transaction",
  "ruleViolations": {...},
  "status": "open",
  "createdAt": "2026-02-10T12:20:53.403+00:00",
  "narrative": "High-risk alert detected...",
  "narrativeGeneratedBy": "llama3.2:1b"
}
```

### Fraud Detail Response
```json
{
  "transaction": {
    "transactionId": "4feb0a85-e56e-422b-97ef-b28dd58bff4f",
    "transactionType": "P2P",
    "invoiceNumber": "INV202602102824",
    "amount": 20670.11,
    "currency": "USD",
    "vendorName": "Simmons LLC",
    "employeeName": "Danielle Wright",
    ...
  },
  "alerts": [
    {
      "alertType": "policy_violation",
      "severity": "high",
      "riskScore": 80,
      "narrative": "...",
      ...
    }
  ],
  "documents": [],
  "compositeScore": {
    "score": 85.0,
    "severity": "critical",
    "breakdown": {
      "baseScore": 80.0,
      "bonusPoints": 5.0,
      "detectionCount": 2,
      "hasCriticalFraud": false,
      "ruleAndMlAgreement": false,
      ...
    }
  }
}
```

---

**Last Updated**: February 10, 2026
**Version**: 1.0.0
**Status**: ✅ Production Ready

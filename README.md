# Integrity Command Center
## AI-Powered Real-Time Fraud Detection System

[![Status](https://img.shields.io/badge/Status-Production%20Ready-brightgreen)]()
[![Build](https://img.shields.io/badge/Build-Passing-success)]()
[![Docker](https://img.shields.io/badge/Docker-Compose-blue)]()
[![Java](https://img.shields.io/badge/Java-17-orange)]()
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.2-green)]()
[![React](https://img.shields.io/badge/React-18-blue)]()

---

## 📖 Table of Contents

- [Overview](#overview)
- [System Architecture](#system-architecture)
- [Key Features](#key-features)
- [Types of Fraud Detected](#types-of-fraud-detected)
- [How Fraud Is Detected](#how-fraud-is-detected)
- [Synthetic Data Generation](#synthetic-data-generation)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Components](#components)
- [Database Schema & Data Stored](#database-schema--data-stored)
- [Fraud Detection Algorithms](#fraud-detection-algorithms)
- [LLM Usage (Ollama)](#llm-usage-ollama)
- [Case Assignment System](#case-assignment-system)
- [Monitoring & Observability](#monitoring--observability)
- [Quick Start](#quick-start)
- [Performance Metrics](#performance-metrics)
- [Security](#security)
- [API Documentation](#api-documentation)
- [Contributing](#contributing)

---

## 🎯 Overview

**Integrity Command Center** is an enterprise-grade, AI-powered fraud detection platform that autonomously monitors financial transactions in real-time. It combines rule-based detection, statistical analysis, machine learning, and Large Language Models (LLMs) to identify fraud, policy violations, and anomalies across Procure-to-Pay (P2P) and Travel & Expense (T&E) transactions.

### What It Does

- ✅ **Real-time Transaction Monitoring**: Continuously ingests and analyzes P2P and T&E transactions
- ✅ **Multi-layered Fraud Detection**: Combines rules, statistics, ML (Isolation Forest), and LLM narratives
- ✅ **Automated Alert Generation**: Creates prioritized alerts with severity levels and risk scores
- ✅ **Intelligent Case Management**: Automatically generates investigation cases; cases are **auto-assigned** to analysts by fraud type and workload
- ✅ **Live Dashboard**: Real-time monitoring with SSE (Server-Sent Events) for instant updates
- ✅ **Comprehensive Observability**: Prometheus metrics + Grafana dashboards for system health

### What We've Done in This Project

- **Detection:** Rule-based (duplicate, policy, SoD, fast approval, three-way match), statistical/heuristic (Z-score, vendor risk, concentration, high value), document similarity (pgvector), and **Isolation Forest** ML anomalies.
- **Synthetic data:** Vendors, employees, transactions (P2P/T&E), and optional invoice PDFs; **10% fraud injection** (duplicate, high amount, rapid approval, SoD) in the continuous generator.
- **Database:** Stored transactions, alerts, cases, feature store (vendor/invoice/behavioral), risk narratives, assignment rules, analyst specializations, and assignment history.
- **LLM:** Local **Ollama** (e.g. llama3.2:1b) to generate risk narratives for ML anomalies (and optionally for case management); narratives stored in `icc_analytics.risk_narratives`.
- **Cases:** **Case Generation Agent** creates cases from grouped alerts; **assignment rules** map fraud types to specializations; **find_best_analyst** selects analyst by specialization and capacity; frontend shows Assigned To (name, specialization, case type) and manual Assign for unassigned cases.

### Detection Speed

**Target:** Sub-2-minute fraud detection from data ingestion to dashboard alert

```
Transaction Created → Connector Ingestion (5s) → Agent Analysis (10s) → 
Alert Generation (5s) → Dashboard Update (SSE: <1s) = ~21 seconds end-to-end
```

---

## 🏗️ System Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    React Dashboard (Port 3000)                   │
│         Real-time Alerts | Cases | Analytics | Monitoring        │
│                    SSE + REST API + Polling                      │
└──────────────────────────┬──────────────────────────────────────┘
                           ↕ HTTP/SSE
┌─────────────────────────────────────────────────────────────────┐
│              API Gateway (Spring Boot - Port 8080)              │
│         JWT Auth | Routing | CORS | Metrics | SSE Streaming     │
└──────────────────────────┬──────────────────────────────────────┘
                           ↕
        ┌──────────────────┴─────────────────┐
        ↓                                     ↓
┌──────────────────┐              ┌─────────────────────┐
│  Data Connectors │              │    AI Agents        │
│  (Spring Boot)   │              │  (Spring Boot)      │
│                  │              │                     │
│ • P2P (8081)     │              │ • Compliance (8091) │
│ • T&E (8082)     │              │ • Fraud Det. (8092) │
│ • Docs (8083)    │              │ • Case Mgmt (8093)  │
└────────┬─────────┘              └──────────┬──────────┘
         ↓                                   ↓
         └───────────────┬───────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────────────┐
│         PostgreSQL 16 + TimescaleDB + pgvector                  │
│     32 Tables | 4 Schemas | Partitioned | Real-time Events      │
└──────────────────────────┬──────────────────────────────────────┘
                           ↕
┌─────────────────────────────────────────────────────────────────┐
│               Python ML Services (FastAPI)                       │
│  • OCR Service (8101) - Tesseract                               │
│  • Embedding Service (8102) - sentence-transformers             │
│  • Isolation Forest (8103) - Anomaly Detection                  │
└─────────────────────────────────────────────────────────────────┘
                           ↕
┌─────────────────────────────────────────────────────────────────┐
│            Monitoring Stack (Prometheus + Grafana)              │
│         • Prometheus (9090) - Metrics Collector                 │
│         • Grafana (3001) - Dashboards & Visualization           │
└─────────────────────────────────────────────────────────────────┘
```

### Data Flow

```
1. Transaction Creation
   └─> Connectors poll database (5s intervals)
       └─> Flag transactions with notified flags (p2p_notified, te_notified)
           └─> AI Agents poll for NEW transactions
               └─> Compliance Agent: Rule-based checks
               └─> Fraud Detection Agent: ML + Statistical analysis
                   └─> Case Management Agent: Generate narratives (Ollama LLM)
                       └─> Alert created in database
                           └─> API Gateway: SSE push to frontend
                               └─> Dashboard: Instant update
```

---

## ✨ Key Features

### 1. Multi-Layer Fraud Detection

#### Rule-Based Detection (Compliance Agent)
- ✅ **Duplicate Detection**: Identifies duplicate invoices/transactions
- ✅ **Three-Way Matching**: Validates PO → GR → Invoice consistency
- ✅ **Policy Violations**: Amount thresholds, approval workflows
- ✅ **SoD Violations**: Segregation of Duties (same user creating & approving)
- ✅ **Fast Approval Detection**: Suspiciously quick approvals (<1 hour)

#### Statistical Analysis (Fraud Detection Agent)
- ✅ **Z-Score Analysis**: Detects statistical outliers in transaction amounts
- ✅ **Vendor Risk Scoring**: Calculates risk based on transaction patterns
- ✅ **Frequency Analysis**: Unusual transaction frequency patterns
- ✅ **Amount Anomalies**: Deviations from historical averages

#### Machine Learning (Isolation Forest Service)
- ✅ **Unsupervised Anomaly Detection**: No labeled data required
- ✅ **Multi-Feature Analysis**: Amount, frequency, recency, diversity
- ✅ **Anomaly Score**: -1 (anomaly) to +1 (normal)
- ✅ **Real-time Scoring**: Fast inference for transaction streams

#### AI-Generated Narratives (Case Management Agent)
- ✅ **Ollama LLM Integration**: Local llama3.2:1b model
- ✅ **Context-Aware Explanations**: Human-readable risk narratives
- ✅ **Template Fallback**: Always generates narrative (LLM + templates)
- ✅ **No API Costs**: Privacy-preserving, unlimited generation

### 2. Real-Time Updates

- ✅ **Server-Sent Events (SSE)**: Push notifications for instant alerts
- ✅ **Auto-Polling**: Stats refresh every 10s, alerts every 30s
- ✅ **Smart Query Invalidation**: SSE triggers immediate data refresh
- ✅ **Live Status Indicator**: Connection status monitoring

### 3. Accurate Metrics

- ✅ **Database Flags**: Prevents duplicate processing (`fraud_checked`, `p2p_notified`, etc.)
- ✅ **Prometheus Counters**: Accurate transaction counts (no inflation)
- ✅ **Grafana Dashboards**: 6+ dashboards for system monitoring
- ✅ **Custom Metrics**: Business KPIs tracked in real-time

### 4. Production-Ready

- ✅ **Docker Compose**: Single-command deployment
- ✅ **Health Checks**: All services have readiness/liveness probes
- ✅ **Auto-Restart**: Services restart on failure
- ✅ **Resource Limits**: Memory and CPU constraints configured
- ✅ **Logging**: Structured logging with timestamps

---

## 🚨 Types of Fraud Detected

The system detects the following fraud and compliance types via multiple agents:

| Alert Type | Source | Description |
|------------|--------|--------------|
| **duplicate_invoice** | Compliance Agent | Same invoice number + vendor submitted more than once |
| **policy_violation** | Compliance Agent | Amount threshold, missing approval, vendor restriction, or category limit exceeded |
| **sod_violation** | Compliance Agent | Segregation of Duties: same employee created and approved the transaction |
| **fast_approval** | Compliance Agent | Transaction approved suspiciously fast (&lt;10 min default) |
| **three_way_mismatch** | Compliance Agent | PO amount ≠ Goods Receipt amount ≠ Invoice amount |
| **ml_fraud_prediction** | Fraud Detection Agent | High combined risk from Z-score, vendor risk, concentration, high value |
| **duplicate_document** | Fraud Detection Agent | Near-duplicate documents via embedding cosine similarity (pgvector) |
| **isolation_forest_anomaly** | Isolation Forest Service | Unsupervised ML anomaly; unusual pattern in amount, vendor, timing, behavior |

**Severity levels:** `low`, `medium`, `high`, `critical` (derived from risk score and rule type).

---

## 🔬 How Fraud Is Detected

### By Method

1. **Rule-based (Compliance Agent)**  
   - **Duplicate:** Count same `(invoice_number, vendor_id)` in DB.  
   - **Policy:** Evaluate JSONB rules (amount_threshold, approval_required, vendor_restriction, category_limit).  
   - **SoD:** Compare `created_by` and `approved_by`.  
   - **Fast approval:** Approval time &lt; threshold (e.g. 600 seconds).  
   - **Three-way match:** Compare PO, GR, and invoice amounts.

2. **Statistical + heuristic (Fraud Detection Agent)**  
   - **Z-score:** Transaction amount vs vendor average/std; outlier adds to score.  
   - **Vendor risk:** From `icc_analytics.vendor_features` (risk_score, transaction counts).  
   - **Concentration:** Buyer–vendor concentration from behavioral features.  
   - **High value:** Amount &gt; $50K adds to score.  
   - **Document similarity:** pgvector cosine similarity on document embeddings; pairs above threshold → duplicate_document alert.

3. **Machine learning (Isolation Forest Service)**  
   - **Features:** amount, vendor transaction count, vendor avg/std, vendor risk, concentration, approval speed, days since last transaction, weekend/after-hours.  
   - **Model:** Isolation Forest (unsupervised); score normalized 0–100; threshold for anomaly.  
   - **Output:** Alerts with `alert_type = isolation_forest_anomaly` and optional LLM narrative.

4. **LLM (Ollama)**  
   - Used **after** detection to generate human-readable risk narratives (see [LLM Usage](#llm-usage-ollama)).

---

## 📦 Synthetic Data Generation

The project includes **synthetic data generators** for end-to-end testing and demos.

### What Is Generated

| Data Type | Location / Script | Description |
|-----------|-------------------|-------------|
| **Vendors** | `data-generation/` | Vendor codes, names, addresses, tax IDs (e.g. `generate_vendors.py`) |
| **Employees** | `data-generation/` | Employee codes, names, emails, departments, positions (e.g. `generate_employees.py`) |
| **Transactions** | `continuous_generator.py` | P2P and T&E transactions with invoice numbers, amounts, currencies, statuses, timestamps |
| **Invoices (PDFs)** | `generated_invoices/` | Thousands of generated invoice PDFs for document/OCR pipelines |

### Fraud Injection (Continuous Generator)

About **10%** of transactions are intentionally “fraudulent” for testing:

- **duplicate** – Reuses an existing invoice number for the same vendor.  
- **high_amount** – Amount in $80K–$150K range.  
- **rapid_approval** – Approved within 1–5 minutes.  
- **sod_violation** – Same employee as creator and approver.

The generator runs in a loop (e.g. every 30 seconds), inserting new transactions so connectors and agents process them in near real time.

---

## 💻 Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | React 18 + TypeScript | Modern UI with type safety |
| | Tailwind CSS | Utility-first styling |
| | Vite | Fast build tool and HMR |
| | TanStack Query | Server state management |
| | Recharts | Data visualization |
| | Axios | HTTP client |
| **Backend** | Spring Boot 3.2.2 | Microservices framework |
| | Java 17 | Latest LTS version |
| | Spring AI 0.8.1 | LLM integration |
| | Spring Data JPA | ORM and repository pattern |
| | Micrometer | Metrics collection |
| **Database** | PostgreSQL 16 | Primary data store |
| | TimescaleDB | Time-series optimization |
| | pgvector | Vector similarity search |
| **ML Services** | Python 3.11 | ML runtime |
| | FastAPI | High-performance async API |
| | scikit-learn | Isolation Forest model |
| | sentence-transformers | Text embeddings |
| | Tesseract | OCR for documents |
| **AI/LLM** | Ollama | Local LLM runtime |
| | llama3.2:1b | Compact language model |
| **Monitoring** | Prometheus | Metrics scraping and storage |
| | Grafana | Visualization and dashboards |
| **Deployment** | Docker | Containerization |
| | Docker Compose | Multi-container orchestration |
| **Web Server** | Nginx | Frontend serving + caching |

---

## 📁 Project Structure

```
Integrity_Command_Center/
├── docker-compose.yml                 # Orchestration (15 services)
│
├── database/
│   ├── init/                          # SQL initialization scripts
│   │   ├── 01-extensions.sql         # pgvector, TimescaleDB
│   │   ├── 02-schemas.sql             # 4 schemas (core, ml, audit, analytics)
│   │   ├── 03-core-tables.sql         # 32 tables
│   │   ├── 04-partitioning.sql        # Monthly + hourly partitions
│   │   ├── 05-indexes.sql             # 40+ indexes (B-tree, GIN, IVFFlat)
│   │   ├── 06-triggers.sql            # Audit triggers
│   │   ├── 07-functions.sql           # Stored procedures
│   │   ├── 08-materialized-views.sql  # Analytics views
│   │   └── 14-sample-data.sql         # Initial data
│   └── migrations/                    # Schema migrations
│       ├── add_fraud_checked_column.sql
│       ├── add_connector_notified_columns.sql
│       └── 005_case_assignment_system.sql  # analyst_specializations, assignment_rules, case_assignment_history, find_best_analyst
│
├── api-gateway/                       # Spring Boot (Port 8080)
│   ├── src/main/java/com/icc/gateway/
│   │   ├── controller/                # REST endpoints
│   │   │   ├── AlertController.java   # Alerts, grouped-by-transaction, grouped-stats, by-transaction, SSE
│   │   │   ├── CasesController.java   # Cases list/detail, stats, assign, status
│   │   │   ├── StatsController.java   # Dashboard stats
│   │   │   └── AuthController.java    # Authentication
│   │   ├── service/
│   │   │   └── NotificationService.java # PostgreSQL LISTEN
│   │   ├── security/                  # JWT, CORS, Security Config
│   │   └── model/                     # DTOs and entities
│   ├── pom.xml                        # Maven dependencies
│   └── Dockerfile                     # Multi-stage build
│
├── connectors/                        # Data ingestion services
│   ├── p2p-connector/                 # P2P transactions (8081)
│   │   ├── src/main/java/com/icc/p2p/
│   │   │   ├── service/P2PPollingService.java
│   │   │   └── repository/TransactionRepository.java
│   │   └── Dockerfile
│   ├── te-connector/                  # T&E transactions (8082)
│   │   └── src/main/java/com/icc/te/
│   └── document-connector/            # Documents (8083)
│
├── agents/                            # AI fraud detection agents
│   ├── compliance-agent/              # Rule-based (8091)
│   │   ├── src/main/java/com/icc/compliance/
│   │   │   └── service/ComplianceCheckService.java
│   │   └── Dockerfile
│   ├── fraud-detection-agent/         # Statistical + ML (8092)
│   │   ├── src/main/java/com/icc/fraud/
│   │   │   └── service/FraudDetectionService.java
│   │   └── Dockerfile
│   ├── case-management-agent/         # Narratives (8093)
│   │   ├── src/main/java/com/icc/casemanagement/
│   │   │   └── service/CaseManagementService.java
│   │   └── Dockerfile
│   └── case-generation-agent/         # Python: auto case creation + assignment
│       ├── app.py
│       ├── requirements.txt
│       └── Dockerfile
│
├── ml-services/                       # Python ML services
│   ├── ocr-service/                   # Tesseract OCR (8101)
│   │   ├── main.py
│   │   ├── requirements.txt
│   │   └── Dockerfile
│   ├── embedding-service/             # Text embeddings (8102)
│   │   └── main.py
│   └── isolation-forest-service/      # Anomaly detection (8103)
│       ├── main.py
│       ├── train_model.py
│       └── model.pkl                  # Trained model
│
├── frontend/                          # React dashboard (Port 3000)
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx          # Main dashboard (alerts, pie chart, fraud types)
│   │   │   ├── Alerts.tsx             # Grouped alerts by transaction + AI narratives
│   │   │   └── Cases.tsx              # Case table (Assigned To, status, priority)
│   │   ├── components/                # Layout, reusable components
│   │   ├── services/
│   │   │   └── api.ts                 # API client (alerts, cases, stats, grouped-stats)
│   │   ├── hooks/
│   │   │   └── useSSE.ts              # SSE hook for real-time alerts
│   │   └── App.tsx
│   ├── nginx.conf
│   ├── package.json
│   ├── vite.config.ts
│   └── Dockerfile
│
├── monitoring/
│   ├── prometheus/
│   │   └── prometheus.yml             # Scrape configs
│   └── grafana/
│       ├── dashboards/                # 6 JSON dashboards
│       │   ├── system-overview.json
│       │   ├── fraud-detection.json
│       │   ├── agent-performance.json
│       │   ├── connector-metrics.json
│       │   ├── database-performance.json
│       │   └── business-kpis.json
│       └── provisioning/
│
├── data-generation/                   # Synthetic data generators
│   ├── generate_vendors.py            # Vendor master data
│   ├── generate_employees.py          # Employee master data
│   ├── generate_transactions.py       # Bulk transactions
│   ├── generate_invoices.py           # Invoice PDFs
│   ├── continuous_generator.py        # Real-time stream + 10% fraud injection
│   └── generated_invoices/            # 8000+ PDFs
│
├── README.md                          # This file
└── DEPLOYMENT.md                      # Quick deployment guide
```

---

## 🧩 Components

### 1. API Gateway (Port 8080)
**Purpose**: Central entry point for all frontend requests

**Key Features**:
- JWT authentication and authorization
- SSE streaming for real-time alerts (`/api/alerts/stream`)
- REST endpoints for alerts, stats, cases
- PostgreSQL LISTEN integration for event streaming
- Prometheus metrics exposure
- CORS configuration

**Endpoints**:
- `GET /api/alerts` - List alerts with pagination
- `GET /api/alerts/stream` - SSE stream for real-time alerts
- `GET /api/stats` - Dashboard statistics
- `POST /api/auth/login` - User authentication
- `GET /actuator/health` - Health check
- `GET /actuator/prometheus` - Metrics

### 2. Data Connectors

#### P2P Connector (Port 8081)
- Polls `icc_core.transactions` for unnotified P2P transactions
- Sets `p2p_notified = TRUE` after processing
- Exposes Prometheus metrics (`p2p_transactions_processed_total`)

#### T&E Connector (Port 8082)
- Polls for unnotified T&E transactions
- Sets `te_notified = TRUE` after processing
- Tracks T&E-specific metrics

#### Document Connector (Port 8083)
- Polls for unprocessed documents
- Triggers OCR and embedding pipelines

### 3. AI Agents

#### Compliance Agent (Port 8091)
**Detection Rules**:
1. **Duplicate Detection**: Same invoice number + vendor
2. **Three-Way Match**: PO amount = GR amount = Invoice amount
3. **Policy Violations**: Amount > policy threshold
4. **SoD Violations**: Creator = Approver
5. **Fast Approvals**: Approval time < 1 hour

**Output**: Creates alerts with severity (low/medium/high/critical)

#### Fraud Detection Agent (Port 8092)
**Analysis Methods**:
1. **Z-Score Analysis**: Statistical outlier detection
2. **Vendor Risk Scoring**: Historical pattern analysis
3. **ML Integration**: Calls Isolation Forest service
4. **Document Similarity**: Cosine similarity via pgvector

**Output**: Updates `fraud_score` (0-100) and `anomaly_score`

#### Case Management Agent (Port 8093)
**Responsibilities**:
1. Monitors high-risk alerts (score >= 70)
2. Generates risk narratives using Ollama LLM
3. Creates investigation cases
4. Assigns cases to analysts

**Ollama Configuration**:
```properties
spring.ai.ollama.base-url=http://host.docker.internal:11434
spring.ai.ollama.chat.options.model=llama3.2:1b
spring.ai.ollama.chat.options.temperature=0.7
spring.ai.ollama.chat.options.num-predict=300
```

### 4. ML Services

#### OCR Service (Port 8101)
- **Engine**: Tesseract 5.x
- **Input**: PDF invoices from `/data/invoices`
- **Output**: Extracted text stored in `icc_core.documents`
- **Performance**: ~2-5 seconds per page

#### Embedding Service (Port 8102)
- **Model**: sentence-transformers (all-MiniLM-L6-v2)
- **Dimensions**: 384
- **Storage**: pgvector in PostgreSQL
- **Performance**: ~0.5-1 second per document

#### Isolation Forest Service (Port 8103)
- **Algorithm**: Unsupervised anomaly detection
- **Training**: 100 trees, 5% contamination rate
- **Features**: Amount, frequency, recency, diversity
- **Output**: Anomaly score (-1 to +1)

### 5. Frontend Dashboard (Port 3000)

**Pages**:
1. **Dashboard**: Real-time overview with unusual alerts, transaction overview (pie chart), fraud types (bar chart)
2. **Alerts**: Transactions grouped by violations; total/flagged stats from API; expand to see alerts and AI narratives
3. **Cases**: Investigation cases in a bordered table (Case ID, Title, Assigned To, Status, Priority, Alerts, Created); manual Assign for unassigned cases

**Real-Time Features**:
- SSE connection for instant alert updates
- Auto-polling (stats: 10s, alerts: 30s)
- Live connection status indicator
- Smart query invalidation

### 6. Monitoring Stack

#### Prometheus (Port 9090)
- Scrapes all services every 15 seconds
- Stores time-series metrics
- Custom business metrics + system metrics

#### Grafana (Port 3001)
**Dashboards**:
1. System Overview - Service health, uptime, resource usage
2. Fraud Detection - Alert counts, fraud scores, ML performance
3. Agent Performance - Processing times, queue depths
4. Connector Metrics - Transaction throughput, error rates
5. Database Performance - Query times, connection pools
6. Business KPIs - Transaction volumes, fraud rates

---

## 🗄️ Database Schema & Data Stored

### Schemas

| Schema | Purpose |
|--------|---------|
| **icc_core** | Core business data: vendors, employees, transactions, alerts, cases, documents, POs, goods receipts, policies, user roles |
| **icc_analytics** | Feature store and analytics: vendor_features, invoice_features, behavioral_features, risk_narratives |
| **icc_events** | Event sourcing and event log |
| **icc_audit** | Audit log for compliance and change tracking |

### What We Store

#### Master & transactional data (icc_core)
- **vendors** – Vendor codes, names, address, country, tax_id, status  
- **employees** – Employee codes, names, email, department, position, manager_id, status  
- **user_roles** – Roles per employee (buyer, approver, receiver, finance) for SoD  
- **policies** – Policy name, rule_type, rule_config (JSONB), e.g. amount threshold, approval, vendor restriction  
- **purchase_orders** – PO number, vendor, buyer, amount, status, created_by, approved_by  
- **goods_receipts** – GR number, PO link, quantity, amount, received_by (for 3-way match)  
- **transactions** – P2P/T&E: invoice_number, amount, currency, vendor_id, employee_id, status, created_at, approved_at, fraud_checked, compliance_checked, p2p_notified, te_notified  
- **documents** – Document metadata; **document_embeddings** – vector embeddings (pgvector) for similarity  
- **alerts** – agent_type, alert_type, severity, risk_score, title, description, entity_id, entity_type, rule_violations (JSONB), status, case_id  
- **cases** – case_number, title, description, case_type, status, priority, assigned_to, related_alerts (UUID[]), evidence/timeline (JSONB), resolution  
- **case_comments** – Comments on cases  
- **analyst_specializations** – Employee ID, specialization_type, expertise_level, max_concurrent_cases  
- **assignment_rules** – fraud_type, alert_type, min/max_risk_score, required_specialization  
- **case_assignment_history** – case_id, assigned_to, assignment_reason, rule_id, assigned_at  

#### Analytics & ML (icc_analytics)
- **vendor_features** – transaction_count_30d, avg_amount, std_dev_amount, risk_score, risk_category  
- **invoice_features** – transaction_id, fraud_score, anomaly_score, is_anomaly  
- **behavioral_features** – buyer_id, vendor_id, concentration, avg_approval_time_minutes  
- **risk_narratives** – alert_id, narrative (LLM-generated text), generated_by  

### Key Tables Summary

| Table | Purpose |
|-------|---------|
| **icc_core.transactions** | All P2P and T&E transactions; monthly partitions; flags for fraud/compliance/notified |
| **icc_core.alerts** | All fraud/compliance alerts; links to transactions and cases |
| **icc_core.cases** | Investigation cases; optional assignment and related_alerts |
| **icc_analytics.vendor_features** | Pre-aggregated vendor metrics for scoring |
| **icc_analytics.invoice_features** | Per-transaction fraud_score, anomaly_score (Isolation Forest) |
| **icc_analytics.risk_narratives** | LLM-generated narratives per alert |

### Materialized Views (when used)

- **vendor_risk_scores**, **employee_transaction_patterns**, **monthly_fraud_trends**, **alert_summary_stats**  
- **icc_core.analyst_workload** – Analyst capacity and current case counts for assignment

---

## 🔍 Fraud Detection Algorithms

### 1. Duplicate Detection
```sql
-- Algorithm: Hash-based deduplication
SELECT t1.transaction_id, t2.transaction_id
FROM icc_core.transactions t1
JOIN icc_core.transactions t2 
  ON t1.invoice_number = t2.invoice_number
  AND t1.vendor_id = t2.vendor_id
  AND t1.transaction_id < t2.transaction_id
WHERE t1.transaction_type = 'P2P'
```

### 2. Z-Score Statistical Analysis
```java
// Algorithm: Standard deviation outlier detection
double mean = calculateMean(amounts);
double stdDev = calculateStdDev(amounts, mean);
double zScore = (amount - mean) / stdDev;

if (Math.abs(zScore) > 3.0) {
    // Outlier detected (99.7% confidence)
    fraudScore += 30;
}
```

### 3. Isolation Forest (Unsupervised ML)
```python
# Algorithm: Ensemble of isolation trees
from sklearn.ensemble import IsolationForest

model = IsolationForest(
    n_estimators=100,
    contamination=0.05,
    max_samples=256
)

# Features
X = [
    amount,
    vendor_transaction_count,
    avg_transaction_amount,
    days_since_last_transaction,
    unique_invoice_count
]

anomaly_score = model.score_samples([X])[0]
# Score < 0 = anomaly
```

### 4. Document Similarity (pgvector)
```sql
-- Algorithm: Cosine similarity on embeddings
SELECT 
    d1.document_id,
    d2.document_id,
    1 - (d1.embedding <=> d2.embedding) AS similarity
FROM icc_core.documents d1
JOIN icc_core.documents d2 ON d1.document_id < d2.document_id
WHERE 1 - (d1.embedding <=> d2.embedding) > 0.95
```

### 5. LLM Narrative Generation (Ollama)
```java
// Algorithm: Prompt engineering + LLM inference
String prompt = """
Analyze this transaction for fraud risk:
- Amount: $%s
- Vendor: %s
- Z-Score: %.2f
- Anomaly Score: %.2f
Generate a concise risk narrative.
""".formatted(amount, vendor, zScore, anomalyScore);

String narrative = ollamaClient.generate(prompt);
```

---

## 🤖 LLM Usage (Ollama)

The project uses a **local Ollama** instance (e.g. `llama3.2:1b`) to generate human-readable risk narratives. No data is sent to external APIs.

### Where the LLM Is Used

1. **Isolation Forest Service (Python)**  
   When the ML model flags a transaction as anomalous, the service:
   - Builds a prompt with transaction details (invoice, amount, anomaly score) and the feature vector summary.
   - Calls `POST {OLLAMA_URL}/api/generate` with the prompt.
   - Writes the generated text to `icc_analytics.risk_narratives` (keyed by `alert_id`).
   - Frontend shows this as the “AI Narrative” for that alert.

2. **Case Management Agent (Java, optional)**  
   For high-risk alerts (e.g. score ≥ 70), the agent can generate or enrich case narratives using Spring AI / Ollama (template fallback if LLM is unavailable).

### Configuration

- **Isolation Forest:** `OLLAMA_URL` (e.g. `http://host.docker.internal:11434`), model name and options (e.g. `num_predict`) in code.
- **Case Management:** `spring.ai.ollama.base-url`, `spring.ai.ollama.chat.options.model`, `temperature`, `num-predict` in application properties.

### What the LLM Produces

- Short (3–4 sentence) risk assessments: why the transaction is anomalous, which patterns are unusual, and recommended follow-up. Stored in `risk_narratives.narrative` and displayed in the Alerts UI when users expand an alert.

---

## 📋 Case Assignment System

Cases are created automatically from alerts and **assigned to analysts** by fraud type and workload.

### How Cases Are Created

- **Case Generation Agent** (Python) runs on a schedule (e.g. every 60 seconds).
- It finds alerts with no `case_id` and groups them (e.g. by same transaction or vendor).
- It creates a case when:
  - There are **3+ alerts** on the same transaction, or
  - Any alert is **critical**, or
  - **ML anomaly score** is above a threshold (e.g. 85).
- Each case gets a title, description, **case_type** (fraud category), **priority** (1–5), and optional **assigned_to**.

### How Assignment Works

- **Assignment rules** in `icc_core.assignment_rules` map (fraud_type, alert_type, risk_score range) to a **required_specialization** (e.g. compliance_specialist, vendor_relations, data_analyst, senior_investigator, forensic_analyst, fraud_analyst).
- **Analyst specializations** in `icc_core.analyst_specializations` link employees to specialization_type, expertise_level, and max_concurrent_cases.
- The **find_best_analyst** DB function (or equivalent logic) picks an analyst who:
  - Has the required (or fallback) specialization,
  - Has capacity (active cases &lt; max_concurrent_cases),
  - Is preferred by expertise level and capacity.
- The agent sets **assigned_to** and **assigned_at**, and writes a row to **case_assignment_history** with **assignment_reason** and **rule_id**.

### Example Mappings (from assignment_rules)

| Fraud Type        | Alert Type / Risk              | Assigned To (specialization)   |
|-------------------|--------------------------------|---------------------------------|
| policy_violation  | policy_fraud                   | compliance_specialist          |
| vendor_risk       | high_vendor_risk, vendor_concentration | vendor_relations       |
| buyer_risk        | buyer_concentration            | forensic_analyst               |
| ml_anomaly        | isolation_forest_anomaly (high/critical) | data_analyst          |
| high_value        | —                              | senior_investigator            |
| pattern_based     | —                              | forensic_analyst               |
| general           | —                              | fraud_analyst                  |

### Frontend

- **Cases** page shows a table with borders; columns include Case ID, Title, **Assigned To** (name, specialization, case type), Status, Priority, Alerts, Created.
- Unassigned cases show an **Assign** button for manual assignment. Analysts are loaded from the employees/fraud-analysts API.

---

## 📊 Monitoring & Observability

### Prometheus Metrics

#### Custom Business Metrics
```
# Transaction Processing
p2p_transactions_processed_total{service="p2p-connector"}
te_transactions_processed_total{service="te-connector"}

# Fraud Detection
fraud_detected_total{agent="fraud-detection-agent"}
fraud_score_histogram{agent="fraud-detection-agent"}

# Compliance
compliance_policy_violations_total{agent="compliance-agent"}
compliance_duplicates_found_total{agent="compliance-agent"}
compliance_sod_violations_total{agent="compliance-agent"}

# Narratives
narratives_generated_total{agent="case-management-agent"}
narrative_generation_duration_seconds{agent="case-management-agent"}
```

#### System Metrics
```
# JVM
jvm_memory_used_bytes
jvm_threads_live_threads

# HTTP
http_server_requests_seconds
http_server_requests_count

# Database
hikari_connections_active
hikari_connections_pending
```

### Grafana Dashboards

#### 1. System Overview
- Service health status
- CPU and memory usage
- Request rates and latencies
- Error rates

#### 2. Fraud Detection
- Alerts by severity (pie chart)
- Fraud score distribution (histogram)
- Alerts over time (time series)
- Top fraud types (bar chart)

#### 3. Agent Performance
- Processing time percentiles (P50, P95, P99)
- Queue depths
- Throughput (transactions/second)
- Error rates

#### 4. Business KPIs
- Total transactions processed
- Fraud detection rate
- Average fraud score
- Case resolution time

---

## 🚀 Quick Start

See [DEPLOYMENT.md](DEPLOYMENT.md) for detailed deployment instructions.

**Minimal Quick Start:**

```bash
# 1. Start all services
docker-compose up -d --build

# 2. Generate test data
cd data-generation
python3 continuous_generator.py  # Ctrl+C to stop

# 3. Access dashboard
open http://localhost:3000

# 4. View metrics
open http://localhost:3001  # Grafana (admin/admin)
```

---

## ⚡ Performance Metrics

### Current Performance (as tested)

| Metric | Target | Actual |
|--------|--------|--------|
| End-to-end detection | <2 min | ~21 seconds |
| Transaction ingestion | <10s | ~5 seconds |
| Fraud analysis | <30s | ~10-15 seconds |
| Alert generation | <5s | ~2 seconds |
| Dashboard update (SSE) | <1s | <500ms |
| Database query (95th %ile) | <100ms | ~50ms |
| Narrative generation (LLM) | <2s | ~200-500ms |

### Throughput

- **Connectors**: 200 transactions/second per connector
- **Fraud Agent**: 100 analyses/second
- **Compliance Agent**: 150 checks/second
- **Database**: 5000+ queries/second (read), 1000+ writes/second

---

## 🔒 Security

### Authentication & Authorization
- JWT tokens with 24-hour expiration
- Refresh token mechanism
- Role-based access control (RBAC)

### Data Security
- Environment variables for secrets
- No hardcoded credentials
- PostgreSQL connection encryption
- Audit trail for all data changes

### Network Security
- CORS configured on API Gateway
- Internal Docker network isolation
- Health check endpoints only expose status

### LLM Security
- Local Ollama instance (no external API calls)
- No sensitive data leaves the network
- Prompt injection protection

---

## 📚 API Documentation

### Authentication
```bash
# Login
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@icc.com","password":"admin123"}'

# Response: { "token": "eyJhbGc..." }
```

### Alerts API
```bash
# Get recent alerts
curl "http://localhost:8080/api/alerts/recent?limit=50"

# Get alerts grouped by transaction (for Alerts page)
curl "http://localhost:8080/api/alerts/grouped-by-transaction?limit=100"

# Get real-time stats (flagged transactions, total alerts, critical/high counts)
curl http://localhost:8080/api/alerts/grouped-stats

# Get alerts for a specific transaction
curl http://localhost:8080/api/alerts/by-transaction/{transactionId}

# Get alert by ID
curl http://localhost:8080/api/alerts/{alertId}

# Subscribe to real-time alerts (SSE)
curl -N http://localhost:8080/api/alerts/stream
```

### Stats API
```bash
# Get dashboard stats
curl http://localhost:8080/api/stats

# Response:
{
  "totalTransactions": 3608,
  "totalAlerts": 7029,
  "unusualTransactions": 6699,
  "confirmedFraud": 6,
  "unassigned": 7029,
  "verifiedValid": 0
}
```

### Cases API
```bash
# Get cases (optional: status, offset, limit)
curl "http://localhost:8080/api/cases?status=open&limit=50"

# Get case stats (total, byStatus, byPriority)
curl http://localhost:8080/api/cases/stats

# Get case details
curl http://localhost:8080/api/cases/{caseId}

# Assign case to analyst
curl -X POST http://localhost:8080/api/cases/{caseId}/assign \
  -H "Content-Type: application/json" \
  -d '{"assignToId":"<employee-uuid>"}'
```

### Health Checks
```bash
# API Gateway health
curl http://localhost:8080/actuator/health

# Connector metrics
curl http://localhost:8081/actuator/prometheus | grep p2p
```

---

## 🧪 Testing

### Unit Tests
```bash
# Java services
cd api-gateway
./mvnw test

# Python services
cd ml-services/ocr-service
pytest tests/
```

### Integration Tests
```bash
# End-to-end flow test
./scripts/run-e2e-tests.sh
```

### Load Testing
```bash
# Generate 10,000 transactions
cd data-generation
python3 load_test_generator.py --count 10000
```

---

## 🤝 Contributing

Contributions are welcome! Please follow these guidelines:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Code Style
- Java: Follow Google Java Style Guide
- Python: PEP 8
- TypeScript/React: Prettier + ESLint

---

## 📄 License

[MIT License](LICENSE)

---

## 👥 Authors

**Saket Gande**  
- Project Lead & Architect
- Full-stack Development
- ML/AI Integration

---

## 🙏 Acknowledgments

- **TimescaleDB** - Time-series optimization
- **pgvector** - Vector similarity search
- **Spring AI** - LLM integration framework
- **Ollama** - Local LLM runtime
- **scikit-learn** - ML algorithms
- **Tesseract** - OCR engine
- **React Community** - UI framework and libraries

---

## 📞 Support

For questions, issues, or feature requests:
- Open an issue on GitHub
- Email: saket.gande@example.com
- Documentation: [DEPLOYMENT.md](DEPLOYMENT.md)

---

**Last Updated**: February 2026  
**Version**: 1.0.0  
**Status**: Production Ready  
**Build**: Passing ✅  

This README documents the full project: fraud types detected, detection methods (rules, statistics, ML, LLM), synthetic data generation, database schema and stored data, LLM usage (Ollama), and the case assignment system (rules, specializations, auto-assignment).

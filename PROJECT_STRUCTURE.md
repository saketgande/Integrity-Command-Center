# Integrity Command Center – Folder & File Summary

Brief summary of what each folder and file does.

---

## Root

| Item | Summary |
|------|--------|
| **README.md** | Project overview, architecture, features, fraud types, detection methods, data, LLM, case assignment, API, deployment. |
| **DEPLOYMENT.md** | Deployment guide: Docker Compose, env vars, health checks, troubleshooting. |
| **CASE_ASSIGNMENT_SYSTEM.md** | Case auto-assignment: rules, specializations, Case Generation Agent, analyst workload. |
| **docker-compose.yml** | Orchestrates all services: Postgres, API gateway, connectors, agents, ML services, monitoring. |
| **test-realtime.sh** | Script to test real-time alert/SSE flow. |
| **verify-database.sh** | Script to verify DB connectivity and schema. |
| **verify-phase3.sh** | Phase 3 verification script. |
| **verify-phase4.sh** | Phase 4 verification script. |

---

## api-gateway/

Central REST API and SSE for the frontend.

| Item | Summary |
|------|--------|
| **Dockerfile** | Multi-stage build: Maven build then run JAR. |
| **pom.xml** | Maven deps: Spring Boot, JPA, PostgreSQL, JWT, Micrometer. |
| **application.properties** | DB URL, JWT secret, server port, CORS, actuator. |
| **ApiGatewayApplication.java** | Spring Boot entry point. |
| **CorsConfig.java** | CORS allowed origins and methods. |
| **SecurityConfig.java** | Security rules: public/authenticated paths, JWT filter. |
| **AlertController.java** | Alerts: recent, by ID, by severity, grouped-by-transaction, grouped-stats, by-transaction, status update. |
| **AnalyticsController.java** | Analytics: alert counts by type, stats for charts. |
| **AuthController.java** | Login, token issue. |
| **CasesController.java** | Cases: list (filter by status), by ID, stats, assign, update status. |
| **EmployeesController.java** | Employees: list, fraud analysts for case assignment. |
| **GraphInsightsController.java** | Graph insights from `icc_analytics.graph_insights`. |
| **HealthController.java** | Health/liveness endpoint. |
| **NotificationController.java** | SSE stream for real-time notifications (alerts, narratives, etc.). |
| **StatsController.java** | Dashboard stats: transactions, alerts, unusual, verified, etc. |
| **LoginRequest.java** | DTO: email, password. |
| **LoginResponse.java** | DTO: token, user. |
| **User.java** | Entity for auth user. |
| **UserRepository.java** | User lookup for login. |
| **JwtRequestFilter.java** | Filter: validate JWT and set security context. |
| **JwtUtil.java** | JWT create/validate. |
| **AuthService.java** | Login logic, token generation. |
| **NotificationService.java** | PostgreSQL LISTEN for new alerts; manages SSE emitters and pushes events. |

---

## frontend/

React dashboard (Vite, TypeScript, Tailwind).

| Item | Summary |
|------|--------|
| **.env** | Env vars (e.g. API base URL). |
| **.gitignore** | Ignore node_modules, build, env. |
| **Dockerfile** | Build React app then serve with Nginx. |
| **eslint.config.js** | ESLint config. |
| **index.html** | HTML entry; root div for React. |
| **nginx.conf** | Nginx config: serve SPA, proxy API if needed. |
| **package.json** | Dependencies: React, Vite, TanStack Query, Axios, Tailwind, Lucide. |
| **postcss.config.js** | PostCSS for Tailwind. |
| **tailwind.config.js** | Tailwind theme and content paths. |
| **tsconfig*.json** | TypeScript configs for app and node. |
| **vite.config.ts** | Vite dev server and build. |
| **README.md** | Frontend readme. |
| **public/vite.svg** | Favicon/asset. |
| **src/App.css** | Global app styles. |
| **src/App.tsx** | Router, routes (Dashboard, Alerts, Cases, Login), QueryClient, AuthProvider. |
| **src/index.css** | Base/Tailwind imports. |
| **src/main.tsx** | React root render. |
| **src/components/Layout.tsx** | Shell: sidebar nav (Dashboard, Alerts, Cases), header, outlet for pages. |
| **src/contexts/AuthContext.tsx** | Auth state and login/logout for UI. |
| **src/hooks/useSSE.ts** | Hook to subscribe to alert SSE and expose latest alert for refresh. |
| **src/pages/Alerts.tsx** | Alerts page: grouped-by-transaction list, stats, expand for alerts and AI narrative. |
| **src/pages/Analytics.tsx** | Analytics page: charts by alert type (if still in use). |
| **src/pages/Cases.tsx** | Cases page: table with borders, Assigned To, status, priority, Assign button. |
| **src/pages/Dashboard.tsx** | Dashboard: unusual alerts, transaction overview pie chart, fraud types bar chart. |
| **src/pages/GraphAnalytics.tsx** | Graph analytics view (if still in use). |
| **src/pages/Login.tsx** | Login form and redirect. |
| **src/services/api.ts** | Axios client and API helpers: alerts, cases, stats, employees, auth. |
| **src/assets/react.svg** | React logo asset. |

---

## agents/

Backend agents that run compliance checks, fraud scoring, narratives, and case generation.

### agents/case-generation-agent/

Python service: creates cases from alerts and auto-assigns by fraud type.

| Item | Summary |
|------|--------|
| **app.py** | Polls uncased alerts, groups by transaction/vendor, creates cases, finds best analyst (DB function), writes assignment history. |
| **Dockerfile** | Python image; run app.py. |
| **requirements.txt** | psycopg2-binary. |

### agents/case-management-agent/

Java service: generates risk narratives for high-risk alerts (Ollama LLM).

| Item | Summary |
|------|--------|
| **Dockerfile** | Multi-stage Maven build and run. |
| **pom.xml** | Spring Boot, JPA, Ollama/Spring AI. |
| **application.properties** | DB, Ollama URL, model, polling. |
| **CaseManagementAgentApplication.java** | Spring Boot entry. |
| **HealthController.java** | Health endpoint. |
| **CaseManagementService.java** | Polls high-risk alerts, calls Ollama for narrative, saves to risk_narratives; template fallback. |

### agents/compliance-agent/

Java service: rule-based compliance checks.

| Item | Summary |
|------|--------|
| **Dockerfile** | Multi-stage Maven build and run. |
| **pom.xml** | Spring Boot, JPA, Micrometer. |
| **application.properties** | DB, batch size, fast-approval threshold. |
| **ComplianceAgentApplication.java** | Spring Boot entry. |
| **HealthController.java** | Health endpoint. |
| **ComplianceCheckService.java** | Scheduled: duplicate invoice, policy (JSONB rules), SoD, fast approval, three-way match; creates alerts. |
| **Alert.java** | Entity for alert. |
| **Policy.java** | Entity for policy. |
| **Transaction.java** | Entity for transaction. |
| **AlertRepository.java** | Alert persistence. |
| **PolicyRepository.java** | Policy lookup. |
| **TransactionRepository.java** | Unchecked transactions, duplicate count, etc. |

### agents/fraud-detection-agent/

Java service: statistical/heuristic fraud scoring and document similarity.

| Item | Summary |
|------|--------|
| **Dockerfile** | Multi-stage Maven build and run. |
| **pom.xml** | Spring Boot, JPA, Micrometer. |
| **application.properties** | DB, batch size, similarity threshold. |
| **FraudDetectionAgentApplication.java** | Spring Boot entry. |
| **HealthController.java** | Health endpoint. |
| **FraudDetectionService.java** | Scheduled: fraud score (Z-score, vendor risk, concentration, high value), updates invoice_features, creates alerts; checks document similarity (pgvector) for duplicate_document alerts. |

---

## connectors/

Spring Boot services that poll the DB for new transactions/documents and set notified flags.

### connectors/p2p-connector/

| Item | Summary |
|------|--------|
| **Dockerfile** | Multi-stage Maven build and run. |
| **pom.xml** | Spring Boot, JPA. |
| **application.properties** | DB, batch size. |
| **P2PConnectorApplication.java** | Spring Boot entry. |
| **Transaction.java** | Transaction entity. |
| **TransactionRepository.java** | Find unnotified P2P transactions. |
| **P2PPollingService.java** | Scheduled poll; set p2p_notified on processed transactions; metrics. |

### connectors/te-connector/

| Item | Summary |
|------|--------|
| **Dockerfile** | Multi-stage Maven build and run. |
| **pom.xml** | Spring Boot, JPA. |
| **application.properties** | DB, batch size. |
| **TEConnectorApplication.java** | Spring Boot entry. |
| **TEPollingService.java** | Scheduled poll of T&E transactions; set te_notified; metrics. |

### connectors/document-connector/

| Item | Summary |
|------|--------|
| **Dockerfile** | Multi-stage Maven build and run. |
| **pom.xml** | Spring Boot, JPA. |
| **application.properties** | DB, batch size. |
| **DocumentConnectorApplication.java** | Spring Boot entry. |
| **DocumentPollingService.java** | Polls for unprocessed documents; triggers OCR/embedding pipeline (or flags for processing). |

---

## ml-services/

Python FastAPI services for OCR, embeddings, features, Isolation Forest, and graph analysis.

### ml-services/ocr-service/

| Item | Summary |
|------|--------|
| **app.py** | Polls documents needing OCR; extracts text from PDFs (pdf2image + Tesseract); stores in DB; optional amount vs transaction mismatch check; Prometheus metrics. |
| **Dockerfile** | Python image; Tesseract, poppler; run app. |
| **requirements.txt** | FastAPI, psycopg2, pytesseract, pdf2image, Pillow, prometheus_client. |

### ml-services/embedding-service/

| Item | Summary |
|------|--------|
| **app.py** | Polls documents with text but no embedding; sentence-transformers (e.g. all-MiniLM-L6-v2); stores 384-d vectors in document_embeddings (pgvector); Prometheus metrics. |
| **Dockerfile** | Python image; run app. |
| **requirements.txt** | FastAPI, psycopg2, sentence-transformers, prometheus_client. |

### ml-services/feature-extraction-service/

| Item | Summary |
|------|--------|
| **app.py** | Polls recent transactions; computes vendor_features, behavioral_features, invoice_features (counts, amounts, risk, concentration, approval time); writes to icc_analytics; used by Isolation Forest and fraud agent. |
| **Dockerfile** | Python image; run app. |
| **requirements.txt** | FastAPI, psycopg2, prometheus_client. |

### ml-services/isolation-forest-service/

| Item | Summary |
|------|--------|
| **app.py** | Trains Isolation Forest on feature store; polls transactions; scores with model; writes anomaly_score/is_anomaly to invoice_features; creates alerts for anomalies; calls Ollama for narrative and saves to risk_narratives; Prometheus metrics. |
| **Dockerfile** | Python image; run app. |
| **requirements.txt** | FastAPI, psycopg2, scikit-learn, pandas, joblib, requests, prometheus_client. |

### ml-services/graph-analysis-service/

| Item | Summary |
|------|--------|
| **app.py** | Builds transaction network from Postgres (vendor–employee–amount); uses NetworkX and Neo4j; detects fraud rings, collusion, clusters; writes insights to icc_analytics.graph_insights. |
| **Dockerfile** | Python image; Neo4j driver; run app. |
| **requirements.txt** | FastAPI, psycopg2, neo4j, networkx, prometheus_client. |

---

## database/

SQL to initialize and migrate the database.

### database/init/

| Item | Summary |
|------|--------|
| **01-extensions.sql** | Enables uuid-ossp, pgvector, TimescaleDB (if used). |
| **02-schemas.sql** | Creates icc_core, icc_events, icc_analytics, icc_audit; grants. |
| **03-core-tables.sql** | Vendors, employees, user_roles, policies, purchase_orders, goods_receipts. |
| **04-transactions-table.sql** | transactions table and monthly partitions. |
| **05-documents-tables.sql** | documents, document_metadata, document_embeddings (pgvector). |
| **06-events-table.sql** | icc_events.events for event log. |
| **07-alerts-cases-tables.sql** | alerts, cases, case_comments. |
| **08-feature-store-tables.sql** | vendor_features, invoice_features, behavioral_features. |
| **08-notify-triggers.sql** | Triggers on alerts to pg_notify for real-time streaming (API gateway LISTEN). |
| **09-materialized-views.sql** | Analytics materialized views (e.g. transaction_summary, vendor_risk_summary, alert_summary). |
| **10-trigger-functions.sql** | Audit/trigger helper functions. |
| **11-stored-procedures.sql** | Stored procedures for analytics/features. |
| **12-spring-scheduler-notes.sql** | Notes that scheduled jobs are in Spring; no DB cron here. |
| **13-audit-tables.sql** | icc_audit.audit_log. |
| **14-seed-data.sql** | Seed: admin user, roles, policies, sample vendor, feature row; grants. |

### database/migrations/

| Item | Summary |
|------|--------|
| **add_fraud_checked_column.sql** | Adds fraud_checked (and related) to transactions. |
| **add_connector_notified_columns.sql** | Adds p2p_notified, te_notified (and similar) to transactions. |
| **005_case_assignment_system.sql** | analyst_specializations, assignment_rules, case_assignment_history, analyst_workload view, find_best_analyst(); seed rules. |

### database/

| Item | Summary |
|------|--------|
| **README.md** | Database overview and init/migration notes. |

---

## monitoring/

Prometheus and Grafana config and dashboards.

### monitoring/prometheus/

| Item | Summary |
|------|--------|
| **prometheus.yml** | Scrape configs for API gateway, connectors, agents, ML services. |

### monitoring/grafana/

| Item | Summary |
|------|--------|
| **dashboards/fraud-detection.json** | Dashboard: fraud alerts, scores, types. |
| **dashboards/realtime-streaming.json** | Dashboard: real-time streaming/SSE metrics. |
| **dashboards/system-health.json** | Dashboard: service health, CPU, memory. |
| **provisioning/dashboards/dashboards.yml** | Grafana provisioning: load dashboard JSONs. |
| **provisioning/datasources/prometheus.yml** | Grafana datasource: Prometheus. |

---

## data-generation/

Scripts to generate synthetic vendors, employees, transactions, and invoices (and optional fraud).

| Item | Summary |
|------|--------|
| **config.py** | DB and generation config (host, DB name, counts, etc.). |
| **continuous_generator.py** | Loop: insert new P2P/T&E transactions every N seconds; 10% fraud injection (duplicate, high amount, rapid approval, SoD). |
| **db_helper.py** | DB connection and helpers for generators. |
| **generate_employees.py** | Inserts synthetic employees into icc_core.employees. |
| **generate_invoice_pdfs.py** | Generates invoice PDFs (e.g. under generated_invoices/). |
| **generate_purchase_orders.py** | Inserts synthetic POs into icc_core.purchase_orders. |
| **generate_transactions.py** | Bulk insert of synthetic transactions. |
| **generate_vendors.py** | Inserts synthetic vendors into icc_core.vendors. |
| **load_all.py** | Orchestrates loading vendors, employees, POs, transactions (and optionally PDFs). |
| **stream_simulator.py** | Simulates a stream of transactions for testing. |
| **install.sh** | Installs Python deps (e.g. venv, pip install). |
| **verify-data.sh** | Checks that generated data exists (counts, sample rows). |
| **requirements.txt** | Python deps: psycopg2, Faker, etc. |
| **README.md** | How to run generators and what they produce. |
| **generation.log, generator*.log** | Log files from past runs (can ignore in summaries). |

---

## presentation/

| Item | Summary |
|------|--------|
| **generate_ppt.py** | Script to build Integrity_Command_Center_Presentation.pptx from python-pptx (title + bullets per slide). |
| **requirements.txt** | python-pptx. |

---

## ml-fraud-service/

| Item | Summary |
|------|--------|
| **requirements.txt** | Python deps (likely for an alternate or earlier ML fraud service). |

---

**End of PROJECT_STRUCTURE.md**

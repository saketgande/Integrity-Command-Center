# Short summary for each file (by folder)

Same style as agent descriptions: one short summary per file.

---

## Root

**README.md:** Project overview, architecture, fraud types, detection methods, synthetic data, database, LLM usage, case assignment, APIs, and deployment.

**DEPLOYMENT.md:** Step-by-step deployment with Docker Compose, env vars, health checks, and troubleshooting.

**CASE_ASSIGNMENT_SYSTEM.md:** Describes case auto-assignment: rules, analyst specializations, Case Generation Agent, and analyst workload.

**docker-compose.yml:** Defines and orchestrates all services (Postgres, API gateway, connectors, agents, ML services, monitoring).

**test-realtime.sh:** Shell script to test the real-time alert / SSE flow.

**verify-database.sh:** Script to verify DB connectivity and schema.

**verify-phase3.sh:** Phase 3 verification script.

**verify-phase4.sh:** Phase 4 verification script.

---

## api-gateway/

**Dockerfile:** Multi-stage build: Maven builds the JAR, then the image runs that JAR.

**pom.xml:** Maven dependencies: Spring Boot, JPA, PostgreSQL, JWT, Micrometer.

**application.properties:** DB URL, JWT secret, server port, CORS, actuator endpoints.

**ApiGatewayApplication.java:** Spring Boot entry point; enables scheduling.

**CorsConfig.java:** Configures CORS allowed origins and methods for the frontend.

**SecurityConfig.java:** Defines which paths are public vs authenticated and wires in the JWT filter.

**AlertController.java:** REST API for alerts: recent, by ID, by severity, grouped-by-transaction, grouped-stats, by-transaction, and status update.

**AnalyticsController.java:** REST API for analytics: alert counts by type and stats for charts.

**AuthController.java:** Login endpoint; returns JWT token.

**CasesController.java:** REST API for cases: list with status filter, by ID, stats, assign, update status.

**EmployeesController.java:** REST API for employees and fraud analysts (for case assignment dropdown).

**GraphInsightsController.java:** REST API for graph insights from `icc_analytics.graph_insights`.

**HealthController.java:** Health / liveness endpoint for Docker or orchestrators.

**NotificationController.java:** Exposes SSE stream for real-time notifications (alerts, narratives, etc.); optional channel in path.

**StatsController.java:** REST API for dashboard stats (transactions, alerts, unusual, verified, etc.).

**LoginRequest.java:** DTO for login: email and password.

**LoginResponse.java:** DTO for login response: token and user info.

**User.java:** JPA entity for the user used in authentication.

**UserRepository.java:** Repository to look up user by email for login.

**JwtRequestFilter.java:** Servlet filter that validates JWT and sets the security context.

**JwtUtil.java:** Utility to create and validate JWT tokens.

**AuthService.java:** Login logic and token generation.

**NotificationService.java:** Holds a DB connection that LISTENs to PostgreSQL NOTIFY channels (alert_created, alert_updated, etc.); when a notification arrives, broadcasts the payload to all SSE emitters subscribed to that channel (and to "all").

---

## frontend/

**.env:** Environment variables (e.g. API base URL) for the frontend.

**.gitignore:** Ignores node_modules, build output, .env, etc.

**Dockerfile:** Builds the React app with Node then serves it with Nginx.

**eslint.config.js:** ESLint configuration for the project.

**index.html:** HTML entry point; root div where React mounts.

**nginx.conf:** Nginx config to serve the SPA and optionally proxy API.

**package.json:** Declares dependencies (React, Vite, TanStack Query, Axios, Tailwind, Lucide) and scripts.

**postcss.config.js:** PostCSS config used by Tailwind.

**tailwind.config.js:** Tailwind theme and content paths.

**tsconfig.app.json, tsconfig.json, tsconfig.node.json:** TypeScript configs for app and Node.

**vite.config.ts:** Vite dev server and build configuration.

**README.md:** Frontend readme (how to run, build, etc.).

**public/vite.svg:** Favicon or default asset.

**src/App.css:** Global app-level styles.

**src/App.tsx:** Defines router, routes (Dashboard, Alerts, Cases, Login), QueryClient, AuthProvider, and protected route wrapper.

**src/index.css:** Base styles and Tailwind imports.

**src/main.tsx:** Renders the React root into the DOM.

**src/components/Layout.tsx:** App shell: sidebar nav (Dashboard, Alerts, Cases), header, and outlet for page content.

**src/contexts/AuthContext.tsx:** Holds auth state and provides login/logout for the UI.

**src/hooks/useSSE.ts:** Hook that opens an EventSource to the notifications stream and parses alert_created, alert_updated, etc.; also useAlertNotifications() which keeps latestAlert and invalidates queries so the UI refreshes.

**src/pages/Alerts.tsx:** Alerts page: fetches grouped-by-transaction and grouped-stats, shows expandable rows with per-transaction alerts and AI narrative.

**src/pages/Analytics.tsx:** Analytics page: charts by alert type (if still in use).

**src/pages/Cases.tsx:** Cases page: bordered table with Case ID, Title, Assigned To (name, specialization, case type), Status, Priority, Alerts, Created; manual Assign for unassigned cases.

**src/pages/Dashboard.tsx:** Dashboard: unusual alerts grid, transaction overview pie chart, fraud types bar chart.

**src/pages/GraphAnalytics.tsx:** Graph analytics view (if still in use).

**src/pages/Login.tsx:** Login form and redirect after success.

**src/services/api.ts:** Axios instance and API helpers for alerts, cases, stats, employees, auth.

**src/assets/react.svg:** React logo asset.

---

## agents/

### case-generation-agent/

**app.py:** Polls the DB for alerts that have no case_id; groups related alerts (same transaction or vendor); creates cases with title, description, priority (1–5), and case_type; calls find_best_analyst() to auto-assign; writes to case_assignment_history. Runs in a loop with a configurable interval.

**Dockerfile:** Python image; runs app.py.

**requirements.txt:** psycopg2-binary.

### case-management-agent/

**Dockerfile:** Multi-stage Maven build and run.

**pom.xml:** Spring Boot, JPA, Ollama/Spring AI dependencies.

**application.properties:** DB URL, Ollama URL, model, polling interval.

**CaseManagementAgentApplication.java:** Spring Boot entry point.

**HealthController.java:** Health endpoint for the agent.

**CaseManagementService.java:** Scheduled job that loads high-risk alerts, checks if a narrative exists in risk_narratives; if not, calls Ollama to generate one and saves it; uses a template fallback if LLM fails.

### compliance-agent/

**Dockerfile:** Multi-stage Maven build and run.

**pom.xml:** Spring Boot, JPA, Micrometer.

**application.properties:** DB URL, batch size, fast-approval threshold (seconds).

**ComplianceAgentApplication.java:** Spring Boot entry point.

**HealthController.java:** Health endpoint for the agent.

**ComplianceCheckService.java:** Scheduled job that loads unchecked transactions; runs duplicate invoice, policy (JSONB rules: amount, approval, vendor, category), SoD, fast approval, and three-way match checks; creates alerts and marks transactions compliance_checked.

**Alert.java:** JPA entity for an alert.

**Policy.java:** JPA entity for a policy.

**Transaction.java:** JPA entity for a transaction (used by compliance checks).

**AlertRepository.java:** Repository for saving alerts.

**PolicyRepository.java:** Repository for loading active policies.

**TransactionRepository.java:** Repository for finding unchecked transactions and counting duplicate invoices.

### fraud-detection-agent/

**Dockerfile:** Multi-stage Maven build and run.

**pom.xml:** Spring Boot, JPA, Micrometer.

**application.properties:** DB URL, batch size, similarity threshold for documents.

**FraudDetectionAgentApplication.java:** Spring Boot entry point.

**HealthController.java:** Health endpoint for the agent.

**FraudDetectionService.java:** Scheduled job that loads transactions not yet fraud_checked; computes a fraud score from Z-score, vendor risk, concentration, and high value; updates invoice_features and creates alerts when score is high; separately queries document_embeddings (pgvector) for similar document pairs and creates duplicate_document alerts. Does not call the Isolation Forest service; that service runs independently.

---

## connectors/

### p2p-connector/

**Dockerfile:** Multi-stage Maven build and run.

**pom.xml:** Spring Boot, JPA.

**application.properties:** DB URL, batch size, polling interval.

**P2PConnectorApplication.java:** Spring Boot entry point.

**Transaction.java:** JPA entity for a transaction.

**TransactionRepository.java:** Finds P2P transactions where p2p_notified is false.

**P2PPollingService.java:** Scheduled job that fetches unnotified P2P transactions, processes them (e.g. for downstream agents), sets p2p_notified true, and records Micrometer metrics.

### te-connector/

**Dockerfile:** Multi-stage Maven build and run.

**pom.xml:** Spring Boot, JPA.

**application.properties:** DB URL, batch size, polling interval.

**TEConnectorApplication.java:** Spring Boot entry point.

**TEPollingService.java:** Scheduled job that fetches unnotified T&E transactions, processes them, sets te_notified true, and records metrics.

### document-connector/

**Dockerfile:** Multi-stage Maven build and run.

**pom.xml:** Spring Boot, JPA.

**application.properties:** DB URL, batch size, polling interval.

**DocumentConnectorApplication.java:** Spring Boot entry point.

**DocumentPollingService.java:** Scheduled job that polls for documents that are not yet processed and triggers or flags them for the OCR/embedding pipeline.

---

## ml-services/

### ocr-service/

**app.py:** Polls the DB for documents that need OCR; extracts text from PDFs using pdf2image and Tesseract; stores extracted text in the DB; can compare extracted amount to transaction amount and flag mismatches; exposes Prometheus metrics.

**Dockerfile:** Python image with Tesseract and poppler; runs the app.

**requirements.txt:** FastAPI, psycopg2, pytesseract, pdf2image, Pillow, prometheus_client.

### embedding-service/

**app.py:** Polls the DB for documents that have text but no embedding; uses sentence-transformers (e.g. all-MiniLM-L6-v2) to produce 384-d vectors; stores them in document_embeddings (pgvector) for similarity search; exposes Prometheus metrics.

**Dockerfile:** Python image; runs the app.

**requirements.txt:** FastAPI, psycopg2, sentence-transformers, prometheus_client.

### feature-extraction-service/

**app.py:** Polls the DB for recent transactions (or those missing/outdated features); computes vendor_features (counts, amounts, risk), behavioral_features (concentration, approval time), and invoice_features; writes to icc_analytics. Used by Isolation Forest and fraud_detection_agent (they read from the DB).

**Dockerfile:** Python image; runs the app.

**requirements.txt:** FastAPI, psycopg2, prometheus_client.

### isolation-forest-service/

**app.py:** Trains Isolation Forest on the feature store; polls transactions, extracts features, scores them with the model, and writes anomaly_score and is_anomaly to invoice_features; creates alerts for anomalies; for each new alert calls Ollama to generate a narrative and saves it in risk_narratives. Runs independently of the fraud_detection_agent.

**Dockerfile:** Python image; runs the app.

**requirements.txt:** FastAPI, psycopg2, scikit-learn, pandas, joblib, requests, prometheus_client.

### graph-analysis-service/

**app.py:** Reads transactions from Postgres, builds a transaction network (vendor–employee–amount); uses NetworkX and Neo4j to detect fraud rings, collusion, and suspicious clusters; writes results to icc_analytics.graph_insights (consumed by API gateway graph endpoints).

**Dockerfile:** Python image with Neo4j driver; runs the app.

**requirements.txt:** FastAPI, psycopg2, neo4j, networkx, prometheus_client.

---

## database/

### init/

**01-extensions.sql:** Enables uuid-ossp, pgvector, and optionally TimescaleDB.

**02-schemas.sql:** Creates schemas icc_core, icc_events, icc_analytics, icc_audit and grants.

**03-core-tables.sql:** Creates vendors, employees, user_roles, policies, purchase_orders, goods_receipts.

**04-transactions-table.sql:** Creates the transactions table and monthly partitions.

**05-documents-tables.sql:** Creates documents, document_metadata, and document_embeddings (with pgvector).

**06-events-table.sql:** Creates icc_events.events for the event log.

**07-alerts-cases-tables.sql:** Creates alerts, cases, and case_comments.

**08-feature-store-tables.sql:** Creates vendor_features, invoice_features, behavioral_features in icc_analytics.

**08-notify-triggers.sql:** Defines trigger functions that call pg_notify on alert insert/update and narrative create; used by the API gateway LISTEN loop to push events to SSE.

**09-materialized-views.sql:** Creates analytics materialized views (e.g. transaction_summary, vendor_risk_summary, alert_summary).

**10-trigger-functions.sql:** Audit or other trigger helper functions.

**11-stored-procedures.sql:** Stored procedures for analytics or feature updates.

**12-spring-scheduler-notes.sql:** Notes that scheduled jobs live in Spring Boot, not in DB cron.

**13-audit-tables.sql:** Creates icc_audit.audit_log.

**14-seed-data.sql:** Inserts seed data (admin user, roles, policies, sample vendor, feature row) and grants.

### migrations/

**add_fraud_checked_column.sql:** Adds fraud_checked (and related) columns to transactions.

**add_connector_notified_columns.sql:** Adds p2p_notified, te_notified (and similar) columns to transactions.

**005_case_assignment_system.sql:** Creates analyst_specializations, assignment_rules, case_assignment_history, analyst_workload view, find_best_analyst() function, and seeds default assignment rules.

**README.md:** Database overview and how init/migrations are applied.

---

## monitoring/

### prometheus/

**prometheus.yml:** Scrape configuration for the API gateway, connectors, agents, and ML services so Prometheus collects their metrics.

### grafana/

**dashboards/fraud-detection.json:** Dashboard for fraud alerts, scores, and types.

**dashboards/realtime-streaming.json:** Dashboard for real-time streaming / SSE-related metrics.

**dashboards/system-health.json:** Dashboard for service health, CPU, memory.

**provisioning/dashboards/dashboards.yml:** Tells Grafana to load the dashboard JSONs on startup.

**provisioning/datasources/prometheus.yml:** Configures Prometheus as the default Grafana datasource.

---

## data-generation/

**config.py:** Central config for DB connection and generation options (counts, etc.).

**continuous_generator.py:** Runs in a loop; every N seconds inserts new P2P/T&E transactions into the DB; about 10% of transactions have injected fraud (duplicate, high amount, rapid approval, SoD).

**db_helper.py:** DB connection and helper functions used by the generators.

**generate_employees.py:** Inserts synthetic employees into icc_core.employees.

**generate_invoice_pdfs.py:** Generates invoice PDF files (e.g. under generated_invoices/).

**generate_purchase_orders.py:** Inserts synthetic purchase orders into icc_core.purchase_orders.

**generate_transactions.py:** Bulk insert of synthetic transactions into icc_core.transactions.

**generate_vendors.py:** Inserts synthetic vendors into icc_core.vendors.

**load_all.py:** Orchestrates running the generators (vendors, employees, POs, transactions, and optionally PDFs) in order.

**stream_simulator.py:** Simulates a continuous stream of transactions for testing.

**install.sh:** Installs Python and dependencies (e.g. venv, pip install -r requirements.txt).

**verify-data.sh:** Checks that generated data exists (e.g. row counts, sample data).

**requirements.txt:** Python dependencies (psycopg2, Faker, etc.).

**README.md:** Explains how to run the generators and what data they produce.

---

## presentation/

**generate_ppt.py:** Script that uses python-pptx to build a PowerPoint with title and bullet slides for the Integrity Command Center presentation.

**requirements.txt:** python-pptx.

---

## ml-fraud-service/

**requirements.txt:** Python dependencies for an alternate or earlier ML fraud service (folder has no app code in the structure you have).

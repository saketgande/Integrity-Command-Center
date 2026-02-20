# Integrity Command Center — Resume Project Details

Use the sections below to describe this project on your resume. Pick the length that fits (short / medium / full).

---

## One-line description

**Integrity Command Center** — AI-powered, real-time fraud detection platform for P2P and T&E transactions, with rule-based + ML detection, case management, and a live analytics dashboard.

---

## Short (1–2 lines, for compact resumes)

**Integrity Command Center** | Enterprise fraud detection platform with real-time transaction monitoring, multi-layer detection (rules + Isolation Forest ML + LLM narratives), automated case generation, analyst assignment, and a Next.js dashboard. Built with Spring Boot, PostgreSQL/TimescaleDB, Docker, and React/Next.js.

---

## Medium (3–4 bullets)

**Integrity Command Center** — AI-Powered Fraud Detection Platform

- Designed and developed an enterprise fraud detection system that monitors P2P and T&E transactions in real time using Spring Boot API Gateway, PostgreSQL/TimescaleDB, and Dockerized microservices (connectors, compliance/fraud agents, ML services).
- Implemented multi-layer detection: rule-based (policy violations, SoD, duplicate invoices, fast approval), statistical heuristics, and ML (Isolation Forest); integrated Ollama/LLM for automated risk narratives and composite fraud scoring.
- Built a full-stack SaaS dashboard (Next.js, React, TypeScript, Tailwind, shadcn/ui) with alert management, fraud-type and severity filters, detailed alert drill-down (transaction, documents, AI narrative), case management, and analyst assignment workflow.
- Delivered end-to-end pipeline: synthetic data generation (Python), document OCR, feature store, case auto-generation and assignment, Prometheus/Grafana monitoring; deployed via Docker Compose with sub-minute detection latency from ingestion to alert.

---

## Full (detailed bullets for “Projects” section)

**Integrity Command Center** — AI-Powered Real-Time Fraud Detection System

- **Backend & data pipeline:** Built a microservices architecture with Spring Boot API Gateway (Java 17), REST APIs for alerts, cases, transactions, analytics, and employees; PostgreSQL/TimescaleDB for time-series and relational data; Docker Compose for 15+ services (connectors, compliance/fraud/case agents, OCR, embedding, Isolation Forest).
- **Fraud detection:** Implemented rule-based detection (policy violations, segregation of duties, duplicate invoices, fast approval, three-way match), statistical checks (Z-score, vendor risk, concentration), and ML-based anomaly detection (Isolation Forest); added composite fraud scoring with weighted categories and LLM-generated risk narratives (Ollama).
- **Case management:** Designed case generation from grouped alerts, assignment rules by fraud type, and analyst assignment API; built UI for case list, filters, and assign-to-analyst workflow with success/error toasts.
- **Frontend dashboard:** Developed a Next.js 16 (App Router) dashboard with real-time alert feed, fraud score trends, alert distribution by type, high-risk vendors, and pages for Alerts (with fraud-type/severity/status filters), Cases, Vendors, Monitoring, Reports, Data Sources, Notifications, and Settings; implemented alert detail view with transaction data, documents/OCR, AI narrative, and fraud analysis tabs.
- **Data & ops:** Created Python-based synthetic data generation (vendors, employees, transactions, invoice PDFs) with configurable fraud injection; set up Prometheus and Grafana for observability; documented deployment, start/stop scripts, and API usage.

**Tech stack:** Java 17, Spring Boot 3.2, PostgreSQL/TimescaleDB, Docker/Docker Compose, Next.js 16, React 19, TypeScript, Tailwind CSS, shadcn/ui, Recharts, Python (data generation), Ollama/LLM, Prometheus, Grafana.

---

## Keywords for ATS / skills section

Java, Spring Boot, REST API, PostgreSQL, TimescaleDB, Docker, Docker Compose, microservices, Next.js, React, TypeScript, Tailwind CSS, fraud detection, ML (Isolation Forest), LLM (Ollama), case management, real-time analytics, data pipeline, synthetic data, Python, Prometheus, Grafana.

---

## Optional: Role-oriented phrasing

- **Full-stack:** “Full-stack development of an AI-powered fraud detection platform: Spring Boot backend, Next.js dashboard, and Docker-based deployment.”
- **Backend:** “Designed and implemented fraud detection microservices (Spring Boot, PostgreSQL), rule engines, ML integration (Isolation Forest), and case/assignment APIs.”
- **Frontend:** “Built a Next.js fraud analytics dashboard with alert/case management, filters, drill-down views, and analyst assignment UI.”
- **Data/ML:** “Implemented multi-layer fraud detection (rules + Isolation Forest + LLM narratives) and composite scoring; built synthetic data and feature pipelines.”

---

*Use the short or medium version on the resume; keep the full version for interviews or a portfolio write-up.*

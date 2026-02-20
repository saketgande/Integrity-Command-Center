#!/usr/bin/env python3
"""Generate Integrity Command Center presentation (PPTX) with full text on every slide."""

from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RgbColor
from pptx.enum.text import PP_ALIGN

def set_shape_text(shape, text, font_size_pt=14, bold=False):
    """Set text on a shape with font size."""
    tf = shape.text_frame
    tf.clear()
    p = tf.paragraphs[0]
    p.text = text
    p.font.size = Pt(font_size_pt)
    p.font.bold = bold

def add_bullets(shape, bullets, font_size_pt=12):
    """Add bullet points to a text frame."""
    tf = shape.text_frame
    tf.clear()
    for i, line in enumerate(bullets):
        if i == 0:
            p = tf.paragraphs[0]
        else:
            p = tf.add_paragraph()
        p.text = line
        p.font.size = Pt(font_size_pt)
        p.space_before = Pt(6)

def add_slide_title_only(prs, title_text):
    """Add slide with only a title (blank layout)."""
    slide_layout = prs.slide_layouts[6]  # blank
    slide = prs.slides.add_slide(slide_layout)
    left = Inches(0.5)
    top = Inches(1)
    width = Inches(9)
    height = Inches(1)
    box = slide.shapes.add_textbox(left, top, width, height)
    set_shape_text(box, title_text, font_size_pt=28, bold=True)
    return slide

def add_slide_with_content(prs, title_text, bullet_lines, font_size=12):
    """Add slide with title and bullet content."""
    slide_layout = prs.slide_layouts[6]  # blank
    slide = prs.slides.add_slide(slide_layout)
    # Title
    title_box = slide.shapes.add_textbox(Inches(0.5), Inches(0.4), Inches(9), Inches(0.8))
    set_shape_text(title_box, title_text, font_size_pt=24, bold=True)
    # Content
    content_box = slide.shapes.add_textbox(Inches(0.5), Inches(1.3), Inches(9), Inches(5.5))
    add_bullets(content_box, bullet_lines, font_size_pt=font_size)
    return slide

def main():
    prs = Presentation()
    prs.slide_width = Inches(10)
    prs.slide_height = Inches(7.5)

    # Slide 1: Title
    add_slide_with_content(prs, "Integrity Command Center", [
        "AI-Powered Real-Time Fraud Detection System",
        "",
        "Enterprise platform for Procure-to-Pay (P2P) and Travel & Expense (T&E) transaction monitoring.",
        "Combines rule-based detection, statistical analysis, machine learning, and LLMs to identify fraud and policy violations.",
    ], font_size=14)

    # Slide 2: Agenda
    add_slide_with_content(prs, "Agenda", [
        "Overview and business value",
        "Types of fraud we detect",
        "How we detect fraud (four layers)",
        "System architecture",
        "Data we use and store",
        "Case assignment and workflows",
        "Results and next steps",
    ])

    # Slide 3: Overview
    add_slide_with_content(prs, "Overview", [
        "What it is: Enterprise-grade fraud detection platform that monitors financial transactions in real time.",
        "What it does:",
        "  • Real-time transaction monitoring – continuously ingests and analyzes P2P and T&E transactions.",
        "  • Multi-layered fraud detection – combines rules, statistics, ML (Isolation Forest), and LLM narratives.",
        "  • Automated alert generation – creates prioritized alerts with severity levels and risk scores.",
        "  • Intelligent case management – automatically generates investigation cases and auto-assigns them to analysts by fraud type and workload.",
        "  • Live dashboard – real-time monitoring with Server-Sent Events (SSE) for instant updates.",
        "  • Observability – Prometheus metrics and Grafana dashboards for system health.",
        "Target detection speed: Sub-2-minute from transaction creation to dashboard alert (achieved ~21 seconds in testing).",
    ], font_size=11)

    # Slide 4: Types of Fraud We Detect
    add_slide_with_content(prs, "Types of Fraud We Detect", [
        "Duplicate invoice – Same invoice number and vendor submitted more than once.",
        "Policy violation – Amount over threshold, missing approval, restricted vendor, or category limit exceeded.",
        "SoD violation – Segregation of Duties: same employee created and approved the transaction.",
        "Fast approval – Transaction approved suspiciously fast (e.g. under 10 minutes).",
        "Three-way mismatch – PO amount, Goods Receipt amount, and Invoice amount do not align.",
        "ML fraud (statistical) – High combined risk from Z-score, vendor risk, concentration, high value.",
        "Duplicate document – Near-duplicate documents detected via embedding cosine similarity (pgvector).",
        "ML anomaly (Isolation Forest) – Unsupervised ML flags statistically unusual transaction patterns.",
        "Severity levels: low, medium, high, critical (derived from risk score and rule type).",
    ], font_size=11)

    # Slide 5: How We Detect Fraud – Four Layers
    add_slide_with_content(prs, "How We Detect Fraud – Four Layers", [
        "1. Rule-based (Compliance Agent)",
        "   Duplicate: count same invoice_number + vendor_id in DB. Policy: evaluate JSONB rules (amount threshold, approval required, vendor restriction, category limit). SoD: same created_by and approved_by. Fast approval: approval time below threshold. Three-way match: compare PO, GR, and invoice amounts.",
        "2. Statistical and heuristic (Fraud Detection Agent)",
        "   Z-score on transaction amount vs vendor average/std. Vendor risk from feature store. Buyer–vendor concentration. High value (e.g. amount > $50K). Document similarity via pgvector cosine similarity on embeddings.",
        "3. Machine learning (Isolation Forest Service)",
        "   Features: amount, vendor transaction count, vendor avg/std, vendor risk, concentration, approval speed, days since last transaction, weekend/after-hours. Unsupervised Isolation Forest; score 0–100; threshold for anomaly. Creates alerts and optionally LLM narrative.",
        "4. LLM (Ollama)",
        "   Used after detection to generate human-readable risk narratives for investigators. Runs locally; no external API; data stays on-prem.",
    ], font_size=10)

    # Slide 6: System Architecture
    add_slide_with_content(prs, "System Architecture", [
        "Frontend: React dashboard (port 3000) – real-time alerts, cases, pie/bar charts; SSE for live updates.",
        "API Gateway: Spring Boot (8080) – JWT auth, routing, CORS, SSE streaming, metrics.",
        "Connectors: P2P (8081), T&E (8082), Document (8083) – poll DB and flag new transactions.",
        "Agents: Compliance (8091, rules), Fraud Detection (8092, stats + ML), Case Management (8093, narratives), Case Generation (Python, auto case creation and assignment).",
        "Database: PostgreSQL 16 with TimescaleDB and pgvector – transactions, alerts, cases, feature store, risk narratives, assignment rules and history.",
        "ML services: OCR (8101), Embedding (8102), Isolation Forest (8103) – Python/FastAPI.",
        "Monitoring: Prometheus (9090), Grafana (3001) – metrics and dashboards.",
    ], font_size=11)

    # Slide 7: Data We Use and Store
    add_slide_with_content(prs, "Data We Use and Store", [
        "Master data: Vendors, employees, policies, purchase orders, goods receipts, user roles.",
        "Transactions: P2P and T&E – invoice number, amount, currency, vendor, employee, status, timestamps; flags for fraud_checked, compliance_checked, notified.",
        "Alerts and cases: agent_type, alert_type, severity, risk_score, title, description, entity_id, rule_violations (JSONB), status, case_id; cases have case_number, priority, assigned_to, related_alerts, resolution.",
        "Analytics: vendor_features, invoice_features, behavioral_features; risk_narratives (LLM text); assignment_rules, analyst_specializations, case_assignment_history.",
        "Synthetic data: We generate vendors, employees, transactions (continuous generator); 10% of transactions have injected fraud (duplicate, high amount, rapid approval, SoD) for testing and demos.",
    ], font_size=11)

    # Slide 8: Case Assignment – How It Works
    add_slide_with_content(prs, "Case Assignment – How It Works", [
        "Case creation: Case Generation Agent (Python) runs on a schedule (e.g. every 60 seconds). Finds alerts with no case_id and groups them (e.g. by same transaction or vendor). Creates a case when: 3+ alerts on same transaction, or any critical alert, or ML anomaly score above threshold (e.g. 85).",
        "Assignment rules: Stored in DB (fraud_type, alert_type, risk range → required_specialization). Examples: policy_violation → compliance_specialist; vendor_risk → vendor_relations; ml_anomaly → data_analyst; high_value → senior_investigator; pattern_based → forensic_analyst; general → fraud_analyst.",
        "Auto-assignment: find_best_analyst (DB function or equivalent) selects an analyst with the right specialization and available capacity (current cases < max_concurrent_cases). Case gets assigned_to and assigned_at; a row is written to case_assignment_history with assignment_reason and rule_id.",
        "Frontend: Cases page shows a bordered table with columns: Case ID, Title, Assigned To (name, specialization, case type), Status, Priority, Alerts, Created. Unassigned cases show an Assign button for manual assignment.",
    ], font_size=10)

    # Slide 9: Key Results and Capabilities
    add_slide_with_content(prs, "Key Results and Capabilities", [
        "Multi-layer detection: rules, statistics, ML, and LLM narratives in one pipeline.",
        "Real-time pipeline: transaction ingestion to alert on dashboard in seconds.",
        "Automatic case creation and assignment by fraud type and analyst specialization.",
        "Local LLM (Ollama) for narratives – no external API cost; data stays on-prem.",
        "Full observability: Prometheus metrics and Grafana dashboards for system health and business KPIs.",
        "Production-style deployment: Docker Compose, health checks, structured logging.",
        "Detection speed target met: end-to-end in ~21 seconds in testing.",
    ])

    # Slide 10: Next Steps
    add_slide_with_content(prs, "Next Steps", [
        "Pilot with one business unit or region.",
        "Expand to additional transaction types or data sources as needed.",
        "Tune rules and ML thresholds based on investigator feedback.",
        "Add or adjust analyst specializations and assignment rules as the team grows.",
    ])

    # Slide 11: Thank You
    add_slide_with_content(prs, "Thank You", [
        "Integrity Command Center",
        "AI-Powered Real-Time Fraud Detection System",
        "",
        "Questions?",
    ], font_size=14)

    out_path = "Integrity_Command_Center_Presentation.pptx"
    prs.save(out_path)
    print(f"Saved: {out_path}")

if __name__ == "__main__":
    main()

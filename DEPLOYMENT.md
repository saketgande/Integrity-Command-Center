# Integrity Command Center - Deployment Guide

## 🚀 Quick Deployment (< 10 minutes)

This guide will help you deploy the complete Integrity Command Center system from scratch.

---

## 📋 Prerequisites

### Required Software
- **Docker Desktop** (v20.10+) - [Download](https://www.docker.com/products/docker-desktop/)
- **Git** - For cloning the repository
- **Ollama** (Optional) - For LLM narrative generation

### System Requirements

**Minimum**:
- CPU: 4 cores
- RAM: 8 GB
- Disk: 20 GB free space
- OS: macOS, Linux, or Windows (WSL2)

**Recommended**:
- CPU: 8+ cores
- RAM: 16 GB
- Disk: 50 GB free space
- OS: macOS or Linux

### Port Requirements

Ensure these ports are available:

| Port | Service | Required |
|------|---------|----------|
| 3000 | Frontend Dashboard | ✅ Yes |
| 8080 | API Gateway | ✅ Yes |
| 8081 | P2P Connector | ✅ Yes |
| 8082 | T&E Connector | ✅ Yes |
| 8083 | Document Connector | ✅ Yes |
| 8091 | Compliance Agent | ✅ Yes |
| 8092 | Fraud Detection Agent | ✅ Yes |
| 8093 | Case Management Agent | ✅ Yes |
| 8101 | OCR Service | ✅ Yes |
| 8102 | Embedding Service | ✅ Yes |
| 8103 | Isolation Forest Service | ✅ Yes |
| 5432 | PostgreSQL | ✅ Yes |
| 9090 | Prometheus | ⚠️ Optional |
| 3001 | Grafana | ⚠️ Optional |
| 11434 | Ollama | ⚠️ Optional |

---

## 📥 Step 1: Clone Repository

```bash
# Clone the repository
git clone <repository-url>
cd Integrity_Command_Center

# Verify structure
ls -la
```

You should see:
```
agents/
api-gateway/
connectors/
data-generation/
database/
frontend/
ml-services/
monitoring/
docker-compose.yml
README.md
DEPLOYMENT.md
```

---

## 🐳 Step 2: Start Core Services

### Option A: Start Everything (Recommended)

```bash
# Build and start all services
docker-compose up -d --build

# This will take 5-10 minutes on first run
# Docker will:
# - Download base images
# - Build 11 custom images
# - Start all containers
# - Initialize the database
```

### Option B: Start Services Incrementally

```bash
# 1. Start database first
docker-compose up -d postgres
sleep 30  # Wait for database initialization

# 2. Start backend services
docker-compose up -d api-gateway p2p-connector te-connector document-connector

# 3. Start AI agents
docker-compose up -d compliance-agent fraud-detection-agent case-management-agent

# 4. Start ML services
docker-compose up -d ocr-service embedding-service isolation-forest-service

# 5. Start frontend
docker-compose up -d frontend

# 6. Start monitoring (optional)
docker-compose up -d prometheus grafana
```

---

## 🔄 Rebuilding after code changes

**Everything runs in Docker except data generation.** Data generation (e.g. `data-generation/` scripts or continuous generator) is typically run on the host. When you change application code, rebuild and restart the affected containers so they serve the new code.

### Frontend or API Gateway changes

After changing the **frontend** (new pages, routes, UI) or the **API gateway** (new endpoints, controllers):

```bash
# Rebuild and restart frontend and api-gateway (no cache so latest code is used)
docker-compose build frontend api-gateway --no-cache
docker-compose up -d frontend api-gateway
```

Then hard-refresh the app in your browser (Cmd+Shift+R / Ctrl+Shift+R) or open http://localhost:3000 in a new tab.

- **Frontend** is served at **http://localhost:3000** (container port 80 mapped to 3000).
- **API gateway** is at **http://localhost:8080**; the frontend container proxies `/api` to the gateway.

### Other services (connectors, agents, ML services)

If you change a connector, agent, or ML service:

```bash
# Example: rebuild and restart only the api-gateway and fraud-detection-agent
docker-compose build api-gateway fraud-detection-agent --no-cache
docker-compose up -d api-gateway fraud-detection-agent
```

### Full rebuild (all custom images)

```bash
docker-compose build --no-cache
docker-compose up -d
```

---

## 📄 Document generation and OCR (not in Docker)

**Are they running?**

| Component | In Docker? | Running? |
|-----------|------------|----------|
| **OCR service** | ✅ Yes (`icc-ocr-service`) | Yes – it runs with `docker-compose up`. It polls the DB for documents with no `extracted_text` and fills OCR text. |
| **Document creation** (rows in `icc_core.documents` with `transaction_id`) | ❌ No | **No** – you must run the data-generation scripts on your machine. They are not containerized. |

So **the OCR service is running** in Docker, but **document generation** (rows in `icc_core.documents`) is created by the data-generation scripts. The **continuous generator** creates transactions and, for a fraction of them, a linked invoice document (same transaction); all are fraud-checked. Until you run those scripts, there are no document rows for the OCR service to process, and the Fraud Transactions → Unstructured data → “Documents & OCR text” section will stay empty.

### How to run document generation (on your host)

1. **Ensure Postgres is up** (so `localhost:5432` reaches the DB):
   ```bash
   docker-compose up -d postgres
   ```

2. **From the project root**, run the full data load (vendors, employees, transactions, **and** documents with `transaction_id`):
   ```bash
   cd data-generation
   pip install -r requirements.txt   # if not already
   python load_all.py
   ```
   This runs all phases including **Phase 5: generate_invoice_pdfs**, which inserts rows into `icc_core.documents` with `transaction_id` and writes PDFs under `data-generation/generated_invoices/`.

3. **Optional – only documents (if you already have transactions):**
   ```bash
   cd data-generation
   python -c "import generate_invoice_pdfs; generate_invoice_pdfs.generate_invoice_pdfs()"
   ```
   Requires existing rows in `icc_core.transactions` (e.g. from `load_all.py` or the continuous generator).

4. **OCR service:** Already running in Docker. It processes documents that have `extracted_text IS NULL`. The current script only looks at documents created in the **last 5 minutes**; if you need older documents processed, the OCR service would need to be changed to process any document with null `extracted_text`. Note: `generate_invoice_pdfs.py` inserts documents with `extracted_text` and `ocr_status = 'processed'` already set, so those rows are considered done and OCR does not need to run for them.

After running `load_all.py` (or the document step), refresh the Fraud Transactions page and open a transaction that has documents; “Documents & OCR text” should show content.

---

## ✅ Step 3: Verify Deployment

### Check Container Status

```bash
# View all running containers
docker-compose ps

# Expected output: All services should show "Up" status
```

Expected services:
- ✅ icc-postgres (healthy)
- ✅ icc-api-gateway (healthy)
- ✅ icc-p2p-connector (up)
- ✅ icc-te-connector (up)
- ✅ icc-document-connector (up)
- ✅ icc-compliance-agent (up)
- ✅ icc-fraud-detection-agent (up)
- ✅ icc-case-management-agent (up)
- ✅ icc-ocr-service (up)
- ✅ icc-embedding-service (up)
- ✅ icc-isolation-forest-service (up)
- ✅ icc-frontend (up)
- ⚠️ icc-prometheus (up) - optional
- ⚠️ icc-grafana (up) - optional

### Check Logs

```bash
# View logs for all services
docker-compose logs -f

# View logs for specific service
docker-compose logs -f api-gateway

# Check for startup confirmation
docker logs icc-api-gateway 2>&1 | grep "Started ApiGatewayApplication"
```

### Health Checks

```bash
# Database
docker exec icc-postgres pg_isready -U icc_user

# API Gateway
curl http://localhost:8080/actuator/health

# Connectors
curl http://localhost:8081/actuator/health  # P2P
curl http://localhost:8082/actuator/health  # T&E
curl http://localhost:8083/actuator/health  # Document

# Agents
curl http://localhost:8091/actuator/health  # Compliance
curl http://localhost:8092/actuator/health  # Fraud Detection
curl http://localhost:8093/actuator/health  # Case Management

# ML Services
curl http://localhost:8101/health           # OCR
curl http://localhost:8102/health           # Embedding
curl http://localhost:8103/health           # Isolation Forest

# Frontend
curl -I http://localhost:3000
```

All should return `200 OK` or `{"status":"UP"}`.

---

## 🎲 Step 4: Generate Test Data

### Option A: Continuous Data Stream (Recommended)

This simulates real-time transaction creation:

```bash
# Navigate to data generation folder
cd data-generation

# Create virtual environment
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Start continuous generator
python3 continuous_generator.py

# Output:
# ✅ Connected to database
# 📊 Starting continuous transaction generation...
# ✨ Generated P2P transaction: $1,245.67 (Vendor: Acme Corp)
# ✨ Generated T&E transaction: $567.89 (Employee: John Doe)
# 📊 Total generated: 10
```

**Options**:
- Default: 1 transaction per second; a fraction of transactions also get a linked invoice document (unstructured). All are fraud-checked.
- Customize: Edit `continuous_generator.py` (e.g. `INVOICE_DOCUMENT_RATE`, batch size, interval). Stop: Press `Ctrl+C`.

### Option B: Batch Load Historical Data

For testing with large datasets:

```bash
cd data-generation

# Generate all reference data + transactions
python3 load_all.py

# This generates:
# - 200 vendors
# - 100 employees
# - 15,000 purchase orders
# - 31,500 transactions (21,000 P2P + 10,500 T&E)
# - 5,250 invoice PDFs
# - Fraud patterns (duplicates, violations, etc.)
```

---

## 🌐 Step 5: Access the System

### Frontend Dashboard

```bash
# Open in browser
open http://localhost:3000

# Or manually visit:
# http://localhost:3000
```

**Default Credentials**: No authentication required by default

**Features**:
- Real-time dashboard with live stats
- Alert monitoring with SSE updates
- Case management
- Analytics and charts

### API Gateway

```bash
# Test endpoints
curl http://localhost:8080/api/stats

# View recent alerts
curl http://localhost:8080/api/alerts?limit=10
```

### Monitoring (Grafana)

```bash
# Open Grafana
open http://localhost:3001

# Login:
# Username: admin
# Password: admin
```

**Available Dashboards**:
1. System Overview
2. Fraud Detection Metrics
3. Agent Performance
4. Connector Throughput
5. Database Performance
6. Business KPIs

### Prometheus

```bash
# Open Prometheus
open http://localhost:9090

# Query examples:
# - p2p_transactions_processed_total
# - fraud_detected_total
# - http_server_requests_seconds
```

---

## 🔧 Step 6: Optional - Ollama LLM Setup

For AI-generated risk narratives (optional but recommended):

### Install Ollama

```bash
# macOS/Linux
curl -fsSL https://ollama.com/install.sh | sh

# Or download from: https://ollama.com/download
```

### Download Model

```bash
# Pull llama3.2:1b model (~600 MB)
ollama pull llama3.2:1b

# Verify installation
ollama list
```

### Start Ollama Server

```bash
# Start Ollama (it runs on port 11434 by default)
ollama serve

# Test connection
curl http://localhost:11434/api/tags
```

### Verify Integration

```bash
# Check case management agent logs
docker logs icc-case-management-agent | grep -i ollama

# You should see:
# "Ollama client configured at: http://host.docker.internal:11434"
# "Successfully generated narrative using Ollama"
```

**Without Ollama**: The system will use template-based narratives as fallback.

---

## 📊 Step 7: Verify End-to-End Flow

### Test Complete Fraud Detection Pipeline

```bash
# 1. Generate a test transaction
cd data-generation
python3 -c "
from continuous_generator import generate_p2p_transaction
import psycopg2

conn = psycopg2.connect(
    host='localhost',
    port=5432,
    database='integrity_command_center',
    user='icc_user',
    password='icc_password'
)
generate_p2p_transaction(conn.cursor())
conn.commit()
print('✅ Transaction created')
"

# 2. Wait 30 seconds for processing
sleep 30

# 3. Check if alert was created
curl http://localhost:8080/api/alerts?limit=1

# 4. Check dashboard
open http://localhost:3000
```

**Expected Timeline**:
```
00:00 - Transaction created in database
00:05 - P2P connector picks up transaction (sets p2p_notified=true)
00:10 - Compliance agent analyzes (rule checks)
00:15 - Fraud detection agent analyzes (ML + stats)
00:20 - Case management agent generates narrative (if high risk)
00:21 - Alert appears in dashboard (via SSE)
```

---

## 🛠️ Troubleshooting

### Services Won't Start

```bash
# Check Docker daemon
docker info

# Check port conflicts
lsof -i :8080  # Check if port is in use

# View error logs
docker-compose logs api-gateway
```

**Common Issues**:
- Port already in use → Change ports in `docker-compose.yml`
- Out of memory → Increase Docker memory limit
- Build failure → Check Maven/npm cache, rebuild with `--no-cache`

### Database Connection Issues

```bash
# Test database connectivity
docker exec -it icc-postgres psql -U icc_user -d integrity_command_center

# Check database logs
docker logs icc-postgres

# Verify initialization
docker exec icc-postgres psql -U icc_user -d integrity_command_center -c "\dt icc_core.*"
```

### Frontend Not Loading

```bash
# Rebuild frontend
docker-compose build frontend --no-cache
docker-compose up -d frontend

# Check nginx logs
docker logs icc-frontend

# Clear browser cache
# Cmd+Shift+R (Mac) or Ctrl+Shift+R (Windows/Linux)
```

### API Gateway Timeout

```bash
# Check if database is ready
docker exec icc-postgres pg_isready

# Increase timeout in docker-compose.yml
# healthcheck:
#   timeout: 30s

# Restart API gateway
docker-compose restart api-gateway
```

### Ollama Not Connecting

```bash
# Verify Ollama is running
curl http://localhost:11434/api/tags

# Check from Docker container
docker exec icc-case-management-agent curl http://host.docker.internal:11434/api/tags

# On Linux, use host network mode or update to container IP
```

### Metrics Not Showing in Grafana

```bash
# Check Prometheus targets
open http://localhost:9090/targets

# All should show "UP"

# Restart Prometheus
docker-compose restart prometheus

# Re-import dashboards in Grafana
# Settings → Dashboards → Import → Upload JSON
```

---

## 🔄 Common Operations

### Stop All Services

```bash
# Stop but keep data
docker-compose stop

# Stop and remove containers (data persists in volumes)
docker-compose down

# Stop and remove everything including volumes
docker-compose down -v
```

### Restart Specific Service

```bash
# Restart without rebuilding
docker-compose restart api-gateway

# Rebuild and restart
docker-compose up -d --build api-gateway
```

### View Real-Time Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f fraud-detection-agent

# Last 100 lines
docker-compose logs --tail=100 api-gateway
```

### Database Access

```bash
# Open psql shell
docker exec -it icc-postgres psql -U icc_user -d integrity_command_center

# Run SQL query
docker exec icc-postgres psql -U icc_user -d integrity_command_center -c "SELECT COUNT(*) FROM icc_core.transactions"

# Backup database
docker exec icc-postgres pg_dump -U icc_user integrity_command_center > backup.sql

# Restore database
cat backup.sql | docker exec -i icc-postgres psql -U icc_user -d integrity_command_center
```

### Update Application Code

```bash
# 1. Make changes to code
# 2. Rebuild affected service
docker-compose build api-gateway

# 3. Restart service
docker-compose up -d api-gateway

# 4. Verify
docker logs icc-api-gateway
```

---

## 📈 Performance Tuning

### Database Optimization

```sql
-- Run inside psql
\c integrity_command_center

-- Analyze tables
ANALYZE icc_core.transactions;
ANALYZE icc_core.alerts;

-- Reindex
REINDEX TABLE icc_core.transactions;

-- Vacuum
VACUUM ANALYZE;
```

### Memory Configuration

Edit `docker-compose.yml`:

```yaml
services:
  postgres:
    environment:
      # Increase shared_buffers
      POSTGRES_INITDB_ARGS: "-E UTF8 --shared_buffers=512MB"
  
  api-gateway:
    environment:
      # Increase Java heap
      JAVA_OPTS: "-Xms512m -Xmx2048m"
```

### Connection Pool Tuning

Edit `application.properties` in API Gateway:

```properties
spring.datasource.hikari.maximum-pool-size=20
spring.datasource.hikari.minimum-idle=5
spring.datasource.hikari.connection-timeout=30000
```

---

## 🔐 Production Deployment Checklist

Before deploying to production:

### Security
- [ ] Change default database password
- [ ] Enable JWT authentication on API Gateway
- [ ] Configure HTTPS/TLS certificates
- [ ] Enable database SSL connections
- [ ] Set up firewall rules
- [ ] Configure secrets management (e.g., Vault)
- [ ] Enable audit logging

### Monitoring
- [ ] Configure Prometheus retention (default: 15 days)
- [ ] Set up Grafana alerting rules
- [ ] Configure log aggregation (e.g., ELK stack)
- [ ] Enable distributed tracing (e.g., Jaeger)
- [ ] Set up uptime monitoring

### High Availability
- [ ] Deploy database replica for read scalability
- [ ] Configure load balancer for API Gateway
- [ ] Set up Redis for session storage
- [ ] Enable automatic restarts
- [ ] Configure health check thresholds

### Backup & Recovery
- [ ] Automated database backups (daily)
- [ ] Off-site backup storage
- [ ] Test restore procedures
- [ ] Document recovery runbook

### Scalability
- [ ] Horizontal scaling for connectors and agents
- [ ] Kubernetes deployment (instead of Docker Compose)
- [ ] Configure auto-scaling policies
- [ ] Set up CDN for frontend assets

---

## 📚 Additional Resources

### Documentation
- [README.md](README.md) - Complete project documentation
- [Database Schema](database/README.md) - Database structure
- [API Specification](api-docs/) - REST API documentation

### External Links
- [Spring Boot Documentation](https://spring.io/projects/spring-boot)
- [React Documentation](https://react.dev)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [TimescaleDB Documentation](https://docs.timescale.com/)
- [pgvector Documentation](https://github.com/pgvector/pgvector)
- [Ollama Documentation](https://ollama.com/docs)

### Support
- GitHub Issues: [Report a bug](https://github.com/...)
- Email: saket.gande@example.com

---

## 🎓 Next Steps

After successful deployment:

1. **Explore the Dashboard**
   - Monitor real-time alerts
   - Review fraud detection metrics
   - Analyze transaction patterns

2. **Configure Alerting**
   - Set up Grafana alerts
   - Configure email notifications
   - Define alert thresholds

3. **Customize Detection Rules**
   - Edit compliance rules in `compliance-agent`
   - Tune ML model parameters
   - Add custom fraud patterns

4. **Integration**
   - Connect to real data sources (SAP, Concur, etc.)
   - Set up data pipelines
   - Configure authentication

5. **Scale**
   - Deploy to Kubernetes
   - Set up horizontal pod autoscaling
   - Configure distributed caching

---

## 📝 Quick Reference

### Key Commands

```bash
# Start everything
docker-compose up -d --build

# Stop everything
docker-compose down

# View logs
docker-compose logs -f

# Restart service
docker-compose restart <service-name>

# Database shell
docker exec -it icc-postgres psql -U icc_user -d integrity_command_center

# Generate test data
cd data-generation && python3 continuous_generator.py
```

### Key URLs

```
Frontend:     http://localhost:3000
API Gateway:  http://localhost:8080
Grafana:      http://localhost:3001
Prometheus:   http://localhost:9090
```

### Key Files

```
docker-compose.yml          - Service orchestration
database/init/*.sql         - Database schema
monitoring/prometheus.yml   - Metrics config
monitoring/grafana/         - Dashboards
```

---

**Deployment Time**: ~10 minutes (first time), ~2 minutes (subsequent)  
**Last Updated**: February 8, 2026  
**Version**: 1.0.0

✅ **You're all set!** Your Integrity Command Center is now running and ready to detect fraud in real-time.

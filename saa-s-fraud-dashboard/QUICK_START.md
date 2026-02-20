# Quick Start Guide - SaaS Fraud Dashboard

## ✅ Your Dashboard is Now Running!

**Dashboard URL**: http://localhost:3003
**Backend API**: http://localhost:8080

---

## System Status

### Backend (Running ✅)
- **API Gateway**: http://localhost:8080
- **PostgreSQL**: localhost:5432
- **Neo4j**: http://localhost:7474
- **Grafana**: http://localhost:3001

Backend stats retrieved:
- Total Transactions: **3,883**
- Flagged Transactions: **3,010**
- Total Alerts: **4,835**
- Unassigned Alerts: **4,835**
- Confirmed Fraud: **6**

### Frontend (Running ✅)
- **Dashboard**: http://localhost:3003
- Built with Next.js 16.1.6 (Turbopack)
- Using `.env.local` for API configuration

---

## What You Can Do Now

### 1. Access the Dashboard
Open your browser and go to:
```
http://localhost:3003
```

### 2. View Real-time Data
The dashboard displays:
- 📊 **Metric Cards**: Total transactions, flagged transactions, open alerts, cases resolved
- 📈 **Fraud Score Chart**: Trends over the last 24 hours
- 🔔 **Alert Distribution**: Pie chart of alert types
- ⚠️ **Recent Alerts Table**: Latest fraud alerts with details
- 👥 **High Risk Vendors**: Top risky entities
- 📝 **Activity Feed**: Real-time system events

### 3. Auto-Refresh
The dashboard automatically refreshes data every 30 seconds, so you always see the latest information.

---

## Managing the Services

### Stop the Dashboard
Press `Ctrl+C` in the terminal where the dashboard is running, or:
```bash
# Find and kill the process
lsof -ti:3003 | xargs kill
```

### Restart the Dashboard
```bash
cd /Users/saketgande/Desktop/Integrity_Command_Center/saa-s-fraud-dashboard
PORT=3003 npm run dev
```

### Stop the Backend
```bash
cd /Users/saketgande/Desktop/Integrity_Command_Center
docker-compose down
```

### Restart the Backend
```bash
cd /Users/saketgande/Desktop/Integrity_Command_Center
docker-compose up -d
```

### View Backend Logs
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f api-gateway
docker-compose logs -f fraud-detection-agent
```

---

## Troubleshooting

### Dashboard not showing data?

1. **Check if backend is responding:**
   ```bash
   curl http://localhost:8080/api/health
   curl http://localhost:8080/api/stats
   ```

2. **Check browser console** (F12) for errors

3. **Verify environment file:**
   ```bash
   cat /Users/saketgande/Desktop/Integrity_Command_Center/saa-s-fraud-dashboard/.env.local
   ```
   Should contain: `NEXT_PUBLIC_API_URL=http://localhost:8080`

### Port already in use?

If port 3003 is taken, use a different port:
```bash
PORT=3004 npm run dev
```

### CORS errors?

The API Gateway is configured to allow `http://localhost:3000` and `http://localhost:3001`. If using a different port, you may need to update the backend CORS configuration in:
```
/Users/saketgande/Desktop/Integrity_Command_Center/api-gateway/src/main/resources/application.properties
```

Add your port to:
```properties
cors.allowed-origins=http://localhost:3000,http://localhost:3001,http://localhost:3003
```

Then restart the api-gateway:
```bash
docker-compose restart api-gateway
```

---

## API Endpoints Reference

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/health` | GET | Health check |
| `/api/stats` | GET | Transaction statistics |
| `/api/alerts/recent?limit=N` | GET | Recent alerts |
| `/api/alerts/{id}` | GET | Alert details |
| `/api/analytics/alert-types/{timeRange}` | GET | Alert type distribution |
| `/api/cases/stats` | GET | Case statistics |
| `/api/transactions` | GET | Transaction list |
| `/api/employees` | GET | Employee list |
| `/api/graph/insights` | GET | Graph analysis insights |

---

## Next Steps

### Explore Features
- Navigate through the sidebar menu
- Click on alerts to see details
- Check the activity feed for real-time updates
- View different time ranges for analytics

### Generate More Data
```bash
cd /Users/saketgande/Desktop/Integrity_Command_Center/data-generation
python continuous_generator.py
```

### Monitor System Health
- **Grafana Dashboards**: http://localhost:3001 (admin/admin123)
- **Prometheus Metrics**: http://localhost:9090
- **Neo4j Browser**: http://localhost:7474 (neo4j/frauddetection123)

---

## Production Deployment

When ready for production:

1. **Build the dashboard:**
   ```bash
   npm run build
   npm run start
   ```

2. **Update environment variables** for production API URL

3. **Deploy with Docker:**
   Update `docker-compose.yml` to use the `saa-s-fraud-dashboard` directory instead of `frontend`

---

## Support

- **Main Documentation**: `/Users/saketgande/Desktop/Integrity_Command_Center/README.md`
- **Deployment Guide**: `/Users/saketgande/Desktop/Integrity_Command_Center/DEPLOYMENT.md`
- **Dashboard README**: `/Users/saketgande/Desktop/Integrity_Command_Center/saa-s-fraud-dashboard/README.md`

---

**Last Updated**: February 10, 2026
**Dashboard Version**: 0.1.0
**Next.js Version**: 16.1.6

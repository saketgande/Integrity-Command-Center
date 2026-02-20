# Frontend Quick Start

## 🚀 Start the Frontend

### Option 1: Development Mode (Recommended for testing)
```bash
cd /Users/saketgande/Desktop/Integrity_Command_Center/frontend
npm run dev
```
Access at: **http://localhost:3000**

### Option 2: Docker (Production)
```bash
cd /Users/saketgande/Desktop/Integrity_Command_Center
docker-compose up -d --build frontend
```
Access at: **http://localhost:3000**

---

## 🔐 Login Credentials

**Email:** `admin@icc.com`  
**Password:** `admin123`

---

## 📊 What You'll See

### Dashboard
- **4 Metric Cards**: Total Alerts, Critical Alerts, Open Cases, Response Time
- **Real-time Alerts Feed**: Auto-refreshes every 10 seconds
- **Color-coded severity**: Critical (red), High (orange), Medium (yellow)

### Alerts Page
- Full list of all fraud alerts
- Severity badges and risk scores
- Filter and search (UI ready)

---

## 🛠️ Troubleshooting

### If login fails:
1. Make sure API Gateway is running:
   ```bash
   docker ps | grep api-gateway
   ```

2. Check API Gateway logs:
   ```bash
   docker logs icc-api-gateway
   ```

### If alerts don't load:
1. Create test alert manually (see Sprint 1 summary)
2. Check browser console for errors
3. Verify API is accessible at `http://localhost:8080/api`

---

## 📁 File Structure

```
frontend/
├── src/
│   ├── pages/          # Dashboard, Alerts, Cases, Analytics
│   ├── components/     # Layout
│   ├── contexts/       # AuthContext
│   ├── services/       # API client
│   └── App.tsx         # Main app
├── Dockerfile
└── package.json
```

---

## ✅ Phase 6 Complete!

**Frontend Dashboard is ready!**  
- Modern React UI
- Real-time updates
- JWT authentication
- Docker deployment

**Progress: 70% Complete (7 of 10 phases)**

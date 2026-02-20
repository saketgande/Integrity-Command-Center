# SaaS Fraud Dashboard

A modern, real-time fraud detection dashboard built with Next.js 15, React 19, and Tailwind CSS. This dashboard connects to the Integrity Command Center backend to display fraud detection metrics, alerts, and analytics.

## Features

- 📊 Real-time fraud detection metrics
- 🚨 Alert monitoring and distribution
- 📈 Fraud score trends and analytics
- 🎯 High-risk vendor tracking
- 📋 Recent alerts table with filtering
- 🔄 Live activity feed
- 🎨 Modern, responsive UI with dark mode support
- ⚡ Built with Next.js 15 (App Router) and React Server Components

## Prerequisites

- Node.js 18+ (you have v22.17.1 ✅)
- npm or pnpm
- Backend API Gateway running on `http://localhost:8080`

## Quick Start

### Option 1: Using the Start Script (Recommended)

```bash
cd /Users/saketgande/Desktop/Integrity_Command_Center/saa-s-fraud-dashboard
./start-dashboard.sh
```

The script will:
1. Install dependencies if needed
2. Create `.env.local` if it doesn't exist
3. Start the development server

### Option 2: Manual Setup

```bash
# Install dependencies
npm install

# Create environment file
echo "NEXT_PUBLIC_API_URL=http://localhost:8080" > .env.local

# Start development server
npm run dev
```

The dashboard will be available at `http://localhost:3000`

## Backend Setup

Make sure your Integrity Command Center backend is running:

```bash
cd /Users/saketgande/Desktop/Integrity_Command_Center
docker-compose up -d
```

Wait for all services to be healthy (about 2-3 minutes), then verify:

```bash
# Check if API Gateway is running
curl http://localhost:8080/api/health

# Check stats endpoint
curl http://localhost:8080/api/stats
```

## API Endpoints Used

The dashboard connects to the following API Gateway endpoints:

| Endpoint | Purpose |
|----------|---------|
| `/api/stats` | Transaction and alert statistics |
| `/api/alerts/recent?limit=N` | Recent fraud alerts |
| `/api/analytics/alert-types/24h` | Alert distribution by type |
| `/api/cases/stats` | Case management statistics |

## Configuration

### Environment Variables

Create a `.env.local` file in the dashboard directory:

```env
# API Gateway URL (default: http://localhost:8080)
NEXT_PUBLIC_API_URL=http://localhost:8080
```

To use a different API URL (e.g., production):

```env
NEXT_PUBLIC_API_URL=https://api.yourcompany.com
```

## Project Structure

```
saa-s-fraud-dashboard/
├── app/                    # Next.js App Router
│   ├── layout.tsx         # Root layout
│   ├── page.tsx           # Main dashboard page
│   └── globals.css        # Global styles
├── components/
│   ├── dashboard/         # Dashboard components
│   │   ├── metric-cards.tsx
│   │   ├── fraud-score-chart.tsx
│   │   ├── alert-distribution.tsx
│   │   ├── recent-alerts-table.tsx
│   │   ├── high-risk-vendors.tsx
│   │   ├── activity-feed.tsx
│   │   ├── top-navbar.tsx
│   │   └── left-sidebar.tsx
│   └── ui/                # Reusable UI components (shadcn/ui)
├── lib/
│   ├── api.ts             # API client and types
│   └── utils.ts           # Utility functions
└── public/                # Static assets

```

## Dashboard Components

### Metric Cards
Displays key metrics:
- Total Transactions
- Flagged Transactions (with fraud rate)
- Open Alerts
- Cases Resolved

Auto-refreshes every 30 seconds.

### Fraud Score Chart
Line chart showing fraud score trends over the last 24 hours.

### Alert Distribution
Pie chart showing alert types and their distribution.

### High Risk Vendors
Table of vendors with the highest risk scores.

### Recent Alerts Table
Paginated table of recent fraud alerts with:
- Alert ID and type
- Risk score
- Status
- Timestamp
- Quick actions

### Activity Feed
Real-time feed of system activities and notifications.

## Technology Stack

- **Framework**: Next.js 15.1.6 (App Router, React Server Components)
- **React**: 19.2.3
- **UI Library**: shadcn/ui (Radix UI + Tailwind CSS)
- **Charts**: Recharts 2.15.0
- **Styling**: Tailwind CSS 3.4 + tailwindcss-animate
- **Icons**: Lucide React
- **Form Handling**: React Hook Form + Zod
- **Theme**: next-themes (dark mode support)

## Development

### Available Scripts

```bash
# Start development server (with Turbopack)
npm run dev

# Build for production
npm run build

# Start production server
npm run start

# Run linter
npm run lint
```

### Adding New Components

This project uses shadcn/ui. To add a new component:

```bash
npx shadcn-ui@latest add [component-name]
```

## Troubleshooting

### Dashboard shows "Failed to fetch stats"

1. Check if the backend API Gateway is running:
   ```bash
   curl http://localhost:8080/api/health
   ```

2. Check if Docker services are up:
   ```bash
   docker ps | grep icc-
   ```

3. Check browser console for CORS errors
   - The API Gateway should allow `http://localhost:3000` (configured in `application.properties`)

### Port 3000 already in use

```bash
# Find and kill the process using port 3000
lsof -ti:3000 | xargs kill -9

# Or use a different port
PORT=3001 npm run dev
```

### Dependencies installation fails

```bash
# Clear npm cache
npm cache clean --force

# Remove node_modules and package-lock.json
rm -rf node_modules package-lock.json

# Reinstall
npm install
```

## Integration with Integrity Command Center

This dashboard is designed to work with the Integrity Command Center backend. Make sure:

1. ✅ PostgreSQL database is running with TimescaleDB
2. ✅ API Gateway is running on port 8080
3. ✅ All backend agents and services are healthy
4. ✅ Data is being generated (connectors are polling)

To start the full system:

```bash
# From the main project directory
cd /Users/saketgande/Desktop/Integrity_Command_Center

# Start all backend services
docker-compose up -d

# Wait for services to be healthy (check logs)
docker-compose logs -f api-gateway

# In a new terminal, start the dashboard
cd saa-s-fraud-dashboard
./start-dashboard.sh
```

## Production Deployment

### Build for Production

```bash
npm run build
```

### Deploy with Docker

The dashboard is already included in the main `docker-compose.yml`:

```yaml
frontend:
  build:
    context: ./frontend
    dockerfile: Dockerfile
  container_name: icc-frontend
  ports:
    - "3000:80"
```

To use this SaaS dashboard instead, update the docker-compose.yml to point to the `saa-s-fraud-dashboard` directory.

## License

Part of the Integrity Command Center project.

## Support

For issues or questions, check the main project documentation in `/Users/saketgande/Desktop/Integrity_Command_Center/README.md`

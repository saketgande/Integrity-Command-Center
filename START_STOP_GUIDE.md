# Start & Stop Guide – Integrity Command Center

This project has **two parts**: the **backend** (Docker) and the **SaaS fraud dashboard** (Next.js on your machine). Stopping and starting is a bit different from “just running docker build.”

---

## Quick reference

| Action | Command |
|--------|--------|
| **Stop everything** | `./STOP_SYSTEM.sh` |
| **Start everything** | `./START_SYSTEM.sh` |
| **Start backend only** | `docker-compose up -d` |
| **Stop backend only** | `docker-compose down` |
| **Start dashboard only** | `cd saa-s-fraud-dashboard && npm run dev` (or `PORT=3003 npm run dev`) |

---

## 1. How it’s different from “just Docker”

- **Backend (API Gateway, DB, connectors, agents, ML, etc.)**  
  - Runs in **Docker** via `docker-compose`.  
  - Start: `docker-compose up -d`  
  - Stop: `docker-compose down`  
  - Same as before: you can rebuild with `docker-compose up -d --build` (or build specific services).

- **SaaS fraud dashboard (`saa-s-fraud-dashboard`)**  
  - **Does not run in Docker** in this setup.  
  - It’s a Next.js app that runs on your machine with `npm run dev`.  
  - So “start/stop deployment” = **backend (Docker) + dashboard (Node process)**.

So: **stopping and starting is not only “run build docker”** – you also need to start/stop the dashboard process if you use the SaaS dashboard.

---

## 2. Stop the deployment

### Option A: Stop everything (recommended)

```bash
cd /Users/saketgande/Desktop/Integrity_Command_Center
./STOP_SYSTEM.sh
```

This will:

1. Stop the **dashboard** (kills the Node process on port 3003).
2. Run **`docker-compose down`** to stop all backend containers.

### Option B: Stop only backend (Docker)

```bash
docker-compose down
```

The dashboard (if still running) will keep running but will get errors when calling the API.

### Option C: Stop only the dashboard

```bash
# If dashboard is on port 3003
lsof -ti:3003 | xargs kill -9
```

Backend keeps running.

---

## 3. Start the deployment again

### Option A: Start everything (recommended)

```bash
cd /Users/saketgande/Desktop/Integrity_Command_Center
./START_SYSTEM.sh
```

This will:

1. Start **Docker** services: `docker-compose up -d`.
2. Wait for PostgreSQL and API Gateway to be ready.
3. Start the **dashboard** with `npm run dev` on port **3003**.

- Dashboard: **http://localhost:3003**
- API Gateway: **http://localhost:8080**

The script runs the dashboard in the **foreground** (you’ll see logs). To stop the dashboard, press `Ctrl+C`; then run `./STOP_SYSTEM.sh` if you also want to stop Docker.

### Option B: Start backend only (Docker, same as before)

```bash
docker-compose up -d
# Optional: rebuild after code changes
docker-compose up -d --build
# Or rebuild specific service
docker-compose build api-gateway --no-cache && docker-compose up -d api-gateway
```

Same as before: **yes, “running the build docker” (e.g. `docker-compose up -d --build`) is how you start/restart the backend.**

### Option C: Start dashboard only (after backend is already up)

```bash
cd saa-s-fraud-dashboard
npm run dev
# Or force port 3003 if 3000 is in use
PORT=3003 npm run dev
```

Then open **http://localhost:3000** or **http://localhost:3003** (depending on the port used).

---

## 4. Rebuild after code changes

- **Backend (API Gateway, connectors, agents, etc.)**  
  - Same as before: rebuild and restart the services you changed:
    ```bash
    docker-compose build api-gateway --no-cache
    docker-compose up -d api-gateway
    ```
  - Or full rebuild: `docker-compose build --no-cache && docker-compose up -d`.

- **Dashboard (`saa-s-fraud-dashboard`)**  
  - No Docker image. Just restart the dev server:
    - Stop: `Ctrl+C` in the terminal where `npm run dev` is running (or `lsof -ti:3003 | xargs kill -9`).
    - Start again: `cd saa-s-fraud-dashboard && npm run dev` (or `PORT=3003 npm run dev`).
  - Next.js dev server hot-reloads; often you don’t need to restart.

---

## 5. Summary table

| What you want | Backend (Docker) | Dashboard (Next.js) |
|---------------|------------------|----------------------|
| **Stop everything** | `./STOP_SYSTEM.sh` (stops Docker + dashboard process) | |
| **Start everything** | `./START_SYSTEM.sh` (starts Docker then dashboard) | |
| **Start** | `docker-compose up -d` | `cd saa-s-fraud-dashboard && npm run dev` (or `PORT=3003 npm run dev`) |
| **Stop** | `docker-compose down` | `Ctrl+C` or `lsof -ti:3003 \| xargs kill -9` |
| **Rebuild** | `docker-compose up -d --build` or `docker-compose build <service> --no-cache && docker-compose up -d <service>` | Restart `npm run dev` (no Docker build) |

So: **starting the deployment again is the same as before for the backend (Docker/build), but for the full system you also start the dashboard with `./START_SYSTEM.sh` or manually with `npm run dev`.** Stopping is either `./STOP_SYSTEM.sh` (everything) or Docker-only / dashboard-only as above.

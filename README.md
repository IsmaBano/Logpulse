# ⚡ LogPulse

> AI-powered distributed log analysis and real-time anomaly detection for microservices.

LogPulse ingests logs from any service, runs them through an ML anomaly detection pipeline, and displays results on a live React dashboard.

---

## What it does

- Ingests logs via REST API or batch — responds in **5ms** (async Kafka pipeline)
- Detects anomalies using **Isolation Forest** (scikit-learn) + rule-based pattern matching
- Pushes results to the browser in real time via **WebSocket** — no refresh needed
- Shows root cause analysis and fix suggestions per anomaly
- Tracks service health, error rates, and recurring patterns over time

---

## Tech Stack

| | |
|---|---|
| **Backend** | Node.js · Express · KafkaJS · WebSocket |
| **AI Service** | Python · FastAPI · scikit-learn · Isolation Forest |
| **Frontend** | React 18 · Vite · Tailwind CSS · Recharts · Zustand |
| **Infrastructure** | Apache Kafka · Redis · MongoDB · Nginx |
| **Observability** | Prometheus · Grafana |
| **DevOps** | Docker Compose · GitHub Actions |

---

## Quick Start

**Requirements:** Docker Desktop, 8GB RAM, ports 80 and 3000 free.

```bash
# Clone
git clone https://github.com/IsmaBano/Logpulse
cd Logpulse

# Start all 10 services
docker compose up -d

# Load sample data (optional)
docker compose exec backend npm run seed
```

Open **http://localhost** in your browser.

| Service | URL |
|---------|-----|
| Dashboard | http://localhost |
| Grafana | http://localhost/grafana — `admin` / `admin123` |
| AI Swagger | http://localhost:8000/docs |
| Prometheus | http://localhost:9090 |

---

## Sending Logs

```bash
curl -X POST http://localhost/api/logs \
  -H "Content-Type: application/json" \
  -d '{
    "serviceId": "my-service",
    "level": "error",
    "message": "Connection refused to database at db.internal:5432",
    "metadata": { "host": "db.internal", "retries": 3 }
  }'
```

The log appears on the **Live Logs** page instantly. If anomalous, it appears on the **Anomalies** page within 500ms with severity, root cause, and fix suggestions.

---

## Architecture

```
Your Service → POST /api/logs
                    │
                    ▼
             Kafka (async queue)
                    │
            ┌───────┴────────┐
            ▼                ▼
         MongoDB          AI Service
      (save log)      (Isolation Forest)
            │                │
            └───────┬────────┘
                    ▼
             WebSocket broadcast
                    │
                    ▼
            Browser dashboard
```

---

## Project Structure

```
logpulse/
├── backend/          # Node.js — API, Kafka consumer, WebSocket
├── ai-service/       # Python FastAPI — ML anomaly detection
├── frontend/         # React — live dashboard
├── nginx/            # Reverse proxy config
├── prometheus/       # Metrics scrape config
└── docker-compose.yml
```

---

## Dashboard

| Page | Description |
|------|-------------|
| Dashboard | Health score, anomaly timeline, severity charts |
| Live Logs | Real-time WebSocket log stream + historical search |
| Anomalies | AI-detected issues with root cause and fix suggestions |
| Services | Health cards — error rate, log volume, anomaly count |
| AI Insights | Fix recommendations, recurring pattern detection |
| Ingest | Test log sender, quick scenarios, API examples |

---

## Useful Commands

```bash
# Start
docker compose up -d

# Stop
docker compose down

# View logs
docker compose logs -f backend

# Restart one service
docker compose restart backend

# Reset everything including data
docker compose down -v
```

---

## License

MIT

<<<<<<< HEAD
# LogPulse 🔍⚡

> **AI-powered distributed log analysis and anomaly detection for modern microservices.**

LogPulse ingests log streams from Kafka, applies ML anomaly detection, and delivers real-time debugging suggestions through an interactive React dashboard — with full DevOps observability via Prometheus + Grafana.

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         NGINX :80                               │
│          (Reverse Proxy — API / WS / Frontend / Grafana)        │
└────────┬───────────────┬────────────────┬───────────────────────┘
         │               │                │
    ┌────▼────┐    ┌─────▼─────┐   ┌─────▼─────┐
    │ React   │    │  Node.js  │   │  Grafana  │
    │Frontend │    │  Backend  │   │  :3000    │
    │ :5173   │    │  :3001    │   └─────┬─────┘
    └─────────┘    └─────┬─────┘         │
                         │          ┌────▼──────┐
               ┌─────────┼──────────┤Prometheus │
               │         │          └───────────┘
         ┌─────▼───┐  ┌──▼──────┐
         │  Kafka  │  │FastAPI  │
         │  :9092  │  │AI Svc   │
         └─────┬───┘  │ :8000   │
               │      └──┬──────┘
         ┌─────▼───┐     │
         │ZooKeeper│  ┌──▼──────┐
         │  :2181  │  │ Redis   │
         └─────────┘  │ :6379   │
                      └─────────┘
         ┌─────────────────────────┐
         │       MongoDB :27017    │
         │  (Logs + Anomalies DB)  │
         └─────────────────────────┘
```

## 🚀 Quick Start

### Prerequisites
- Docker & Docker Compose v2
- 8GB+ RAM recommended
- Ports 80, 3000, 9090 available

### 1. Clone & Start

```bash
git clone https://github.com/your-org/logpulse.git
cd logpulse

# Start all services
docker compose up -d

# Watch logs
docker compose logs -f backend ai-service
```

### 2. Seed Sample Data (optional)

```bash
docker compose exec backend npm run seed
```

### 3. Access

| Service | URL |
|---------|-----|
| **LogPulse Dashboard** | http://localhost |
| **Grafana** | http://localhost/grafana (admin/admin123) |
| **Prometheus** | http://localhost:9090 |
| **Backend API** | http://localhost/api |
| **AI Service** | http://localhost:8000/docs |

---

## 📡 API Reference

### Ingest a Log
```bash
curl -X POST http://localhost/api/logs \
  -H "Content-Type: application/json" \
  -d '{
    "serviceId": "payment-service",
    "serviceName": "Payment Service",
    "level": "error",
    "message": "Connection refused to database at db.internal:5432",
    "metadata": { "requestId": "req_abc123", "userId": "user_456" }
  }'
```

### Batch Ingest
```bash
curl -X POST http://localhost/api/logs/batch \
  -H "Content-Type: application/json" \
  -d '{"logs": [{...}, {...}]}'
```

### Query Anomalies
```bash
# All critical unresolved anomalies
curl "http://localhost/api/anomalies?severity=critical&resolved=false"

# Anomaly summary stats
curl "http://localhost/api/anomalies/summary?hours=24"

# Resolve an anomaly
curl -X PATCH http://localhost/api/anomalies/{id}/resolve \
  -d '{"resolvedBy": "john@example.com"}'
```

### AI Insights
```bash
# AI fix recommendations
curl "http://localhost/api/insights/recommendations?hours=48"

# Pattern analysis
curl "http://localhost/api/insights/pattern-analysis"
```

---

## 🤖 AI/ML Pipeline

### Anomaly Detection Flow

```
Log Event
    │
    ▼
Log Parser (Feature Extraction)
    │  • level_score, message_length
    │  • keyword detection (error, OOM, deadlock...)
    │  • structural features (stack traces, IPs, URLs)
    ▼
Ensemble Detector
    ├── Rule Engine (confidence ≥ 0.9 → shortcircuit)
    │       Pattern matching for 8 anomaly categories
    │
    └── Isolation Forest (sklearn)
            200 estimators, 8% contamination
            13-dimensional feature vector
    │
    ▼
Score Fusion (40% rules + 60% ML)
    │
    ▼
Severity Classification
    │  ≥0.85 → critical | ≥0.65 → high
    │  ≥0.40 → medium   | <0.40 → low
    ▼
MongoDB Storage + Redis Cache + WebSocket Broadcast
```

### Detected Anomaly Categories
| Category | Detection Method |
|----------|-----------------|
| `memory_leak` | OOM keyword rules + ML |
| `latency_spike` | Timeout keywords + numeric extraction |
| `error_rate` | Level distribution + ML |
| `cpu_spike` | Pattern matching (CPU% threshold) |
| `network_issue` | Connection error patterns |
| `database_error` | Deadlock/query timeout patterns |
| `authentication_failure` | JWT/auth failure keywords |
| `service_crash` | Segfault/panic/core dump rules |
| `unusual_pattern` | Pure ML (Isolation Forest) |

---

## 🛠️ Development

### Backend (Node.js)
```bash
cd backend
npm install
cp .env.example .env   # configure env
npm run dev            # nodemon with hot reload
npm run seed           # seed test data
```

### AI Service (Python FastAPI)
```bash
cd ai-service
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
# Swagger UI: http://localhost:8000/docs
```

### Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev   # http://localhost:5173
```

### Infrastructure (local)
```bash
# Start only infrastructure services
docker compose up -d zookeeper kafka redis mongodb
```

---

## 📊 Monitoring

### Prometheus Metrics (exposed at `/metrics`)
| Metric | Description |
|--------|-------------|
| `logpulse_logs_ingested_total` | Total logs by service and level |
| `logpulse_anomalies_detected_total` | Anomalies by service/severity/category |
| `logpulse_ai_analysis_duration_seconds` | AI processing latency histogram |
| `logpulse_websocket_connections_active` | Active WS client count |

### Grafana
Import the provided dashboard JSON from `grafana/dashboards/logpulse.json` (if available) or use the auto-provisioned dashboards.

---

## 🏗️ Project Structure

```
logpulse/
├── backend/                    # Node.js API + Kafka consumer
│   ├── src/
│   │   ├── kafka/             # Producer + consumer
│   │   ├── models/            # Mongoose schemas (Log, Anomaly, Service)
│   │   ├── routes/            # Express REST endpoints
│   │   ├── services/          # MongoDB, Redis, AI client, WebSocket, Metrics
│   │   └── utils/             # Logger, seed script
│   └── Dockerfile
├── frontend/                   # React + Tailwind dashboard
│   ├── src/
│   │   ├── pages/             # Dashboard, Logs, Anomalies, Services, Insights, Ingest
│   │   ├── components/        # Layout, UI primitives
│   │   ├── hooks/             # useWebSocket
│   │   ├── utils/             # API client, helpers
│   │   └── store.js           # Zustand global state
│   └── Dockerfile
├── ai-service/                 # Python FastAPI ML microservice
│   ├── models/                # AnomalyDetector, LogParser
│   ├── utils/                 # Redis client
│   ├── main.py                # FastAPI app
│   └── Dockerfile
├── nginx/                      # Reverse proxy config
├── prometheus/                 # Prometheus scrape config
├── .github/workflows/          # GitHub Actions CI/CD
└── docker-compose.yml          # Full stack orchestration
```

---

## 🔒 Production Checklist

- [ ] Change `JWT_SECRET` in backend `.env`
- [ ] Change MongoDB credentials in `docker-compose.yml`
- [ ] Change Grafana admin password
- [ ] Enable TLS/HTTPS in Nginx (Let's Encrypt or cert manager)
- [ ] Set `NODE_ENV=production`
- [ ] Configure proper resource limits in Docker Compose
- [ ] Set up MongoDB Atlas (or persistent volume backups)
- [ ] Configure GitHub Actions secrets: `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`

---

## 📄 License

MIT © 2025 LogPulse Contributors
=======
# Logpulse
Built LogPulse, an AI-powered real-time log monitoring platform using React, Node.js, FastAPI, Kafka, Redis, MongoDB, and Docker. Implemented live log streaming, Isolation Forest-based anomaly detection, WebSockets, scalable microservices, and Prometheus/Grafana monitoring.
>>>>>>> 2e5a9929a3aac4e83585de7d7528f00abca58334

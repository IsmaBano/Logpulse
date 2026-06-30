import os
import time
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
import uvicorn

from models.anomaly_detector import AnomalyDetector
from models.log_parser import LogParser
from utils.redis_client import get_redis_client

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("logpulse-ai")

# ─── Global model instances ───────────────────────────────────────────────────
detector: AnomalyDetector = None
parser: LogParser = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global detector, parser
    logger.info("🚀 Initializing AI models...")
    parser = LogParser()
    detector = AnomalyDetector()
    detector.load_or_train()
    logger.info("✅ AI models ready")
    yield
    logger.info("Shutting down AI service...")


app = FastAPI(
    title="LogPulse AI Microservice",
    description="Anomaly detection and root-cause analysis for distributed logs",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Pydantic models ──────────────────────────────────────────────────────────
class LogEntry(BaseModel):
    log_id: Optional[str] = None
    service_id: str
    service_name: Optional[str] = None
    level: str = "info"
    message: str
    metadata: Optional[Dict[str, Any]] = {}
    timestamp: Optional[str] = None


class BatchRequest(BaseModel):
    logs: List[LogEntry]


class RootCauseRequest(BaseModel):
    anomaly_id: str
    context: Optional[Dict[str, Any]] = {}


class DetectionResponse(BaseModel):
    isAnomaly: bool
    anomalyScore: float
    severity: str
    category: str
    description: str
    rootCause: Optional[str] = None
    suggestions: List[str] = []
    affectedMetrics: List[str] = []
    model: str
    processingTimeMs: float


# ─── Routes ──────────────────────────────────────────────────────────────────
@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "models": {
            "detector": detector.model_type if detector else "not_loaded",
            "parser": "ready" if parser else "not_loaded",
        },
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ"),
    }


@app.post("/detect", response_model=DetectionResponse)
async def detect_anomaly(log: LogEntry, background_tasks: BackgroundTasks):
    if not detector or not parser:
        raise HTTPException(status_code=503, detail="Models not initialized")

    start = time.perf_counter()

    try:
        # Parse and extract features from log
        features = parser.extract_features(log.dict())

        # Run anomaly detection
        result = detector.detect(features, log.dict())

        elapsed = round((time.perf_counter() - start) * 1000, 2)
        result["processingTimeMs"] = elapsed

        logger.info(
            f"Detected {'ANOMALY' if result['isAnomaly'] else 'normal'} "
            f"in {log.service_id} [{result['severity']}] score={result['anomalyScore']:.3f} "
            f"in {elapsed}ms"
        )

        return result

    except Exception as e:
        logger.error(f"Detection error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/detect/batch")
async def detect_batch(request: BatchRequest):
    if not detector or not parser:
        raise HTTPException(status_code=503, detail="Models not initialized")

    results = []
    for log in request.logs:
        try:
            features = parser.extract_features(log.dict())
            result = detector.detect(features, log.dict())
            result["log_id"] = log.log_id
            results.append(result)
        except Exception as e:
            logger.error(f"Batch item error: {e}")
            results.append({
                "log_id": log.log_id,
                "isAnomaly": False,
                "anomalyScore": 0.0,
                "severity": "low",
                "category": "other",
                "description": "Processing error",
                "suggestions": [],
                "affectedMetrics": [],
                "model": "error",
                "processingTimeMs": 0,
            })

    return {"results": results, "count": len(results)}


@app.post("/analyze/root-cause")
async def analyze_root_cause(request: RootCauseRequest):
    """Deep root-cause analysis using pattern matching + heuristics."""
    anomaly = request.context.get("anomaly", {})
    recent_logs = request.context.get("recentLogs", [])

    category = anomaly.get("category", "other")
    service = anomaly.get("serviceName", "unknown")
    score = anomaly.get("score", 0)

    root_cause_templates = {
        "memory_leak": f"Memory usage in {service} has been steadily increasing, "
                       "indicating a memory leak. Review object retention and unclosed resources.",
        "latency_spike": f"Response times in {service} spiked above normal thresholds. "
                         "This often correlates with downstream bottlenecks or query degradation.",
        "error_rate": f"Error rate in {service} exceeded acceptable bounds. "
                      "Recent deployment or upstream service degradation may be the cause.",
        "cpu_spike": f"CPU utilization in {service} reached critical levels. "
                     "Possible causes: compute-intensive operations, infinite loops, or traffic surge.",
        "network_issue": f"Network connectivity issues detected from {service}. "
                         "DNS resolution failures or firewall rule changes are common causes.",
        "database_error": f"Database errors in {service} suggest connection pool exhaustion "
                          "or schema/query incompatibilities after a migration.",
        "authentication_failure": f"Authentication failures in {service} may indicate "
                                  "expired credentials, token rotation issues, or a brute-force attack.",
        "service_crash": f"Service {service} experienced a crash. "
                         "Review recent code changes and unhandled exception paths.",
    }

    analysis = root_cause_templates.get(
        category,
        f"Anomaly detected in {service} with score {score:.2f}. Manual investigation required."
    )

    # Correlate with recent logs if provided
    correlated_errors = [
        log for log in recent_logs
        if log.get("level") in ["error", "fatal"]
    ]
    if correlated_errors:
        analysis += f" Found {len(correlated_errors)} correlated error logs in the same time window."

    return {
        "anomalyId": request.anomaly_id,
        "analysis": analysis,
        "confidence": min(0.95, 0.5 + score * 0.5),
        "correlatedErrors": len(correlated_errors),
        "suggestions": anomaly.get("suggestions", []),
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ"),
    }


@app.get("/model/stats")
async def model_stats():
    if not detector:
        raise HTTPException(status_code=503, detail="Model not loaded")
    return detector.get_stats()


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False, workers=2)

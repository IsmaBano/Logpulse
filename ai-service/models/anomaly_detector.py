import os
import json
import logging
import numpy as np
from typing import Dict, Any, List, Optional
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
import joblib

logger = logging.getLogger("logpulse-ai.detector")

MODEL_PATH = os.path.join(os.path.dirname(__file__), "..", "saved_models")


class AnomalyDetector:
    """
    Ensemble anomaly detector combining:
    1. Isolation Forest (unsupervised ML)
    2. Rule-based pattern matching
    3. Severity scoring heuristics
    """

    MODEL_VERSION = "1.0.0"

    def __init__(self):
        self.iso_forest: Optional[IsolationForest] = None
        self.scaler: Optional[StandardScaler] = None
        self.model_type = "not_loaded"
        self._detection_count = 0
        self._anomaly_count = 0

        os.makedirs(MODEL_PATH, exist_ok=True)

    # ─── Feature engineering ──────────────────────────────────────────────────
    def _features_to_vector(self, features: Dict[str, Any]) -> np.ndarray:
        """Convert feature dict to numeric vector for Isolation Forest."""
        return np.array([
            features.get("level_score", 0),
            features.get("message_length", 0) / 500.0,
            features.get("has_error_keyword", 0),
            features.get("has_stack_trace", 0),
            features.get("has_timeout_keyword", 0),
            features.get("has_memory_keyword", 0),
            features.get("has_connection_keyword", 0),
            features.get("has_crash_keyword", 0),
            features.get("numeric_value_count", 0) / 10.0,
            features.get("uppercase_ratio", 0),
            features.get("has_ip_address", 0),
            features.get("has_url", 0),
            features.get("hour_of_day", 12) / 24.0,
        ], dtype=np.float32)

    # ─── Training ─────────────────────────────────────────────────────────────
    def _generate_training_data(self) -> np.ndarray:
        """Generate synthetic training samples representing normal log distributions."""
        np.random.seed(42)
        n_normal = 2000

        # Normal log feature distributions
        normal_samples = np.column_stack([
            np.random.choice([0, 0, 0, 1, 2], n_normal),          # level_score (mostly info/warn)
            np.random.beta(2, 5, n_normal),                         # message_length
            np.random.choice([0, 1], n_normal, p=[0.85, 0.15]),    # has_error_keyword
            np.random.choice([0, 1], n_normal, p=[0.95, 0.05]),    # has_stack_trace
            np.random.choice([0, 1], n_normal, p=[0.92, 0.08]),    # has_timeout_keyword
            np.random.choice([0, 1], n_normal, p=[0.97, 0.03]),    # has_memory_keyword
            np.random.choice([0, 1], n_normal, p=[0.90, 0.10]),    # has_connection_keyword
            np.random.choice([0, 1], n_normal, p=[0.99, 0.01]),    # has_crash_keyword
            np.random.poisson(2, n_normal) / 10.0,                  # numeric_value_count
            np.random.beta(1, 8, n_normal),                         # uppercase_ratio
            np.random.choice([0, 1], n_normal, p=[0.80, 0.20]),    # has_ip_address
            np.random.choice([0, 1], n_normal, p=[0.85, 0.15]),    # has_url
            np.random.uniform(0, 1, n_normal),                      # hour_of_day
        ])

        return normal_samples.astype(np.float32)

    def train(self):
        """Train Isolation Forest on synthetic normal data."""
        logger.info("Training Isolation Forest model...")
        X = self._generate_training_data()

        self.scaler = StandardScaler()
        X_scaled = self.scaler.fit_transform(X)

        self.iso_forest = IsolationForest(
            n_estimators=200,
            max_samples="auto",
            contamination=0.08,   # Expect ~8% anomalies
            max_features=1.0,
            bootstrap=False,
            n_jobs=-1,
            random_state=42,
        )
        self.iso_forest.fit(X_scaled)
        self.model_type = "isolation_forest"

        # Save model
        joblib.dump(self.scaler, os.path.join(MODEL_PATH, "scaler.pkl"))
        joblib.dump(self.iso_forest, os.path.join(MODEL_PATH, "iso_forest.pkl"))
        logger.info("✅ Model trained and saved")

    def load_or_train(self):
        """Load saved model or train a new one."""
        scaler_path = os.path.join(MODEL_PATH, "scaler.pkl")
        model_path = os.path.join(MODEL_PATH, "iso_forest.pkl")

        if os.path.exists(scaler_path) and os.path.exists(model_path):
            try:
                self.scaler = joblib.load(scaler_path)
                self.iso_forest = joblib.load(model_path)
                self.model_type = "isolation_forest"
                logger.info("✅ Loaded saved Isolation Forest model")
                return
            except Exception as e:
                logger.warning(f"Failed to load saved model: {e}. Retraining...")

        self.train()

    # ─── Detection ────────────────────────────────────────────────────────────
    def detect(self, features: Dict[str, Any], raw_log: Dict[str, Any]) -> Dict[str, Any]:
        """Run anomaly detection on extracted features."""
        self._detection_count += 1

        # Rule-based detection first (high confidence)
        rule_result = self._rule_based_detect(raw_log, features)
        if rule_result["confidence"] >= 0.9:
            if rule_result["isAnomaly"]:
                self._anomaly_count += 1
            return self._format_result(rule_result)

        # ML-based detection
        ml_result = self._ml_detect(features)

        # Ensemble: combine rule + ML scores
        combined_score = (rule_result["score"] * 0.4 + ml_result["score"] * 0.6)
        is_anomaly = combined_score > 0.45

        if is_anomaly:
            self._anomaly_count += 1

        # Use rule-based category if confident, else ML
        dominant = rule_result if rule_result["confidence"] > ml_result["confidence"] else ml_result

        return self._format_result({
            "isAnomaly": is_anomaly,
            "score": combined_score,
            "severity": self._score_to_severity(combined_score),
            "category": dominant.get("category", "other"),
            "description": dominant.get("description", "Anomaly detected"),
            "rootCause": dominant.get("rootCause"),
            "suggestions": dominant.get("suggestions", []),
            "affectedMetrics": dominant.get("affectedMetrics", []),
            "confidence": max(rule_result["confidence"], ml_result["confidence"]),
        })

    def _ml_detect(self, features: Dict[str, Any]) -> Dict[str, Any]:
        """Isolation Forest-based detection."""
        if not self.iso_forest:
            return {"isAnomaly": False, "score": 0.0, "confidence": 0.0}

        try:
            vec = self._features_to_vector(features).reshape(1, -1)
            vec_scaled = self.scaler.transform(vec)

            prediction = self.iso_forest.predict(vec_scaled)[0]      # 1 = normal, -1 = anomaly
            raw_score = self.iso_forest.score_samples(vec_scaled)[0]  # More negative = more anomalous
            # Normalize to [0, 1] anomaly score
            anomaly_score = max(0.0, min(1.0, 1.0 - (raw_score + 0.5)))

            return {
                "isAnomaly": prediction == -1,
                "score": float(anomaly_score),
                "confidence": 0.7,
                "category": "unusual_pattern",
                "description": "Statistical anomaly detected by Isolation Forest",
                "suggestions": ["Investigate unusual log patterns", "Compare with baseline metrics"],
                "affectedMetrics": [],
            }
        except Exception as e:
            logger.error(f"ML detection error: {e}")
            return {"isAnomaly": False, "score": 0.0, "confidence": 0.0}

    def _rule_based_detect(self, log: Dict[str, Any], features: Dict[str, Any]) -> Dict[str, Any]:
        """High-confidence rule-based detection patterns."""
        message = (log.get("message") or "").lower()
        level = (log.get("level") or "info").lower()

        rules = [
            {
                "pattern": lambda m: any(kw in m for kw in ["out of memory", "oom kill", "cannot allocate memory"]),
                "category": "memory_leak",
                "severity": "critical",
                "score": 0.97,
                "confidence": 0.97,
                "description": "Out-of-memory condition detected",
                "suggestions": [
                    "Increase container memory limits immediately",
                    "Profile application for memory leaks",
                    "Check for unclosed streams or large data structures in memory",
                    "Restart affected service pods and monitor",
                ],
                "affectedMetrics": ["memory_usage", "heap_size"],
            },
            {
                "pattern": lambda m: any(kw in m for kw in ["deadlock", "lock timeout", "lock wait timeout exceeded"]),
                "category": "database_error",
                "severity": "high",
                "score": 0.90,
                "confidence": 0.95,
                "description": "Database deadlock or lock timeout detected",
                "suggestions": [
                    "Identify and terminate blocking queries",
                    "Review transaction isolation levels",
                    "Add indexes to reduce lock contention",
                    "Implement query timeouts in application code",
                ],
                "affectedMetrics": ["db_lock_wait", "db_connections"],
            },
            {
                "pattern": lambda m: any(kw in m for kw in ["segfault", "segmentation fault", "core dump", "panic:", "fatal error"]),
                "category": "service_crash",
                "severity": "critical",
                "score": 0.98,
                "confidence": 0.99,
                "description": "Service crash or fatal error detected",
                "suggestions": [
                    "Review stack trace and identify root exception",
                    "Roll back recent deployment if crash coincides with release",
                    "Ensure auto-restart policies are active",
                    "Add crash reporting and alerting",
                ],
                "affectedMetrics": ["uptime", "restart_count"],
            },
            {
                "pattern": lambda m: any(kw in m for kw in ["connection refused", "connection reset", "no route to host", "network unreachable"]),
                "category": "network_issue",
                "severity": "high",
                "score": 0.85,
                "confidence": 0.92,
                "description": "Network connectivity failure detected",
                "suggestions": [
                    "Verify target service is running and healthy",
                    "Check firewall rules and security groups",
                    "Confirm DNS resolution is working",
                    "Implement retry with exponential backoff",
                ],
                "affectedMetrics": ["network_errors", "connection_pool"],
            },
            {
                "pattern": lambda m: any(kw in m for kw in ["authentication failed", "unauthorized", "invalid token", "jwt expired"]),
                "category": "authentication_failure",
                "severity": "medium",
                "score": 0.78,
                "confidence": 0.90,
                "description": "Authentication failure detected",
                "suggestions": [
                    "Check for token rotation or expiry issues",
                    "Verify service-to-service credentials",
                    "Review for potential brute-force patterns",
                    "Rotate compromised credentials immediately",
                ],
                "affectedMetrics": ["auth_failures", "blocked_requests"],
            },
            {
                "pattern": lambda m: "cpu usage" in m and any(str(p) in m for p in range(85, 101)),
                "category": "cpu_spike",
                "severity": "high",
                "score": 0.82,
                "confidence": 0.88,
                "description": "CPU utilization spike detected",
                "suggestions": [
                    "Profile application for CPU-intensive operations",
                    "Scale horizontally or vertically",
                    "Implement request rate limiting",
                    "Check for runaway processes",
                ],
                "affectedMetrics": ["cpu_usage", "load_average"],
            },
        ]

        # Level-based fallback
        if level == "fatal":
            base = {
                "isAnomaly": True,
                "score": 0.88,
                "confidence": 0.85,
                "category": "other",
                "severity": "critical",
                "description": "FATAL level log entry",
                "suggestions": ["Investigate immediately", "Check system logs for context"],
                "affectedMetrics": [],
            }
        elif level == "error":
            base = {
                "isAnomaly": True,
                "score": 0.55,
                "confidence": 0.65,
                "category": "other",
                "severity": "medium",
                "description": "ERROR level log entry",
                "suggestions": ["Review error details and stack trace"],
                "affectedMetrics": [],
            }
        else:
            base = {
                "isAnomaly": False,
                "score": 0.1,
                "confidence": 0.5,
                "category": "other",
                "severity": "low",
                "description": "Normal log entry",
                "suggestions": [],
                "affectedMetrics": [],
            }

        for rule in rules:
            if rule["pattern"](message):
                return {
                    "isAnomaly": True,
                    "score": rule["score"],
                    "confidence": rule["confidence"],
                    "category": rule["category"],
                    "severity": rule["severity"],
                    "description": rule["description"],
                    "suggestions": rule["suggestions"],
                    "affectedMetrics": rule["affectedMetrics"],
                    "rootCause": None,
                }

        return base

    def _score_to_severity(self, score: float) -> str:
        if score >= 0.85:
            return "critical"
        elif score >= 0.65:
            return "high"
        elif score >= 0.40:
            return "medium"
        return "low"

    def _format_result(self, result: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "isAnomaly": bool(result.get("isAnomaly", False)),
            "anomalyScore": round(float(result.get("score", 0)), 3),
            "severity": result.get("severity", "low"),
            "category": result.get("category", "other"),
            "description": result.get("description", ""),
            "rootCause": result.get("rootCause"),
            "suggestions": result.get("suggestions", []),
            "affectedMetrics": result.get("affectedMetrics", []),
            "model": f"ensemble-{self.model_type}",
            "processingTimeMs": 0,
        }

    def get_stats(self) -> Dict[str, Any]:
        return {
            "modelType": self.model_type,
            "modelVersion": self.MODEL_VERSION,
            "detectionCount": self._detection_count,
            "anomalyCount": self._anomaly_count,
            "anomalyRate": round(self._anomaly_count / max(1, self._detection_count), 3),
        }

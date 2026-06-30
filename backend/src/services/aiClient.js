import axios from "axios";
import { logger } from "../utils/logger.js";

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || "http://localhost:8000";

const aiClient = axios.create({
  baseURL: AI_SERVICE_URL,
  timeout: 8000,
  headers: { "Content-Type": "application/json" },
});

/**
 * Analyze a log entry for anomalies using the AI microservice.
 * Falls back to rule-based detection if AI service is unavailable.
 */
export async function analyzeLog(logEntry) {
  try {
    const response = await aiClient.post("/detect", {
      log_id: logEntry.logId,
      service_id: logEntry.serviceId,
      service_name: logEntry.serviceName,
      level: logEntry.level,
      message: logEntry.message,
      metadata: logEntry.metadata || {},
      timestamp: logEntry.timestamp,
    });

    return response.data;
  } catch (err) {
    if (err.code === "ECONNREFUSED" || err.code === "ENOTFOUND") {
      logger.warn("AI service unavailable, using rule-based fallback");
      return ruleBasedFallback(logEntry);
    }
    logger.error("AI service error:", err.message);
    return ruleBasedFallback(logEntry);
  }
}

/**
 * Batch analyze multiple logs.
 */
export async function analyzeLogBatch(logs) {
  try {
    const response = await aiClient.post("/detect/batch", { logs });
    return response.data.results;
  } catch (err) {
    logger.warn("AI batch analysis failed, using fallback");
    return logs.map((log) => ruleBasedFallback(log));
  }
}

/**
 * Get root cause analysis for an existing anomaly.
 */
export async function getRootCauseAnalysis(anomalyId, context) {
  try {
    const response = await aiClient.post("/analyze/root-cause", {
      anomaly_id: anomalyId,
      context,
    });
    return response.data;
  } catch (err) {
    logger.error("Root cause analysis failed:", err.message);
    return { analysis: "AI service unavailable", suggestions: [] };
  }
}

/**
 * Rule-based fallback anomaly detection.
 */
function ruleBasedFallback(logEntry) {
  const message = (logEntry.message || "").toLowerCase();
  const level = (logEntry.level || "info").toLowerCase();

  const errorPatterns = [
    { pattern: /out of memory|oom kill/i, category: "memory_leak", severity: "critical" },
    { pattern: /connection refused|connection reset/i, category: "network_issue", severity: "high" },
    { pattern: /deadlock|lock timeout/i, category: "database_error", severity: "high" },
    { pattern: /cpu usage.*([89][0-9]|100)%/i, category: "cpu_spike", severity: "high" },
    { pattern: /latency.*([0-9]{4,})ms/i, category: "latency_spike", severity: "medium" },
    { pattern: /authentication failed|unauthorized/i, category: "authentication_failure", severity: "medium" },
    { pattern: /panic|segfault|core dump/i, category: "service_crash", severity: "critical" },
    { pattern: /error rate.*([0-9]{2,})%/i, category: "error_rate", severity: "high" },
  ];

  for (const { pattern, category, severity } of errorPatterns) {
    if (pattern.test(message)) {
      return {
        isAnomaly: true,
        anomalyScore: severity === "critical" ? 0.95 : severity === "high" ? 0.8 : 0.6,
        severity,
        category,
        description: `Rule-based detection: ${category.replace(/_/g, " ")} detected`,
        rootCause: `Pattern matched in log message: ${logEntry.message?.slice(0, 100)}`,
        suggestions: getSuggestionsForCategory(category),
        affectedMetrics: [],
        model: "rule-based-fallback",
      };
    }
  }

  const isAnomaly = level === "error" || level === "fatal";
  return {
    isAnomaly,
    anomalyScore: level === "fatal" ? 0.85 : level === "error" ? 0.55 : 0.1,
    severity: level === "fatal" ? "critical" : level === "error" ? "medium" : "low",
    category: "other",
    description: isAnomaly ? `${level.toUpperCase()} level log detected` : "Normal log entry",
    rootCause: null,
    suggestions: isAnomaly ? ["Review application logs for context", "Check service health metrics"] : [],
    affectedMetrics: [],
    model: "rule-based-fallback",
  };
}

function getSuggestionsForCategory(category) {
  const suggestions = {
    memory_leak: [
      "Increase container memory limits or restart the service",
      "Profile the application for memory leaks using heap snapshots",
      "Check for unclosed database connections or event listener leaks",
      "Consider implementing memory limits per request",
    ],
    network_issue: [
      "Check network connectivity between services",
      "Verify DNS resolution is working correctly",
      "Implement retry logic with exponential backoff",
      "Review firewall rules and security groups",
    ],
    database_error: [
      "Check database connection pool settings",
      "Review long-running queries and add indexes",
      "Implement query timeouts to prevent deadlocks",
      "Scale database resources or implement read replicas",
    ],
    cpu_spike: [
      "Profile the application to identify CPU-intensive operations",
      "Implement rate limiting to prevent overload",
      "Scale horizontally by adding more service instances",
      "Check for infinite loops or recursive functions",
    ],
    latency_spike: [
      "Check downstream service response times",
      "Review database query performance",
      "Implement caching for frequently accessed data",
      "Check for N+1 query problems",
    ],
    authentication_failure: [
      "Review authentication logs for brute-force patterns",
      "Implement IP-based rate limiting",
      "Rotate API keys and credentials",
      "Enable MFA for sensitive endpoints",
    ],
    service_crash: [
      "Review application logs leading up to the crash",
      "Check for unhandled exceptions and null references",
      "Implement circuit breakers to handle downstream failures",
      "Add health checks and auto-restart policies",
    ],
    error_rate: [
      "Review recent deployments for potential breaking changes",
      "Check downstream dependencies for issues",
      "Implement graceful degradation patterns",
      "Alert on-call engineers for immediate investigation",
    ],
  };
  return suggestions[category] || ["Investigate the issue and review system logs"];
}

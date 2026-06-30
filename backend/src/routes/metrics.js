import express from "express";
import { Log } from "../models/Log.js";
import { Anomaly } from "../models/Anomaly.js";
import { getCounter } from "../services/redis.js";
import { wsManager } from "../services/websocket.js";
import { logger } from "../utils/logger.js";

const router = express.Router();

// GET /api/metrics/dashboard - Main dashboard metrics
router.get("/dashboard", async (req, res) => {
  try {
    const now = new Date();
    const last24h = new Date(now - 24 * 3600000);
    const last1h = new Date(now - 3600000);
    const lastWeek = new Date(now - 7 * 24 * 3600000);

    const [
      totalLogs24h,
      errorLogs24h,
      totalLogs1h,
      anomalies24h,
      criticalAnomalies,
      unresolvedAnomalies,
      weeklyAnomaly,
    ] = await Promise.all([
      Log.countDocuments({ timestamp: { $gte: last24h } }),
      Log.countDocuments({ level: { $in: ["error", "fatal"] }, timestamp: { $gte: last24h } }),
      Log.countDocuments({ timestamp: { $gte: last1h } }),
      Anomaly.countDocuments({ timestamp: { $gte: last24h } }),
      Anomaly.countDocuments({ severity: "critical", resolved: false }),
      Anomaly.countDocuments({ resolved: false }),
      Anomaly.countDocuments({ timestamp: { $gte: lastWeek } }),
    ]);

    const errorRate = totalLogs24h > 0 ? ((errorLogs24h / totalLogs24h) * 100).toFixed(2) : 0;
    const wsClients = wsManager.getClientCount();

    res.json({
      logs: {
        total24h: totalLogs24h,
        perHour: totalLogs1h,
        errorRate: parseFloat(errorRate),
        errorCount24h: errorLogs24h,
      },
      anomalies: {
        total24h: anomalies24h,
        critical: criticalAnomalies,
        unresolved: unresolvedAnomalies,
        weeklyTotal: weeklyAnomaly,
      },
      system: {
        wsConnections: wsClients,
        timestamp: now.toISOString(),
      },
    });
  } catch (err) {
    logger.error("Dashboard metrics error:", err.message);
    res.status(500).json({ error: "Failed to get dashboard metrics" });
  }
});

// GET /api/metrics/system-health - Overall system health score
router.get("/system-health", async (req, res) => {
  try {
    const last1h = new Date(Date.now() - 3600000);

    const [totalLogs, errorLogs, criticalAnomalies, highAnomalies] = await Promise.all([
      Log.countDocuments({ timestamp: { $gte: last1h } }),
      Log.countDocuments({ level: { $in: ["error", "fatal"] }, timestamp: { $gte: last1h } }),
      Anomaly.countDocuments({ severity: "critical", resolved: false, timestamp: { $gte: last1h } }),
      Anomaly.countDocuments({ severity: "high", resolved: false, timestamp: { $gte: last1h } }),
    ]);

    const errorRate = totalLogs > 0 ? (errorLogs / totalLogs) * 100 : 0;
    let score = 100;
    score -= Math.min(30, errorRate * 2);
    score -= Math.min(40, criticalAnomalies * 10);
    score -= Math.min(20, highAnomalies * 5);
    score = Math.max(0, Math.round(score));

    const status = score >= 90 ? "excellent" : score >= 70 ? "good" : score >= 50 ? "degraded" : "critical";

    res.json({ score, status, errorRate: parseFloat(errorRate.toFixed(2)), criticalAnomalies, highAnomalies });
  } catch (err) {
    res.status(500).json({ error: "Failed to get system health" });
  }
});

export default router;

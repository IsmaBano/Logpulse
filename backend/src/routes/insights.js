import express from "express";
import { Anomaly } from "../models/Anomaly.js";
import { Log } from "../models/Log.js";
import { logger } from "../utils/logger.js";

const router = express.Router();

// GET /api/insights/recommendations - AI-powered fix recommendations
router.get("/recommendations", async (req, res) => {
  try {
    const { serviceId, hours = 24 } = req.query;
    const since = new Date(Date.now() - parseInt(hours) * 3600000);

    const query = { timestamp: { $gte: since }, resolved: false };
    if (serviceId) query.serviceId = serviceId;

    const anomalies = await Anomaly.find(query)
      .sort({ score: -1 })
      .limit(20)
      .lean();

    // Aggregate suggestions by category
    const categoryMap = {};
    for (const anomaly of anomalies) {
      const cat = anomaly.category;
      if (!categoryMap[cat]) {
        categoryMap[cat] = {
          category: cat,
          count: 0,
          maxSeverity: "low",
          suggestions: new Set(),
          affectedServices: new Set(),
        };
      }
      categoryMap[cat].count++;
      categoryMap[cat].affectedServices.add(anomaly.serviceName);
      (anomaly.suggestions || []).forEach((s) => categoryMap[cat].suggestions.add(s));

      const severityOrder = ["low", "medium", "high", "critical"];
      if (severityOrder.indexOf(anomaly.severity) > severityOrder.indexOf(categoryMap[cat].maxSeverity)) {
        categoryMap[cat].maxSeverity = anomaly.severity;
      }
    }

    const recommendations = Object.values(categoryMap).map((item) => ({
      category: item.category,
      count: item.count,
      maxSeverity: item.maxSeverity,
      suggestions: Array.from(item.suggestions).slice(0, 5),
      affectedServices: Array.from(item.affectedServices),
    }));

    recommendations.sort((a, b) => {
      const order = { critical: 4, high: 3, medium: 2, low: 1 };
      return (order[b.maxSeverity] || 0) - (order[a.maxSeverity] || 0);
    });

    res.json(recommendations);
  } catch (err) {
    logger.error("Insights recommendations error:", err.message);
    res.status(500).json({ error: "Failed to get recommendations" });
  }
});

// GET /api/insights/trends - Anomaly trends over time
router.get("/trends", async (req, res) => {
  try {
    const { hours = 168 } = req.query; // default 7 days
    const since = new Date(Date.now() - parseInt(hours) * 3600000);

    const format = parseInt(hours) <= 24 ? "%Y-%m-%dT%H:00:00.000Z" : "%Y-%m-%dT00:00:00.000Z";

    const [anomalyTrend, logTrend] = await Promise.all([
      Anomaly.aggregate([
        { $match: { timestamp: { $gte: since } } },
        {
          $group: {
            _id: { time: { $dateToString: { format, date: "$timestamp" } }, severity: "$severity" },
            count: { $sum: 1 },
          },
        },
        { $sort: { "_id.time": 1 } },
      ]),
      Log.aggregate([
        { $match: { timestamp: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format, date: "$timestamp" } },
            total: { $sum: 1 },
            errors: { $sum: { $cond: [{ $in: ["$level", ["error", "fatal"]] }, 1, 0] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    res.json({ anomalyTrend, logTrend });
  } catch (err) {
    res.status(500).json({ error: "Failed to get trends" });
  }
});

// GET /api/insights/pattern-analysis - Detect recurring patterns
router.get("/pattern-analysis", async (req, res) => {
  try {
    const since = new Date(Date.now() - 7 * 24 * 3600000);

    const recurringAnomalies = await Anomaly.aggregate([
      { $match: { timestamp: { $gte: since } } },
      {
        $group: {
          _id: { serviceId: "$serviceId", category: "$category" },
          count: { $sum: 1 },
          avgScore: { $avg: "$score" },
          lastSeen: { $max: "$timestamp" },
          firstSeen: { $min: "$timestamp" },
        },
      },
      { $match: { count: { $gte: 3 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]);

    const patterns = recurringAnomalies.map((p) => ({
      serviceId: p._id.serviceId,
      category: p._id.category,
      occurrences: p.count,
      avgScore: parseFloat(p.avgScore.toFixed(3)),
      firstSeen: p.firstSeen,
      lastSeen: p.lastSeen,
      isRecurring: true,
      priority: p.count >= 10 ? "high" : p.count >= 5 ? "medium" : "low",
    }));

    res.json({ patterns });
  } catch (err) {
    res.status(500).json({ error: "Failed to analyze patterns" });
  }
});

export default router;

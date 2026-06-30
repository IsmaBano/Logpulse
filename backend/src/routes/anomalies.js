import express from "express";
import { Anomaly } from "../models/Anomaly.js";
import { getRootCauseAnalysis } from "../services/aiClient.js";
import { logger } from "../utils/logger.js";

const router = express.Router();

// GET /api/anomalies - List anomalies with filters
router.get("/", async (req, res) => {
  try {
    const { serviceId, severity, category, resolved, page = 1, limit = 20 } = req.query;

    const query = {};
    if (serviceId) query.serviceId = serviceId;
    if (severity) query.severity = severity;
    if (category) query.category = category;
    if (resolved !== undefined) query.resolved = resolved === "true";

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [anomalies, total] = await Promise.all([
      Anomaly.find(query)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .populate("logId", "message level timestamp")
        .lean(),
      Anomaly.countDocuments(query),
    ]);

    res.json({
      anomalies,
      pagination: { page: parseInt(page), limit: parseInt(limit), total },
    });
  } catch (err) {
    logger.error("Anomaly query error:", err.message);
    res.status(500).json({ error: "Failed to query anomalies" });
  }
});

// GET /api/anomalies/summary - Stats summary
router.get("/summary", async (req, res) => {
  try {
    const { hours = 24 } = req.query;
    const since = new Date(Date.now() - parseInt(hours) * 3600000);

    const [severityBreakdown, categoryBreakdown, timeline, topServices] = await Promise.all([
      Anomaly.aggregate([
        { $match: { timestamp: { $gte: since } } },
        { $group: { _id: "$severity", count: { $sum: 1 } } },
      ]),
      Anomaly.aggregate([
        { $match: { timestamp: { $gte: since } } },
        { $group: { _id: "$category", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Anomaly.aggregate([
        { $match: { timestamp: { $gte: since } } },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%dT%H:00:00.000Z", date: "$timestamp" },
            },
            count: { $sum: 1 },
            critical: { $sum: { $cond: [{ $eq: ["$severity", "critical"] }, 1, 0] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Anomaly.aggregate([
        { $match: { timestamp: { $gte: since }, resolved: false } },
        { $group: { _id: "$serviceName", count: { $sum: 1 }, maxSeverity: { $max: "$severity" } } },
        { $sort: { count: -1 } },
        { $limit: 5 },
      ]),
    ]);

    const total = await Anomaly.countDocuments({ timestamp: { $gte: since } });
    const unresolved = await Anomaly.countDocuments({ resolved: false });

    res.json({ total, unresolved, severityBreakdown, categoryBreakdown, timeline, topServices });
  } catch (err) {
    logger.error("Anomaly summary error:", err.message);
    res.status(500).json({ error: "Failed to get anomaly summary" });
  }
});

// GET /api/anomalies/:id - Get single anomaly
router.get("/:id", async (req, res) => {
  try {
    const anomaly = await Anomaly.findById(req.params.id)
      .populate("logId")
      .lean();

    if (!anomaly) return res.status(404).json({ error: "Anomaly not found" });
    res.json(anomaly);
  } catch (err) {
    res.status(500).json({ error: "Failed to get anomaly" });
  }
});

// POST /api/anomalies/:id/analyze - Deep root cause analysis
router.post("/:id/analyze", async (req, res) => {
  try {
    const anomaly = await Anomaly.findById(req.params.id).populate("logId").lean();
    if (!anomaly) return res.status(404).json({ error: "Anomaly not found" });

    const analysis = await getRootCauseAnalysis(req.params.id, {
      anomaly,
      recentLogs: req.body.recentLogs || [],
    });

    res.json(analysis);
  } catch (err) {
    logger.error("Root cause analysis error:", err.message);
    res.status(500).json({ error: "Failed to analyze anomaly" });
  }
});

// PATCH /api/anomalies/:id/resolve - Mark anomaly as resolved
router.patch("/:id/resolve", async (req, res) => {
  try {
    const anomaly = await Anomaly.findByIdAndUpdate(
      req.params.id,
      { resolved: true, resolvedAt: new Date(), resolvedBy: req.body.resolvedBy || "user" },
      { new: true }
    );

    if (!anomaly) return res.status(404).json({ error: "Anomaly not found" });
    res.json(anomaly);
  } catch (err) {
    res.status(500).json({ error: "Failed to resolve anomaly" });
  }
});

export default router;

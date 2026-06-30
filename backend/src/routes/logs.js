import express from "express";
import { Log } from "../models/Log.js";
import { publishLog, TOPICS } from "../kafka/producer.js";
import { logIngestionCounter } from "../services/metrics.js";
import { logger } from "../utils/logger.js";

const router = express.Router();

// POST /api/logs - Ingest a log entry
router.post("/", async (req, res) => {
  try {
    const { serviceId, serviceName, level, message, metadata, timestamp, traceId } = req.body;

    if (!serviceId || !message) {
      return res.status(400).json({ error: "serviceId and message are required" });
    }

    const logEntry = {
      serviceId,
      serviceName: serviceName || serviceId,
      level: level || "info",
      message,
      metadata: metadata || {},
      timestamp: timestamp || new Date().toISOString(),
      traceId,
    };

    // Publish to Kafka for async processing
    await publishLog(TOPICS.RAW_LOGS, logEntry);
    logIngestionCounter.inc({ service: serviceId, level: level || "info" });

    res.status(202).json({ accepted: true, timestamp: logEntry.timestamp });
  } catch (err) {
    logger.error("Log ingestion error:", err.message);
    res.status(500).json({ error: "Failed to ingest log" });
  }
});

// POST /api/logs/batch - Batch ingest logs
router.post("/batch", async (req, res) => {
  try {
    const { logs } = req.body;
    if (!Array.isArray(logs) || logs.length === 0) {
      return res.status(400).json({ error: "logs array is required" });
    }
    if (logs.length > 1000) {
      return res.status(400).json({ error: "Batch size cannot exceed 1000" });
    }

    const promises = logs.map((log) => publishLog(TOPICS.RAW_LOGS, log));
    await Promise.all(promises);

    res.status(202).json({ accepted: true, count: logs.length });
  } catch (err) {
    logger.error("Batch log ingestion error:", err.message);
    res.status(500).json({ error: "Failed to ingest logs" });
  }
});

// GET /api/logs - Query logs with filters
router.get("/", async (req, res) => {
  try {
    const {
      serviceId,
      level,
      search,
      startTime,
      endTime,
      page = 1,
      limit = 50,
    } = req.query;

    const query = {};
    if (serviceId) query.serviceId = serviceId;
    if (level) query.level = level;
    if (search) query.message = { $regex: search, $options: "i" };
    if (startTime || endTime) {
      query.timestamp = {};
      if (startTime) query.timestamp.$gte = new Date(startTime);
      if (endTime) query.timestamp.$lte = new Date(endTime);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [logs, total] = await Promise.all([
      Log.find(query).sort({ timestamp: -1 }).skip(skip).limit(parseInt(limit)).lean(),
      Log.countDocuments(query),
    ]);

    res.json({
      logs,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (err) {
    logger.error("Log query error:", err.message);
    res.status(500).json({ error: "Failed to query logs" });
  }
});

// GET /api/logs/stats - Log statistics
router.get("/stats", async (req, res) => {
  try {
    const { hours = 24 } = req.query;
    const since = new Date(Date.now() - parseInt(hours) * 3600000);

    const [levelBreakdown, topServices, timeline] = await Promise.all([
      Log.aggregate([
        { $match: { timestamp: { $gte: since } } },
        { $group: { _id: "$level", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Log.aggregate([
        { $match: { timestamp: { $gte: since } } },
        { $group: { _id: "$serviceName", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      Log.aggregate([
        { $match: { timestamp: { $gte: since } } },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%dT%H:00:00.000Z", date: "$timestamp" },
            },
            count: { $sum: 1 },
            errors: {
              $sum: { $cond: [{ $in: ["$level", ["error", "fatal"]] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    res.json({ levelBreakdown, topServices, timeline });
  } catch (err) {
    logger.error("Log stats error:", err.message);
    res.status(500).json({ error: "Failed to get log stats" });
  }
});

export default router;

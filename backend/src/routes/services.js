import express from "express";
import { Service } from "../models/Service.js";
import { Log } from "../models/Log.js";
import { Anomaly } from "../models/Anomaly.js";
import { getAllServiceStatuses } from "../services/redis.js";
import { logger } from "../utils/logger.js";

const router = express.Router();

// GET /api/services - List all services
router.get("/", async (req, res) => {
  try {
    const services = await Service.find().sort({ lastSeen: -1 }).lean();
    const statuses = await getAllServiceStatuses();

    const enriched = services.map((s) => ({
      ...s,
      cachedStatus: statuses[s.serviceId] || null,
    }));

    res.json(enriched);
  } catch (err) {
    logger.error("Services list error:", err.message);
    res.status(500).json({ error: "Failed to list services" });
  }
});

// POST /api/services - Register a service
router.post("/", async (req, res) => {
  try {
    const { serviceId, name, description, environment, tags, endpoint } = req.body;
    if (!serviceId || !name) {
      return res.status(400).json({ error: "serviceId and name are required" });
    }

    const service = await Service.findOneAndUpdate(
      { serviceId },
      { serviceId, name, description, environment, tags, endpoint, lastSeen: new Date() },
      { upsert: true, new: true }
    );

    res.status(201).json(service);
  } catch (err) {
    logger.error("Service register error:", err.message);
    res.status(500).json({ error: "Failed to register service" });
  }
});

// GET /api/services/:serviceId/health - Service health summary
router.get("/:serviceId/health", async (req, res) => {
  try {
    const { serviceId } = req.params;
    const since = new Date(Date.now() - 3600000); // 1 hour

    const [totalLogs, errorLogs, anomalyCount, service] = await Promise.all([
      Log.countDocuments({ serviceId, timestamp: { $gte: since } }),
      Log.countDocuments({ serviceId, level: { $in: ["error", "fatal"] }, timestamp: { $gte: since } }),
      Anomaly.countDocuments({ serviceId, resolved: false, timestamp: { $gte: since } }),
      Service.findOne({ serviceId }).lean(),
    ]);

    const errorRate = totalLogs > 0 ? (errorLogs / totalLogs) * 100 : 0;
    const status = anomalyCount > 5 ? "down" : errorRate > 10 ? "degraded" : "healthy";

    res.json({
      serviceId,
      name: service?.name || serviceId,
      status,
      errorRate: parseFloat(errorRate.toFixed(2)),
      totalLogs,
      errorLogs,
      anomalyCount,
      lastSeen: service?.lastSeen,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to get service health" });
  }
});

// GET /api/services/overview - All services health overview
router.get("/overview", async (req, res) => {
  try {
    const services = await Service.find().lean();
    const since = new Date(Date.now() - 3600000);

    const healthData = await Promise.all(
      services.map(async (s) => {
        const [totalLogs, errorLogs, anomalyCount] = await Promise.all([
          Log.countDocuments({ serviceId: s.serviceId, timestamp: { $gte: since } }),
          Log.countDocuments({ serviceId: s.serviceId, level: { $in: ["error", "fatal"] }, timestamp: { $gte: since } }),
          Anomaly.countDocuments({ serviceId: s.serviceId, resolved: false }),
        ]);
        const errorRate = totalLogs > 0 ? (errorLogs / totalLogs) * 100 : 0;
        return {
          ...s,
          errorRate: parseFloat(errorRate.toFixed(2)),
          totalLogs,
          anomalyCount,
          status: anomalyCount > 5 ? "down" : errorRate > 10 ? "degraded" : totalLogs > 0 ? "healthy" : "unknown",
        };
      })
    );

    res.json(healthData);
  } catch (err) {
    res.status(500).json({ error: "Failed to get services overview" });
  }
});

export default router;

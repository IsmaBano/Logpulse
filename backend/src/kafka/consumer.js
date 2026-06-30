import { Kafka } from "kafkajs";
import { analyzeLog } from "../services/aiClient.js";
import { cacheAnomaly, getCachedAnomaly } from "../services/redis.js";
import { Log } from "../models/Log.js";
import { Anomaly } from "../models/Anomaly.js";
import { wsManager } from "../services/websocket.js";
import { logger } from "../utils/logger.js";
import { TOPICS } from "./producer.js";
import crypto from "crypto";

const kafka = new Kafka({
  clientId: "logpulse-consumer",
  brokers: (process.env.KAFKA_BROKERS || "localhost:9092").split(","),
  retry: { initialRetryTime: 300, retries: 10 },
});

const consumer = kafka.consumer({ groupId: "logpulse-group" });

export async function startKafkaConsumer() {
  await consumer.connect();

  await consumer.subscribe({
    topics: [TOPICS.RAW_LOGS, TOPICS.METRICS],
    fromBeginning: false,
  });

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      try {
        const rawValue = message.value?.toString();
        if (!rawValue) return;

        const event = JSON.parse(rawValue);

        if (topic === TOPICS.RAW_LOGS) {
          await processLogEvent(event);
        } else if (topic === TOPICS.METRICS) {
          await processMetricEvent(event);
        }
      } catch (err) {
        logger.error(`Kafka consumer error [${topic}]:`, err.message);
      }
    },
  });
}

async function processLogEvent(event) {
  // Save raw log to MongoDB
  const log = await Log.create({
    serviceId: event.serviceId || "unknown",
    serviceName: event.serviceName || "unknown",
    level: event.level || "info",
    message: event.message || "",
    metadata: event.metadata || {},
    timestamp: event.timestamp ? new Date(event.timestamp) : new Date(),
  });

  // Broadcast raw log to WS clients immediately
  wsManager.broadcast("log", log.toObject());

  // Deduplicate AI calls using content hash
  const contentHash = crypto
    .createHash("md5")
    .update(event.message || "")
    .digest("hex")
    .slice(0, 8);

  const cacheKey = `anomaly:${event.serviceId}:${contentHash}`;
  const cached = await getCachedAnomaly(cacheKey);

  if (cached) {
    // Still broadcast cached anomaly if it's a real one
    if (cached.isAnomaly) {
      wsManager.broadcast("anomaly", { ...cached, logId: log._id, fromCache: true });
    }
    return;
  }

  // Call AI microservice
  const analysis = await analyzeLog({
    logId: log._id.toString(),
    serviceId: event.serviceId,
    serviceName: event.serviceName,
    level: event.level,
    message: event.message,
    metadata: event.metadata,
    timestamp: event.timestamp,
  });

  // Cache result for 5 minutes
  await cacheAnomaly(cacheKey, analysis, 300);

  if (analysis.isAnomaly) {
    const anomaly = await Anomaly.create({
      logId: log._id,
      serviceId: event.serviceId,
      serviceName: event.serviceName,
      severity: analysis.severity,
      score: analysis.anomalyScore,
      category: analysis.category,
      description: analysis.description,
      rootCause: analysis.rootCause,
      suggestions: analysis.suggestions,
      affectedMetrics: analysis.affectedMetrics || [],
      timestamp: new Date(),
    });

    wsManager.broadcast("anomaly", anomaly.toObject());
    logger.warn(`🚨 Anomaly detected in ${event.serviceName}: ${analysis.description}`);
  }
}

async function processMetricEvent(event) {
  wsManager.broadcast("metric", event);
}

import client from "prom-client";

const register = new client.Registry();
client.collectDefaultMetrics({ register });

// Custom metrics
export const logIngestionCounter = new client.Counter({
  name: "logpulse_logs_ingested_total",
  help: "Total number of logs ingested",
  labelNames: ["service", "level"],
  registers: [register],
});

export const anomalyCounter = new client.Counter({
  name: "logpulse_anomalies_detected_total",
  help: "Total number of anomalies detected",
  labelNames: ["service", "severity", "category"],
  registers: [register],
});

export const aiLatencyHistogram = new client.Histogram({
  name: "logpulse_ai_analysis_duration_seconds",
  help: "AI analysis latency in seconds",
  buckets: [0.05, 0.1, 0.5, 1, 2, 5],
  registers: [register],
});

export const activeConnectionsGauge = new client.Gauge({
  name: "logpulse_websocket_connections_active",
  help: "Active WebSocket connections",
  registers: [register],
});

export const kafkaMessagesGauge = new client.Gauge({
  name: "logpulse_kafka_messages_lag",
  help: "Kafka consumer message lag",
  labelNames: ["topic"],
  registers: [register],
});

export function setupPrometheus(app) {
  app.get("/metrics", async (req, res) => {
    res.set("Content-Type", register.contentType);
    res.end(await register.metrics());
  });
}

export { register };

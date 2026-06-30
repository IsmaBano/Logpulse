import "dotenv/config";
import express from "express";
import http from "http";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { WebSocketServer } from "ws";

import { connectMongoDB } from "./services/mongodb.js";
import { connectRedis } from "./services/redis.js";
import { startKafkaConsumer } from "./kafka/consumer.js";
import { initKafkaProducer } from "./kafka/producer.js";
import { setupPrometheus } from "./services/metrics.js";
import { logger } from "./utils/logger.js";
import { wsManager } from "./services/websocket.js";

// Routes
import logsRouter from "./routes/logs.js";
import anomaliesRouter from "./routes/anomalies.js";
import servicesRouter from "./routes/services.js";
import insightsRouter from "./routes/insights.js";
import metricsRouter from "./routes/metrics.js";

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3001;

// ─── Middleware ──────────────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: "*", methods: ["GET", "POST", "PUT", "DELETE"] }));
app.use(express.json({ limit: "10mb" }));
app.use(morgan("combined", { stream: { write: (msg) => logger.info(msg.trim()) } }));

// ─── Prometheus metrics ───────────────────────────────────────────────────────
setupPrometheus(app);

// ─── Routes ──────────────────────────────────────────────────────────────────
app.use("/api/logs", logsRouter);
app.use("/api/anomalies", anomaliesRouter);
app.use("/api/services", servicesRouter);
app.use("/api/insights", insightsRouter);
app.use("/api/metrics", metricsRouter);

app.get("/health", (req, res) => {
  res.json({ status: "healthy", timestamp: new Date().toISOString(), version: "1.0.0" });
});

// ─── WebSocket server ─────────────────────────────────────────────────────────
const wss = new WebSocketServer({ server, path: "/ws" });
wsManager.init(wss);

// ─── Bootstrap ───────────────────────────────────────────────────────────────
async function bootstrap() {
  try {
    await connectMongoDB();
    logger.info("  MongoDB connected");

    await connectRedis();
    logger.info(" Redis connected");

    await initKafkaProducer();
    logger.info(" Kafka producer ready");

    await startKafkaConsumer();
    logger.info(" Kafka consumer started");

    server.listen(PORT, () => {
      logger.info(` LogPulse backend running on port ${PORT}`);
    });
  } catch (err) {
    logger.error(" Bootstrap failed:", err);
    process.exit(1);
  }
}

bootstrap();

export default app;

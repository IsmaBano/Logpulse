import "dotenv/config";
import mongoose from "mongoose";
import { Log } from "../models/Log.js";
import { Anomaly } from "../models/Anomaly.js";
import { Service } from "../models/Service.js";

const MONGODB_URI =
  process.env.MONGODB_URI ||
  "mongodb://logpulse:logpulse_secret@localhost:27017/logpulse?authSource=admin";

const SERVICES = [
  { serviceId: "api-gateway", name: "API Gateway", description: "Main entry point", environment: "production", tags: ["gateway", "nginx"] },
  { serviceId: "auth-service", name: "Auth Service", description: "Authentication & authorization", environment: "production", tags: ["auth", "jwt"] },
  { serviceId: "user-service", name: "User Service", description: "User management", environment: "production", tags: ["users", "mongodb"] },
  { serviceId: "payment-service", name: "Payment Service", description: "Payment processing", environment: "production", tags: ["payments", "stripe"] },
  { serviceId: "notification-service", name: "Notification Service", description: "Email/SMS notifications", environment: "production", tags: ["notifications"] },
  { serviceId: "data-pipeline", name: "Data Pipeline", description: "ETL processing", environment: "production", tags: ["kafka", "etl"] },
];

const LOG_MESSAGES = {
  info: [
    "Request processed successfully in {ms}ms",
    "User {userId} authenticated",
    "Cache hit for key {key}",
    "Kafka message published to topic {topic}",
    "Database query completed in {ms}ms",
    "Health check passed",
    "Service started successfully",
    "Connection pool initialized with {n} connections",
  ],
  warn: [
    "High memory usage: {pct}% of allocated",
    "Slow database query detected: {ms}ms for {query}",
    "Retry attempt {n} for downstream service",
    "Rate limit approaching for client {ip}",
    "Cache miss rate high: {pct}%",
    "Deprecated API endpoint called by {client}",
  ],
  error: [
    "Connection refused to database at {host}:{port}",
    "Authentication failed for user {userId}: invalid token",
    "Payment processing failed: Stripe error {code}",
    "Unhandled exception in request handler: {msg}",
    "Kafka consumer group rebalance failed",
    "MongoDB write timeout after {ms}ms",
    "Out of memory: process killed by OOM killer",
    "SSL certificate validation failed for {host}",
  ],
  fatal: [
    "Service crash detected: segmentation fault",
    "Database connection pool exhausted - all {n} connections in use",
    "Critical security breach: unauthorized access to admin endpoint",
    "Panic: runtime error: index out of range",
  ],
};

function randomFrom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function fillTemplate(template) {
  return template
    .replace("{ms}", Math.floor(Math.random() * 5000))
    .replace("{userId}", `user_${Math.floor(Math.random() * 10000)}`)
    .replace("{key}", `cache:${Math.random().toString(36).slice(2, 8)}`)
    .replace("{topic}", randomFrom(["raw-logs", "anomalies", "metrics"]))
    .replace("{pct}", Math.floor(Math.random() * 100))
    .replace("{n}", Math.floor(Math.random() * 50))
    .replace("{query}", "SELECT * FROM users WHERE ...")
    .replace("{ip}", `192.168.${Math.floor(Math.random()*255)}.${Math.floor(Math.random()*255)}`)
    .replace("{host}", randomFrom(["db01.internal", "redis.internal", "kafka.internal"]))
    .replace("{port}", randomFrom([5432, 27017, 6379]))
    .replace("{code}", `STRIPE_${Math.floor(Math.random() * 9999)}`)
    .replace("{msg}", "null pointer dereference")
    .replace("{client}", `service-${Math.random().toString(36).slice(2, 6)}`);
}

async function seed() {
  await mongoose.connect(MONGODB_URI);
  console.log("Connected to MongoDB");

  // Clear existing data
  await Promise.all([Log.deleteMany({}), Anomaly.deleteMany({}), Service.deleteMany({})]);
  console.log("Cleared existing data");

  // Seed services
  await Service.insertMany(SERVICES);
  console.log(`Seeded ${SERVICES.length} services`);

  // Seed logs (last 7 days)
  const logs = [];
  const now = Date.now();
  const SEVEN_DAYS = 7 * 24 * 3600 * 1000;

  for (let i = 0; i < 2000; i++) {
    const service = randomFrom(SERVICES);
    const rand = Math.random();
    const level = rand < 0.7 ? "info" : rand < 0.85 ? "warn" : rand < 0.97 ? "error" : "fatal";
    const messages = LOG_MESSAGES[level];

    logs.push({
      serviceId: service.serviceId,
      serviceName: service.name,
      level,
      message: fillTemplate(randomFrom(messages)),
      metadata: { requestId: `req_${Math.random().toString(36).slice(2, 10)}`, env: "production" },
      timestamp: new Date(now - Math.random() * SEVEN_DAYS),
    });
  }

  await Log.insertMany(logs);
  console.log(`Seeded ${logs.length} logs`);

  // Seed anomalies
  const CATEGORIES = ["latency_spike", "error_rate", "memory_leak", "cpu_spike", "network_issue", "database_error", "authentication_failure", "service_crash"];
  const SEVERITIES = ["low", "medium", "high", "critical"];

  const anomalies = [];
  for (let i = 0; i < 150; i++) {
    const service = randomFrom(SERVICES);
    const severity = randomFrom(SEVERITIES);
    const category = randomFrom(CATEGORIES);
    const score = severity === "critical" ? 0.85 + Math.random() * 0.15
      : severity === "high" ? 0.65 + Math.random() * 0.2
      : severity === "medium" ? 0.45 + Math.random() * 0.2
      : 0.2 + Math.random() * 0.25;

    anomalies.push({
      serviceId: service.serviceId,
      serviceName: service.name,
      severity,
      score: parseFloat(score.toFixed(3)),
      category,
      description: `${category.replace(/_/g, " ")} detected in ${service.name}`,
      rootCause: `Likely caused by increased traffic or resource exhaustion in ${service.name}`,
      suggestions: [
        "Review recent deployments for potential issues",
        "Scale service horizontally",
        "Check downstream dependencies",
        "Review application logs for stack traces",
      ],
      affectedMetrics: ["response_time", "error_rate", "cpu_usage"],
      resolved: Math.random() > 0.4,
      timestamp: new Date(now - Math.random() * SEVEN_DAYS),
    });
  }

  await Anomaly.insertMany(anomalies);
  console.log(`Seeded ${anomalies.length} anomalies`);

  await mongoose.disconnect();
  console.log("✅ Seed completed successfully!");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

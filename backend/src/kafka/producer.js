import { Kafka } from "kafkajs";
import { logger } from "../utils/logger.js";

const kafka = new Kafka({
  clientId: "logpulse-producer",
  brokers: (process.env.KAFKA_BROKERS || "localhost:9092").split(","),
  retry: {
    initialRetryTime: 300,
    retries: 10,
  },
});

export const producer = kafka.producer();

export async function initKafkaProducer() {
  await producer.connect();
  logger.info("Kafka producer connected");
}

export async function publishLog(topic, message) {
  await producer.send({
    topic,
    messages: [
      {
        key: message.serviceId || "unknown",
        value: JSON.stringify({
          ...message,
          timestamp: message.timestamp || new Date().toISOString(),
        }),
      },
    ],
  });
}

export async function publishLogBatch(topic, messages) {
  const formatted = messages.map((msg) => ({
    key: msg.serviceId || "unknown",
    value: JSON.stringify({ ...msg, timestamp: msg.timestamp || new Date().toISOString() }),
  }));

  await producer.send({ topic, messages: formatted });
}

// Topic definitions
export const TOPICS = {
  RAW_LOGS: "raw-logs",
  ANOMALIES: "anomaly-events",
  ALERTS: "alert-events",
  METRICS: "service-metrics",
};

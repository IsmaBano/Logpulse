import Redis from "ioredis";
import { logger } from "../utils/logger.js";

let redis;

export async function connectRedis() {
  redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
    retryStrategy: (times) => Math.min(times * 100, 3000),
    maxRetriesPerRequest: 3,
  });

  redis.on("error", (err) => logger.error("Redis error:", err.message));
  redis.on("connect", () => logger.info("Redis connected"));

  // Test connection
  await redis.ping();
  return redis;
}

export function getRedis() {
  return redis;
}

export async function cacheAnomaly(key, value, ttlSeconds = 300) {
  try {
    await redis.setex(key, ttlSeconds, JSON.stringify(value));
  } catch (err) {
    logger.error("Redis cache write error:", err.message);
  }
}

export async function getCachedAnomaly(key) {
  try {
    const data = await redis.get(key);
    return data ? JSON.parse(data) : null;
  } catch (err) {
    logger.error("Redis cache read error:", err.message);
    return null;
  }
}

export async function setServiceStatus(serviceId, status) {
  try {
    await redis.hset("service:status", serviceId, JSON.stringify(status));
    await redis.expire("service:status", 3600);
  } catch (err) {
    logger.error("Redis service status error:", err.message);
  }
}

export async function getAllServiceStatuses() {
  try {
    const data = await redis.hgetall("service:status");
    if (!data) return {};
    return Object.fromEntries(
      Object.entries(data).map(([k, v]) => [k, JSON.parse(v)])
    );
  } catch (err) {
    logger.error("Redis get statuses error:", err.message);
    return {};
  }
}

export async function incrementCounter(key, ttlSeconds = 3600) {
  try {
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, ttlSeconds);
    return count;
  } catch (err) {
    logger.error("Redis counter error:", err.message);
    return 0;
  }
}

export async function getCounter(key) {
  try {
    const val = await redis.get(key);
    return val ? parseInt(val, 10) : 0;
  } catch (err) {
    return 0;
  }
}

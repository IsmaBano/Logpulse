import os
import json
import logging
import redis

logger = logging.getLogger("logpulse-ai.redis")
_client = None


def get_redis_client():
    global _client
    if _client is None:
        url = os.getenv("REDIS_URL", "redis://localhost:6379")
        try:
            _client = redis.from_url(url, decode_responses=True, socket_connect_timeout=3)
            _client.ping()
            logger.info("Redis connected")
        except Exception as e:
            logger.warning(f"Redis unavailable: {e}. Caching disabled.")
            _client = None
    return _client


def cache_get(key: str):
    client = get_redis_client()
    if not client:
        return None
    try:
        val = client.get(key)
        return json.loads(val) if val else None
    except Exception:
        return None


def cache_set(key: str, value: dict, ttl: int = 300):
    client = get_redis_client()
    if not client:
        return
    try:
        client.setex(key, ttl, json.dumps(value))
    except Exception:
        pass

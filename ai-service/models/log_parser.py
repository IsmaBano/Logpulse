import re
import logging
from datetime import datetime
from typing import Dict, Any

logger = logging.getLogger("logpulse-ai.parser")

LEVEL_SCORES = {"trace": 0, "debug": 1, "info": 2, "warn": 3, "error": 4, "fatal": 5}

ERROR_KEYWORDS = ["error", "exception", "fail", "failed", "failure", "crash", "critical", "alert", "panic"]
TIMEOUT_KEYWORDS = ["timeout", "timed out", "deadline exceeded", "request timeout", "connection timeout"]
MEMORY_KEYWORDS = ["memory", "heap", "oom", "out of memory", "malloc", "gc pressure", "garbage collection"]
CONNECTION_KEYWORDS = ["connection", "connect", "socket", "network", "refused", "reset", "unreachable"]
CRASH_KEYWORDS = ["segfault", "segmentation fault", "core dump", "panic", "fatal error", "aborted", "killed"]
STACK_TRACE_PATTERNS = [
    re.compile(r'at\s+\w+\.\w+\(', re.I),
    re.compile(r'Traceback \(most recent call last\)', re.I),
    re.compile(r'File ".*", line \d+', re.I),
    re.compile(r'\tat [\w\.$]+\([\w\.]+:\d+\)', re.I),
]
IP_PATTERN = re.compile(r'\b(?:\d{1,3}\.){3}\d{1,3}\b')
URL_PATTERN = re.compile(r'https?://[^\s]+', re.I)
NUMERIC_PATTERN = re.compile(r'\b\d+\b')


class LogParser:
    """Extracts numerical features from raw log entries for ML models."""

    def extract_features(self, log: Dict[str, Any]) -> Dict[str, Any]:
        message = (log.get("message") or "").strip()
        level = (log.get("level") or "info").lower()
        metadata = log.get("metadata") or {}
        timestamp_str = log.get("timestamp")

        msg_lower = message.lower()

        # Time features
        hour_of_day = 12
        try:
            if timestamp_str:
                dt = datetime.fromisoformat(timestamp_str.replace("Z", "+00:00"))
                hour_of_day = dt.hour
        except Exception:
            pass

        # Keyword features
        has_error_keyword = int(any(kw in msg_lower for kw in ERROR_KEYWORDS))
        has_timeout_keyword = int(any(kw in msg_lower for kw in TIMEOUT_KEYWORDS))
        has_memory_keyword = int(any(kw in msg_lower for kw in MEMORY_KEYWORDS))
        has_connection_keyword = int(any(kw in msg_lower for kw in CONNECTION_KEYWORDS))
        has_crash_keyword = int(any(kw in msg_lower for kw in CRASH_KEYWORDS))

        # Stack trace detection
        has_stack_trace = int(any(p.search(message) for p in STACK_TRACE_PATTERNS))

        # Structural features
        words = message.split()
        uppercase_words = sum(1 for w in words if w.isupper() and len(w) > 2)
        uppercase_ratio = uppercase_words / max(1, len(words))

        numeric_matches = NUMERIC_PATTERN.findall(message)
        numeric_value_count = len(numeric_matches)

        has_ip_address = int(bool(IP_PATTERN.search(message)))
        has_url = int(bool(URL_PATTERN.search(message)))

        # Metadata features
        metadata_keys = len(metadata) if isinstance(metadata, dict) else 0

        return {
            "level_score": LEVEL_SCORES.get(level, 2),
            "message_length": len(message),
            "word_count": len(words),
            "has_error_keyword": has_error_keyword,
            "has_stack_trace": has_stack_trace,
            "has_timeout_keyword": has_timeout_keyword,
            "has_memory_keyword": has_memory_keyword,
            "has_connection_keyword": has_connection_keyword,
            "has_crash_keyword": has_crash_keyword,
            "numeric_value_count": numeric_value_count,
            "uppercase_ratio": round(uppercase_ratio, 3),
            "has_ip_address": has_ip_address,
            "has_url": has_url,
            "hour_of_day": hour_of_day,
            "metadata_keys": metadata_keys,
        }

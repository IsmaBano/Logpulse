import { useEffect, useRef } from "react";
import { useStore } from "../store.js";
import toast from "react-hot-toast";

const WS_URL = import.meta.env.VITE_WS_URL || `ws://${window.location.host}/ws`;

export function useWebSocket() {
  const wsRef = useRef(null);
  const reconnectTimer = useRef(null);
  const reconnectAttempts = useRef(0);

  const { setWsConnected, addLiveLog, addLiveAnomaly, addLiveMetric, incrementUnread, livePaused } =
    useStore();

  useEffect(() => {
    function connect() {
      try {
        const ws = new WebSocket(WS_URL);
        wsRef.current = ws;

        ws.onopen = () => {
          setWsConnected(true);
          reconnectAttempts.current = 0;
          console.log("[WS] Connected");
        };

        ws.onmessage = (evt) => {
          try {
            const { type, payload } = JSON.parse(evt.data);
            if (livePaused && (type === "log" || type === "anomaly")) return;

            switch (type) {
              case "log":
                addLiveLog(payload);
                break;
              case "anomaly":
                addLiveAnomaly(payload);
                incrementUnread();
                if (payload.severity === "critical") {
                  toast.error(`🚨 Critical anomaly: ${payload.description?.slice(0, 60)}`, {
                    duration: 6000,
                    icon: "🔴",
                  });
                } else if (payload.severity === "high") {
                  toast(`⚠️ ${payload.serviceName}: ${payload.description?.slice(0, 60)}`, {
                    duration: 4000,
                    style: { background: "#1e293b", color: "#fb923c", border: "1px solid #ea580c44" },
                  });
                }
                break;
              case "metric":
                addLiveMetric(payload);
                break;
              default:
                break;
            }
          } catch (err) {
            console.warn("[WS] Parse error:", err);
          }
        };

        ws.onclose = () => {
          setWsConnected(false);
          const delay = Math.min(1000 * 2 ** reconnectAttempts.current, 30000);
          reconnectAttempts.current++;
          console.log(`[WS] Disconnected. Reconnecting in ${delay}ms...`);
          reconnectTimer.current = setTimeout(connect, delay);
        };

        ws.onerror = () => ws.close();
      } catch (err) {
        console.error("[WS] Connection error:", err);
      }
    }

    connect();

    return () => {
      clearTimeout(reconnectTimer.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, []);
}

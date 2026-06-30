import { logger } from "../utils/logger.js";

class WebSocketManager {
  constructor() {
    this.wss = null;
    this.clients = new Set();
  }

  init(wss) {
    this.wss = wss;

    wss.on("connection", (ws, req) => {
      const clientId = `${req.socket.remoteAddress}-${Date.now()}`;
      ws.clientId = clientId;
      this.clients.add(ws);

      logger.info(`WebSocket client connected: ${clientId} (total: ${this.clients.size})`);

      ws.send(JSON.stringify({
        type: "connected",
        payload: { clientId, message: "Connected to LogPulse real-time stream" },
        timestamp: new Date().toISOString(),
      }));

      ws.on("message", (data) => {
        try {
          const msg = JSON.parse(data.toString());
          this.handleClientMessage(ws, msg);
        } catch (err) {
          logger.error("WS message parse error:", err.message);
        }
      });

      ws.on("close", () => {
        this.clients.delete(ws);
        logger.info(`WebSocket client disconnected: ${clientId} (total: ${this.clients.size})`);
      });

      ws.on("error", (err) => {
        logger.error(`WebSocket error for ${clientId}:`, err.message);
        this.clients.delete(ws);
      });

      // Ping/pong to keep connection alive
      ws.isAlive = true;
      ws.on("pong", () => { ws.isAlive = true; });
    });

    // Heartbeat interval
    const interval = setInterval(() => {
      this.wss.clients.forEach((ws) => {
        if (!ws.isAlive) {
          this.clients.delete(ws);
          return ws.terminate();
        }
        ws.isAlive = false;
        ws.ping();
      });
    }, 30000);

    wss.on("close", () => clearInterval(interval));
    logger.info("WebSocket server initialized");
  }

  broadcast(type, payload) {
    if (!this.wss) return;

    const message = JSON.stringify({
      type,
      payload,
      timestamp: new Date().toISOString(),
    });

    let sent = 0;
    this.clients.forEach((client) => {
      if (client.readyState === 1) { // OPEN
        try {
          client.send(message);
          sent++;
        } catch (err) {
          logger.error("WS send error:", err.message);
          this.clients.delete(client);
        }
      } else {
        this.clients.delete(client);
      }
    });

    if (type === "anomaly") {
      logger.debug(`Broadcasted anomaly to ${sent} clients`);
    }
  }

  handleClientMessage(ws, msg) {
    switch (msg.type) {
      case "ping":
        ws.send(JSON.stringify({ type: "pong", timestamp: new Date().toISOString() }));
        break;
      case "subscribe":
        ws.subscriptions = msg.payload?.topics || [];
        break;
      default:
        logger.debug("Unknown WS message type:", msg.type);
    }
  }

  getClientCount() {
    return this.clients.size;
  }
}

export const wsManager = new WebSocketManager();

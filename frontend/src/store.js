import { create } from "zustand";

export const useStore = create((set, get) => ({
  // WebSocket state
  wsConnected: false,
  setWsConnected: (v) => set({ wsConnected: v }),

  // Live log stream (capped at 500)
  liveLogs: [],
  addLiveLog: (log) =>
    set((s) => ({ liveLogs: [log, ...s.liveLogs].slice(0, 500) })),
  clearLiveLogs: () => set({ liveLogs: [] }),

  // Live anomalies stream (capped at 100)
  liveAnomalies: [],
  addLiveAnomaly: (anomaly) =>
    set((s) => ({ liveAnomalies: [anomaly, ...s.liveAnomalies].slice(0, 100) })),

  // System metrics
  liveMetrics: [],
  addLiveMetric: (metric) =>
    set((s) => ({ liveMetrics: [metric, ...s.liveMetrics].slice(0, 200) })),

  // Notification count (unread anomalies)
  unreadAnomalies: 0,
  incrementUnread: () => set((s) => ({ unreadAnomalies: s.unreadAnomalies + 1 })),
  clearUnread: () => set({ unreadAnomalies: 0 }),

  // Filter state for logs page
  logFilters: { serviceId: "", level: "", search: "" },
  setLogFilters: (filters) => set((s) => ({ logFilters: { ...s.logFilters, ...filters } })),

  // Live feed pause
  livePaused: false,
  toggleLivePaused: () => set((s) => ({ livePaused: !s.livePaused })),
}));

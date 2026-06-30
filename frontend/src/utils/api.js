import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const msg = err.response?.data?.error || err.message || "Request failed";
    console.error("[API Error]", msg);
    return Promise.reject(new Error(msg));
  }
);

// ─── Logs ────────────────────────────────────────────────────────────────────
export const fetchLogs = (params) => api.get("/logs", { params }).then((r) => r.data);
export const fetchLogStats = (hours = 24) => api.get("/logs/stats", { params: { hours } }).then((r) => r.data);
export const ingestLog = (data) => api.post("/logs", data).then((r) => r.data);
export const ingestLogBatch = (logs) => api.post("/logs/batch", { logs }).then((r) => r.data);

// ─── Anomalies ───────────────────────────────────────────────────────────────
export const fetchAnomalies = (params) => api.get("/anomalies", { params }).then((r) => r.data);
export const fetchAnomalySummary = (hours = 24) => api.get("/anomalies/summary", { params: { hours } }).then((r) => r.data);
export const fetchAnomaly = (id) => api.get(`/anomalies/${id}`).then((r) => r.data);
export const resolveAnomaly = (id, resolvedBy) => api.patch(`/anomalies/${id}/resolve`, { resolvedBy }).then((r) => r.data);
export const analyzeAnomaly = (id, ctx) => api.post(`/anomalies/${id}/analyze`, ctx).then((r) => r.data);

// ─── Services ────────────────────────────────────────────────────────────────
export const fetchServices = () => api.get("/services").then((r) => r.data);
export const fetchServicesOverview = () => api.get("/services/overview").then((r) => r.data);
export const fetchServiceHealth = (id) => api.get(`/services/${id}/health`).then((r) => r.data);
export const registerService = (data) => api.post("/services", data).then((r) => r.data);

// ─── Insights ────────────────────────────────────────────────────────────────
export const fetchRecommendations = (params) => api.get("/insights/recommendations", { params }).then((r) => r.data);
export const fetchTrends = (hours = 168) => api.get("/insights/trends", { params: { hours } }).then((r) => r.data);
export const fetchPatternAnalysis = () => api.get("/insights/pattern-analysis").then((r) => r.data);

// ─── Metrics ─────────────────────────────────────────────────────────────────
export const fetchDashboardMetrics = () => api.get("/metrics/dashboard").then((r) => r.data);
export const fetchSystemHealth = () => api.get("/metrics/system-health").then((r) => r.data);

export default api;

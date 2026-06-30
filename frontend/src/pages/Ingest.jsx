import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Upload, Play, Zap, Code } from "lucide-react";
import toast from "react-hot-toast";
import { ingestLog, ingestLogBatch } from "../utils/api.js";
import { PageHeader, Spinner } from "../components/UI.jsx";

const LEVELS = ["trace", "debug", "info", "warn", "error", "fatal"];

const SAMPLE_SCENARIOS = [
  {
    label: "💥 OOM Kill",
    log: { serviceId: "payment-service", serviceName: "Payment Service", level: "fatal",
      message: "Out of memory: process killed by OOM killer. Allocated 4096MB, limit 2048MB.",
      metadata: { pid: 12345, memory_mb: 4096 } },
  },
  {
    label: "🔴 DB Deadlock",
    log: { serviceId: "user-service", serviceName: "User Service", level: "error",
      message: "Deadlock found when trying to get lock; try restarting transaction. Query: UPDATE users SET last_login=NOW() WHERE id=?",
      metadata: { query_time_ms: 30000 } },
  },
  {
    label: "🌐 Connection Refused",
    log: { serviceId: "api-gateway", serviceName: "API Gateway", level: "error",
      message: "Connection refused to upstream service at redis.internal:6379 after 3 retry attempts",
      metadata: { host: "redis.internal", port: 6379, retries: 3 } },
  },
  {
    label: "🔑 Auth Failure",
    log: { serviceId: "auth-service", serviceName: "Auth Service", level: "warn",
      message: "Authentication failed for user admin: invalid JWT token - jwt expired at 2024-01-01T00:00:00.000Z",
      metadata: { user: "admin", ip: "203.0.113.42" } },
  },
  {
    label: "📈 CPU Spike",
    log: { serviceId: "data-pipeline", serviceName: "Data Pipeline", level: "warn",
      message: "CPU usage exceeded threshold: 97% for the last 5 minutes. Consider scaling horizontally.",
      metadata: { cpu_pct: 97, duration_s: 300 } },
  },
  {
    label: "✅ Normal Info",
    log: { serviceId: "api-gateway", serviceName: "API Gateway", level: "info",
      message: "Request processed successfully in 42ms. Route: GET /api/users/profile",
      metadata: { duration_ms: 42, method: "GET", path: "/api/users/profile" } },
  },
];

export default function Ingest() {
  const [form, setForm] = useState({
    serviceId: "my-service", serviceName: "My Service", level: "info",
    message: "", metadata: '{"requestId":"abc123"}',
  });
  const [metaError, setMetaError] = useState("");

  const singleMutation = useMutation({
    mutationFn: ingestLog,
    onSuccess: () => toast.success("Log ingested and queued for AI analysis!"),
    onError: (e) => toast.error("Ingest failed: " + e.message),
  });

  const scenarioMutation = useMutation({
    mutationFn: ingestLog,
    onSuccess: (_, vars) => toast.success(`Scenario ingested: ${vars.message?.slice(0, 40)}...`),
    onError: (e) => toast.error("Scenario failed: " + e.message),
  });

  const stressMutation = useMutation({
    mutationFn: () => {
      const logs = Array.from({ length: 20 }, (_, i) => ({
        serviceId: `stress-service-${(i % 3) + 1}`,
        serviceName: `Stress Service ${(i % 3) + 1}`,
        level: ["info", "warn", "error"][Math.floor(Math.random() * 3)],
        message: `Stress test log #${i + 1}: ${["Connection timeout", "Request processed", "Memory warning", "Auth failure"][Math.floor(Math.random() * 4)]}`,
        metadata: { batch: true, index: i },
      }));
      return ingestLogBatch(logs);
    },
    onSuccess: () => toast.success("20 stress-test logs sent!"),
    onError: (e) => toast.error("Stress test failed: " + e.message),
  });

  function handleSubmit(e) {
    e.preventDefault();
    let metadata = {};
    try {
      if (form.metadata.trim()) metadata = JSON.parse(form.metadata);
      setMetaError("");
    } catch {
      setMetaError("Invalid JSON in metadata");
      return;
    }
    singleMutation.mutate({ ...form, metadata });
  }

  function validateMeta(val) {
    setForm((f) => ({ ...f, metadata: val }));
    try { if (val.trim()) JSON.parse(val); setMetaError(""); }
    catch { setMetaError("Invalid JSON"); }
  }

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      <PageHeader
        title="Log Ingest"
        subtitle="Send logs to LogPulse for real-time AI analysis"
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Manual Form */}
        <div className="card space-y-4">
          <h2 className="text-slate-200 font-semibold flex items-center gap-2">
            <Code className="w-4 h-4 text-brand-400" /> Manual Log Entry
          </h2>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Service ID *</label>
                <input required className="input-base w-full" value={form.serviceId}
                  onChange={(e) => setForm((f) => ({ ...f, serviceId: e.target.value }))} />
              </div>
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Service Name</label>
                <input className="input-base w-full" value={form.serviceName}
                  onChange={(e) => setForm((f) => ({ ...f, serviceName: e.target.value }))} />
              </div>
            </div>

            <div>
              <label className="text-slate-400 text-xs mb-1 block">Level</label>
              <select className="input-base w-full" value={form.level}
                onChange={(e) => setForm((f) => ({ ...f, level: e.target.value }))}>
                {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>

            <div>
              <label className="text-slate-400 text-xs mb-1 block">Message *</label>
              <textarea required rows={3} className="input-base w-full resize-none font-mono text-xs"
                placeholder="Log message content..."
                value={form.message}
                onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} />
            </div>

            <div>
              <label className="text-slate-400 text-xs mb-1 block">Metadata (JSON)</label>
              <textarea rows={3} className={`input-base w-full resize-none font-mono text-xs ${metaError ? "border-red-500" : ""}`}
                placeholder='{"key": "value"}'
                value={form.metadata}
                onChange={(e) => validateMeta(e.target.value)} />
              {metaError && <p className="text-red-400 text-xs mt-1">{metaError}</p>}
            </div>

            <button type="submit" disabled={singleMutation.isPending || !!metaError}
              className="btn-primary w-full flex items-center justify-center gap-2">
              {singleMutation.isPending ? <Spinner className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
              {singleMutation.isPending ? "Ingesting..." : "Ingest Log"}
            </button>
          </form>
        </div>

        {/* Scenarios + Stress Test */}
        <div className="space-y-4">
          {/* Scenarios */}
          <div className="card space-y-3">
            <h2 className="text-slate-200 font-semibold flex items-center gap-2">
              <Zap className="w-4 h-4 text-yellow-400" /> Quick Scenarios
            </h2>
            <p className="text-slate-500 text-xs">Click to inject a pre-built anomaly scenario for testing.</p>
            <div className="grid grid-cols-2 gap-2">
              {SAMPLE_SCENARIOS.map((s, i) => (
                <button
                  key={i}
                  onClick={() => scenarioMutation.mutate(s.log)}
                  disabled={scenarioMutation.isPending}
                  className="text-left p-3 bg-surface-700/50 hover:bg-surface-700 border border-surface-600 rounded-lg text-xs text-slate-300 transition-colors font-medium"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Stress Test */}
          <div className="card space-y-3">
            <h2 className="text-slate-200 font-semibold flex items-center gap-2">
              <Play className="w-4 h-4 text-green-400" /> Stress Test
            </h2>
            <p className="text-slate-500 text-xs">
              Send 20 randomized logs in batch across 3 services to test the system under load.
              Watch the Live Logs and Dashboard update in real-time.
            </p>
            <button
              onClick={() => stressMutation.mutate()}
              disabled={stressMutation.isPending}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-green-600/20 hover:bg-green-600/30 border border-green-600/40 text-green-400 rounded-lg text-sm font-medium transition-colors"
            >
              {stressMutation.isPending ? <Spinner className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {stressMutation.isPending ? "Sending..." : "Run Stress Test (20 logs)"}
            </button>
          </div>

          {/* cURL Example */}
          <div className="card">
            <h2 className="text-slate-200 font-semibold text-sm mb-3">API Usage</h2>
            <pre className="bg-surface-900 rounded-lg p-3 text-[11px] text-slate-300 overflow-x-auto font-mono leading-relaxed">
{`# Single log
curl -X POST http://localhost/api/logs \\
  -H "Content-Type: application/json" \\
  -d '{
    "serviceId": "my-service",
    "level": "error",
    "message": "Connection refused",
    "metadata": {"host": "db.internal"}
  }'

# Batch logs
curl -X POST http://localhost/api/logs/batch \\
  -H "Content-Type: application/json" \\
  -d '{"logs": [...]}'`}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}

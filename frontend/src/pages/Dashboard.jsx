import { useQuery } from "@tanstack/react-query";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from "recharts";
import { AlertTriangle, ScrollText, Activity, Zap, Shield, TrendingUp } from "lucide-react";
import { fetchDashboardMetrics, fetchAnomalySummary, fetchLogStats, fetchSystemHealth } from "../utils/api.js";
import { StatCard, PageHeader, Spinner, HealthRing, SectionTitle, SeverityBadge } from "../components/UI.jsx";
import { numberFmt, formatTs, categoryLabel } from "../utils/helpers.js";
import { useStore } from "../store.js";

const CHART_COLORS = { critical: "#ef4444", high: "#f97316", medium: "#eab308", low: "#22c55e" };
const PIE_COLORS = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#3b82f6", "#8b5cf6"];

const tooltipStyle = {
  contentStyle: { background: "#1e293b", border: "1px solid #334155", borderRadius: 8, color: "#f1f5f9" },
  labelStyle: { color: "#94a3b8" },
};

export default function Dashboard() {
  const { liveAnomalies } = useStore();

  const { data: dash, isLoading: dashLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: fetchDashboardMetrics,
    refetchInterval: 30000,
  });

  const { data: health } = useQuery({
    queryKey: ["system-health"],
    queryFn: fetchSystemHealth,
    refetchInterval: 30000,
  });

  const { data: anomSummary } = useQuery({
    queryKey: ["anomaly-summary"],
    queryFn: () => fetchAnomalySummary(24),
    refetchInterval: 60000,
  });

  const { data: logStats } = useQuery({
    queryKey: ["log-stats"],
    queryFn: () => fetchLogStats(24),
    refetchInterval: 60000,
  });

  if (dashLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Spinner className="w-8 h-8" />
      </div>
    );
  }

  const severityData = (anomSummary?.severityBreakdown || []).map((s) => ({
    name: s._id, value: s.count,
  }));

  const categoryData = (anomSummary?.categoryBreakdown || []).slice(0, 6).map((c) => ({
    name: categoryLabel(c._id), count: c.count,
  }));

  const timelineData = (anomSummary?.timeline || []).slice(-24).map((t) => ({
    time: formatTs(t._id, "HH:mm"),
    anomalies: t.count,
    critical: t.critical || 0,
  }));

  const logTimelineData = (logStats?.timeline || []).slice(-24).map((t) => ({
    time: formatTs(t._id, "HH:mm"),
    total: t.count,
    errors: t.errors || 0,
  }));

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      <PageHeader
        title="Dashboard"
        subtitle="Real-time system intelligence and anomaly overview"
        actions={
          <div className="flex items-center gap-2 text-xs text-slate-400 bg-surface-700 px-3 py-1.5 rounded-lg">
            <Activity className="w-3.5 h-3.5 text-green-400" />
            Live monitoring active
          </div>
        }
      />

      {/* Stat Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Logs (24h)"
          value={numberFmt(dash?.logs?.total24h)}
          sub={`${dash?.logs?.perHour || 0}/hr current rate`}
          icon={ScrollText}
          color="brand"
        />
        <StatCard
          label="Error Rate"
          value={`${dash?.logs?.errorRate ?? 0}%`}
          sub={`${numberFmt(dash?.logs?.errorCount24h)} errors in 24h`}
          icon={TrendingUp}
          color={dash?.logs?.errorRate > 10 ? "red" : dash?.logs?.errorRate > 5 ? "yellow" : "green"}
        />
        <StatCard
          label="Anomalies (24h)"
          value={numberFmt(dash?.anomalies?.total24h)}
          sub={`${dash?.anomalies?.unresolved || 0} unresolved`}
          icon={AlertTriangle}
          color="orange"
        />
        <StatCard
          label="Critical Alerts"
          value={dash?.anomalies?.critical ?? 0}
          sub="Unresolved critical issues"
          icon={Zap}
          color="red"
        />
      </div>

      {/* Health + Category */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* System Health */}
        <div className="card flex flex-col items-center justify-center gap-4 py-6">
          <SectionTitle>System Health</SectionTitle>
          <HealthRing score={health?.score ?? 0} status={health?.status ?? "unknown"} />
          <div className="grid grid-cols-2 gap-3 w-full mt-2">
            <div className="bg-surface-700/50 rounded-lg p-3 text-center">
              <p className="text-slate-400 text-[11px] mb-1">Error Rate</p>
              <p className="text-lg font-bold text-slate-100">{health?.errorRate ?? 0}%</p>
            </div>
            <div className="bg-surface-700/50 rounded-lg p-3 text-center">
              <p className="text-slate-400 text-[11px] mb-1">Critical Open</p>
              <p className="text-lg font-bold text-red-400">{health?.criticalAnomalies ?? 0}</p>
            </div>
          </div>
        </div>

        {/* Severity Distribution */}
        <div className="card">
          <SectionTitle>Anomaly Severity</SectionTitle>
          {severityData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={severityData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={3} dataKey="value">
                  {severityData.map((entry, i) => (
                    <Cell key={i} fill={CHART_COLORS[entry.name] || PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip {...tooltipStyle} />
                <Legend formatter={(v) => <span className="text-slate-400 text-xs capitalize">{v}</span>} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-48 text-slate-500 text-sm">No anomalies in 24h ✅</div>
          )}
        </div>

        {/* Top Categories */}
        <div className="card">
          <SectionTitle>Top Anomaly Categories</SectionTitle>
          {categoryData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={categoryData} layout="vertical" margin={{ left: 0, right: 16 }}>
                <XAxis type="number" tick={{ fill: "#64748b", fontSize: 11 }} />
                <YAxis dataKey="name" type="category" tick={{ fill: "#94a3b8", fontSize: 10 }} width={110} />
                <Tooltip {...tooltipStyle} />
                <Bar dataKey="count" fill="#0ea5e9" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-48 text-slate-500 text-sm">No data yet</div>
          )}
        </div>
      </div>

      {/* Timeline Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Anomaly Timeline */}
        <div className="card">
          <SectionTitle>Anomaly Timeline (24h)</SectionTitle>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={timelineData}>
              <defs>
                <linearGradient id="gradAnomaly" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradCritical" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="time" tick={{ fill: "#64748b", fontSize: 10 }} />
              <YAxis tick={{ fill: "#64748b", fontSize: 10 }} />
              <Tooltip {...tooltipStyle} />
              <Area type="monotone" dataKey="anomalies" stroke="#f97316" fill="url(#gradAnomaly)" name="Anomalies" strokeWidth={2} />
              <Area type="monotone" dataKey="critical" stroke="#ef4444" fill="url(#gradCritical)" name="Critical" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Log Volume Timeline */}
        <div className="card">
          <SectionTitle>Log Volume (24h)</SectionTitle>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={logTimelineData}>
              <defs>
                <linearGradient id="gradLogs" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradErrors" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="time" tick={{ fill: "#64748b", fontSize: 10 }} />
              <YAxis tick={{ fill: "#64748b", fontSize: 10 }} />
              <Tooltip {...tooltipStyle} />
              <Area type="monotone" dataKey="total" stroke="#0ea5e9" fill="url(#gradLogs)" name="Total" strokeWidth={2} />
              <Area type="monotone" dataKey="errors" stroke="#ef4444" fill="url(#gradErrors)" name="Errors" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Live Anomalies */}
      {liveAnomalies.length > 0 && (
        <div className="card">
          <SectionTitle>Live Anomaly Feed</SectionTitle>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {liveAnomalies.slice(0, 10).map((a, i) => (
              <div key={a._id || i} className="flex items-start gap-3 p-3 bg-surface-700/50 rounded-lg text-sm animate-slide-up">
                <SeverityBadge severity={a.severity} />
                <div className="flex-1 min-w-0">
                  <span className="text-slate-300 font-medium">{a.serviceName}</span>
                  <span className="text-slate-500 mx-1">·</span>
                  <span className="text-slate-400">{a.description}</span>
                </div>
                <span className="text-slate-500 text-xs shrink-0">{categoryLabel(a.category)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

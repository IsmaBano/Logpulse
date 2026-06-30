import { useQuery } from "@tanstack/react-query";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Lightbulb, TrendingUp, RefreshCw, AlertCircle, Repeat } from "lucide-react";
import { fetchRecommendations, fetchTrends, fetchPatternAnalysis } from "../utils/api.js";
import { PageHeader, Spinner, SeverityBadge, SectionTitle, EmptyState } from "../components/UI.jsx";
import { categoryLabel, formatTs } from "../utils/helpers.js";
import clsx from "clsx";

const tooltipStyle = {
  contentStyle: { background: "#1e293b", border: "1px solid #334155", borderRadius: 8, color: "#f1f5f9" },
  labelStyle: { color: "#94a3b8" },
};

export default function Insights() {
  const { data: recommendations = [], isLoading: recLoading } = useQuery({
    queryKey: ["recommendations"],
    queryFn: () => fetchRecommendations({ hours: 48 }),
    refetchInterval: 120000,
  });

  const { data: trends, isLoading: trendLoading } = useQuery({
    queryKey: ["trends"],
    queryFn: () => fetchTrends(168),
    refetchInterval: 120000,
  });

  const { data: patterns, isLoading: patternLoading } = useQuery({
    queryKey: ["patterns"],
    queryFn: fetchPatternAnalysis,
    refetchInterval: 300000,
  });

  const trendData = (trends?.logTrend || []).slice(-48).map((t) => ({
    time: formatTs(t._id, "MMM d HH:mm"),
    total: t.total,
    errors: t.errors,
  }));

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      <PageHeader
        title="AI Insights"
        subtitle="Intelligent root-cause analysis and pattern detection"
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Recommendations */}
        <div className="space-y-4">
          <SectionTitle>
            <span className="flex items-center gap-1.5"><Lightbulb className="w-4 h-4 text-yellow-400" /> Fix Recommendations</span>
          </SectionTitle>

          {recLoading ? (
            <div className="flex items-center justify-center h-32"><Spinner /></div>
          ) : recommendations.length === 0 ? (
            <EmptyState icon={Lightbulb} title="No recommendations" description="All systems appear healthy" />
          ) : (
            <div className="space-y-3">
              {recommendations.map((rec, i) => (
                <div key={i} className="card border border-surface-700 hover:border-surface-600 transition-colors">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="text-slate-200 font-semibold text-sm">{categoryLabel(rec.category)}</p>
                      <p className="text-slate-500 text-xs mt-0.5">{rec.count} occurrences · {rec.affectedServices.join(", ")}</p>
                    </div>
                    <SeverityBadge severity={rec.maxSeverity} />
                  </div>
                  <ul className="space-y-1.5">
                    {rec.suggestions.slice(0, 3).map((s, j) => (
                      <li key={j} className="flex gap-2 text-xs text-slate-400">
                        <span className="text-brand-400 font-bold shrink-0">→</span>{s}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recurring Patterns */}
        <div className="space-y-4">
          <SectionTitle>
            <span className="flex items-center gap-1.5"><Repeat className="w-4 h-4 text-orange-400" /> Recurring Patterns</span>
          </SectionTitle>

          {patternLoading ? (
            <div className="flex items-center justify-center h-32"><Spinner /></div>
          ) : (patterns?.patterns || []).length === 0 ? (
            <EmptyState icon={Repeat} title="No recurring patterns" description="Need at least 3 occurrences to detect patterns" />
          ) : (
            <div className="space-y-3">
              {(patterns?.patterns || []).map((p, i) => (
                <div key={i} className={clsx(
                  "card border",
                  p.priority === "high" ? "border-red-500/30 bg-red-500/5" :
                  p.priority === "medium" ? "border-yellow-500/30 bg-yellow-500/5" : "border-surface-700"
                )}>
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <span className="text-slate-200 font-medium text-sm">{p.serviceId}</span>
                      <span className="text-slate-500 text-xs mx-1.5">·</span>
                      <span className="text-slate-400 text-xs">{categoryLabel(p.category)}</span>
                    </div>
                    <span className={clsx(
                      "text-xs font-bold px-2 py-0.5 rounded-full border",
                      p.priority === "high" ? "text-red-400 bg-red-500/10 border-red-500/30" :
                      p.priority === "medium" ? "text-yellow-400 bg-yellow-500/10 border-yellow-500/30" :
                      "text-green-400 bg-green-500/10 border-green-500/30"
                    )}>{p.priority} priority</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1"><AlertCircle className="w-3 h-3" /> {p.occurrences}x in 7 days</span>
                    <span>Score avg: {(p.avgScore * 100).toFixed(0)}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Trend Chart */}
      <div className="card">
        <SectionTitle>
          <span className="flex items-center gap-1.5"><TrendingUp className="w-4 h-4 text-brand-400" /> Log Volume Trend (7 days)</span>
        </SectionTitle>
        {trendLoading ? (
          <div className="flex items-center justify-center h-48"><Spinner /></div>
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={trendData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="time" tick={{ fill: "#64748b", fontSize: 10 }} interval={Math.floor(trendData.length / 8)} />
              <YAxis tick={{ fill: "#64748b", fontSize: 10 }} />
              <Tooltip {...tooltipStyle} />
              <Legend formatter={(v) => <span className="text-slate-400 text-xs capitalize">{v}</span>} />
              <Line type="monotone" dataKey="total" stroke="#0ea5e9" strokeWidth={2} dot={false} name="Total Logs" />
              <Line type="monotone" dataKey="errors" stroke="#ef4444" strokeWidth={2} dot={false} name="Errors" />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

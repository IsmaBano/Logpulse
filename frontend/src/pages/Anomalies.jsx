import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle, ChevronRight, AlertTriangle, X, Lightbulb, Brain } from "lucide-react";
import toast from "react-hot-toast";
import { fetchAnomalies, resolveAnomaly, analyzeAnomaly } from "../utils/api.js";
import { PageHeader, SeverityBadge, Spinner, EmptyState, LevelBadge } from "../components/UI.jsx";
import { timeAgo, formatTs, categoryLabel, severityBg } from "../utils/helpers.js";
import { useStore } from "../store.js";
import clsx from "clsx";

const SEVERITIES = ["", "critical", "high", "medium", "low"];
const CATEGORIES = [
  "", "latency_spike", "error_rate", "memory_leak", "cpu_spike",
  "network_issue", "database_error", "authentication_failure", "service_crash", "unusual_pattern",
];

export default function Anomalies() {
  const { liveAnomalies } = useStore();
  const qc = useQueryClient();
  const [filters, setFilters] = useState({ severity: "", category: "", resolved: "false" });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["anomalies", filters, page],
    queryFn: () => fetchAnomalies({ ...filters, page, limit: 25 }),
    refetchInterval: 30000,
  });

  const resolveMutation = useMutation({
    mutationFn: (id) => resolveAnomaly(id, "user"),
    onSuccess: () => {
      toast.success("Anomaly marked as resolved");
      qc.invalidateQueries(["anomalies"]);
      setSelected(null);
    },
    onError: (e) => toast.error(e.message),
  });

  async function handleAnalyze(anomaly) {
    setAnalyzing(true);
    setAiAnalysis(null);
    try {
      const result = await analyzeAnomaly(anomaly._id, {});
      setAiAnalysis(result);
    } catch (e) {
      toast.error("AI analysis failed: " + e.message);
    } finally {
      setAnalyzing(false);
    }
  }

  const anomalies = data?.anomalies || [];

  return (
    <div className="p-6 h-full flex flex-col gap-4 animate-fade-in">
      <PageHeader
        title="Anomaly Center"
        subtitle={`${data?.pagination?.total ?? 0} total · ${liveAnomalies.length} new in session`}
      />

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <select className="input-base w-36" value={filters.severity}
          onChange={(e) => { setFilters((f) => ({ ...f, severity: e.target.value })); setPage(1); }}>
          {SEVERITIES.map((s) => <option key={s} value={s}>{s || "All severities"}</option>)}
        </select>
        <select className="input-base w-44" value={filters.category}
          onChange={(e) => { setFilters((f) => ({ ...f, category: e.target.value })); setPage(1); }}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c ? categoryLabel(c) : "All categories"}</option>)}
        </select>
        <select className="input-base w-36" value={filters.resolved}
          onChange={(e) => { setFilters((f) => ({ ...f, resolved: e.target.value })); setPage(1); }}>
          <option value="false">Unresolved</option>
          <option value="true">Resolved</option>
          <option value="">All</option>
        </select>
      </div>

      <div className="flex gap-4 flex-1 min-h-0">
        {/* List */}
        <div className="flex-1 card overflow-hidden flex flex-col min-h-0">
          {isLoading ? (
            <div className="flex items-center justify-center flex-1"><Spinner /></div>
          ) : anomalies.length === 0 ? (
            <EmptyState icon={AlertTriangle} title="No anomalies found" description="Adjust filters or wait for new events" />
          ) : (
            <div className="overflow-y-auto flex-1">
              {anomalies.map((a) => (
                <div
                  key={a._id}
                  onClick={() => { setSelected(a); setAiAnalysis(null); }}
                  className={clsx(
                    "flex items-start gap-3 p-4 border-b border-surface-700/50 cursor-pointer transition-colors hover:bg-surface-700/40",
                    selected?._id === a._id && "bg-surface-700/60 border-l-2 border-l-brand-500",
                    `border-l-2 ${severityBg(a.severity).split(" ")[1] || ""}`
                  )}
                >
                  <SeverityBadge severity={a.severity} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-slate-200 text-sm font-medium">{a.serviceName}</span>
                      <span className="text-slate-600 text-xs">{categoryLabel(a.category)}</span>
                      {a.resolved && <span className="badge-low">resolved</span>}
                    </div>
                    <p className="text-slate-400 text-xs truncate">{a.description}</p>
                    <p className="text-slate-600 text-[11px] mt-1">{timeAgo(a.timestamp)}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-mono text-slate-400">{(a.score * 100).toFixed(0)}%</div>
                    <ChevronRight className="w-4 h-4 text-slate-600 mt-1" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {data?.pagination && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-surface-700 text-sm">
              <span className="text-slate-500">Page {page} of {Math.ceil((data.pagination.total || 0) / 25)}</span>
              <div className="flex gap-2">
                <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="btn-ghost disabled:opacity-40">Prev</button>
                <button onClick={() => setPage((p) => p + 1)} disabled={anomalies.length < 25} className="btn-ghost disabled:opacity-40">Next</button>
              </div>
            </div>
          )}
        </div>

        {/* Detail Drawer */}
        {selected && (
          <div className="w-96 card overflow-y-auto flex flex-col gap-4 animate-slide-up">
            <div className="flex items-center justify-between">
              <SeverityBadge severity={selected.severity} />
              <button onClick={() => setSelected(null)} className="btn-ghost p-1"><X className="w-4 h-4" /></button>
            </div>

            <div>
              <h3 className="text-slate-100 font-semibold text-base">{selected.serviceName}</h3>
              <p className="text-slate-400 text-sm mt-1">{selected.description}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-surface-700/50 rounded-lg p-3">
                <p className="text-slate-500 text-[11px] mb-1">Category</p>
                <p className="text-slate-300 text-sm font-medium">{categoryLabel(selected.category)}</p>
              </div>
              <div className="bg-surface-700/50 rounded-lg p-3">
                <p className="text-slate-500 text-[11px] mb-1">Score</p>
                <p className="text-slate-300 text-sm font-mono font-medium">{(selected.score * 100).toFixed(1)}%</p>
              </div>
              <div className="bg-surface-700/50 rounded-lg p-3 col-span-2">
                <p className="text-slate-500 text-[11px] mb-1">Detected</p>
                <p className="text-slate-300 text-sm">{formatTs(selected.timestamp, "PPpp")}</p>
              </div>
            </div>

            {selected.rootCause && (
              <div className="bg-surface-700/50 rounded-lg p-3">
                <p className="text-slate-500 text-[11px] mb-1">Root Cause</p>
                <p className="text-slate-300 text-sm">{selected.rootCause}</p>
              </div>
            )}

            {/* Suggestions */}
            {selected.suggestions?.length > 0 && (
              <div>
                <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5 text-yellow-400" /> Fix Suggestions
                </p>
                <ul className="space-y-2">
                  {selected.suggestions.map((s, i) => (
                    <li key={i} className="flex gap-2 text-sm text-slate-300">
                      <span className="text-brand-400 font-bold shrink-0">{i + 1}.</span>
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* AI Analysis */}
            <div>
              <button
                onClick={() => handleAnalyze(selected)}
                disabled={analyzing}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                {analyzing ? <Spinner className="w-4 h-4" /> : <Brain className="w-4 h-4" />}
                {analyzing ? "Analyzing..." : "Deep AI Analysis"}
              </button>
            </div>

            {aiAnalysis && (
              <div className="bg-brand-600/10 border border-brand-600/30 rounded-lg p-4 animate-slide-up">
                <p className="text-brand-400 text-xs font-semibold mb-2 flex items-center gap-1.5">
                  <Brain className="w-3.5 h-3.5" /> AI Root Cause Analysis
                </p>
                <p className="text-slate-300 text-sm">{aiAnalysis.analysis}</p>
                {aiAnalysis.confidence && (
                  <p className="text-slate-500 text-xs mt-2">Confidence: {(aiAnalysis.confidence * 100).toFixed(0)}%</p>
                )}
              </div>
            )}

            {/* Resolve */}
            {!selected.resolved && (
              <button
                onClick={() => resolveMutation.mutate(selected._id)}
                disabled={resolveMutation.isPending}
                className="mt-auto flex items-center justify-center gap-2 px-4 py-2 bg-green-600/20 hover:bg-green-600/30 border border-green-600/40 text-green-400 rounded-lg text-sm font-medium transition-colors"
              >
                <CheckCircle className="w-4 h-4" />
                {resolveMutation.isPending ? "Resolving..." : "Mark as Resolved"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

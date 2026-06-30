import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Filter, Pause, Play, Trash2, Download } from "lucide-react";
import { fetchLogs } from "../utils/api.js";
import { PageHeader, LevelBadge, Spinner, EmptyState } from "../components/UI.jsx";
import { timeAgo, formatTs, levelColor, truncate } from "../utils/helpers.js";
import { useStore } from "../store.js";
import clsx from "clsx";

const LEVELS = ["", "trace", "debug", "info", "warn", "error", "fatal"];

export default function Logs() {
  const { liveLogs, livePaused, toggleLivePaused, clearLiveLogs, logFilters, setLogFilters } = useStore();
  const [activeTab, setActiveTab] = useState("live"); // live | historical
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState(null);
  const listRef = useRef(null);
  const [search, setSearch] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [level, setLevel] = useState("");

  // Historical logs query
  const { data: historical, isLoading } = useQuery({
    queryKey: ["logs", { serviceId, level, search, page }],
    queryFn: () => fetchLogs({ serviceId: serviceId || undefined, level: level || undefined, search: search || undefined, page, limit: 50 }),
    enabled: activeTab === "historical",
    keepPreviousData: true,
  });

  // Auto-scroll live logs
  useEffect(() => {
    if (!livePaused && listRef.current && activeTab === "live") {
      listRef.current.scrollTop = 0;
    }
  }, [liveLogs, livePaused, activeTab]);

  const filteredLive = liveLogs.filter((l) => {
    if (level && l.level !== level) return false;
    if (serviceId && !l.serviceId?.includes(serviceId)) return false;
    if (search && !l.message?.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  function exportLogs() {
    const data = activeTab === "live" ? filteredLive : (historical?.logs || []);
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `logpulse-logs-${Date.now()}.json`;
    a.click();
  }

  const displayLogs = activeTab === "live" ? filteredLive : (historical?.logs || []);

  return (
    <div className="p-6 h-full flex flex-col gap-4 animate-fade-in">
      <PageHeader
        title="Log Explorer"
        subtitle={activeTab === "live" ? `${filteredLive.length} live logs (last 500)` : `${historical?.pagination?.total ?? 0} total logs`}
        actions={
          <div className="flex items-center gap-2">
            <button onClick={exportLogs} className="btn-ghost flex items-center gap-1.5">
              <Download className="w-4 h-4" /> Export
            </button>
            {activeTab === "live" && (
              <>
                <button onClick={clearLiveLogs} className="btn-ghost flex items-center gap-1.5">
                  <Trash2 className="w-4 h-4" /> Clear
                </button>
                <button onClick={toggleLivePaused} className={clsx("flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
                  livePaused ? "bg-green-600 hover:bg-green-500 text-white" : "bg-yellow-600 hover:bg-yellow-500 text-white")}>
                  {livePaused ? <><Play className="w-3.5 h-3.5" /> Resume</> : <><Pause className="w-3.5 h-3.5" /> Pause</>}
                </button>
              </>
            )}
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex gap-1 bg-surface-800 rounded-lg p-1 w-fit">
        {["live", "historical"].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={clsx("px-4 py-1.5 rounded-md text-sm font-medium transition-colors capitalize",
              activeTab === tab ? "bg-brand-600 text-white" : "text-slate-400 hover:text-slate-100")}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
          <input
            className="input-base pl-9 w-56"
            placeholder="Search messages..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <input
          className="input-base w-40"
          placeholder="Service ID..."
          value={serviceId}
          onChange={(e) => { setServiceId(e.target.value); setPage(1); }}
        />
        <select
          className="input-base w-32"
          value={level}
          onChange={(e) => { setLevel(e.target.value); setPage(1); }}
        >
          {LEVELS.map((l) => (
            <option key={l} value={l}>{l || "All levels"}</option>
          ))}
        </select>
      </div>

      {/* Log List */}
      <div className="flex-1 card overflow-hidden flex flex-col min-h-0">
        {livePaused && activeTab === "live" && (
          <div className="bg-yellow-500/10 border-b border-yellow-500/30 px-4 py-2 text-yellow-400 text-xs font-medium flex items-center gap-2">
            <Pause className="w-3 h-3" /> Stream paused — new logs are being buffered
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center flex-1"><Spinner /></div>
        ) : displayLogs.length === 0 ? (
          <EmptyState icon={Filter} title="No logs found" description="Adjust filters or wait for new log events" />
        ) : (
          <div ref={listRef} className="overflow-y-auto flex-1 font-mono text-xs">
            {/* Header */}
            <div className="grid grid-cols-[140px_80px_120px_1fr] gap-3 px-4 py-2 border-b border-surface-700 text-slate-500 text-[11px] uppercase tracking-wider sticky top-0 bg-surface-800 z-10">
              <span>Timestamp</span><span>Level</span><span>Service</span><span>Message</span>
            </div>
            {/* Rows */}
            {displayLogs.map((log, i) => (
              <div key={log._id || i}>
                <div
                  onClick={() => setExpanded(expanded === i ? null : i)}
                  className={clsx(
                    "grid grid-cols-[140px_80px_120px_1fr] gap-3 px-4 py-2 border-b border-surface-700/50 cursor-pointer transition-colors text-[12px]",
                    expanded === i ? "bg-surface-700/60" : "hover:bg-surface-700/30",
                    log.level === "error" || log.level === "fatal" ? "border-l-2 border-l-red-500/60" :
                    log.level === "warn" ? "border-l-2 border-l-yellow-500/60" : ""
                  )}
                >
                  <span className="text-slate-500">{formatTs(log.timestamp, "HH:mm:ss.SSS")}</span>
                  <span className={clsx("font-semibold uppercase", levelColor(log.level))}>{log.level}</span>
                  <span className="text-slate-400 truncate">{log.serviceId}</span>
                  <span className={clsx("truncate", levelColor(log.level))}>{log.message}</span>
                </div>
                {expanded === i && (
                  <div className="bg-surface-900/50 px-6 py-3 border-b border-surface-700 text-[11px] animate-slide-up">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-slate-500 mb-1">Full Message</p>
                        <p className="text-slate-300 break-all">{log.message}</p>
                        {log.traceId && (
                          <p className="text-slate-500 mt-2">Trace: <span className="text-brand-400">{log.traceId}</span></p>
                        )}
                      </div>
                      {log.metadata && Object.keys(log.metadata).length > 0 && (
                        <div>
                          <p className="text-slate-500 mb-1">Metadata</p>
                          <pre className="text-slate-300 text-[11px] overflow-auto max-h-32">
                            {JSON.stringify(log.metadata, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                    <p className="text-slate-600 mt-2">{formatTs(log.timestamp, "PPpp")}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Pagination for historical */}
        {activeTab === "historical" && historical?.pagination && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-surface-700 text-sm">
            <span className="text-slate-500">
              Page {historical.pagination.page} of {historical.pagination.pages} ({historical.pagination.total} total)
            </span>
            <div className="flex gap-2">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="btn-ghost disabled:opacity-40">Previous</button>
              <button onClick={() => setPage((p) => p + 1)} disabled={page >= historical.pagination.pages} className="btn-ghost disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

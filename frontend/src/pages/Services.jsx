import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Server, Plus, X } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { fetchServicesOverview, registerService } from "../utils/api.js";
import { PageHeader, Spinner, EmptyState, StatusDot } from "../components/UI.jsx";
import { timeAgo, numberFmt } from "../utils/helpers.js";
import clsx from "clsx";

export default function Services() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ serviceId: "", name: "", description: "", environment: "production", tags: "" });

  const { data: services = [], isLoading } = useQuery({
    queryKey: ["services-overview"],
    queryFn: fetchServicesOverview,
    refetchInterval: 30000,
  });

  const registerMutation = useMutation({
    mutationFn: (data) => registerService(data),
    onSuccess: () => {
      toast.success("Service registered!");
      qc.invalidateQueries(["services-overview"]);
      setShowForm(false);
      setForm({ serviceId: "", name: "", description: "", environment: "production", tags: "" });
    },
    onError: (e) => toast.error(e.message),
  });

  function handleSubmit(e) {
    e.preventDefault();
    registerMutation.mutate({
      ...form,
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
    });
  }

  const statusOrder = { down: 0, degraded: 1, unknown: 2, healthy: 3 };
  const sorted = [...services].sort((a, b) => (statusOrder[a.status] ?? 4) - (statusOrder[b.status] ?? 4));

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      <PageHeader
        title="Service Registry"
        subtitle={`${services.length} registered services`}
        actions={
          <button onClick={() => setShowForm(true)} className="btn-primary flex items-center gap-2">
            <Plus className="w-4 h-4" /> Register Service
          </button>
        }
      />

      {/* Register form modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-surface-800 border border-surface-700 rounded-2xl p-6 w-full max-w-md shadow-2xl animate-slide-up">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-slate-100 font-semibold">Register Service</h2>
              <button onClick={() => setShowForm(false)} className="btn-ghost p-1"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Service ID *</label>
                <input required className="input-base w-full" placeholder="my-service" value={form.serviceId}
                  onChange={(e) => setForm((f) => ({ ...f, serviceId: e.target.value }))} />
              </div>
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Display Name *</label>
                <input required className="input-base w-full" placeholder="My Service" value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
              </div>
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Description</label>
                <input className="input-base w-full" placeholder="What does this service do?" value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
              </div>
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Environment</label>
                <select className="input-base w-full" value={form.environment}
                  onChange={(e) => setForm((f) => ({ ...f, environment: e.target.value }))}>
                  <option value="production">Production</option>
                  <option value="staging">Staging</option>
                  <option value="development">Development</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Tags (comma-separated)</label>
                <input className="input-base w-full" placeholder="api, nodejs, critical" value={form.tags}
                  onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))} />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="btn-ghost flex-1">Cancel</button>
                <button type="submit" className="btn-primary flex-1" disabled={registerMutation.isPending}>
                  {registerMutation.isPending ? "Registering..." : "Register"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Services Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center h-48"><Spinner /></div>
      ) : sorted.length === 0 ? (
        <EmptyState icon={Server} title="No services registered" description="Register your first service to start monitoring" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {sorted.map((svc) => (
            <ServiceCard key={svc.serviceId} service={svc} />
          ))}
        </div>
      )}
    </div>
  );
}

function ServiceCard({ service: s }) {
  const errRateColor = s.errorRate > 10 ? "text-red-400" : s.errorRate > 5 ? "text-yellow-400" : "text-green-400";

  return (
    <div className={clsx(
      "card border transition-all hover:border-surface-600",
      s.status === "down" ? "border-red-500/40 glow-critical" :
      s.status === "degraded" ? "border-yellow-500/40" : "border-surface-700"
    )}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <StatusDot status={s.status} />
          <div>
            <h3 className="text-slate-100 font-semibold text-sm">{s.name}</h3>
            <p className="text-slate-500 text-[11px] font-mono">{s.serviceId}</p>
          </div>
        </div>
        <span className={clsx(
          "text-xs px-2 py-0.5 rounded-full border font-medium capitalize",
          s.status === "healthy" ? "bg-green-500/10 text-green-400 border-green-500/30" :
          s.status === "degraded" ? "bg-yellow-500/10 text-yellow-400 border-yellow-500/30" :
          s.status === "down" ? "bg-red-500/10 text-red-400 border-red-500/30" :
          "bg-slate-700 text-slate-400 border-slate-600"
        )}>
          {s.status}
        </span>
      </div>

      {s.description && <p className="text-slate-500 text-xs mb-3">{s.description}</p>}

      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="bg-surface-700/50 rounded-lg p-2 text-center">
          <p className="text-slate-500 text-[10px]">Logs (1h)</p>
          <p className="text-slate-200 font-semibold text-sm">{numberFmt(s.totalLogs)}</p>
        </div>
        <div className="bg-surface-700/50 rounded-lg p-2 text-center">
          <p className="text-slate-500 text-[10px]">Error Rate</p>
          <p className={clsx("font-semibold text-sm", errRateColor)}>{s.errorRate}%</p>
        </div>
        <div className="bg-surface-700/50 rounded-lg p-2 text-center">
          <p className="text-slate-500 text-[10px]">Anomalies</p>
          <p className={clsx("font-semibold text-sm", s.anomalyCount > 0 ? "text-orange-400" : "text-slate-200")}>
            {s.anomalyCount}
          </p>
        </div>
      </div>

      {s.tags?.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {s.tags.map((tag) => (
            <span key={tag} className="text-[10px] bg-surface-700 text-slate-400 px-2 py-0.5 rounded-full">{tag}</span>
          ))}
        </div>
      )}

      {s.lastSeen && (
        <p className="text-slate-600 text-[11px] mt-3 border-t border-surface-700 pt-2">Last seen {timeAgo(s.lastSeen)}</p>
      )}
    </div>
  );
}

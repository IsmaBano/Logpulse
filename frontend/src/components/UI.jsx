import clsx from "clsx";
import { Loader2 } from "lucide-react";

// ─── Stat Card ────────────────────────────────────────────────────────────────
export function StatCard({ label, value, sub, icon: Icon, color = "brand", trend }) {
  const colors = {
    brand: "from-brand-500/20 to-brand-600/10 border-brand-500/30 text-brand-400",
    red:   "from-red-500/20 to-red-600/10 border-red-500/30 text-red-400",
    yellow:"from-yellow-500/20 to-yellow-600/10 border-yellow-500/30 text-yellow-400",
    green: "from-green-500/20 to-green-600/10 border-green-500/30 text-green-400",
    orange:"from-orange-500/20 to-orange-600/10 border-orange-500/30 text-orange-400",
  };
  return (
    <div className={clsx("card bg-gradient-to-br border", colors[color])}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-slate-400 text-xs font-medium uppercase tracking-wider mb-1">{label}</p>
          <p className="text-3xl font-bold text-slate-100">{value ?? "—"}</p>
          {sub && <p className="text-slate-500 text-xs mt-1">{sub}</p>}
          {trend !== undefined && (
            <p className={clsx("text-xs mt-1 font-medium", trend >= 0 ? "text-red-400" : "text-green-400")}>
              {trend >= 0 ? "↑" : "↓"} {Math.abs(trend)}% vs last period
            </p>
          )}
        </div>
        {Icon && (
          <div className={clsx("p-2 rounded-lg bg-current/10")}>
            <Icon className={clsx("w-5 h-5", colors[color].split(" ").find(c => c.startsWith("text-")))} />
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Page Header ─────────────────────────────────────────────────────────────
export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex items-start justify-between mb-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">{title}</h1>
        {subtitle && <p className="text-slate-400 text-sm mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

// ─── Loading Spinner ──────────────────────────────────────────────────────────
export function Spinner({ className }) {
  return <Loader2 className={clsx("animate-spin text-brand-400", className || "w-6 h-6")} />;
}

// ─── Empty State ─────────────────────────────────────────────────────────────
export function EmptyState({ icon: Icon, title, description }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      {Icon && <Icon className="w-12 h-12 text-slate-600 mb-4" />}
      <p className="text-slate-300 font-medium">{title}</p>
      {description && <p className="text-slate-500 text-sm mt-1">{description}</p>}
    </div>
  );
}

// ─── Badge ────────────────────────────────────────────────────────────────────
export function SeverityBadge({ severity }) {
  return <span className={`badge-${severity}`}>{severity}</span>;
}

export function LevelBadge({ level }) {
  const cls = {
    fatal: "badge-critical", error: "badge-critical",
    warn: "badge-medium", info: "badge-info",
    debug: "badge-low", trace: "badge-low",
  }[level?.toLowerCase()] || "badge-info";
  return <span className={cls}>{level}</span>;
}

// ─── Status Dot ──────────────────────────────────────────────────────────────
export function StatusDot({ status }) {
  const color = {
    healthy: "bg-green-400", degraded: "bg-yellow-400",
    down: "bg-red-400", unknown: "bg-slate-500",
  }[status] || "bg-slate-500";
  return (
    <span className="relative flex h-2.5 w-2.5">
      {status === "healthy" && (
        <span className={clsx("animate-ping absolute inline-flex h-full w-full rounded-full opacity-50", color)} />
      )}
      <span className={clsx("relative inline-flex rounded-full h-2.5 w-2.5", color)} />
    </span>
  );
}

// ─── Section Title ────────────────────────────────────────────────────────────
export function SectionTitle({ children, action }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">{children}</h2>
      {action}
    </div>
  );
}

// ─── Health Score Ring ────────────────────────────────────────────────────────
export function HealthRing({ score, status }) {
  const color = score >= 90 ? "#22c55e" : score >= 70 ? "#3b82f6" : score >= 50 ? "#eab308" : "#ef4444";
  const r = 42;
  const circumference = 2 * Math.PI * r;
  const dash = (score / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center w-28 h-28">
      <svg className="rotate-[-90deg]" width="112" height="112" viewBox="0 0 112 112">
        <circle cx="56" cy="56" r={r} fill="none" stroke="#334155" strokeWidth="8" />
        <circle
          cx="56" cy="56" r={r} fill="none" stroke={color} strokeWidth="8"
          strokeDasharray={`${dash} ${circumference}`}
          strokeLinecap="round"
          style={{ transition: "stroke-dasharray 0.8s ease" }}
        />
      </svg>
      <div className="absolute text-center">
        <div className="text-2xl font-bold text-slate-100">{score}</div>
        <div className="text-[10px] text-slate-400 capitalize">{status}</div>
      </div>
    </div>
  );
}

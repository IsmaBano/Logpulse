import { formatDistanceToNow, format } from "date-fns";

export function timeAgo(date) {
  try {
    return formatDistanceToNow(new Date(date), { addSuffix: true });
  } catch {
    return "—";
  }
}

export function formatTs(date, fmt = "MMM d, HH:mm:ss") {
  try {
    return format(new Date(date), fmt);
  } catch {
    return "—";
  }
}

export function severityColor(severity) {
  return {
    critical: "text-red-400",
    high: "text-orange-400",
    medium: "text-yellow-400",
    low: "text-green-400",
  }[severity] || "text-slate-400";
}

export function severityBg(severity) {
  return {
    critical: "bg-red-500/10 border-red-500/30",
    high: "bg-orange-500/10 border-orange-500/30",
    medium: "bg-yellow-500/10 border-yellow-500/30",
    low: "bg-green-500/10 border-green-500/30",
  }[severity] || "bg-slate-700/50 border-slate-600";
}

export function levelColor(level) {
  return {
    fatal: "text-red-300",
    error: "text-red-400",
    warn: "text-yellow-400",
    info: "text-blue-400",
    debug: "text-slate-400",
    trace: "text-slate-500",
  }[level?.toLowerCase()] || "text-slate-400";
}

export function levelBadgeClass(level) {
  return {
    fatal: "badge-critical",
    error: "badge-critical",
    warn: "badge-medium",
    info: "badge-info",
    debug: "badge-low",
    trace: "badge-low",
  }[level?.toLowerCase()] || "badge-info";
}

export function categoryLabel(cat) {
  return (cat || "other").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function statusColor(status) {
  return {
    healthy: "text-green-400",
    degraded: "text-yellow-400",
    down: "text-red-400",
    unknown: "text-slate-400",
    excellent: "text-green-400",
    good: "text-blue-400",
    critical: "text-red-400",
  }[status] || "text-slate-400";
}

export function statusDot(status) {
  return {
    healthy: "bg-green-400",
    degraded: "bg-yellow-400",
    down: "bg-red-400",
    unknown: "bg-slate-500",
  }[status] || "bg-slate-500";
}

export function truncate(str, len = 80) {
  if (!str) return "";
  return str.length > len ? str.slice(0, len) + "…" : str;
}

export function numberFmt(n) {
  if (n === null || n === undefined) return "—";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toString();
}

import { Outlet, NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard, ScrollText, AlertTriangle, Server,
  Lightbulb, Upload, Wifi, WifiOff, Bell, Activity
} from "lucide-react";
import { useStore } from "../store.js";
import clsx from "clsx";

const NAV = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/logs", icon: ScrollText, label: "Live Logs" },
  { to: "/anomalies", icon: AlertTriangle, label: "Anomalies" },
  { to: "/services", icon: Server, label: "Services" },
  { to: "/insights", icon: Lightbulb, label: "AI Insights" },
  { to: "/ingest", icon: Upload, label: "Ingest" },
];

export default function Layout() {
  const { wsConnected, unreadAnomalies, clearUnread } = useStore();

  return (
    <div className="flex h-screen overflow-hidden bg-surface-900">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 flex flex-col bg-surface-800 border-r border-surface-700">
        {/* Logo */}
        <div className="px-5 py-5 border-b border-surface-700">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-500 to-cyan-500 flex items-center justify-center">
              <Activity className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="text-gradient font-bold text-lg">LogPulse</span>
              <p className="text-slate-500 text-[10px] leading-none mt-0.5">AI Log Intelligence</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {NAV.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              onClick={to === "/anomalies" ? clearUnread : undefined}
              className={({ isActive }) =>
                clsx(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
                  isActive
                    ? "bg-brand-600/20 text-brand-400 border border-brand-600/30"
                    : "text-slate-400 hover:text-slate-100 hover:bg-surface-700"
                )
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
              {to === "/anomalies" && unreadAnomalies > 0 && (
                <span className="ml-auto bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                  {unreadAnomalies > 99 ? "99+" : unreadAnomalies}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* WS Status */}
        <div className="px-4 py-4 border-t border-surface-700">
          <div className={clsx(
            "flex items-center gap-2 text-xs rounded-lg px-3 py-2",
            wsConnected ? "bg-green-500/10 text-green-400" : "bg-red-500/10 text-red-400"
          )}>
            {wsConnected
              ? <><Wifi className="w-3.5 h-3.5" /> Real-time: Connected</>
              : <><WifiOff className="w-3.5 h-3.5" /> Real-time: Offline</>}
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}

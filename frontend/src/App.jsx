import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Logs from "./pages/Logs.jsx";
import Anomalies from "./pages/Anomalies.jsx";
import Services from "./pages/Services.jsx";
import Insights from "./pages/Insights.jsx";
import Ingest from "./pages/Ingest.jsx";
import { useWebSocket } from "./hooks/useWebSocket.js";

export default function App() {
  useWebSocket(); // Global WS connection

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="logs" element={<Logs />} />
          <Route path="anomalies" element={<Anomalies />} />
          <Route path="services" element={<Services />} />
          <Route path="insights" element={<Insights />} />
          <Route path="ingest" element={<Ingest />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

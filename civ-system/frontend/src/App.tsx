import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./demo-app/AuthContext";
import LoginPage from "./demo-app/LoginPage";
import Home from "./demo-app/Home";
import DashboardLayout from "./dashboard/DashboardLayout";
import SessionsPage from "./dashboard/SessionsPage";
import AlertsFeed from "./dashboard/AlertsFeed";
import NetworkThreatsPage from "./dashboard/NetworkThreatsPage";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Demo-app routes */}
          <Route path="/" element={<LoginPage />} />
          <Route path="/demo-app/home" element={<Home />} />

          {/* Ops dashboard with nested routes */}
          <Route path="/dashboard" element={<DashboardLayout />}>
            <Route path="sessions" element={<SessionsPage />} />
            <Route path="alerts" element={<AlertsFeed />} />
            <Route path="threats" element={<NetworkThreatsPage />} />
            <Route index element={<Navigate to="sessions" replace />} />
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

import { useEffect, useState, useCallback } from "react";
import { useAuth } from "../demo-app/AuthContext";
import { CIVWebSocket, CIVMessage, scoreToAction } from "../ws/client";
import SessionDetail from "./SessionDetail";
import "./dashboard.css";

export interface Session {
  id: string;
  user: string;
  ip: string;
  risk_score: number;
  flags: string[];
  status: "active" | "terminated" | "mfa_pending";
}

export default function Dashboard() {
  const { token } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [wsStatus, setWsStatus] = useState<"connecting" | "live" | "offline">("connecting");
  const [lastEvents, setLastEvents] = useState<CIVMessage[]>([]);
  const [loading, setLoading] = useState(true);

  // ── Fetch active sessions ──────────────────────────────────────────────
  const fetchSessions = useCallback(async () => {
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const res = await fetch("/api/sessions/active", { headers });
      if (!res.ok) throw new Error("fetch failed");
      const data: Session[] = await res.json();
      setSessions(data);
    } catch {
      // backend not yet available in dev — use demo data
      setSessions(DEMO_SESSIONS);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { fetchSessions(); }, [fetchSessions]);

  // ── WebSocket ──────────────────────────────────────────────────────────
  useEffect(() => {
    const ws = new CIVWebSocket({ token: token ?? "dev", endpoint: "/ws/sessions" });

    ws.on("connected", () => setWsStatus("live"));
    ws.on("disconnected", () => setWsStatus("offline"));
    ws.on("error", () => setWsStatus("offline"));

    ws.on("risk_update", (msg) => {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === msg.session_id ? { ...s, risk_score: msg.risk_score } : s
        )
      );
      setLastEvents((prev) => [msg, ...prev].slice(0, 50));
    });

    ws.on("session_terminated", (msg) => {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === msg.session_id ? { ...s, status: "terminated", risk_score: msg.risk_score } : s
        )
      );
      setLastEvents((prev) => [msg, ...prev].slice(0, 50));
    });

    ws.on("session_flagged", (msg) => {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === msg.session_id ? { ...s, flags: [...s.flags, "flagged"] } : s
        )
      );
      setLastEvents((prev) => [msg, ...prev].slice(0, 50));
    });

    ws.connect();
    return () => ws.disconnect();
  }, [token]);

  const activeSessions  = sessions.filter((s) => s.status === "active");
  const mfaSessions     = sessions.filter((s) => s.status === "mfa_pending");
  const terminatedCount = sessions.filter((s) => s.status === "terminated").length;

  return (
    <div className="db-layout">
      {/* ── Sidebar ──────────────────────────────────────────────────── */}
      <aside className="db-sidebar">
        <div className="db-logo">
          <span>🛡</span>
          <div>
            <p className="db-logo-name">CIV Ops</p>
            <p className="db-logo-sub">Live Dashboard</p>
          </div>
        </div>

        <nav className="db-nav">
          <a href="#sessions" className="db-nav-item active">Sessions</a>
          <a href="/dashboard" className="db-nav-item">Events</a>
          <a href="/" className="db-nav-item">Demo App</a>
        </nav>

        <div className="db-ws-badge" data-status={wsStatus}>
          <span className="db-ws-dot" />
          {wsStatus === "live" ? "WebSocket live" : wsStatus === "offline" ? "Reconnecting…" : "Connecting…"}
        </div>
      </aside>

      {/* ── Main ─────────────────────────────────────────────────────── */}
      <main className="db-main">
        {/* Stats row */}
        <div className="db-stats">
          <StatCard label="Active Sessions"  value={activeSessions.length}  color="var(--color-accent)" />
          <StatCard label="MFA Pending"      value={mfaSessions.length}     color="#fbbf24" />
          <StatCard label="Terminated Today" value={terminatedCount}        color="var(--color-danger)" />
          <StatCard label="Signals/min"      value="—"                      color="var(--color-primary)" />
        </div>

        {/* Session table + detail pane */}
        <div className="db-content">
          <section className="db-table-section">
            <div className="db-section-header">
              <h2 className="db-section-title">Active Sessions</h2>
              <button className="db-refresh-btn" onClick={fetchSessions}>↻ Refresh</button>
            </div>

            {loading ? (
              <div className="db-loading">Loading sessions…</div>
            ) : (
              <table className="db-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>IP</th>
                    <th>Risk Score</th>
                    <th>Action</th>
                    <th>Flags</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => (
                    <tr
                      key={s.id}
                      className={`db-row ${selected === s.id ? "selected" : ""}`}
                      onClick={() => setSelected(s.id === selected ? null : s.id)}
                    >
                      <td className="db-cell-user">{s.user}</td>
                      <td className="db-cell-mono">{s.ip}</td>
                      <td>
                        <RiskBar score={s.risk_score} />
                      </td>
                      <td>
                        <ActionBadge score={s.risk_score} />
                      </td>
                      <td className="db-cell-flags">
                        {s.flags.slice(0, 3).map((f) => (
                          <span key={f} className="db-flag">{f}</span>
                        ))}
                      </td>
                      <td>
                        <StatusBadge status={s.status} />
                      </td>
                    </tr>
                  ))}
                  {sessions.length === 0 && (
                    <tr><td colSpan={6} className="db-empty">No active sessions</td></tr>
                  )}
                </tbody>
              </table>
            )}
          </section>

          {/* Event log */}
          <aside className="db-events-panel">
            <h3 className="db-events-title">Live Events</h3>
            <div className="db-events-list">
              {lastEvents.length === 0 && (
                <p className="db-events-empty">Waiting for events…</p>
              )}
              {lastEvents.map((ev, i) => (
                <div key={i} className="db-event-item" data-action={ev.action}>
                  <span className="db-event-type">{ev.type.replace("_", " ")}</span>
                  <span className="db-event-session">{ev.session_id.slice(0, 8)}…</span>
                  <span className="db-event-score">{(ev.risk_score * 100).toFixed(0)}%</span>
                </div>
              ))}
            </div>
          </aside>
        </div>

        {/* Session detail drawer */}
        {selected && (
          <SessionDetail
            sessionId={selected}
            token={token}
            onClose={() => setSelected(null)}
          />
        )}
      </main>
    </div>
  );
}

// ─── Sub-components ────────────────────────────────────────────────────────

function StatCard({ label, value, color }: { label: string; value: number | string; color: string }) {
  return (
    <div className="db-stat-card">
      <p className="db-stat-value" style={{ color }}>{value}</p>
      <p className="db-stat-label">{label}</p>
    </div>
  );
}

function RiskBar({ score }: { score: number }) {
  const pct = Math.round(score * 100);
  const color = score < 0.3 ? "#22c55e" : score < 0.6 ? "#fbbf24" : score < 0.8 ? "#f97316" : "#ef4444";
  return (
    <div className="risk-bar-wrap">
      <div className="risk-bar-bg">
        <div className="risk-bar-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
      <span className="risk-bar-pct" style={{ color }}>{pct}%</span>
    </div>
  );
}

function ActionBadge({ score }: { score: number }) {
  const action = scoreToAction(score);
  const map: Record<string, string> = {
    allow: "badge-allow", log: "badge-log", mfa: "badge-mfa", terminate: "badge-terminate",
  };
  return <span className={`db-badge ${map[action]}`}>{action}</span>;
}

function StatusBadge({ status }: { status: Session["status"] }) {
  const map: Record<string, string> = {
    active: "badge-allow", mfa_pending: "badge-mfa", terminated: "badge-terminate",
  };
  return <span className={`db-badge ${map[status]}`}>{status.replace("_", " ")}</span>;
}

// ─── Demo data (shown when backend is offline) ─────────────────────────────

const DEMO_SESSIONS: Session[] = [
  { id: "ses_001", user: "alice@corp.com",   ip: "10.0.0.12", risk_score: 0.12, flags: [],                     status: "active"     },
  { id: "ses_002", user: "bob@corp.com",     ip: "10.0.0.45", risk_score: 0.47, flags: ["unusual_time"],        status: "active"     },
  { id: "ses_003", user: "carol@corp.com",   ip: "10.0.0.78", risk_score: 0.71, flags: ["geo_anomaly","fast_typing"], status: "mfa_pending" },
  { id: "ses_004", user: "dave@corp.com",    ip: "10.0.0.99", risk_score: 0.91, flags: ["bot_pattern","vpn"],   status: "terminated" },
  { id: "ses_005", user: "eve@corp.com",     ip: "10.0.1.03", risk_score: 0.05, flags: [],                     status: "active"     },
];

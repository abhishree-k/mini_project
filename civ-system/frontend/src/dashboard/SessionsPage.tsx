import React, { useEffect, useState } from "react";
import { useAuth } from "../demo-app/AuthContext";
import { getWsStore, WsMessage } from "../ws/client";
import SessionDrawer from "./SessionDrawer";
import StatsBar from "./StatsBar";

interface Session {
  id: string;
  user: string;
  ip: string;
  risk_score: number;
  flags: string[];
  status: string;
  last_seen?: string;
}

/**
 * Sessions table showing active sessions with color-coded risk scores
 * Click row to view details in drawer
 */
export default function SessionsPage() {
  const { token } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null
  );

  const fetchSessions = async () => {
    if (!token) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/sessions/active", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setSessions(Array.isArray(data) ? data : []);
      } else {
        throw new Error(`Failed to load sessions (${response.status})`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sessions");
      setSessions([]);
    } finally {
      setLoading(false);
    }
  };

  // Fetch initial sessions list
  useEffect(() => {
    fetchSessions();
  }, [token]);

  // Subscribe to WebSocket for real-time updates
  useEffect(() => {
    const wsStore = getWsStore();
    const unsubscribe = wsStore.subscribe((msg: WsMessage) => {
      if (msg.type === "risk_update" && msg.risk_score !== undefined) {
        // Update session with new risk score
        setSessions((prev) =>
          prev.map((s) =>
            s.id === msg.session_id
              ? { ...s, risk_score: msg.risk_score || 0 }
              : s
          )
        );
      }
    });

    return () => unsubscribe();
  }, []);

  const getRiskColor = (score: number): string => {
    if (score < 0.3) return "#10b981"; // green
    if (score < 0.6) return "#f59e0b"; // amber
    return "#ef4444"; // red
  };

  const getRiskLabel = (score: number): string => {
    if (score < 0.3) return "Low";
    if (score < 0.6) return "Medium";
    return "High";
  };

  return (
    <>
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
      <div>
        {/* Stats bar */}
        <StatsBar />

        <div style={styles.header}>
          <h2 style={styles.title}>Active Sessions</h2>
          <p style={styles.subtitle}>
            {sessions.length} active session{sessions.length !== 1 ? "s" : ""}
          </p>
        </div>

        {loading && (
          <div style={styles.loadingContainer}>
            <div style={styles.spinner} />
            <p style={styles.loadingText}>Loading sessions...</p>
          </div>
        )}

        {error && !loading && (
          <div style={styles.errorContainer}>
            <p style={styles.errorIcon}>⚠️</p>
            <p style={styles.errorText}>{error}</p>
            <button onClick={fetchSessions} style={styles.retryButton}>
              🔄 Retry
            </button>
          </div>
        )}

        {!loading && !error && sessions.length === 0 && (
          <div style={styles.empty}>
            <p style={styles.emptyText}>No active sessions</p>
          </div>
        ) : (
          <div style={styles.tableContainer}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.headerRow}>
                  <th style={styles.headerCell}>User</th>
                  <th style={styles.headerCell}>IP Address</th>
                  <th style={styles.headerCell}>Risk Score</th>
                  <th style={styles.headerCell}>Status</th>
                  <th style={styles.headerCell}>Last Seen</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => {
                  const bgColor = getRiskColor(session.risk_score);
                  const riskLabel = getRiskLabel(session.risk_score);

                  return (
                    <tr
                      key={session.id}
                      onClick={() => setSelectedSessionId(session.id)}
                      style={{
                        ...styles.row,
                        backgroundColor: `${bgColor}15`, // 15% opacity
                        borderLeftColor: bgColor,
                        cursor: "pointer",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = `${bgColor}25`;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = `${bgColor}15`;
                      }}
                    >
                      <td style={styles.cell}>{session.user}</td>
                      <td style={{ ...styles.cell, fontFamily: "monospace" }}>
                        {session.ip}
                      </td>
                      <td style={styles.cell}>
                        <div style={styles.riskBadge}>
                          <span
                            style={{
                              ...styles.riskDot,
                              backgroundColor: bgColor,
                            }}
                          />
                          <span>
                            {riskLabel} ({(session.risk_score * 100).toFixed(0)}
                            %)
                          </span>
                        </div>
                      </td>
                      <td style={styles.cell}>
                        <span
                          style={{
                            ...styles.statusPill,
                            borderColor: bgColor,
                            color: bgColor,
                          }}
                        >
                          {session.status}
                        </span>
                      </td>
                      <td
                        style={{
                          ...styles.cell,
                          color: "var(--color-text-muted)",
                          fontSize: "13px",
                        }}
                      >
                        {session.last_seen || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Session drawer */}
      {selectedSessionId && (
        <SessionDrawer
          sessionId={selectedSessionId}
          onClose={() => setSelectedSessionId(null)}
        />
      )}
    </>
  );
}

const styles: Record<string, React.CSSProperties> = {
  header: {
    marginBottom: "24px",
  },

  title: {
    fontSize: "20px",
    fontWeight: 700,
    color: "var(--color-text)",
    margin: 0,
    marginBottom: "4px",
  },

  subtitle: {
    fontSize: "14px",
    color: "var(--color-text-muted)",
    margin: 0,
  },

  loading: {
    padding: "40px 20px",
    textAlign: "center",
    color: "var(--color-text-muted)",
  },

  loadingContainer: {
    padding: "60px 20px",
    textAlign: "center",
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: "16px",
  },

  spinner: {
    width: "40px",
    height: "40px",
    border: "3px solid var(--color-border)",
    borderTop: "3px solid var(--color-accent)",
    borderRadius: "50%",
    animation: "spin 0.8s linear infinite",
  },

  loadingText: {
    fontSize: "14px",
    color: "var(--color-text-muted)",
    margin: 0,
  },

  errorContainer: {
    padding: "40px 20px",
    textAlign: "center",
    background: "rgba(239, 68, 68, 0.05)",
    border: "1px solid rgba(239, 68, 68, 0.2)",
    borderRadius: "12px",
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: "12px",
  },

  errorIcon: {
    fontSize: "32px",
    margin: 0,
  },

  errorText: {
    fontSize: "14px",
    color: "#ef4444",
    margin: 0,
  },

  retryButton: {
    marginTop: "12px",
    padding: "8px 16px",
    background: "#ef4444",
    border: "none",
    borderRadius: "8px",
    color: "white",
    fontSize: "14px",
    fontWeight: 600,
    cursor: "pointer",
    transition: "background-color 0.2s",
  },

  empty: {
    padding: "60px 20px",
    textAlign: "center",
    background: "var(--color-surface)",
    borderRadius: "12px",
    border: "1px solid var(--color-border)",
  },

  emptyText: {
    fontSize: "16px",
    color: "var(--color-text-muted)",
    margin: 0,
  },

  tableContainer: {
    background: "var(--color-surface)",
    border: "1px solid var(--color-border)",
    borderRadius: "12px",
    overflow: "hidden",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse" as const,
  },

  headerRow: {
    background: "var(--color-surface-2)",
    borderBottom: "1px solid var(--color-border)",
  },

  headerCell: {
    padding: "12px 16px",
    textAlign: "left" as const,
    fontSize: "12px",
    fontWeight: 700,
    color: "var(--color-text-muted)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.5px",
    borderRight: "1px solid var(--color-border)",
  },

  row: {
    borderBottom: "1px solid var(--color-border)",
    borderLeft: "4px solid",
    transition: "background-color 0.2s",
  },

  cell: {
    padding: "14px 16px",
    fontSize: "14px",
    color: "var(--color-text)",
  },

  riskBadge: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },

  riskDot: {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
  },

  statusPill: {
    display: "inline-block",
    padding: "4px 10px",
    fontSize: "12px",
    fontWeight: 600,
    border: "1px solid",
    borderRadius: "12px",
    whiteSpace: "nowrap" as const,
  },
};

import React, { useEffect, useState } from "react";
import { useAuth } from "../demo-app/AuthContext";
import RiskChart from "./RiskChart";
import GeoDisplay from "./GeoDisplay";

interface Event {
  timestamp: string;
  action: string;
  details?: string;
}

interface SessionDetail {
  id: string;
  user: string;
  ip: string;
  risk_score: number;
  flags: string[];
  status: string;
  device?: string;
  location?: string;
}

interface InvestigationTrace {
  decision: string;
  confidence_score: number;
  reasoning_trace: string;
  latency_ms: number;
  timestamp: string;
}

interface SessionDrawerProps {
  sessionId: string;
  onClose: () => void;
}

/**
 * Slide-in drawer showing session details and event log
 */
export default function SessionDrawer({
  sessionId,
  onClose,
}: SessionDrawerProps) {
  const { token } = useAuth();
  const [session, setSession] = useState<SessionDetail | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [investigation, setInvestigation] = useState<InvestigationTrace | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    if (!token) return;

    setLoading(true);
    setError(null);

    try {
      // Fetch session details
      const sessionRes = await fetch(`/api/session/${sessionId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!sessionRes.ok) {
        throw new Error(`Failed to load session (${sessionRes.status})`);
      }
      const sessionData = await sessionRes.json();
      setSession(sessionData);

      // Fetch events
      const eventsRes = await fetch(`/api/session/${sessionId}/events`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!eventsRes.ok) {
        throw new Error(`Failed to load events (${eventsRes.status})`);
      }
      const eventsData = await eventsRes.json();
      setEvents(Array.isArray(eventsData) ? eventsData : []);

      // Fetch investigation if risk is high enough
      if (sessionData && sessionData.risk_score > 0.55) {
        const invRes = await fetch(`/api/session/${sessionId}/investigation`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (invRes.ok) {
          const invData = await invRes.json();
          if (!invData.error) {
            setInvestigation(invData);
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load session data");
      setSession(null);
      setEvents([]);
      setInvestigation(null);
    } finally {
      setLoading(false);
    }
  };

  // Fetch session details and events
  useEffect(() => {
    fetchData();
  }, [sessionId, token]);

  const getRiskColor = (score: number): string => {
    if (score < 0.3) return "#10b981";
    if (score < 0.6) return "#f59e0b";
    return "#ef4444";
  };

  return (
    <>
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
      {/* Overlay backdrop */}
      <div
        onClick={onClose}
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "rgba(0, 0, 0, 0.3)",
          backdropFilter: "blur(2px)",
          zIndex: 900,
        }}
      />

      {/* Drawer */}
      <div style={styles.drawer}>
        {/* Header */}
        <div style={styles.header}>
          <h2 style={styles.title}>Session Details</h2>
          <button
            onClick={onClose}
            style={styles.closeBtn}
            title="Close drawer"
          >
            ✕
          </button>
        </div>

        {loading ? (
          <div style={styles.loadingContainer}>
            <div style={styles.spinner} />
            <p style={styles.loadingText}>Loading session...</p>
          </div>
        ) : error ? (
          <div style={styles.errorContainer}>
            <p style={styles.errorIcon}>⚠️</p>
            <p style={styles.errorText}>{error}</p>
            <button onClick={fetchData} style={styles.retryButton}>
              🔄 Retry
            </button>
          </div>
        ) : session ? (
          <div style={styles.content}>
            {/* Session info card */}
            <div style={styles.infoCard}>
              <div style={styles.infoRow}>
                <span style={styles.infoLabel}>User</span>
                <span style={styles.infoValue}>{session.user}</span>
              </div>
              <div style={styles.infoRow}>
                <span style={styles.infoLabel}>IP Address</span>
                <GeoDisplay ip={session.ip} />
              </div>
              <div style={styles.infoRow}>
                <span style={styles.infoLabel}>Status</span>
                <span style={styles.infoValue}>{session.status}</span>
              </div>
              <div style={styles.infoRow}>
                <span style={styles.infoLabel}>Risk Score</span>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <span
                    style={{
                      display: "inline-block",
                      width: "12px",
                      height: "12px",
                      borderRadius: "50%",
                      background: getRiskColor(session.risk_score),
                    }}
                  />
                  <span style={styles.infoValue}>
                    {(session.risk_score * 100).toFixed(0)}%
                  </span>
                </div>
              </div>
              {session.device && (
                <div style={styles.infoRow}>
                  <span style={styles.infoLabel}>Device</span>
                  <span style={styles.infoValue}>{session.device}</span>
                </div>
              )}
              {session.location && (
                <div style={styles.infoRow}>
                  <span style={styles.infoLabel}>Location</span>
                  <span style={styles.infoValue}>{session.location}</span>
                </div>
              )}
            </div>

            {/* Risk chart */}
            <div style={styles.section}>
              <RiskChart sessionId={sessionId} />
            </div>

            {/* Flags */}
            {session.flags.length > 0 && (
              <div style={styles.section}>
                <h3 style={styles.sectionTitle}>Flags</h3>
                <div style={styles.flagsContainer}>
                  {session.flags.map((flag) => (
                    <span key={flag} style={styles.flagBadge}>
                      {flag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* AI Investigation Trace */}
            {investigation && (
              <div style={styles.section}>
                <h3 style={{ ...styles.sectionTitle, color: "#8b5cf6" }}>✨ AI Investigation Trace</h3>
                <div style={styles.investigationCard}>
                  <div style={styles.infoRow}>
                    <span style={styles.infoLabel}>Decision</span>
                    <span style={{...styles.infoValue, textTransform: "uppercase", color: "#8b5cf6", fontWeight: "bold"}}>{investigation.decision}</span>
                  </div>
                  <div style={styles.infoRow}>
                    <span style={styles.infoLabel}>Confidence</span>
                    <span style={styles.infoValue}>{(investigation.confidence_score * 100).toFixed(1)}%</span>
                  </div>
                  <div style={styles.infoRow}>
                    <span style={styles.infoLabel}>Latency</span>
                    <span style={styles.infoValue}>{investigation.latency_ms} ms</span>
                  </div>
                  <div style={{ marginTop: "12px" }}>
                    <span style={styles.infoLabel}>Reasoning</span>
                    <p style={styles.reasoningText}>{investigation.reasoning_trace}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Events log */}
            <div style={styles.section}>
              <h3 style={styles.sectionTitle}>Activity Log</h3>
              {events.length === 0 ? (
                <p style={styles.emptyText}>No events recorded</p>
              ) : (
                <div style={styles.eventsList}>
                  {events.map((event, idx) => (
                    <div key={idx} style={styles.eventItem}>
                      <div style={styles.eventTime}>
                        {new Date(event.timestamp).toLocaleString()}
                      </div>
                      <div style={styles.eventAction}>{event.action}</div>
                      {event.details && (
                        <div style={styles.eventDetails}>{event.details}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div style={styles.error}>Failed to load session details</div>
        )}
      </div>
    </>
  );
}

const styles: Record<string, React.CSSProperties> = {
  drawer: {
    position: "fixed",
    right: 0,
    top: 0,
    bottom: 0,
    width: "400px",
    background: "var(--color-surface)",
    borderLeft: "1px solid var(--color-border)",
    boxShadow: "-4px 0 12px rgba(0, 0, 0, 0.2)",
    zIndex: 901,
    display: "flex",
    flexDirection: "column",
    animation: "slideIn 0.3s ease-out",
    overflow: "hidden",
  },

  header: {
    padding: "20px",
    borderBottom: "1px solid var(--color-border)",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },

  title: {
    fontSize: "18px",
    fontWeight: 700,
    color: "var(--color-text)",
    margin: 0,
  },

  closeBtn: {
    width: "32px",
    height: "32px",
    border: "none",
    background: "transparent",
    fontSize: "20px",
    color: "var(--color-text-muted)",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transition: "color 0.2s",
  },

  content: {
    flex: 1,
    overflow: "auto",
    padding: "20px",
    display: "flex",
    flexDirection: "column",
    gap: "20px",
  },

  loading: {
    flex: 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "var(--color-text-muted)",
  },

  loadingContainer: {
    flex: 1,
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    justifyContent: "center",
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
    flex: 1,
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    justifyContent: "center",
    gap: "12px",
    padding: "20px",
  },

  errorIcon: {
    fontSize: "32px",
    margin: 0,
  },

  errorText: {
    fontSize: "14px",
    color: "#ef4444",
    margin: 0,
    textAlign: "center" as const,
  },

  retryButton: {
    marginTop: "8px",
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

  error: {
    flex: 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#ef4444",
  },

  infoCard: {
    background: "var(--color-surface-2)",
    border: "1px solid var(--color-border)",
    borderRadius: "8px",
    padding: "12px",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },

  infoRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: "13px",
  },

  infoLabel: {
    fontWeight: 600,
    color: "var(--color-text-muted)",
  },

  infoValue: {
    color: "var(--color-text)",
    fontWeight: 500,
  },

  section: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },

  sectionTitle: {
    fontSize: "13px",
    fontWeight: 700,
    color: "var(--color-text-muted)",
    textTransform: "uppercase" as const,
    margin: 0,
    letterSpacing: "0.3px",
  },

  flagsContainer: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
  },

  flagBadge: {
    display: "inline-block",
    padding: "4px 10px",
    background: "rgba(239, 68, 68, 0.1)",
    border: "1px solid rgba(239, 68, 68, 0.3)",
    borderRadius: "6px",
    fontSize: "12px",
    fontWeight: 500,
    color: "#ef4444",
  },

  eventsList: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },

  eventItem: {
    padding: "10px 12px",
    background: "var(--color-surface-2)",
    border: "1px solid var(--color-border)",
    borderRadius: "6px",
    fontSize: "12px",
  },

  eventTime: {
    fontSize: "11px",
    color: "var(--color-text-muted)",
    marginBottom: "4px",
    fontWeight: 500,
  },

  eventAction: {
    color: "var(--color-text)",
    fontWeight: 600,
    marginBottom: "4px",
  },

  eventDetails: {
    fontSize: "11px",
    color: "var(--color-text-muted)",
    lineHeight: 1.4,
  },

  emptyText: {
    fontSize: "13px",
    color: "var(--color-text-muted)",
    margin: 0,
    textAlign: "center" as const,
    padding: "20px",
  },

  investigationCard: {
    background: "rgba(139, 92, 246, 0.05)",
    border: "1px solid rgba(139, 92, 246, 0.2)",
    borderRadius: "8px",
    padding: "12px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },

  reasoningText: {
    fontSize: "13px",
    color: "var(--color-text)",
    lineHeight: 1.5,
    marginTop: "4px",
    whiteSpace: "pre-wrap",
    padding: "8px",
    background: "rgba(0,0,0,0.2)",
    borderRadius: "4px",
  }
};

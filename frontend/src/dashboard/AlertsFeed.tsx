import React, { useEffect, useState, useRef } from "react";
import { getWsStore, WsMessage } from "../ws/client";

interface Alert {
  id: string;
  timestamp: Date;
  sessionId: string;
  type: string;
  action?: string;
  riskScore?: number;
}

const MAX_ALERTS = 50;

/**
 * Live alert feed from WebSocket
 * Shows real-time session events, appended to top
 */
export default function AlertsFeed() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Subscribe to WebSocket events
  useEffect(() => {
    const wsStore = getWsStore();
    let alertId = 0;

    const unsubscribe = wsStore.subscribe((msg: WsMessage) => {
      const newAlert: Alert = {
        id: `${Date.now()}-${alertId++}`,
        timestamp: new Date(),
        sessionId: msg.session_id,
        type: msg.type,
        action: msg.action,
        riskScore: msg.risk_score,
      };

      setAlerts((prev) => {
        const updated = [newAlert, ...prev];
        return updated.slice(0, MAX_ALERTS);
      });

      // Auto-scroll to top
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
    });

    return () => unsubscribe();
  }, []);

  const getAlertColor = (
    type: string
  ): { bg: string; border: string; icon: string } => {
    switch (type) {
      case "risk_update":
        return { bg: "#f59e0b", border: "#f59e0b", icon: "📊" };
      case "mfa_challenge":
        return { bg: "#3b82f6", border: "#3b82f6", icon: "🔐" };
      case "session_terminated":
        return { bg: "#ef4444", border: "#ef4444", icon: "🛑" };
      case "alert":
        return { bg: "#8b5cf6", border: "#8b5cf6", icon: "⚠️" };
      default:
        return { bg: "#6b7280", border: "#6b7280", icon: "📌" };
    }
  };

  const getActionLabel = (alert: Alert): string => {
    if (alert.action) return alert.action;
    switch (alert.type) {
      case "risk_update":
        return `Risk: ${(alert.riskScore || 0 * 100).toFixed(0)}%`;
      case "mfa_challenge":
        return "MFA Required";
      case "session_terminated":
        return "Session Terminated";
      default:
        return alert.type;
    }
  };

  const truncateSessionId = (id: string): string => {
    if (id.length <= 12) return id;
    return id.slice(0, 6) + "…" + id.slice(-6);
  };

  return (
    <div>
      <div style={styles.header}>
        <h2 style={styles.title}>Alert Feed</h2>
        <p style={styles.subtitle}>
          Live stream of session events (max {MAX_ALERTS} items)
        </p>
      </div>

      <div style={styles.feedContainer} ref={scrollContainerRef}>
        {alerts.length === 0 ? (
          <div style={styles.empty}>
            <p style={styles.emptyIcon}>🔕</p>
            <p style={styles.emptyText}>No alerts yet</p>
            <p style={styles.emptyHint}>
              Session events will appear here in real-time
            </p>
          </div>
        ) : (
          <div style={styles.alertsList}>
            {alerts.map((alert) => {
              const colors = getAlertColor(alert.type);

              return (
                <div
                  key={alert.id}
                  style={{
                    ...styles.alertItem,
                    borderLeftColor: colors.border,
                  }}
                >
                  <div style={styles.alertHeader}>
                    <span style={styles.alertIcon}>{colors.icon}</span>
                    <div style={styles.alertTitleArea}>
                      <div style={styles.alertTitle}>
                        {getActionLabel(alert)}
                      </div>
                      <div style={styles.alertSessionId}>
                        Session: {truncateSessionId(alert.sessionId)}
                      </div>
                    </div>
                    <div style={styles.alertTime}>
                      {alert.timestamp.toLocaleTimeString()}
                    </div>
                  </div>
                  <div
                    style={{
                      ...styles.alertBadge,
                      backgroundColor: `${colors.bg}15`,
                      borderColor: `${colors.bg}40`,
                      color: colors.bg,
                    }}
                  >
                    {alert.type}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <style>{`
        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translateX(20px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
      `}</style>
    </div>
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

  feedContainer: {
    background: "var(--color-surface)",
    border: "1px solid var(--color-border)",
    borderRadius: "12px",
    height: "600px",
    overflow: "auto",
    padding: "16px",
  },

  empty: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    height: "100%",
    textAlign: "center",
  },

  emptyIcon: {
    fontSize: "48px",
    margin: "0 0 12px 0",
  },

  emptyText: {
    fontSize: "16px",
    fontWeight: 600,
    color: "var(--color-text)",
    margin: "0 0 4px 0",
  },

  emptyHint: {
    fontSize: "13px",
    color: "var(--color-text-muted)",
    margin: 0,
  },

  alertsList: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },

  alertItem: {
    padding: "14px",
    background: "var(--color-surface-2)",
    border: "1px solid var(--color-border)",
    borderLeft: "4px solid",
    borderRadius: "8px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    animation: "slideIn 0.2s ease-out",
  },

  alertHeader: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },

  alertIcon: {
    fontSize: "18px",
    flexShrink: 0,
  },

  alertTitleArea: {
    flex: 1,
    minWidth: 0,
  },

  alertTitle: {
    fontSize: "14px",
    fontWeight: 600,
    color: "var(--color-text)",
  },

  alertSessionId: {
    fontSize: "12px",
    color: "var(--color-text-muted)",
    marginTop: "2px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap" as const,
  },

  alertTime: {
    fontSize: "12px",
    color: "var(--color-text-muted)",
    flexShrink: 0,
    fontWeight: 500,
  },

  alertBadge: {
    display: "inline-block",
    alignSelf: "flex-start",
    padding: "4px 10px",
    borderRadius: "6px",
    fontSize: "11px",
    fontWeight: 600,
    textTransform: "capitalize" as const,
    border: "1px solid",
  },
};

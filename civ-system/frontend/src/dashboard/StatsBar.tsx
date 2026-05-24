import React, { useEffect, useState } from "react";
import { useAuth } from "../demo-app/AuthContext";
import { getWsStore, WsMessage } from "../ws/client";

interface Session {
  id: string;
  risk_score: number;
  status: string;
}

interface StatsData {
  totalActive: number;
  highRisk: number;
  terminatedToday: number;
}

/**
 * Statistics bar showing key metrics
 * Updates in real-time from WebSocket messages
 */
export default function StatsBar() {
  const { token } = useAuth();
  const [stats, setStats] = useState<StatsData>({
    totalActive: 0,
    highRisk: 0,
    terminatedToday: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSessions = async () => {
    if (!token) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/sessions/active", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        throw new Error(`Failed to load stats (${response.status})`);
      }
      const sessions: Session[] = await response.json();
      const highRiskCount = sessions.filter(
        (s) => s.risk_score > 0.6
      ).length;
      const terminatedCount = sessions.filter(
        (s) => s.status === "terminated"
      ).length;

      setStats({
        totalActive: sessions.length,
        highRisk: highRiskCount,
        terminatedToday: terminatedCount,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load stats");
    } finally {
      setLoading(false);
    }
  };

  // Fetch initial data
  useEffect(() => {
    fetchSessions();
  }, [token]);

  // Subscribe to WebSocket updates
  useEffect(() => {
    const wsStore = getWsStore();
    const unsubscribe = wsStore.subscribe((msg: WsMessage) => {
      if (msg.type === "risk_update" && msg.risk_score !== undefined) {
        const score = msg.risk_score;
        // Update stats when risk changes
        setStats((prev) => ({
          ...prev,
          highRisk:
            score > 0.6
              ? prev.highRisk + 1
              : Math.max(0, prev.highRisk - 1),
        }));
      } else if (msg.type === "session_terminated") {
        setStats((prev) => ({
          ...prev,
          terminatedToday: prev.terminatedToday + 1,
          totalActive: Math.max(0, prev.totalActive - 1),
        }));
      }
    });

    return () => unsubscribe();
  }, []);

  if (error) {
    return (
      <>
        <style>{`
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
        `}</style>
        <div style={styles.errorContainer}>
          <p style={styles.errorText}>Failed to load metrics</p>
          <button onClick={fetchSessions} style={styles.retryButton}>
            🔄 Retry
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
      <div style={styles.container}>
        <StatCard
          icon="📊"
          label="Active Sessions"
          value={stats.totalActive}
          color="#3b82f6"
          loading={loading}
        />
        <StatCard
          icon="🔴"
          label="High Risk"
          value={stats.highRisk}
          color="#ef4444"
          loading={loading}
        />
        <StatCard
          icon="🛑"
          label="Terminated Today"
          value={stats.terminatedToday}
          color="#8b5cf6"
          loading={loading}
        />
      </div>
    </>
  );
}

interface StatCardProps {
  icon: string;
  label: string;
  value: number;
  color: string;
  loading?: boolean;
}

function StatCard({ icon, label, value, color, loading = false }: StatCardProps) {
  return (
    <div
      style={{
        ...styles.card,
        borderLeftColor: color,
      }}
    >
      <div style={styles.cardHeader}>
        <span style={styles.icon}>{icon}</span>
        <span style={styles.label}>{label}</span>
      </div>
      {loading ? (
        <div style={styles.spinnerSmall} />
      ) : (
        <div style={{ ...styles.value, color }}>{value}</div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    gap: "16px",
    marginBottom: "24px",
  },

  errorContainer: {
    padding: "16px",
    background: "rgba(239, 68, 68, 0.05)",
    border: "1px solid rgba(239, 68, 68, 0.2)",
    borderRadius: "12px",
    textAlign: "center" as const,
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: "12px",
    marginBottom: "24px",
  },

  errorText: {
    fontSize: "14px",
    color: "#ef4444",
    margin: 0,
  },

  retryButton: {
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

  card: {
    padding: "16px",
    background: "var(--color-surface)",
    border: "1px solid var(--color-border)",
    borderLeft: "4px solid",
    borderRadius: "12px",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },

  spinnerSmall: {
    width: "24px",
    height: "24px",
    border: "2px solid var(--color-border)",
    borderTop: "2px solid var(--color-accent)",
    borderRadius: "50%",
    animation: "spin 0.8s linear infinite",
  },

  cardHeader: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },

  icon: {
    fontSize: "20px",
  },

  label: {
    fontSize: "13px",
    fontWeight: 600,
    color: "var(--color-text-muted)",
    textTransform: "uppercase",
    letterSpacing: "0.3px",
  },

  value: {
    fontSize: "32px",
    fontWeight: 700,
    letterSpacing: "-0.5px",
  },
};

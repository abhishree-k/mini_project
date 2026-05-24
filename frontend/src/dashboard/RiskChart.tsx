import React, { useEffect, useState } from "react";
import { useAuth } from "../demo-app/AuthContext";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";

interface EventData {
  timestamp: string;
  risk_score?: number;
  action?: string;
}

interface ChartPoint {
  time: string;
  riskScore: number;
}

interface RiskChartProps {
  sessionId: string;
}

/**
 * Risk score chart showing historical trend over time
 * Reference lines at 0.3 (amber threshold) and 0.6 (red threshold)
 */
export default function RiskChart({ sessionId }: RiskChartProps) {
  const { token } = useAuth();
  const [data, setData] = useState<ChartPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchEvents = async () => {
    if (!token) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/session/${sessionId}/events`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        throw new Error(`Failed to load chart data (${response.status})`);
      }
      const events: EventData[] = await response.json();

      // Extract risk scores and format for chart
      const chartData = events
        .filter((e) => e.risk_score !== undefined)
        .map((e) => ({
          time: new Date(e.timestamp).toLocaleTimeString(),
          riskScore: e.risk_score || 0,
        }));

      setData(chartData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load chart data");
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, [sessionId, token]);

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.spinner} />
        <p style={styles.loadingText}>Loading chart...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={styles.errorContainer}>
        <p style={styles.errorIcon}>⚠️</p>
        <p style={styles.errorText}>{error}</p>
        <button onClick={fetchEvents} style={styles.retryButton}>
          🔄 Retry
        </button>
      </div>
    );
  }

  if (data.length === 0) {
    return <div style={styles.empty}>No risk score history available</div>;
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
        <h3 style={styles.title}>Risk Score Trend</h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis dataKey="time" stroke="var(--color-text-muted)" />
            <YAxis
              domain={[0, 1]}
              stroke="var(--color-text-muted)"
              label={{ value: "Risk Score", angle: -90, position: "insideLeft" }}
            />
            <Tooltip
              contentStyle={{
                background: "var(--color-surface-2)",
                border: "1px solid var(--color-border)",
                borderRadius: "8px",
              }}
              formatter={(value: number) => `${(value * 100).toFixed(0)}%`}
            />
            <Legend wrapperStyle={{ color: "var(--color-text-muted)" }} />

            {/* Reference lines for risk thresholds */}
            <ReferenceLine
              y={0.3}
              stroke="#10b981"
              strokeDasharray="5 5"
              label={{ value: "Green (0.3)", position: "right", fill: "#10b981" }}
            />
            <ReferenceLine
              y={0.6}
              stroke="#f59e0b"
              strokeDasharray="5 5"
              label={{ value: "Amber (0.6)", position: "right", fill: "#f59e0b" }}
            />

            {/* Main line */}
            <Line
              type="monotone"
              dataKey="riskScore"
              stroke="#3b82f6"
              dot={{ fill: "#3b82f6", r: 4 }}
              strokeWidth={2}
              name="Risk Score"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },

  title: {
    fontSize: "14px",
    fontWeight: 700,
    color: "var(--color-text-muted)",
    margin: 0,
    textTransform: "uppercase",
    letterSpacing: "0.3px",
  },

  loading: {
    padding: "40px 20px",
    textAlign: "center",
    color: "var(--color-text-muted)",
    fontSize: "14px",
  },

  loadingContainer: {
    padding: "40px 20px",
    textAlign: "center",
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: "12px",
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
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: "12px",
    background: "rgba(239, 68, 68, 0.05)",
    border: "1px solid rgba(239, 68, 68, 0.2)",
    borderRadius: "8px",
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

  empty: {
    padding: "40px 20px",
    textAlign: "center",
    color: "var(--color-text-muted)",
    fontSize: "14px",
  },
};

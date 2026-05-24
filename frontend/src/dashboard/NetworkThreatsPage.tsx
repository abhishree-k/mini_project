import React, { useEffect, useState, useCallback } from "react";
import { useAuth } from "../demo-app/AuthContext";
import ThreatCard, { Threat } from "./ThreatCard";

// ─── Demo data (shown when API is unavailable) ──────────────────────────────
const DEMO_THREATS: Threat[] = [
  {
    index: 37166,
    label: "DoS Hulk",
    anomaly_score: -0.051,
    top_features: [
      { name: "Idle Min",           value: 98600000, shap_impact: -0.142 },
      { name: "Bwd IAT Std",        value: 56900000, shap_impact: -0.118 },
      { name: "Max Packet Length",  value: 11595,    shap_impact: -0.097 },
    ],
  },
  {
    index: 12055,
    label: "DDoS",
    anomaly_score: -0.063,
    top_features: [
      { name: "Flow Duration",          value: 120000000, shap_impact: -0.201 },
      { name: "Fwd Packet Length Max",  value: 1500,      shap_impact: -0.154 },
      { name: "Bwd Packets/s",          value: 9842.3,    shap_impact: -0.133 },
    ],
  },
  {
    index: 7821,
    label: "PortScan",
    anomaly_score: -0.041,
    top_features: [
      { name: "Destination Port", value: 443,       shap_impact: -0.089 },
      { name: "Flow Bytes/s",     value: 450,       shap_impact: -0.071 },
      { name: "Idle Max",         value: 77400000,  shap_impact: -0.065 },
    ],
  },
  {
    index: 58301,
    label: "Bot",
    anomaly_score: -0.038,
    top_features: [
      { name: "Fwd IAT Mean",       value: 2300000, shap_impact: -0.112 },
      { name: "Active Mean",        value: 1800000, shap_impact: -0.088 },
      { name: "Subflow Fwd Bytes",  value: 240,     shap_impact: -0.074 },
    ],
  },
  {
    index: 91442,
    label: "Infiltration",
    anomaly_score: -0.029,
    top_features: [
      { name: "Bwd Header Length",       value: 88,   shap_impact: -0.055 },
      { name: "Avg Fwd Segment Size",    value: 1380, shap_impact: -0.044 },
      { name: "Min Packet Length",       value: 0,    shap_impact: -0.039 },
    ],
  },
  {
    index: 3310,
    label: "Web Attack – XSS",
    anomaly_score: -0.057,
    top_features: [
      { name: "Fwd Packet Length Std",  value: 312,     shap_impact: -0.163 },
      { name: "Bwd IAT Min",            value: 48000,   shap_impact: -0.121 },
      { name: "Flow IAT Std",           value: 1200000, shap_impact: -0.098 },
    ],
  },
];

// ─── Helpers ────────────────────────────────────────────────────────────────

function attackTypeColor(label: string): string {
  const l = label.toLowerCase();
  if (l.includes("dos") || l.includes("hulk")) return "#ef4444";
  if (l.includes("ddos")) return "#f97316";
  if (l.includes("portscan") || l.includes("port scan")) return "#eab308";
  if (l.includes("bot")) return "#8b5cf6";
  if (l.includes("infiltration")) return "#06b6d4";
  if (l.includes("web attack") || l.includes("xss") || l.includes("sql")) return "#ec4899";
  return "#6b7280";
}

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * Network Threats page — visualises CipherWatch ML anomaly results.
 * Fetches from GET /api/network-threats (served by the FastAPI backend or
 * the standalone cipherwatch/mock_api.py dev server on :8001).
 * Falls back to demo data when the backend is offline.
 */
export default function NetworkThreatsPage() {
  const { token } = useAuth();
  const [threats, setThreats] = useState<Threat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dataSource, setDataSource] = useState<"live" | "demo">("demo");
  const [filterLabel, setFilterLabel] = useState<string>("all");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchThreats = useCallback(async () => {
    setLoading(true);
    setError(null);

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;

    // Try the main backend first; fall back to the CipherWatch mock server
    const endpoints = [
      "/api/network-threats",
      "http://localhost:8001/api/network-threats",
    ];

    for (const endpoint of endpoints) {
      try {
        const res = await fetch(endpoint, { headers });
        if (res.ok) {
          const json = await res.json();
          // Backend returns { source, threats } or plain array
          const list: Threat[] = Array.isArray(json) ? json : (json.threats ?? []);
          const source: "live" | "demo" = json.source === "demo" ? "demo" : "live";
          setThreats(list);
          setDataSource(source);
          setLastUpdated(new Date());
          setLoading(false);
          return;
        }
      } catch {
        // Try next endpoint
      }
    }

    // All endpoints failed — use demo data
    setThreats(DEMO_THREATS);
    setDataSource("demo");
    setLastUpdated(new Date());
    setLoading(false);
  }, [token]);

  useEffect(() => {
    fetchThreats();
  }, [fetchThreats]);

  // ── Derived stats ─────────────────────────────────────────────────────────
  const attackLabels = ["all", ...Array.from(new Set(threats.map((t) => t.label))).sort()];
  const filtered =
    filterLabel === "all" ? threats : threats.filter((t) => t.label === filterLabel);

  const criticalCount = threats.filter((t) => t.anomaly_score < -0.05).length;
  const highCount     = threats.filter((t) => t.anomaly_score >= -0.05 && t.anomaly_score < -0.03).length;
  const attackTypes   = new Set(threats.map((t) => t.label)).size;

  return (
    <div style={styles.page}>
      {/* ── Page header ───────────────────────────────────────────────── */}
      <div style={styles.pageHeader}>
        <div>
          <h2 style={styles.pageTitle}>
            <span style={styles.titleIcon}>🌐</span> Network Threats
          </h2>
          <p style={styles.pageSubtitle}>
            Powered by CipherWatch — ML anomaly detection on encrypted flow metadata
          </p>
        </div>
        <div style={styles.headerRight}>
          {lastUpdated && (
            <span style={styles.lastUpdated}>
              Updated {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          <button
            id="refresh-threats-btn"
            style={styles.refreshBtn}
            onClick={fetchThreats}
            disabled={loading}
          >
            {loading ? "⟳ Loading…" : "↻ Refresh"}
          </button>
        </div>
      </div>

      {/* ── Data source banner ────────────────────────────────────────── */}
      {dataSource === "demo" && !loading && (
        <div style={styles.demoBanner}>
          <span>📋</span>
          <span>
            Showing <strong>demo data</strong>. Run{" "}
            <code style={styles.code}>python cipherwatch/cli.py train --folder ./cipherwatch/data</code>{" "}
            then{" "}
            <code style={styles.code}>python cipherwatch/cli.py analyze</code>{" "}
            and start{" "}
            <code style={styles.code}>python cipherwatch/mock_api.py</code>{" "}
            to see real results.
          </span>
        </div>
      )}

      {/* ── Stats bar ─────────────────────────────────────────────────── */}
      {!loading && !error && (
        <div style={styles.statsRow}>
          <StatCard icon="🔍" label="Anomalies Found"  value={threats.length}    color="#f59e0b" />
          <StatCard icon="🔴" label="Critical"         value={criticalCount}     color="#ef4444" />
          <StatCard icon="🟠" label="High Severity"    value={highCount}         color="#f97316" />
          <StatCard icon="🏷" label="Attack Types"     value={attackTypes}       color="#8b5cf6" />
        </div>
      )}

      {/* ── Filter bar ───────────────────────────────────────────────── */}
      {!loading && threats.length > 0 && (
        <div style={styles.filterBar}>
          <span style={styles.filterLabel}>Filter by type:</span>
          <div style={styles.filterChips}>
            {attackLabels.map((label) => {
              const active = filterLabel === label;
              const color  = label === "all" ? "#6b7280" : attackTypeColor(label);
              return (
                <button
                  key={label}
                  id={`filter-${label.replace(/\s+/g, "-").toLowerCase()}`}
                  onClick={() => setFilterLabel(label)}
                  style={{
                    ...styles.chip,
                    background: active ? `${color}20` : "transparent",
                    borderColor: active ? color : "var(--color-border)",
                    color:       active ? color  : "var(--color-text-muted)",
                    fontWeight:  active ? 700    : 500,
                  }}
                >
                  {label === "all" ? "All" : label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Main content ──────────────────────────────────────────────── */}
      {loading && (
        <div style={styles.loadingContainer}>
          <div style={styles.spinner} />
          <p style={styles.loadingText}>Analyzing network flows…</p>
        </div>
      )}

      {error && !loading && (
        <div style={styles.errorBox}>
          <span style={styles.errorIcon}>⚠️</span>
          <p style={styles.errorText}>{error}</p>
          <button onClick={fetchThreats} style={styles.retryBtn}>
            🔄 Retry
          </button>
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div style={styles.emptyBox}>
          <p style={styles.emptyIcon}>🛡</p>
          <p style={styles.emptyTitle}>No threats detected</p>
          <p style={styles.emptyHint}>
            {filterLabel !== "all"
              ? `No anomalies found for "${filterLabel}". Try a different filter.`
              : "All network flows look normal. Great news!"}
          </p>
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div style={styles.grid}>
          {filtered.map((threat) => (
            <ThreatCard key={`${threat.label}-${threat.index}`} threat={threat} />
          ))}
        </div>
      )}

      {/* ── Footer note ────────────────────────────────────────────────── */}
      {!loading && threats.length > 0 && (
        <div style={styles.footer}>
          <span style={styles.footerDot} />
          CipherWatch · IsolationForest model · SHAP explainability · CIC-IDS2017 dataset
        </div>
      )}
    </div>
  );
}

// ─── StatCard sub-component ──────────────────────────────────────────────────

function StatCard({
  icon, label, value, color,
}: {
  icon: string; label: string; value: number; color: string;
}) {
  return (
    <div style={{ ...styles.statCard, borderLeftColor: color }}>
      <div style={styles.statHeader}>
        <span style={styles.statIcon}>{icon}</span>
        <span style={styles.statLabel}>{label}</span>
      </div>
      <div style={{ ...styles.statValue, color }}>{value}</div>
    </div>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

const styles: Record<string, React.CSSProperties> = {
  page: {
    display: "flex",
    flexDirection: "column",
    gap: "24px",
  },

  // ── Header ────────────────────────────────────────────────────────────────
  pageHeader: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: "16px",
    flexWrap: "wrap",
  },

  pageTitle: {
    fontSize: "20px",
    fontWeight: 700,
    color: "var(--color-text)",
    margin: "0 0 4px 0",
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },

  titleIcon: {
    fontSize: "22px",
  },

  pageSubtitle: {
    fontSize: "13px",
    color: "var(--color-text-muted)",
    margin: 0,
  },

  headerRight: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    flexShrink: 0,
  },

  lastUpdated: {
    fontSize: "12px",
    color: "var(--color-text-muted)",
  },

  refreshBtn: {
    padding: "8px 16px",
    background: "rgba(245, 158, 11, 0.1)",
    border: "1px solid rgba(245, 158, 11, 0.4)",
    borderRadius: "8px",
    color: "#f59e0b",
    fontSize: "13px",
    fontWeight: 600,
    cursor: "pointer",
    transition: "background 0.2s",
  },

  // ── Demo banner ───────────────────────────────────────────────────────────
  demoBanner: {
    display: "flex",
    alignItems: "flex-start",
    gap: "10px",
    padding: "12px 16px",
    background: "rgba(245, 158, 11, 0.06)",
    border: "1px solid rgba(245, 158, 11, 0.25)",
    borderRadius: "10px",
    fontSize: "13px",
    color: "#d97706",
    lineHeight: 1.6,
  },

  code: {
    fontFamily: "monospace",
    fontSize: "11px",
    background: "rgba(245, 158, 11, 0.15)",
    padding: "1px 5px",
    borderRadius: "4px",
  },

  // ── Stats bar ─────────────────────────────────────────────────────────────
  statsRow: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: "12px",
  },

  statCard: {
    padding: "16px",
    background: "var(--color-surface)",
    border: "1px solid var(--color-border)",
    borderLeft: "4px solid",
    borderRadius: "12px",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },

  statHeader: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },

  statIcon: {
    fontSize: "16px",
  },

  statLabel: {
    fontSize: "11px",
    fontWeight: 700,
    color: "var(--color-text-muted)",
    textTransform: "uppercase",
    letterSpacing: "0.4px",
  },

  statValue: {
    fontSize: "28px",
    fontWeight: 700,
    letterSpacing: "-0.5px",
  },

  // ── Filter bar ────────────────────────────────────────────────────────────
  filterBar: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    flexWrap: "wrap",
  },

  filterLabel: {
    fontSize: "12px",
    fontWeight: 600,
    color: "var(--color-text-muted)",
    textTransform: "uppercase",
    letterSpacing: "0.4px",
    whiteSpace: "nowrap",
  },

  filterChips: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap",
  },

  chip: {
    padding: "5px 12px",
    fontSize: "12px",
    border: "1px solid",
    borderRadius: "20px",
    cursor: "pointer",
    transition: "all 0.15s ease",
    background: "transparent",
  },

  // ── Loading / Error / Empty ───────────────────────────────────────────────
  loadingContainer: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "16px",
    padding: "80px 20px",
  },

  spinner: {
    width: "40px",
    height: "40px",
    border: "3px solid var(--color-border)",
    borderTop: "3px solid #f59e0b",
    borderRadius: "50%",
    animation: "spin 0.8s linear infinite",
  },

  loadingText: {
    fontSize: "14px",
    color: "var(--color-text-muted)",
    margin: 0,
  },

  errorBox: {
    padding: "40px 20px",
    background: "rgba(239, 68, 68, 0.05)",
    border: "1px solid rgba(239, 68, 68, 0.2)",
    borderRadius: "12px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "12px",
  },

  errorIcon: {
    fontSize: "32px",
  },

  errorText: {
    fontSize: "14px",
    color: "#ef4444",
    margin: 0,
  },

  retryBtn: {
    padding: "8px 16px",
    background: "#ef4444",
    border: "none",
    borderRadius: "8px",
    color: "white",
    fontSize: "14px",
    fontWeight: 600,
    cursor: "pointer",
  },

  emptyBox: {
    padding: "80px 20px",
    background: "var(--color-surface)",
    border: "1px solid var(--color-border)",
    borderRadius: "12px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "8px",
    textAlign: "center",
  },

  emptyIcon: {
    fontSize: "48px",
    margin: "0 0 8px 0",
  },

  emptyTitle: {
    fontSize: "16px",
    fontWeight: 600,
    color: "var(--color-text)",
    margin: 0,
  },

  emptyHint: {
    fontSize: "13px",
    color: "var(--color-text-muted)",
    margin: 0,
    maxWidth: "380px",
  },

  // ── Cards grid ────────────────────────────────────────────────────────────
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
    gap: "16px",
  },

  // ── Footer ────────────────────────────────────────────────────────────────
  footer: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    fontSize: "11px",
    color: "var(--color-text-muted)",
    paddingTop: "8px",
    borderTop: "1px solid var(--color-border)",
  },

  footerDot: {
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    background: "#f59e0b",
    boxShadow: "0 0 8px #f59e0b",
    flexShrink: 0,
  },
};

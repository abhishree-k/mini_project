import React from "react";

export interface TopFeature {
  name: string;
  value: number;
  shap_impact: number;
}

export interface Threat {
  index: number;
  label: string;
  anomaly_score: number;
  top_features: TopFeature[];
}

interface ThreatCardProps {
  threat: Threat;
}

/** Map attack label → color accent */
function labelColor(label: string): string {
  const l = label.toLowerCase();
  if (l.includes("dos") || l.includes("hulk") || l.includes("goldeneye") || l.includes("slowloris"))
    return "#ef4444";
  if (l.includes("ddos")) return "#f97316";
  if (l.includes("portscan") || l.includes("port scan")) return "#eab308";
  if (l.includes("bot")) return "#8b5cf6";
  if (l.includes("infiltration")) return "#06b6d4";
  if (l.includes("web attack") || l.includes("xss") || l.includes("sql")) return "#ec4899";
  return "#6b7280";
}

/** Severity based on anomaly score (more negative = worse) */
function severity(score: number): { label: string; color: string } {
  if (score < -0.05) return { label: "CRITICAL", color: "#ef4444" };
  if (score < -0.03) return { label: "HIGH",     color: "#f97316" };
  if (score < -0.01) return { label: "MEDIUM",   color: "#f59e0b" };
  return               { label: "LOW",      color: "#a3a3a3" };
}

/** Bar width mapped from anomaly score range [-0.2, 0] → [100%, 0%] */
function scoreToBarPct(score: number): number {
  const clamped = Math.max(-0.2, Math.min(0, score));
  return Math.round((Math.abs(clamped) / 0.2) * 100);
}

/** SHAP impact → bar width [0, 100%] */
function shapToBarPct(impact: number, maxImpact: number): number {
  if (maxImpact === 0) return 0;
  return Math.round((Math.abs(impact) / maxImpact) * 100);
}

export default function ThreatCard({ threat }: ThreatCardProps) {
  const accentColor = labelColor(threat.label);
  const sev = severity(threat.anomaly_score);
  const barPct = scoreToBarPct(threat.anomaly_score);
  const maxImpact = Math.max(...threat.top_features.map((f) => Math.abs(f.shap_impact)));

  return (
    <div style={{ ...styles.card, borderColor: `${accentColor}40`, boxShadow: `0 0 0 1px ${accentColor}20, var(--shadow-card)` }}>
      {/* ── Header ─────────────────────────────────────────────────── */}
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <span style={{ ...styles.labelBadge, background: `${accentColor}20`, color: accentColor, borderColor: `${accentColor}50` }}>
            {threat.label}
          </span>
          <span style={{ ...styles.sevBadge, background: `${sev.color}15`, color: sev.color, borderColor: `${sev.color}40` }}>
            {sev.label}
          </span>
        </div>
        <span style={styles.flowId}>Flow #{threat.index}</span>
      </div>

      {/* ── Anomaly score bar ───────────────────────────────────────── */}
      <div style={styles.scoreSection}>
        <div style={styles.scoreRow}>
          <span style={styles.scoreLabel}>Anomaly Score</span>
          <span style={{ ...styles.scoreValue, color: sev.color }}>
            {threat.anomaly_score.toFixed(4)}
          </span>
        </div>
        <div style={styles.barTrack}>
          <div
            style={{
              ...styles.barFill,
              width: `${barPct}%`,
              background: `linear-gradient(90deg, ${sev.color}cc, ${sev.color})`,
              boxShadow: `0 0 8px ${sev.color}60`,
            }}
          />
        </div>
      </div>

      {/* ── SHAP features ──────────────────────────────────────────── */}
      <div style={styles.featuresSection}>
        <p style={styles.featuresTitle}>Why flagged</p>
        <div style={styles.featuresList}>
          {threat.top_features.map((f, i) => {
            const pct = shapToBarPct(f.shap_impact, maxImpact);
            const featureColor = i === 0 ? accentColor : i === 1 ? "#8b90b3" : "#5a5f80";
            return (
              <div key={f.name} style={styles.featureRow}>
                <div style={styles.featureMeta}>
                  <span style={styles.featureArrow}>→</span>
                  <span style={styles.featureName}>{f.name}</span>
                  <span style={styles.featureValue}>{formatValue(f.value)}</span>
                </div>
                <div style={styles.featureBarTrack}>
                  <div
                    style={{
                      ...styles.featureBarFill,
                      width: `${pct}%`,
                      background: featureColor,
                      opacity: 0.7 - i * 0.15,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function formatValue(v: number): string {
  if (Math.abs(v) >= 1_000_000) return (v / 1_000_000).toFixed(1) + "M";
  if (Math.abs(v) >= 1_000) return (v / 1_000).toFixed(1) + "K";
  return v.toFixed(1);
}

const styles: Record<string, React.CSSProperties> = {
  card: {
    background: "var(--color-surface)",
    border: "1px solid",
    borderRadius: "16px",
    padding: "20px",
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    animation: "slide-up 0.25s ease-out",
    transition: "transform 0.15s ease, box-shadow 0.15s ease",
  },

  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "8px",
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    flexWrap: "wrap",
  },

  labelBadge: {
    fontSize: "12px",
    fontWeight: 700,
    padding: "4px 10px",
    borderRadius: "6px",
    border: "1px solid",
    letterSpacing: "0.3px",
  },

  sevBadge: {
    fontSize: "10px",
    fontWeight: 700,
    padding: "3px 8px",
    borderRadius: "4px",
    border: "1px solid",
    letterSpacing: "0.5px",
  },

  flowId: {
    fontSize: "12px",
    color: "var(--color-text-muted)",
    fontFamily: "monospace",
  },

  scoreSection: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  },

  scoreRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },

  scoreLabel: {
    fontSize: "12px",
    fontWeight: 600,
    color: "var(--color-text-muted)",
    textTransform: "uppercase",
    letterSpacing: "0.4px",
  },

  scoreValue: {
    fontSize: "14px",
    fontWeight: 700,
    fontFamily: "monospace",
  },

  barTrack: {
    height: "6px",
    background: "var(--color-surface-2)",
    borderRadius: "4px",
    overflow: "hidden",
  },

  barFill: {
    height: "100%",
    borderRadius: "4px",
    transition: "width 0.6s ease",
  },

  featuresSection: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },

  featuresTitle: {
    fontSize: "11px",
    fontWeight: 700,
    color: "var(--color-text-muted)",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
    margin: 0,
  },

  featuresList: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },

  featureRow: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },

  featureMeta: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },

  featureArrow: {
    fontSize: "10px",
    color: "var(--color-text-muted)",
    flexShrink: 0,
  },

  featureName: {
    fontSize: "12px",
    fontWeight: 500,
    color: "var(--color-text)",
    flex: 1,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },

  featureValue: {
    fontSize: "11px",
    fontFamily: "monospace",
    color: "var(--color-text-muted)",
    flexShrink: 0,
  },

  featureBarTrack: {
    height: "3px",
    background: "var(--color-surface-2)",
    borderRadius: "2px",
    overflow: "hidden",
  },

  featureBarFill: {
    height: "100%",
    borderRadius: "2px",
    transition: "width 0.5s ease",
  },
};

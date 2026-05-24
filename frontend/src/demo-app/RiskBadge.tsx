import React from "react";

interface RiskBadgeProps {
  riskScore: number;
  flags: string[];
}

/**
 * Risk status badge with colored dot and flag tags
 * Green (< 0.3), Amber (0.3–0.6), Red (> 0.6)
 */
export default function RiskBadge({ riskScore, flags }: RiskBadgeProps) {
  // Determine color and label based on risk thresholds
  let color: string;
  let label: string;

  if (riskScore < 0.3) {
    color = "#10b981"; // green
    label = "Low risk";
  } else if (riskScore < 0.6) {
    color = "#f59e0b"; // amber
    label = "Medium risk";
  } else {
    color = "#ef4444"; // red
    label = "High risk";
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div style={{ ...styles.dot, backgroundColor: color }} />
        <div style={styles.labelAndScore}>
          <span style={styles.label}>{label}</span>
          <span style={styles.score}>{(riskScore * 100).toFixed(0)}%</span>
        </div>
      </div>

      {/* Flags as tags */}
      {flags.length > 0 && (
        <div style={styles.flagsContainer}>
          {flags.map((flag) => (
            <span key={flag} style={styles.flagTag}>
              {flag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    padding: "16px",
    background: "rgba(0, 0, 0, 0.15)",
    border: "1px solid rgba(255, 255, 255, 0.1)",
    borderRadius: "12px",
  },
  header: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },
  dot: {
    width: "16px",
    height: "16px",
    borderRadius: "50%",
    flexShrink: 0,
  },
  labelAndScore: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  label: {
    fontSize: "14px",
    fontWeight: "500",
    color: "var(--color-text-primary, #fff)",
  },
  score: {
    fontSize: "13px",
    color: "var(--color-text-secondary, #aaa)",
    fontWeight: "600",
  },
  flagsContainer: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
  },
  flagTag: {
    display: "inline-block",
    padding: "4px 10px",
    fontSize: "12px",
    fontWeight: "500",
    color: "var(--color-text-secondary, #aaa)",
    background: "rgba(255, 255, 255, 0.08)",
    border: "1px solid rgba(255, 255, 255, 0.15)",
    borderRadius: "6px",
    whiteSpace: "nowrap",
  },
};

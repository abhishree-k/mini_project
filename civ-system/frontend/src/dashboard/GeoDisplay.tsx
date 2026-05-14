import React from "react";

interface GeoDisplayProps {
  ip: string;
}

// Simple demo IP → geo lookup table
const IP_GEO_MAP: Record<string, { city: string; country: string; flag: string }> = {
  "192.168.1.1": { city: "Local", country: "Network", flag: "🏠" },
  "203.0.113.5": { city: "Bangalore", country: "India", flag: "🇮🇳" },
  "198.51.100.42": { city: "San Francisco", country: "USA", flag: "🇺🇸" },
  "198.51.100.123": { city: "New York", country: "USA", flag: "🇺🇸" },
  "203.0.113.99": { city: "Tokyo", country: "Japan", flag: "🇯🇵" },
  "198.19.249.1": { city: "London", country: "UK", flag: "🇬🇧" },
  "198.19.249.50": { city: "Sydney", country: "Australia", flag: "🇦🇺" },
  "192.0.2.1": { city: "Paris", country: "France", flag: "🇫🇷" },
};

/**
 * Display IP address with geographic information
 */
export default function GeoDisplay({ ip }: GeoDisplayProps) {
  const geo = IP_GEO_MAP[ip] || {
    city: "Unknown",
    country: "Unknown",
    flag: "🌍",
  };

  return (
    <div style={styles.container}>
      <div style={styles.ipAddress}>{ip}</div>
      <div style={styles.geo}>
        <span>{geo.flag}</span>
        <span>
          {geo.city}, {geo.country}
        </span>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },

  ipAddress: {
    fontSize: "13px",
    fontFamily: "monospace",
    color: "var(--color-text)",
    fontWeight: 600,
  },

  geo: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    fontSize: "13px",
    color: "var(--color-text-muted)",
  },
};

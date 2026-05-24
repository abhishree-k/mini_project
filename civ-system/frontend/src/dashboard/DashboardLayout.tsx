import React from "react";
import { Outlet, useLocation, Link } from "react-router-dom";
import { useAuth } from "../demo-app/AuthContext";

/**
 * Main dashboard layout with sidebar navigation and header
 */
export default function DashboardLayout() {
  const { logout } = useAuth();
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path;

  return (
    <div style={styles.container}>
      {/* Sidebar */}
      <aside style={styles.sidebar}>
        <div style={styles.sidebarHeader}>
          <div style={styles.logoMark}>🛡</div>
          <div>
            <h2 style={styles.sidebarTitle}>ThreatWatch</h2>
            <p style={styles.sidebarSubtitle}>Security Platform</p>
          </div>
        </div>

        <nav style={styles.nav}>
          <Link
            to="/dashboard/sessions"
            style={{
              ...styles.navLink,
              ...(isActive("/dashboard/sessions") ? styles.navLinkActive : {}),
            }}
          >
            <span style={styles.navIcon}>📋</span>
            Sessions
          </Link>
          <Link
            to="/dashboard/alerts"
            style={{
              ...styles.navLink,
              ...(isActive("/dashboard/alerts") ? styles.navLinkActive : {}),
            }}
          >
            <span style={styles.navIcon}>🔔</span>
            Alerts
          </Link>
          <Link
            to="/dashboard/threats"
            style={{
              ...styles.navLink,
              ...(isActive("/dashboard/threats") ? styles.navLinkActiveThreat : {}),
            }}
          >
            <span style={styles.navIcon}>🌐</span>
            Network Threats
          </Link>
        </nav>

        {/* Sidebar footer with logout */}
        <div style={styles.sidebarFooter}>
          <button
            onClick={logout}
            style={styles.logoutBtn}
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main style={styles.main}>
        {/* Top header */}
        <header style={styles.topHeader}>
          <h1 style={styles.pageTitle}>CIV Dashboard</h1>
          <div style={styles.headerRight}>
            <div style={styles.statusBadge}>
              <span style={styles.statusDot} />
              Live monitoring
            </div>
          </div>
        </header>

        {/* Page content */}
        <div style={styles.content}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: "flex",
    height: "100vh",
    background: "var(--color-bg)",
  },

  // ── Sidebar ────────────────────────────────────────────────────────────
  sidebar: {
    width: "260px",
    background: "var(--color-surface)",
    borderRight: "1px solid var(--color-border)",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },

  sidebarHeader: {
    padding: "20px",
    borderBottom: "1px solid var(--color-border)",
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },

  sidebarTitle: {
    fontSize: "20px",
    fontWeight: 700,
    color: "var(--color-text)",
    margin: 0,
    marginBottom: "4px",
    letterSpacing: "0.5px",
  },

  sidebarSubtitle: {
    fontSize: "12px",
    fontWeight: 500,
    color: "var(--color-text-muted)",
    margin: 0,
    textTransform: "uppercase",
    letterSpacing: "0.3px",
  },

  nav: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    padding: "16px 12px",
    overflow: "auto",
  },

  navLink: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "10px 16px",
    fontSize: "14px",
    fontWeight: 500,
    color: "var(--color-text-muted)",
    backgroundColor: "transparent",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
    textDecoration: "none",
    transition: "background-color 0.2s, color 0.2s",
  },

  navLinkActive: {
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    color: "#10b981",
    fontWeight: 600,
  },

  navLinkActiveThreat: {
    backgroundColor: "rgba(245, 158, 11, 0.1)",
    color: "#f59e0b",
    fontWeight: 600,
  },

  navIcon: {
    fontSize: "16px",
  },

  sidebarFooter: {
    padding: "16px 12px",
    borderTop: "1px solid var(--color-border)",
  },

  logoutBtn: {
    width: "100%",
    padding: "10px 16px",
    background: "transparent",
    border: "1px solid var(--color-border)",
    borderRadius: "8px",
    color: "var(--color-text-muted)",
    fontSize: "13px",
    fontWeight: 500,
    cursor: "pointer",
    transition: "border-color 0.2s, color 0.2s",
  },

  // ── Main ───────────────────────────────────────────────────────────────
  main: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },

  topHeader: {
    padding: "20px 28px",
    borderBottom: "1px solid var(--color-border)",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    background: "var(--color-surface)",
  },

  logoMark: {
    fontSize: "26px",
    lineHeight: 1,
    flexShrink: 0,
  },

  pageTitle: {
    fontSize: "24px",
    fontWeight: 700,
    color: "var(--color-text)",
    margin: 0,
    letterSpacing: "-0.4px",
  },

  headerRight: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
  },

  statusBadge: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "6px 14px",
    background: "rgba(16, 185, 129, 0.1)",
    border: "1px solid rgba(16, 185, 129, 0.3)",
    borderRadius: "20px",
    fontSize: "12px",
    fontWeight: 600,
    color: "#10b981",
  },

  statusDot: {
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    background: "#10b981",
    boxShadow: "0 0 8px #10b981",
    display: "inline-block",
  },

  content: {
    flex: 1,
    overflow: "auto",
    padding: "24px 28px",
  },
};

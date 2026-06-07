import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { startSignalCollection } from "../sdk/signals";
import RiskBadge from "./RiskBadge";
import { getWsStore, WsMessage } from "../ws/client";
import MfaModal from "./MfaModal";
import TerminatedScreen from "./TerminatedScreen";
import Toast from "./Toast";

/** Derive a stable session ID from the JWT sub claim, or fall back to a UUID. */
function deriveSessionId(token: string): string {
  try {
    const payload = token.split(".")[1];
    const decoded = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    if (decoded.sub) return String(decoded.sub);
  } catch {
    // Not a valid JWT or sub missing — fall through
  }
  // RFC-4122 v4 UUID fallback (crypto.randomUUID if available, else manual)
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export default function Home() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const stopRef = useRef<(() => void) | null>(null);

  // ── Session data for risk badge ────────────────────────────────────────
  const [sessionData, setSessionData] = useState<{
    riskScore: number;
    flags: string[];
    guessedAttack?: string;
  } | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);

  // ── Modal/Screen/Toast state ────────────────────────────────────────────
  const [showMfaModal, setShowMfaModal] = useState(false);
  const [isSessionTerminated, setIsSessionTerminated] = useState(false);
  const [guessedAttack, setGuessedAttack] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    severity: "info" | "warn" | "error";
  } | null>(null);
  // Debug: last WS message received (JSON)
  const [lastWsMsg, setLastWsMsg] = useState<any>(null);

  // ── Start signal collection once we have a token ──────────────────────
  useEffect(() => {
    if (!token) return;

    const derivedSessionId = deriveSessionId(token);
    setSessionId(derivedSessionId);

    const stop = startSignalCollection(derivedSessionId, token);
    stopRef.current = stop;

    return () => {
      stop();
      stopRef.current = null;
    };
  }, [token]);

  // ── WebSocket connection for real-time session events ──────────────────
  useEffect(() => {
    if (!token) return;

    // Connect to shared WsStore (singleton)
    const wsStore = getWsStore();
    wsStore.connect(token);

    // Subscribe to messages for this session
    const unsubscribe = wsStore.subscribe((msg: WsMessage) => {
      // Only process messages for the current session
      if (msg.session_id !== sessionId) return;

      switch (msg.type) {
        case "risk_update":
          // Update risk badge with live score (don't need polling update)
          if (msg.risk_score !== undefined) {
            setSessionData((prev) => ({
              riskScore: msg.risk_score || 0,
              flags: prev?.flags || [],
              guessedAttack: prev?.guessedAttack,
            }));
          }
          break;

        case "attack_guess":
          if (msg.guessed_attack) {
            setGuessedAttack(msg.guessed_attack);
            setSessionData((prev) => ({
              riskScore: prev?.riskScore ?? msg.risk_score ?? 0,
              flags: prev?.flags || [],
              guessedAttack: msg.guessed_attack,
            }));
            setToast({
              message: `Likely attack type: ${msg.guessed_attack}`,
              severity: "warn",
            });
          }
          break;

        case "mfa_challenge":
          setShowMfaModal(true);
          setToast({
            message: "MFA required: Verify your identity",
            severity: "warn",
          });
          break;

        case "session_terminated":
          setIsSessionTerminated(true);
          break;

        case "alert":
          // Generic alert (e.g., risk escalation)
          if (msg.action) {
            setToast({
              message: `Security alert: ${msg.action}`,
              severity: "error",
            });
          }
          break;
      }
      // store last msg for debug panel
      setLastWsMsg(msg);
    });

    return () => unsubscribe();
  }, [token, sessionId]);

  // ── Poll session data every 10 seconds ─────────────────────────────────
  useEffect(() => {
    if (!token || !sessionId) return;

    const pollSession = async () => {
      try {
        const response = await fetch(`/api/session/${sessionId}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (response.ok) {
          const data = await response.json();
          setSessionData({
            riskScore: data.risk_score || 0,
            flags: data.flags || [],
            guessedAttack: data.guessed_attack || guessedAttack || undefined,
          });
          if (data.guessed_attack) {
            setGuessedAttack(data.guessed_attack);
          }
        }
      } catch (err) {
        // Silently fail on network errors
        console.error("Failed to poll session:", err);
      }
    };

    // Poll immediately and then every 10 seconds
    pollSession();
    const interval = setInterval(pollSession, 10000);

    return () => clearInterval(interval);
  }, [token, sessionId]);

  function handleMfaSuccess() {
    setShowMfaModal(false);
    setToast({
      message: "Identity verified successfully",
      severity: "info",
    });
  }

  function handleTerminatedReturnToLogin() {
    // Stop collection
    stopRef.current?.();
    // Clear session and redirect
    logout();
    navigate("/", { replace: true });
  }

  function handleLogout() {
    // Stop collection before clearing the token
    stopRef.current?.();
    stopRef.current = null;
    logout();
    navigate("/", { replace: true });
  }

  return (
    <>
      {/* Dev debug panel: shows session and last WS message */}
      <div style={{ position: "fixed", top: 12, right: 12, zIndex: 1200 }}>
        <div style={{ background: "rgba(0,0,0,0.6)", color: "#fff", padding: 8, borderRadius: 8, fontSize: 12, maxWidth: 360 }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>DEV DEBUG</div>
          <div>sessionId: {sessionId ?? "(none)"}</div>
          <div>token: {token ? `${token.slice(0,8)}...` : "(none)"}</div>
          <div style={{ marginTop: 6, maxHeight: 120, overflow: "auto", fontSize: 11 }}>
            <div style={{ fontWeight: 600 }}>last WS msg:</div>
            <pre style={{ whiteSpace: "pre-wrap", margin: 0 }}>{lastWsMsg ? JSON.stringify(lastWsMsg, null, 2) : "(none)"}</pre>
          </div>
        </div>
      </div>
      {/* Terminated screen overlay */}
      {isSessionTerminated && (
        <TerminatedScreen
          guessedAttack={guessedAttack ?? sessionData?.guessedAttack ?? null}
          onReturnToLogin={handleTerminatedReturnToLogin}
        />
      )}

      {/* MFA modal */}
      {showMfaModal && (
        <MfaModal
          onSuccess={handleMfaSuccess}
          onCancel={() => setShowMfaModal(false)}
        />
      )}

      {/* Toast notification */}
      {toast && (
        <div
          style={{
            position: "fixed",
            bottom: "24px",
            left: "24px",
            zIndex: 999,
          }}
        >
          <Toast
            message={toast.message}
            severity={toast.severity}
            onDismiss={() => setToast(null)}
          />
        </div>
      )}

      <div style={styles.layout}>
        {/* Sidebar */}
        <aside style={styles.sidebar}>
          <div style={styles.sidebarHeader}>
            <div style={styles.logo}>🔐</div>
            <h1 style={styles.appName}>DataVault</h1>
          </div>

          <nav style={styles.sidebarNav}>
            <div style={styles.navSection}>
              <p style={styles.navLabel}>NAVIGATION</p>
              <div style={styles.navItem}>
                <span style={styles.navIcon}>📊</span>
                <span>Dashboard</span>
              </div>
              <div style={styles.navItem}>
                <span style={styles.navIcon}>📁</span>
                <span>Files</span>
              </div>
              <div style={styles.navItem}>
                <span style={styles.navIcon}>👥</span>
                <span>Sharing</span>
              </div>
              <div style={styles.navItem}>
                <span style={styles.navIcon}>⚙️</span>
                <span>Settings</span>
              </div>
            </div>
          </nav>

          <div style={styles.sidebarFooter}>
            <button onClick={handleLogout} style={styles.sidebarLogoutBtn}>
              Sign out
            </button>
          </div>
        </aside>

        {/* Main content */}
        <main style={styles.main}>
          {/* Top bar */}
          <div style={styles.topBar}>
            <div style={styles.topLeft}>
              <h1 style={styles.pageTitle}>Welcome back</h1>
              <p style={styles.pageSubtitle}>
                Your files are secure and monitored
              </p>
            </div>
            <div style={styles.topRight}>
              <div
                style={styles.signalsBadge}
                title="Continuous identity verification active"
              >
                <span style={styles.signalsDot} />
                Identity verified
              </div>
            </div>
          </div>

          {/* Content area */}
          <div style={styles.content}>
            {/* Risk badge */}
            {sessionData && (
              <div style={styles.riskSection}>
                <h2 style={styles.sectionTitle}>Session Security</h2>
                <RiskBadge
                  riskScore={sessionData.riskScore}
                  flags={sessionData.flags}
                />
                {sessionData.guessedAttack && (
                  <div style={styles.attackGuessCard}>
                    <div style={styles.attackGuessLabel}>Likely attack</div>
                    <div style={styles.attackGuessValue}>{sessionData.guessedAttack}</div>
                  </div>
                )}
              </div>
            )}

            {/* Demo data table */}
            <div style={styles.demoSection}>
              <h2 style={styles.sectionTitle}>Recent Files</h2>
              <div style={styles.table}>
                <div style={styles.tableHeader}>
                  <div style={styles.tableCell}>File Name</div>
                  <div style={styles.tableCell}>Modified</div>
                  <div style={styles.tableCell}>Size</div>
                  <div style={styles.tableCell}>Status</div>
                </div>
                {[
                  { name: "Q4_Financial_Report.pdf", modified: "2 hours ago", size: "2.4 MB", status: "✅" },
                  { name: "Q4_Financial_Report.pdf", modified: "2 hours ago", size: "2.4 MB", status: "✅" },
                  { name: "Quarterly_Roadmap.docx", modified: "5 hours ago", size: "1.8 MB", status: "✅" },
                  { name: "Team_Photos_Retreat.zip", modified: "1 day ago", size: "145 MB", status: "🔒" },
                ].map((file, idx) => (
                  <div key={idx} style={styles.tableRow}>
                    <div style={styles.tableCell}>
                      <span style={styles.fileName}>📄 {file.name}</span>
                    </div>
                    <div style={styles.tableCell}>{file.modified}</div>
                    <div style={styles.tableCell}>{file.size}</div>
                    <div style={styles.tableCell}>{file.status}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Signal indicators */}
            <div style={styles.signalsSection}>
              <h2 style={styles.sectionTitle}>Active Monitoring</h2>
              <div style={styles.signalsGrid}>
                <SignalIndicator icon="🖱" label="Mouse pattern" value="Normal" />
                <SignalIndicator icon="⌨" label="Keystroke timing" value="Consistent" />
                <SignalIndicator icon="📜" label="Scroll behavior" value="Expected" />
                <SignalIndicator icon="👁" label="Focus detection" value="Active" />
              </div>
            </div>

            {/* Quick actions */}
            <div style={styles.actionsSection}>
              <h2 style={styles.sectionTitle}>Quick Actions</h2>
              <div style={styles.actions}>
                <button style={styles.actionBtn}>
                  <span>📤</span> Upload File
                </button>
                <button style={styles.actionBtn}>
                  <span>🔗</span> Share Link
                </button>
                <button style={styles.actionBtn}>
                  <span>🔐</span> Security Check
                </button>
                <button onClick={handleLogout} style={styles.actionBtnDanger}>
                  <span>🚪</span> Sign out
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>

      <style>{`
        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </>
  );
}

function SignalIndicator({ 
  icon, 
  label, 
  value 
}: { 
  icon: string; 
  label: string;
  value?: string;
}) {
  return (
    <div style={styles.signalCard}>
      <span style={styles.signalCardIcon}>{icon}</span>
      <div style={styles.signalCardContent}>
        <div style={styles.signalCardLabel}>{label}</div>
        {value && <div style={styles.signalCardValue}>{value}</div>}
      </div>
    </div>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────
const styles: Record<string, React.CSSProperties> = {
  layout: {
    display: "flex",
    minHeight: "100vh",
    background: "var(--color-bg)",
  },

  // ── Sidebar ────────────────────────────────────────────────────────────
  sidebar: {
    width: "240px",
    background: "var(--color-surface)",
    borderRight: "1px solid var(--color-border)",
    display: "flex",
    flexDirection: "column",
    padding: "20px",
    gap: "24px",
  },

  sidebarHeader: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    marginBottom: "8px",
  },

  logo: {
    fontSize: "28px",
  },

  appName: {
    fontSize: "18px",
    fontWeight: 700,
    color: "var(--color-text)",
    margin: 0,
    letterSpacing: "-0.3px",
  },

  sidebarNav: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },

  navSection: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },

  navLabel: {
    fontSize: "11px",
    fontWeight: 700,
    color: "var(--color-text-muted)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.5px",
    margin: "0 0 8px 0",
  },

  navItem: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "10px 12px",
    fontSize: "14px",
    color: "var(--color-text-muted)",
    cursor: "pointer",
    borderRadius: "8px",
    transition: "background-color 0.2s, color 0.2s",
  },

  sidebarFooter: {
    paddingTop: "16px",
    borderTop: "1px solid var(--color-border)",
  },

  sidebarLogoutBtn: {
    width: "100%",
    padding: "10px",
    background: "transparent",
    border: "1px solid var(--color-border)",
    borderRadius: "8px",
    color: "var(--color-text-muted)",
    fontSize: "13px",
    fontWeight: 600,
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

  topBar: {
    padding: "24px 28px",
    borderBottom: "1px solid var(--color-border)",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    background: "var(--color-surface)",
  },

  topLeft: {
    flex: 1,
  },

  pageTitle: {
    fontSize: "28px",
    fontWeight: 700,
    color: "var(--color-text)",
    margin: "0 0 4px 0",
    letterSpacing: "-0.5px",
  },

  pageSubtitle: {
    fontSize: "14px",
    color: "var(--color-text-muted)",
    margin: 0,
  },

  topRight: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },

  signalsBadge: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "8px 14px",
    background: "rgba(16, 185, 129, 0.1)",
    border: "1px solid rgba(16, 185, 129, 0.3)",
    borderRadius: "20px",
    fontSize: "12px",
    fontWeight: 600,
    color: "#10b981",
  },

  signalsDot: {
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    background: "#10b981",
    boxShadow: "0 0 8px #10b981",
  },

  content: {
    flex: 1,
    overflow: "auto",
    padding: "28px",
    display: "flex",
    flexDirection: "column",
    gap: "28px",
  },

  riskSection: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },

  demoSection: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },

  sectionTitle: {
    fontSize: "16px",
    fontWeight: 700,
    color: "var(--color-text)",
    margin: 0,
  },

  table: {
    background: "var(--color-surface)",
    border: "1px solid var(--color-border)",
    borderRadius: "12px",
    overflow: "hidden",
  },

  tableHeader: {
    display: "grid",
    gridTemplateColumns: "2fr 1fr 1fr 100px",
    background: "var(--color-surface-2)",
    borderBottom: "1px solid var(--color-border)",
    padding: "12px 16px",
    fontSize: "12px",
    fontWeight: 700,
    color: "var(--color-text-muted)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.5px",
    gap: "12px",
  },

  tableRow: {
    display: "grid",
    gridTemplateColumns: "2fr 1fr 1fr 100px",
    padding: "14px 16px",
    borderBottom: "1px solid var(--color-border)",
    fontSize: "13px",
    color: "var(--color-text)",
    gap: "12px",
    transition: "background-color 0.2s",
  },

  tableCell: {
    display: "flex",
    alignItems: "center",
  },

  fileName: {
    fontWeight: 500,
  },

  signalsSection: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },

  signalsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "12px",
  },

  signalCard: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    padding: "14px",
    background: "var(--color-surface)",
    border: "1px solid var(--color-border)",
    borderRadius: "10px",
  },

  signalCardIcon: {
    fontSize: "20px",
    flexShrink: 0,
  },

  signalCardContent: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },

  signalCardLabel: {
    fontSize: "12px",
    fontWeight: 600,
    color: "var(--color-text-muted)",
  },

  signalCardValue: {
    fontSize: "13px",
    fontWeight: 600,
    color: "var(--color-text)",
  },

  actionsSection: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },

  actions: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
    gap: "12px",
  },

  actionBtn: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    padding: "12px 16px",
    background: "var(--color-surface)",
    border: "1px solid var(--color-border)",
    borderRadius: "10px",
    fontSize: "13px",
    fontWeight: 600,
    color: "var(--color-text)",
    cursor: "pointer",
    transition: "background-color 0.2s, border-color 0.2s",
  },

  actionBtnDanger: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    padding: "12px 16px",
    background: "rgba(239, 68, 68, 0.1)",
    border: "1px solid rgba(239, 68, 68, 0.3)",
    borderRadius: "10px",
    fontSize: "13px",
    fontWeight: 600,
    color: "#ef4444",
    cursor: "pointer",
    transition: "background-color 0.2s, border-color 0.2s",
  },

  signalIndicator: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    background: "var(--color-surface-2)",
    border: "1px solid var(--color-border)",
    borderRadius: "8px",
    padding: "10px 12px",
  },
  signalIcon: { fontSize: "16px", lineHeight: 1 },
  signalLabel: { fontSize: "12px", color: "var(--color-text-muted)", fontWeight: 500 },
};

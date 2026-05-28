import React from "react";

interface TerminatedScreenProps {
  onReturnToLogin: () => void;
  guessedAttack: string | null;
}

/**
 * Full-screen overlay shown when session is terminated
 * Blocks all interaction until user returns to login
 */
export default function TerminatedScreen({
  onReturnToLogin,
  guessedAttack,
}: TerminatedScreenProps) {
  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "var(--color-bg)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 2000,
        padding: "24px",
      }}
    >
      <div
        style={{
          textAlign: "center",
          maxWidth: "500px",
        }}
      >
        {/* Icon */}
        <div
          style={{
            fontSize: "80px",
            marginBottom: "24px",
            animation: "pulse 2s infinite",
          }}
        >
          🛑
        </div>

        {/* Heading */}
        <h1
          style={{
            fontSize: "32px",
            fontWeight: 700,
            color: "var(--color-text)",
            margin: "0 0 12px 0",
            letterSpacing: "-0.5px",
          }}
        >
          Session Terminated
        </h1>

        {/* Message */}
        <p
          style={{
            fontSize: "16px",
            color: "var(--color-text-muted)",
            lineHeight: 1.6,
            margin: "0 0 32px 0",
          }}
        >
          Your session has been terminated due to suspicious activity. For your
          security, please log in again.
        </p>

        {/* Details */}
        <div
          style={{
            background: "rgba(239, 68, 68, 0.08)",
            border: "1px solid rgba(239, 68, 68, 0.2)",
            borderRadius: "12px",
            padding: "16px",
            marginBottom: "32px",
            fontSize: "13px",
            color: "var(--color-text-muted)",
          }}
        >
          This action was taken automatically to protect your account. If you
          believe this is an error, please contact support.
        </div>

        {guessedAttack && (
          <div
            style={{
              background: "rgba(245, 158, 11, 0.1)",
              border: "1px solid rgba(245, 158, 11, 0.25)",
              borderRadius: "12px",
              padding: "16px",
              marginBottom: "32px",
              fontSize: "14px",
              color: "var(--color-text)",
            }}
          >
            <div style={{ fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.5px", color: "var(--color-text-muted)", marginBottom: "6px" }}>
              Likely attack type
            </div>
            <div style={{ fontSize: "18px", fontWeight: 700 }}>{guessedAttack}</div>
            <div style={{ fontSize: "13px", marginTop: "6px", color: "var(--color-text-muted)" }}>
              The demo model inferred this from the current session signals.
            </div>
          </div>
        )}

        {/* Button */}
        <button
          onClick={onReturnToLogin}
          style={{
            padding: "12px 32px",
            background: "#ef4444",
            border: "none",
            borderRadius: "10px",
            color: "#fff",
            fontSize: "16px",
            fontWeight: 600,
            cursor: "pointer",
            transition: "background 0.2s",
            boxShadow: "0 4px 12px rgba(239, 68, 68, 0.3)",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "#dc2626";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "#ef4444";
          }}
        >
          Return to login
        </button>
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.7; transform: scale(1.05); }
        }
      `}</style>
    </div>
  );
}

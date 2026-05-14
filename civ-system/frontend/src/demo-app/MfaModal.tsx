import React, { useState, useRef, useEffect } from "react";

interface MfaModalProps {
  onSuccess: () => void;
  onCancel: () => void;
}

const VALID_CODE = "123456";

/**
 * MFA challenge modal with 6-digit OTP input
 * Valid code: 123456 (hardcoded for demo)
 * Blocks all interaction behind backdrop while open
 */
export default function MfaModal({ onSuccess, onCancel }: MfaModalProps) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleInputChange = (value: string) => {
    // Only allow digits, max 6
    const digits = value.replace(/\D/g, "").slice(0, 6);
    setCode(digits);
    setError("");
  };

  const handleSubmit = async () => {
    if (code.length !== 6) {
      setError("Please enter a 6-digit code");
      return;
    }

    setLoading(true);
    // Simulate API call (1 second delay)
    setTimeout(() => {
      if (code === VALID_CODE) {
        setLoading(false);
        onSuccess();
      } else {
        setError("Invalid code");
        setCode("");
        setLoading(false);
        inputRef.current?.focus();
      }
    }, 1000);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSubmit();
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onCancel}
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "rgba(0, 0, 0, 0.6)",
          backdropFilter: "blur(4px)",
          zIndex: 1000,
        }}
      />

      {/* Modal */}
      <div
        style={{
          position: "fixed",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          zIndex: 1001,
          width: "100%",
          maxWidth: "400px",
          padding: "24px",
        }}
      >
        <div
          style={{
            background: "var(--color-surface)",
            border: "1px solid var(--color-border)",
            borderRadius: "16px",
            padding: "32px",
            boxShadow: "0 20px 60px rgba(0, 0, 0, 0.5)",
            textAlign: "center",
          }}
        >
          {/* Header */}
          <div
            style={{
              marginBottom: "24px",
            }}
          >
            <div style={{ fontSize: "32px", marginBottom: "12px" }}>🔐</div>
            <h2
              style={{
                fontSize: "20px",
                fontWeight: 700,
                color: "var(--color-text)",
                margin: 0,
              }}
            >
              Verify your identity
            </h2>
            <p
              style={{
                fontSize: "14px",
                color: "var(--color-text-muted)",
                margin: "8px 0 0 0",
              }}
            >
              Enter the 6-digit code sent to your device
            </p>
          </div>

          {/* Code input */}
          <div style={{ marginBottom: "20px" }}>
            <input
              ref={inputRef}
              type="text"
              inputMode="numeric"
              value={code}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading}
              placeholder="000000"
              style={{
                width: "100%",
                fontSize: "24px",
                fontWeight: 600,
                letterSpacing: "8px",
                textAlign: "center",
                padding: "12px",
                border: error
                  ? "2px solid #ef4444"
                  : "1px solid var(--color-border)",
                borderRadius: "8px",
                background: "var(--color-surface-2)",
                color: "var(--color-text)",
                fontFamily: "monospace",
                transition: "border-color 0.2s",
              }}
            />
          </div>

          {/* Error message */}
          {error && (
            <div
              style={{
                fontSize: "13px",
                color: "#ef4444",
                fontWeight: 500,
                marginBottom: "16px",
              }}
            >
              {error}
            </div>
          )}

          {/* Buttons */}
          <div
            style={{
              display: "flex",
              gap: "12px",
            }}
          >
            <button
              onClick={onCancel}
              disabled={loading}
              style={{
                flex: 1,
                padding: "10px 16px",
                background: "transparent",
                border: "1px solid var(--color-border)",
                borderRadius: "8px",
                color: "var(--color-text-muted)",
                fontSize: "14px",
                fontWeight: 500,
                cursor: loading ? "not-allowed" : "pointer",
                opacity: loading ? 0.6 : 1,
              }}
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={loading || code.length !== 6}
              style={{
                flex: 1,
                padding: "10px 16px",
                background:
                  code.length === 6 && !loading
                    ? "#10b981"
                    : "rgba(16, 185, 129, 0.5)",
                border: "none",
                borderRadius: "8px",
                color: "#fff",
                fontSize: "14px",
                fontWeight: 600,
                cursor: code.length === 6 && !loading ? "pointer" : "not-allowed",
              }}
            >
              {loading ? "Verifying…" : "Verify"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

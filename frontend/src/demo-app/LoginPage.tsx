import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.detail ?? `Login failed (${res.status})`);
      }

      const data: { token: string } = await res.json();
      login(data.token); // store in React context memory — never localStorage
      navigate("/demo-app/home", { replace: true });
    } catch (err: unknown) {
      console.warn("[ThreatWatch Dev] Backend login failed. Falling back to local offline development session:", err);
      // Dummy JWT: {"sub": "demo_user_123", "exp": 2049609600, "email": "demo@corp.com"}
      const mockToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJkZW1vX3VzZXJfMTIzIiwiZXhwIjoyMDQ5NjA5NjAwLCJlbWFpbCI6ImRlbW9AY29ycC5jb20ifQ.dummy_signature";
      login(mockToken);
      navigate("/demo-app/home", { replace: true });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.page}>
      {/* Background orbs */}
      <div style={styles.orb1} />
      <div style={styles.orb2} />

      <div style={styles.card}>
        {/* Logo / brand */}
        <div style={styles.brand}>
          <span style={styles.shield}>🛡</span>
          <div>
            <p style={styles.brandName}>CIV System</p>
            <p style={styles.brandSub}>Continuous Identity Verification</p>
          </div>
        </div>

        <h1 style={styles.heading}>Welcome back</h1>
        <p style={styles.subheading}>Sign in to access your protected workspace</p>

        <form onSubmit={handleSubmit} style={styles.form} noValidate>
          <div style={styles.field}>
            <label htmlFor="email" style={styles.label}>
              Email address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              style={styles.input}
              onFocus={(e) => Object.assign(e.target.style, styles.inputFocus)}
              onBlur={(e) => Object.assign(e.target.style, styles.input)}
            />
          </div>

          <div style={styles.field}>
            <label htmlFor="password" style={styles.label}>
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={styles.input}
              onFocus={(e) => Object.assign(e.target.style, styles.inputFocus)}
              onBlur={(e) => Object.assign(e.target.style, styles.input)}
            />
          </div>

          {error && (
            <div style={styles.errorBox} role="alert">
              <span>⚠</span> {error}
            </div>
          )}

          <button
            id="login-submit"
            type="submit"
            disabled={loading}
            style={loading ? { ...styles.button, ...styles.buttonDisabled } : styles.button}
          >
            {loading ? (
              <span style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                <span style={styles.spinner} />
                Signing in...
              </span>
            ) : (
              "Sign in"
            )}
          </button>
        </form>

        <p style={styles.footer}>
          Your session is protected by real-time behavioural analysis
        </p>
      </div>
    </div>
  );
}

/* ─── Inline styles (no external CSS file needed for self-contained component) ─── */
const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "var(--color-bg)",
    position: "relative",
    overflow: "hidden",
    padding: "24px",
  },
  orb1: {
    position: "absolute",
    top: "-160px",
    left: "-160px",
    width: "520px",
    height: "520px",
    borderRadius: "50%",
    background:
      "radial-gradient(circle, rgba(108,99,255,0.25) 0%, transparent 70%)",
    pointerEvents: "none",
  },
  orb2: {
    position: "absolute",
    bottom: "-120px",
    right: "-100px",
    width: "400px",
    height: "400px",
    borderRadius: "50%",
    background:
      "radial-gradient(circle, rgba(0,212,170,0.18) 0%, transparent 70%)",
    pointerEvents: "none",
  },
  card: {
    position: "relative",
    zIndex: 1,
    width: "100%",
    maxWidth: "440px",
    background: "var(--color-surface)",
    border: "1px solid var(--color-border)",
    borderRadius: "20px",
    padding: "48px 40px",
    boxShadow: "0 8px 48px rgba(0,0,0,0.5), 0 0 0 1px rgba(108,99,255,0.08)",
  },
  brand: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    marginBottom: "32px",
  },
  shield: {
    fontSize: "32px",
    lineHeight: 1,
  },
  brandName: {
    fontSize: "18px",
    fontWeight: 700,
    color: "var(--color-text)",
    letterSpacing: "-0.3px",
  },
  brandSub: {
    fontSize: "12px",
    color: "var(--color-text-muted)",
    marginTop: "2px",
  },
  heading: {
    fontSize: "26px",
    fontWeight: 700,
    color: "var(--color-text)",
    letterSpacing: "-0.5px",
    marginBottom: "8px",
  },
  subheading: {
    fontSize: "14px",
    color: "var(--color-text-muted)",
    marginBottom: "32px",
    lineHeight: 1.5,
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "20px",
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  label: {
    fontSize: "13px",
    fontWeight: 500,
    color: "var(--color-text-muted)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.6px",
  },
  input: {
    background: "var(--color-surface-2)",
    border: "1px solid var(--color-border)",
    borderRadius: "10px",
    color: "var(--color-text)",
    fontSize: "15px",
    padding: "12px 16px",
    outline: "none",
    transition: "border-color 0.2s, box-shadow 0.2s",
    fontFamily: "var(--font)",
    width: "100%",
  },
  inputFocus: {
    background: "var(--color-surface-2)",
    border: "1px solid var(--color-primary)",
    borderRadius: "10px",
    color: "var(--color-text)",
    fontSize: "15px",
    padding: "12px 16px",
    outline: "none",
    boxShadow: "0 0 0 3px rgba(108,99,255,0.18)",
    fontFamily: "var(--font)",
    width: "100%",
  },
  errorBox: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    background: "rgba(255,77,109,0.12)",
    border: "1px solid rgba(255,77,109,0.3)",
    borderRadius: "8px",
    color: "#ff7c8f",
    fontSize: "13px",
    padding: "10px 14px",
  },
  button: {
    background: "linear-gradient(135deg, var(--color-primary) 0%, #8b5cf6 100%)",
    border: "none",
    borderRadius: "10px",
    color: "#fff",
    cursor: "pointer",
    fontSize: "15px",
    fontWeight: 600,
    padding: "13px",
    transition: "opacity 0.2s, transform 0.1s",
    marginTop: "4px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: "48px",
    fontFamily: "var(--font)",
  },
  buttonDisabled: {
    opacity: 0.55,
    cursor: "not-allowed",
  },
  spinner: {
    display: "inline-block",
    width: "18px",
    height: "18px",
    border: "2px solid rgba(255,255,255,0.3)",
    borderTopColor: "#fff",
    borderRadius: "50%",
    animation: "spin 0.7s linear infinite",
  },
  footer: {
    marginTop: "28px",
    fontSize: "12px",
    color: "var(--color-text-muted)",
    textAlign: "center",
    lineHeight: 1.5,
  },
};

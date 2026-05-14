import React, { useEffect } from "react";

interface ToastProps {
  message: string;
  severity: "info" | "warn" | "error";
  onDismiss: () => void;
}

/**
 * Simple toast notification component
 * Auto-dismisses after 4 seconds
 */
export default function Toast({ message, severity, onDismiss }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, 4000);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  const severityStyles = {
    info: {
      bg: "rgba(59, 130, 246, 0.9)",
      border: "1px solid rgba(59, 130, 246, 1)",
      icon: "ℹ️",
    },
    warn: {
      bg: "rgba(245, 158, 11, 0.9)",
      border: "1px solid rgba(245, 158, 11, 1)",
      icon: "⚠️",
    },
    error: {
      bg: "rgba(239, 68, 68, 0.9)",
      border: "1px solid rgba(239, 68, 68, 1)",
      icon: "❌",
    },
  };

  const style = severityStyles[severity];

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "12px",
        padding: "14px 18px",
        background: style.bg,
        border: style.border,
        borderRadius: "8px",
        color: "#fff",
        fontSize: "14px",
        fontWeight: 500,
        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
        animation: "slideIn 0.3s ease-out",
      }}
    >
      <span style={{ fontSize: "16px" }}>{style.icon}</span>
      <span>{message}</span>
    </div>
  );
}

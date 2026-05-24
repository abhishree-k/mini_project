import { useEffect, useState } from "react";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";

interface Event {
  id: string;
  timestamp: string;
  type: string;
  risk_score: number;
  detail?: string;
}

interface Props {
  sessionId: string;
  token: string | null;
  onClose: () => void;
}

export default function SessionDetail({ sessionId, token, onClose }: Props) {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const headers: Record<string, string> = {};
        if (token) headers["Authorization"] = `Bearer ${token}`;
        const res = await fetch(`/api/session/${sessionId}/events`, { headers });
        if (!res.ok) throw new Error();
        setEvents(await res.json());
      } catch {
        setEvents(DEMO_EVENTS(sessionId));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [sessionId, token]);

  const chartData = events.map((e, i) => ({
    i,
    score: Math.round(e.risk_score * 100),
    label: e.type,
  }));

  return (
    <div className="sd-overlay" onClick={onClose}>
      <div className="sd-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="sd-header">
          <h3 className="sd-title">Session <code>{sessionId.slice(0, 8)}…</code></h3>
          <button className="sd-close" onClick={onClose}>✕</button>
        </div>

        {loading ? (
          <p className="sd-loading">Loading events…</p>
        ) : (
          <>
            {/* Risk chart */}
            <div className="sd-chart-wrap">
              <p className="sd-chart-label">Risk score over time</p>
              <ResponsiveContainer width="100%" height={160}>
                <LineChart data={chartData}>
                  <XAxis dataKey="i" hide />
                  <YAxis domain={[0, 100]} hide />
                  <Tooltip
                    formatter={(v: number) => [`${v}%`, "Risk"]}
                    contentStyle={{ background: "#1e2236", border: "1px solid #2a2f4a", borderRadius: 8 }}
                    labelStyle={{ display: "none" }}
                  />
                  <ReferenceLine y={30} stroke="#22c55e" strokeDasharray="3 3" />
                  <ReferenceLine y={60} stroke="#fbbf24" strokeDasharray="3 3" />
                  <ReferenceLine y={80} stroke="#ef4444" strokeDasharray="3 3" />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="#6c63ff"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4, fill: "#6c63ff" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Event timeline */}
            <div className="sd-timeline">
              {events.map((ev) => (
                <div key={ev.id} className="sd-event">
                  <div className="sd-event-dot" data-risk={riskLevel(ev.risk_score)} />
                  <div className="sd-event-body">
                    <p className="sd-event-type">{ev.type}</p>
                    {ev.detail && <p className="sd-event-detail">{ev.detail}</p>}
                    <p className="sd-event-meta">
                      {new Date(ev.timestamp).toLocaleTimeString()} ·{" "}
                      <span style={{ color: riskColor(ev.risk_score) }}>
                        {(ev.risk_score * 100).toFixed(0)}%
                      </span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function riskLevel(score: number) {
  if (score < 0.3) return "low";
  if (score < 0.6) return "mid";
  if (score < 0.8) return "high";
  return "critical";
}

function riskColor(score: number) {
  if (score < 0.3) return "#22c55e";
  if (score < 0.6) return "#fbbf24";
  if (score < 0.8) return "#f97316";
  return "#ef4444";
}

function DEMO_EVENTS(sessionId: string): Event[] {
  return [
    { id: "e1", timestamp: new Date(Date.now() - 300_000).toISOString(), type: "session_start",     risk_score: 0.05, detail: "User authenticated"           },
    { id: "e2", timestamp: new Date(Date.now() - 240_000).toISOString(), type: "mouse_anomaly",     risk_score: 0.32, detail: "Velocity spike detected"       },
    { id: "e3", timestamp: new Date(Date.now() - 180_000).toISOString(), type: "keystroke_anomaly", risk_score: 0.55, detail: "Irregular typing cadence"      },
    { id: "e4", timestamp: new Date(Date.now() - 120_000).toISOString(), type: "geo_anomaly",       risk_score: 0.72, detail: "IP mismatch vs baseline"       },
    { id: "e5", timestamp: new Date(Date.now() -  60_000).toISOString(), type: "mfa_triggered",     risk_score: 0.75, detail: `Session ${sessionId.slice(0,6)} challenged` },
    { id: "e6", timestamp: new Date(Date.now() -  10_000).toISOString(), type: "risk_update",       risk_score: 0.48, detail: "Score reduced after MFA pass"  },
  ];
}

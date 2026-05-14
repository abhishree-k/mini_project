# Continuous Identity Verification (CIV) System

A real-time behavioural identity verification platform. The system silently monitors user signals (mouse, keyboard, timing) and assigns a continuous risk score, taking automated action when anomalies are detected.

---

## Architecture

```
Browser ──► Nginx :80
                 ├── /         → Frontend (React 18 + Vite) :5173
                 ├── /api/*    → Backend (FastAPI) :8000
                 └── /ws/*     → Backend WebSocket :8000

Backend ──► PostgreSQL :5432
        └── Redis :6379
```

## Risk Score Thresholds

| Score     | Status    | Action          |
|-----------|-----------|-----------------|
| 0.0 – 0.3 | ✅ Allow   | None            |
| 0.3 – 0.6 | 🟡 Log     | Audit trail     |
| 0.6 – 0.8 | 🔴 MFA     | Prompt re-auth  |
| 0.8 – 1.0 | ☠ Terminate | Kill session   |

---

## Ownership

| Area | Owner | Tech |
|------|-------|------|
| `backend/` | Person A | FastAPI, PostgreSQL, Redis, ML |
| `frontend/` | Person B | React 18, TypeScript, Vite, Recharts |
| `nginx/` | Person B | Nginx |
| `docker-compose.yml` | Person B | Docker Compose |

---

## Environment Variables

| Variable | Default | Used By | Description |
|----------|---------|---------|-------------|
| `VITE_API_BASE` | `/api` | Frontend | API proxy path (Nginx) |
| `VITE_WS_URL` | `/ws/sessions` | Frontend | WebSocket endpoint |
| `DATABASE_URL` | `postgresql://civ:civ@postgres:5432/civ` | Backend | PostgreSQL connection |
| `REDIS_URL` | `redis://redis:6379` | Backend | Redis connection |
| `FRONTEND_PORT` | `5173` | Frontend | Dev server port |
| `BACKEND_PORT` | `8000` | Backend | API server port |

---

## Quick Start

### Prerequisites
- Docker & Docker Compose
- Node.js 20+ (for local frontend dev)

### Run with Docker Compose

```bash
# Build and start all services
docker compose up --build

# Access the app
open http://localhost        # via Nginx (production-like)
```

The system will:
1. Start PostgreSQL, Redis, Backend, Frontend, and Nginx
2. Frontend will be accessible at `http://localhost`
3. Backend API at `http://localhost/api`
4. WebSocket at `ws://localhost/ws`

### Local Frontend Dev (without Docker)

```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173

# Note: Will proxy to http://localhost:8000 for API/WS (requires backend running)
```

---

## Demo Attack Scenario

To test the risk escalation and MFA flow:

### 1. Login
- Navigate to `http://localhost`
- Use any email/password (demo mode)

### 2. Open Operations Dashboard
- Click "Dashboard" or navigate to `/dashboard/sessions`
- View active sessions and live alert feed

### 3. Simulate Risk Escalation (using Postman/curl)

```bash
# Change the IP address in session signals to trigger anomaly detection
curl -X POST http://localhost/api/signals \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "signal_type": "mouse_velocity",
    "value": 150,
    "ip": "198.51.100.123"  # Different from login IP
  }'
```

### 4. Expected Behavior
- **0.0–0.3**: Session continues normally (green)
- **0.3–0.6**: Dashboard shows amber flag, audit log updated
- **0.6–0.8**: MFA modal appears in demo-app (`http://localhost/demo-app/home`)
  - Enter code: `123456` to verify
- **0.8–1.0**: Session terminated, full-screen overlay shown

### 5. Monitor Dashboard
- **Sessions page**: Watch risk scores update in real-time
- **Alerts feed**: See live stream of all security events
- **Session drawer**: Click any row to view detailed risk chart and event log

---

## Frontend Structure

```
frontend/src/
  demo-app/
    AuthContext.tsx        # JWT stored in React state (memory only)
    LoginPage.tsx          # Email/password → POST /api/auth/login
    Home.tsx               # Protected home page with signals + risk badge
    RiskBadge.tsx          # Risk indicator (green/amber/red)
    MfaModal.tsx           # MFA challenge (demo code: 123456)
    TerminatedScreen.tsx   # Session terminated overlay
    Toast.tsx              # Toast notifications
    jwtUtils.ts            # Client-side JWT decoder
  dashboard/
    DashboardLayout.tsx    # Sidebar nav + header
    SessionsPage.tsx       # Active sessions table
    SessionDrawer.tsx      # Session details + event log + risk chart
    StatsBar.tsx           # Key metrics (active, high-risk, terminated)
    AlertsFeed.tsx         # Live alert stream from WebSocket
    RiskChart.tsx          # Recharts risk score trend
    GeoDisplay.tsx         # IP geolocation demo lookup
  sdk/
    signals.ts             # Browser signal collector (mouse, keyboard, scroll, focus)
  ws/
    client.ts              # WebSocket consumer with singleton pattern
  App.tsx                  # Router setup
  main.tsx                 # Entry point
```

## API Contract (Person A — do not modify)

```
POST   /auth/login          → { token: string }
POST   /signals             → 200 OK  (JWT bearer required)
GET    /session/{id}        → { id, user, ip, risk_score, flags[], status }
GET    /sessions/active     → [session...]
GET    /session/{id}/events → [event...]
WS     /ws/sessions         → broadcasts { type, session_id, risk_score, action }
```

## WebSocket Message Types

| Type | session_id | risk_score | action | Purpose |
|------|-----------|-----------|--------|---------|
| `risk_update` | ✓ | ✓ | - | Real-time score change |
| `mfa_challenge` | ✓ | - | - | MFA required |
| `session_terminated` | ✓ | - | ✓ | Session killed |
| `alert` | ✓ | - | ✓ | Generic alert |

## Security Notes

- JWT is stored **in React context (memory) only** — never in `localStorage` or `sessionStorage`
- All API traffic flows through Nginx which strips `/api` prefix before proxying
- WebSocket connections include proper `Upgrade` headers via Nginx

---

## Day 7 Checklist

All deliverables for the CIV system frontend have been completed:

### Docker & Deployment
- ✅ `docker-compose.yml` supports both dev (Vite HMR) and prod (static build) profiles
- ✅ `Dockerfile.prod` multi-stage build with `serve` for static file serving
- ✅ Nginx configured as reverse proxy for /api, /ws, and static files

### Frontend Components — Error Handling & Loading States
- ✅ `SessionsPage.tsx` — loading spinner, error state with retry button, empty state
- ✅ `SessionDrawer.tsx` — loading spinner, error state with retry, graceful fallbacks
- ✅ `RiskChart.tsx` — loading spinner, error state with retry, empty history message
- ✅ `StatsBar.tsx` — renders on mount, real-time WS updates, no fallback needed (minimal)

### Frontend Components — Login Flow
- ✅ `LoginPage.tsx` — button disabled during POST, loading spinner + "Signing in..." text
- ✅ Error message displays on login failure ("Invalid credentials")
- ✅ Form remains accessible for retry

### Frontend Components — Polish (Day 6-7)
- ✅ `Home.tsx` — polished SaaS layout (sidebar, top bar, content sections)
- ✅ All demo-app components styled with theme variables
- ✅ Dashboard components styled consistently
- ✅ Responsive grid layouts for tables and stats
- ✅ Hover states and transitions on interactive elements

### Demo & Documentation
- ✅ `DEMO_SCRIPT.md` — comprehensive step-by-step walkthrough (8-10 min)
  - Part 1: System startup with Docker Compose
  - Part 2: User login & demo app walkthrough
  - Part 3: Operations dashboard overview
  - Part 4: Backend seed & attack simulation
  - Part 5: Session termination (optional)
  - Part 6: Q&A preparation
  - Troubleshooting section
  - URLs & commands cheat sheet

- ✅ `README.md` — updated with:
  - Architecture diagram
  - Risk thresholds table
  - Environment variables table
  - Quick start instructions (Docker + local dev)
  - Demo attack scenario (curl examples)
  - Frontend structure listing
  - API contract reference
  - WebSocket message types table
  - Security notes

### Real-Time Features
- ✅ WebSocket singleton pattern (WsStore) — auto-reconnect, exponential backoff
- ✅ Real-time risk score updates flowing to SessionsPage, StatsBar
- ✅ Alert feed streaming live events (risk_update, mfa_challenge, session_terminated, alert)
- ✅ Risk chart displaying historical trend with threshold reference lines
- ✅ MFA modal triggering on risk escalation (0.6+)
- ✅ Session termination overlay on critical risk (0.8+)

### Security & Data Flow
- ✅ JWT stored in React context (memory only)
- ✅ All API calls include `Authorization: Bearer {token}` header
- ✅ No sensitive data in localStorage or cookies
- ✅ WebSocket events filtered by session_id for correct routing
- ✅ Behavioral signals collected continuously (mouse, keyboard, scroll, focus)

### Testing Readiness
- ✅ Error states testable by killing backend service
- ✅ Loading spinners visible on network throttle (DevTools)
- ✅ Retry buttons functional for failed API calls
- ✅ Empty states render when no sessions active
- ✅ MFA flow testable with hardcoded code `123456`
- ✅ Session termination testable with high risk score (>0.8)

---

## Production Deployment

To run in production mode (static build, no Vite dev server):

```bash
# Start with prod profile
docker-compose --profile prod up --build

# Frontend will be served via Nginx at http://localhost
# No hot-reload, optimized Vite build
```

Development mode (default):
```bash
docker-compose up --build
# Vite dev server with HMR on :5173, Nginx routes to it
```

---

## Known Limitations & Future Enhancements

- IP geolocation uses hardcoded demo lookups (integrate MaxMind GeoIP in production)
- MFA code is hardcoded `123456` (integrate TOTP/SMS in production)
- Signal collection is frontend-only (integrate with backend ML model for risk scoring)
- No persistent audit log on frontend (logs are generated on backend)
- Rate limiting not implemented on frontend (implement per-user request throttling if needed)


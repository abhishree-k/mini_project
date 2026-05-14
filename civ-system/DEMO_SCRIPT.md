# CIV System Demo Script

**Duration:** 8-10 minutes  
**Audience:** Product stakeholders, security team  
**Goal:** Demonstrate continuous identity verification with real-time risk scoring and MFA flows

---

## Prerequisites

- Docker and Docker Compose installed
- Browser(s) with console access
- Two terminal windows or split screen
- Postman or curl available (for attack simulation)

---

## Part 1: System Startup (2 minutes)

### Demo Narrative
"We're launching the full CIV system—backend API, database, cache, and frontend—all orchestrated with Docker Compose."

### Steps

1. **Terminal 1 — Start the system:**
   ```bash
   cd civ-system/
   docker-compose up --build
   ```
   
   Expected output:
   - PostgreSQL health check ✓
   - Redis health check ✓
   - Backend API ready on :8000
   - Frontend dev server ready on :5173
   - Nginx reverse proxy ready on :80

2. **Wait until you see:**
   ```
   civ-backend  | INFO:     Application startup complete
   civ-frontend | ✓ built in 250ms
   civ-nginx    | listening on :80
   ```

3. **Verify Nginx is routing correctly:**
   ```bash
   curl -i http://localhost/api/auth/login
   ```
   Expected: `405 Method Not Allowed` (GET not allowed for POST endpoint—that's correct)

---

## Part 2: User Login & Demo App (3 minutes)

### Demo Narrative
"The user logs in with their credentials. Behind the scenes, we're capturing behavioral signals: mouse movement, keystroke timing, scroll speed, and focus events."

### Steps

1. **Browser — Open login page:**
   ```
   http://localhost/demo-app
   ```
   
   You should see:
   - DataVault login page with shield emoji
   - "Continuous Identity Verification" tagline
   - Email and password fields
   - Animated gradient orbs in background

2. **Enter test credentials (adjust based on backend seed):**
   - Email: `user@example.com`
   - Password: `password123`

3. **Click "Sign in":**
   - Loading spinner appears
   - Button disabled until response
   - After 1-2 seconds → redirects to `/demo-app/home`

4. **Demo the Home page — narrate:**
   
   _"The user is now in DataVault, a secure file management app. Notice:_
   
   - **Top-right badge:** 'Identity verified' with pulsing green dot ✓
   - **Session Security card:** Risk score (should be ~0.2 = green, low risk) 
   - **Recent Files table:** 4 demo files (Financial Report, Roadmap, Photos)
   - **Active Monitoring section:** 4 behavioral signals
     - 🖱 Mouse pattern: Normal
     - ⌨ Keystroke timing: Consistent
     - 📜 Scroll behavior: Expected
     - 👁 Focus detection: Active
   
   _These metrics update in real-time as the user interacts with the page."_

5. **Keep this tab open for step 3 (dashboard).**

---

## Part 3: Operations Dashboard (2 minutes)

### Demo Narrative
"In parallel, our security operations team monitors all active sessions in real-time."

### Steps

1. **Browser — Open new tab, go to:**
   ```
   http://localhost/dashboard/sessions
   ```
   
   You should see:
   - **Stats bar:** 3 cards showing total active sessions, high-risk count, terminated today
   - **Empty table:** "No active sessions" (because backend hasn't seeded data yet)

2. **Explain dashboard structure:**
   - Left sidebar with "CIV Dashboard" branding
   - Navigation: Sessions (current), Alerts
   - Real-time WebSocket updates (no polling)
   - Color-coded risk visualization

3. **Keep this tab open for step 4 (attack simulation).**

---

## Part 4: Backend Seed & Attack Simulation (3-5 minutes)

### Demo Narrative
"Now the backend creates 3-5 test sessions with various behavioral profiles. We'll then simulate a suspicious login attempt from a new IP address while the user is still active—watch the dashboard update in real-time."

### Steps

1. **Terminal 2 — Run backend seed script:**
   
   _Note: Exact command depends on Person A's backend. Example:_
   ```bash
   docker exec civ-backend python scripts/seed_sessions.py
   ```
   
   Expected output:
   ```
   Created 5 test sessions:
   - session-001: user@example.com | 203.0.113.5 | risk 0.25
   - session-002: admin@example.com | 203.0.113.5 | risk 0.15
   - session-003: john@example.com | 198.51.100.42 | risk 0.28
   - session-004: jane@example.com | 203.0.113.5 | risk 0.22
   - session-005: bob@example.com | 203.0.113.5 | risk 0.55 (medium risk)
   ```

2. **Dashboard Tab — Watch for updates:**
   - Sessions table populates
   - Stats bar updates: "5 active sessions"
   - Row 5 shows amber (yellow) background with medium risk
   - Explain: "Session 5 has accumulated amber-level risk due to unusual keystroke patterns"

3. **Simulate IP change attack (Postman/curl):**
   
   _"Now we'll simulate an attacker accessing the system from a different IP—a red flag in our behavioral analysis."_
   
   Pick session-001 (the user's original session from Home tab). Run:
   ```bash
   curl -X POST http://localhost/api/signals \
     -H "Authorization: Bearer <TOKEN_FROM_LOGIN>" \
     -H "Content-Type: application/json" \
     -d '{
       "session_id": "session-001",
       "ip": "192.0.2.100",
       "user_agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (Suspicious Browser)",
       "signal_type": "geolocation_change",
       "confidence": 0.92
     }'
   ```
   
   Expected response: `200 OK`

4. **Dashboard Tab — Watch risk escalate:**
   - Session-001 row background changes from green → amber (0.35 risk) → red (0.72 risk)
   - Stats bar updates: "1 high-risk session"
   - Real-time animation (no page refresh)

5. **Home Tab — MFA challenge triggers:**
   - Red modal appears: "Multi-Factor Authentication Required"
   - "Verify your 6-digit code"
   - Message: "We've detected unusual activity"
   - Narrate: _"Because the risk exceeded 0.6, we triggered MFA. The user must re-authenticate."_

6. **Enter MFA code (hardcoded for demo):**
   - Code: `123456`
   - Click verify
   - Modal closes
   - Toast shows: "Identity verified successfully"
   - Narrate: _"The user passed MFA. Session continues, risk drops back to green."_

---

## Part 5: Session Termination (Optional, 1 minute)

### Demo Narrative
"If the risk reaches critical levels (0.8+), the system automatically terminates the session with no user interaction."

### Steps

1. **Terminal 2 — Trigger critical risk (escalate to 0.85):**
   ```bash
   curl -X POST http://localhost/api/signals \
     -H "Authorization: Bearer <TOKEN>" \
     -H "Content-Type: application/json" \
     -d '{
       "session_id": "session-001",
       "signal_type": "extreme_anomaly",
       "confidence": 0.95
     }'
   ```

2. **Home Tab — Full-screen termination screen:**
   - Red overlay with 🛑 pulsing icon
   - Message: "Session Terminated"
   - "Return to login" button
   - Narrate: _"The user is locked out immediately. No delays, no MFA option—this was a critical threat."_

3. **Click "Return to login":**
   - Redirects to login page
   - Session cleared

---

## Part 6: Q&A & Debrief (remaining time)

### Key Takeaways to Emphasize

- ✅ **Real-time detection:** No latency between anomaly and MFA/termination
- ✅ **Behavioral baseline:** Continuous signal collection, not one-time verification
- ✅ **Risk scoring:** Transparent thresholds (green 0-0.3, amber 0.3-0.6, red 0.6-1.0)
- ✅ **Graceful degradation:** MFA for suspicious activity, termination for critical threats
- ✅ **Ops transparency:** Security team sees all sessions, real-time alerts

### Possible Questions

**Q: What happens if the user loses internet mid-session?**  
A: WebSocket reconnects automatically with exponential backoff. If reconnection fails after N attempts, session times out.

**Q: Can the user disable behavioral monitoring?**  
A: No—it runs continuously in the background. Disabling would trigger a security flag.

**Q: How is the risk score calculated?**  
A: Weighted combination of 8+ signals (mouse, keyboard, scroll, focus, geolocation, device fingerprint, time-of-day, etc.). Adjustable via backend policy.

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| `docker-compose` timeout | Increase `timeout` in docker-compose.yml or wait longer |
| Nginx returns 502 | Backend may not be healthy; check `docker logs civ-backend` |
| MFA modal doesn't appear | Check browser console for errors; verify WebSocket connection in Network tab |
| Sessions table empty | Run backend seed script; check `/api/sessions/active` response |
| Login fails | Check email/password against backend seed data |

---

## Appendix: URLs & Commands Cheat Sheet

| Page | URL |
|------|-----|
| Login | `http://localhost/demo-app` |
| Home (user app) | `http://localhost/demo-app/home` |
| Dashboard | `http://localhost/dashboard/sessions` |
| Alerts | `http://localhost/dashboard/alerts` |

| API Endpoint | Method | Purpose |
|--------------|--------|---------|
| `/api/auth/login` | POST | User login |
| `/api/signals` | POST | Submit behavioral signal |
| `/api/sessions/active` | GET | List active sessions |
| `/api/session/{id}` | GET | Session details |
| `/api/session/{id}/events` | GET | Session event log |
| `/ws/sessions` | WS | Real-time session updates |

```bash
# Check system health
curl http://localhost/api/health

# Fetch all active sessions
curl -H "Authorization: Bearer <TOKEN>" http://localhost/api/sessions/active

# Trigger a test signal
curl -X POST http://localhost/api/signals \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"session_id": "test", "signal_type": "test"}'
```

---

**End of Demo Script**

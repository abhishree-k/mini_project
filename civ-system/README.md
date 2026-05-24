# ThreatWatch — Unified Cybersecurity Platform

This repository contains a demo platform that combines two complementary detection systems:

- CIV System — Continuous Identity Verification (browser-side behavioural signals + real-time policy enforcement)
- CipherWatch — Network Traffic Anomaly Detection (ML model + explainability)

The codebase provides a developer-friendly environment (Vite frontend, a lightweight mock API, and utilities to simulate real-time events) so you can explore how session risk, step-up (MFA), and automatic termination flows behave end-to-end.

This README explains the architecture, how to run the demo, developer notes, and guidance for extending the platform.

---

**High-level architecture**

```
                         ┌─────────────────────────────┐
                         │        Browser / Client     │
                         │  - React + Vite UI          │
                         │  - Signal collector (sdk)   │
                         │  - WS client for events     │
                         └──────────┬──────────────────┘
                                    │
                                    ▼
                        ┌─────────────────────────────┐
                        │        Frontend Dev Server  │
                        │         (Vite) :5173/4      │
                        └──────────┬──────────────────┘
                                   │ proxied API & WS
                                   ▼
                        ┌─────────────────────────────┐
                        │        Backend (FastAPI)    │
                        │  - REST endpoints (/api/*)  │
                        │  - WebSocket (/ws/*)        │
                        │  - Session/policy engine    │
                        └──────────┬──────────────────┘
                                   │
              ┌────────────────────┴──────────────────────┐
              │                                           │
    ┌─────────────────────┐                     ┌─────────────────────┐
    │   PostgreSQL         │                     │      Redis          │
    │   (persistent)       │                     │  (pub/sub / cache)  │
    └─────────────────────┘                     └─────────────────────┘

         CipherWatch (ML) ── optional dev API ──┐
        (CLI + explainability)                  │
        ┌──────────────┐                        │
        │ mock_api.py  │ ── /mock/push → WS broadcast
        └──────────────┘

```

Key runtime flows
- Signal collection: browser captures mouse/keyboard/scroll/focus events and periodically posts them to `/api/signals`.
- Scoring: the backend consumes signal streams (and historical context) to compute a `risk_score` for a session.
- Policy: risk + rules → action (log, step-up with MFA, or session termination).
- Real-time delivery: backend sends events via WebSocket to the browser so UI can immediately show MFA or termination flows.
- Network threat analysis (CipherWatch): ML model analyzes flow metadata offline or as a separate service and delivers explanations to the dashboard.

---

## What's included in this repo
- `frontend/` — React + Vite UI. Key parts:
  - `src/demo-app` — demo login, `Home` dashboard, MFA modal, Terminated screen.
  - `src/sdk/signals.ts` — collects browser signals and posts to `/api/signals`.
  - `src/ws/client.ts` — singleton WebSocket store.
- `cipherwatch/` — ML helpers, `mock_api.py` (dev REST and WebSocket broadcast), training scripts.
- `nginx/` and `docker-compose.yml` — reference production-like setup (may require a real backend to run end-to-end).

---

## Running the demo locally (developer quickstart)

Prerequisites
- Node.js (16+), npm
- Python 3.9+
- (Optional) Docker for full-stack

1) Start the mock backend (development)

```powershell
cd mini_project\civ-system
# start the mock FastAPI server (serves mock endpoints + WS)
python -m uvicorn cipherwatch.mock_api:app --host 0.0.0.0 --port 8000 --reload
```

This mock server provides:
- `POST /api/auth/login` → returns a demo JWT
- `GET /api/session/{id}` → returns session info
- `POST /api/signals` → accepts posted signals
- `POST /mock/push` → broadcast JSON payloads to connected WebSocket clients (useful to simulate `risk_update`, `mfa_challenge`, `session_terminated`, `alert`)

2) Start the frontend dev server (Vite)

```powershell
cd mini_project\civ-system\frontend
npm install
npm run dev
# Vite will print the local URL (e.g. http://localhost:5174/)
```

3) Open the app
- Visit the Vite URL in your browser and click Sign in (any credentials work — the demo auth falls back to a dummy token). After signing in you will be redirected to `/demo-app/home` and the UI will start the signal collector, polling, and the WebSocket subscription.

4) Trigger events to observe behaviour
- Use the `POST /mock/push` helper to broadcast events to the browser. Example (PowerShell):

```powershell
python -c "import urllib.request,json; d=json.dumps({'type':'risk_update','session_id':'demo_user_123','risk_score':0.75}).encode(); req=urllib.request.Request('http://localhost:8000/mock/push', data=d, headers={'Content-Type':'application/json'}); print(urllib.request.urlopen(req).read().decode())"
```

Common payloads:
- `{'type':'risk_update','session_id':'<id>','risk_score':<float>}`
- `{'type':'mfa_challenge','session_id':'<id>'}`
- `{'type':'session_terminated','session_id':'<id>'}`
- `{'type':'alert','session_id':'<id>','action':'<string>'}`

Note: the demo `AuthContext` stores token in `localStorage` (developer convenience). In production avoid storing auth tokens in JS-accessible storage.

---

## Deployment & Docker

- `docker-compose.yml` provides a reference full-stack layout (Postgres, Redis, backend, frontend, nginx). In this repo the `backend/` build context may be absent. If you want to run the full stack with Docker:

  1. Add or build the `backend/` service that implements the REST and WS endpoints described above.
  2. Run:

```powershell
cd mini_project\civ-system
docker compose --profile dev up --build
```

The production `frontend-prod` service builds a static bundle and is served via `nginx` in the compose file.

---

## Security considerations

- Token storage: demo persists the token to `localStorage` for convenience. Production should use `httpOnly` cookies or secure session stores.
- Transport: use TLS (HTTPS / WSS) in any deployed environment.
- WebSocket auth: always validate the token server-side and avoid relying on client-side validation alone.
- Rate limiting: apply rate limits on `/api/signals` and `/mock/push` (mock endpoint) to avoid abuse.
- Audit & explainability: keep an immutable audit trail of signals and policy decisions to enable forensics.

---

## Extending the platform

- Add a real backend service that consumes signals, computes risk (ML or rules), persists sessions, and publishes events (via Redis pub/sub or direct WS).
- Replace `mock_api.py` with a production CipherWatch service that exposes the same `/api/network-threats` contract and stores SHAP explanations for the UI.
- Integrate a secure identity provider (OIDC) for production authentication flows.

---

## Developer tips & debugging

- The `Home` component has a small DEV DEBUG panel (top-right) that shows the current `sessionId`, truncated `token`, and the last WS message received — useful while developing real-time flows.
- Check the browser console and Network → WS frames to inspect live WebSocket frames.
- The mock server logs incoming `signals` and `mock/push` broadcasts to the terminal.

---

## Useful links / files
- Frontend: `frontend/src` — UI, `sdk/signals.ts`, `ws/client.ts`.
- Mock API / dev server: `cipherwatch/mock_api.py`.
- Docker & nginx: `docker-compose.yml`, `nginx/nginx.conf`.

---

If you'd like, I can also:
- add an automated scenario script that increments risk over time to demonstrate step-up vs termination,
- generate a sequence diagram showing signal → score → policy → WS flow, or
- create a CONTRIBUTING.md with developer workflows and test cases.

Pick one and I'll add it next.


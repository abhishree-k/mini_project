# ThreatWatch — Unified Cybersecurity Platform

ThreatWatch combines two pieces of the same security story:

- CIV System — continuous identity/session monitoring in the browser.
- CipherWatch — a trained ML pipeline that detects suspicious network traffic and explains why a flow was flagged.

The result is a live security workflow: browser signals raise session risk, the trained model classifies suspicious activity, and the UI shows the likely attack type plus the reason it was detected.

This README explains the project idea, how the trained model fits into the flow, and how to run the repository locally.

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

         CipherWatch (ML) ── trained model + explanations ──┐
        (CLI + explainability)                               │
        ┌──────────────┐                                     │
        │ mock_api.py  │ ── /mock/push → WS broadcast        │
        └──────────────┘

```

Key runtime flows
- Signal collection: browser captures mouse/keyboard/scroll/focus events and periodically posts them to `/api/signals`.
- Scoring: the backend consumes signal streams and computes a `risk_score` for a session.
- ML inference: CipherWatch scores flow metadata with a trained `IsolationForest`, then attaches an attack label and explanation data.
- Policy: risk plus ML output drives the action path (log, step-up with MFA, or session termination).
- Real-time delivery: backend sends events via WebSocket so the UI can immediately show MFA prompts, attack guesses, and termination screens.

---

## What's included in this repo
- `frontend/` — React + Vite UI. Key parts:
  - `src/demo-app` — demo login, `Home` dashboard, MFA modal, Terminated screen.
  - `src/sdk/signals.ts` — collects browser signals and posts to `/api/signals`.
  - `src/ws/client.ts` — singleton WebSocket store.
- `cipherwatch/` — ML helpers, `mock_api.py` (dev REST and WebSocket broadcast), training scripts, and explainability outputs.
- `nginx/` and `docker-compose.yml` — reference production-like setup (may require a real backend to run end-to-end).

---

## Project idea

ThreatWatch is designed to answer three questions in real time:

1. Is the user behaving normally?
2. If not, what kind of attack does the model think it is?
3. What should the system do next?

The browser side watches interaction patterns, the ML side learns from network-flow data, and the backend joins both signals into one decision path. That makes the UI useful for analysts: they can see both the session risk and the model’s interpretation of the threat.

---

## Training the model

CipherWatch is trained offline on CIC-IDS2017 CSV files.

```powershell
cd mini_project\civ-system\cipherwatch
pip install -r requirements.txt
python cli.py train --folder .\data
python cli.py analyze --results .\results.csv
```

After training, the pipeline produces artifacts such as:
- `model.pkl`
- `scaler.pkl`
- `results.csv`
- `explanations.json`

Those outputs are what power the attack predictions and the explanation panel in the UI.

---

## Running locally

Prerequisites
- Node.js and npm
- Python 3.9+
- CIC-IDS2017 CSVs in `cipherwatch/data/` if you want to retrain the model

1) Start the backend service

```powershell
cd mini_project\civ-system
python -m uvicorn cipherwatch.mock_api:app --host 0.0.0.0 --port 8001 --reload
```

This backend provides:
- `POST /api/auth/login` → returns a token for the browser session
- `GET /api/session/{id}` → returns session info
- `POST /api/signals` → accepts posted signals
- `POST /mock/push` → broadcasts JSON payloads to connected WebSocket clients

2) Start the frontend dev server

```powershell
cd mini_project\civ-system\frontend
npm install
npm run dev
# Vite will print the local URL (e.g. http://localhost:5174/)
```

3) Open the app
- Visit the Vite URL in your browser and sign in.
- After login, the UI starts signal collection, polling, and the WebSocket subscription.

4) Trigger an attack/risk event
- Use `POST /mock/push` to send a `risk_update` and `session_terminated` event to the active session.

```powershell
$sessionId = 'demo_user_123'
Invoke-RestMethod -Method Post -Uri 'http://localhost:8001/mock/push' -ContentType 'application/json' -Body (@{ type = 'risk_update'; session_id = $sessionId; risk_score = 0.85 } | ConvertTo-Json) | Out-Null
Invoke-RestMethod -Method Post -Uri 'http://localhost:8001/mock/push' -ContentType 'application/json' -Body (@{ type = 'session_terminated'; session_id = $sessionId } | ConvertTo-Json) | Out-Null
```

Common payloads:
- `risk_update` — updates the session risk score and attack guess
- `mfa_challenge` — shows a step-up authentication prompt
- `session_terminated` — ends the session and shows the termination screen
- `alert` — displays an arbitrary security action

Note: the browser auth flow stores a token in `localStorage` for convenience. In production use secure session handling instead.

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
- Replace `mock_api.py` with a production CipherWatch service that exposes the same `/api/network-threats` contract and serves real model outputs plus SHAP explanations.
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


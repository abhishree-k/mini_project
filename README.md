# ThreatWatch — Agentic Cybersecurity Platform

ThreatWatch combines two pieces of the same security story into a unified, AI-driven defense system:

- **CIV System** — continuous identity/session monitoring in the browser.
- **CipherWatch** — a trained ML pipeline that detects suspicious network traffic.
- **Agentic AI Engine** — a LangGraph agent powered by Groq that reasons over behavioral signals and network data to make autonomous, justifiable security decisions.

The result is a live security workflow: browser signals raise session risk, the trained ML model classifies suspicious activity, and the LangGraph AI agent investigates the incident in real-time, executing policy decisions (like MFA challenges or session terminations) while logging a human-readable justification for SOC analysts.

---

## High-level Architecture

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
                        │        Backend (FastAPI)    │
                        │  - REST endpoints (/api/*)  │
                        │  - WebSocket (/ws/*)        │
                        │  - AI Agent Trigger Logic   │
                        └──────────┬──────────────────┘
                                   │
              ┌────────────────────┴──────────────────────┐
              │                                           │
    ┌─────────────────────┐                     ┌─────────────────────┐
    │   PostgreSQL         │                     │      Redis          │
    │   (Audit Traces)     │                     │  (pub/sub / cache)  │
    └─────────────────────┘                     └─────────────────────┘

         CipherWatch (ML) ── trained model + explanations ──┐
        (CLI + explainability)                               │
        ┌──────────────┐                                     │
        │ LangGraph    │ ── AI Reasoning & Decisions → WS broadcast
        │ Agent Engine │                                     
        └──────────────┘

```

### Key runtime flows
- **Signal collection:** Browser captures mouse/keyboard/scroll/focus events and periodically posts them to `/api/signals`.
- **Anomaly Detection:** The backend consumes signal streams and computes a `risk_score`.
- **ML inference:** CipherWatch scores flow metadata with a trained `IsolationForest`, attaching an attack label.
- **Agentic Investigation:** If the risk score crosses `0.55`, standard rule-based processing halts. The LangGraph agent is invoked to gather evidence (signals, ML classifications, AbuseIPDB reputation) and uses the Groq LLM to reason over the combined context.
- **Real-time Delivery:** The backend broadcasts the agent's decision via WebSocket so the UI can immediately show MFA prompts or termination screens.
- **Audit Logging:** The agent's full reasoning trace is saved to PostgreSQL and displayed on the React SOC Dashboard.

---

## Prerequisites
- Node.js and npm
- Python 3.11+
- API Keys for the AI Agent (Groq and AbuseIPDB)
- Docker Desktop (optional, for running Postgres/Redis)

---

## Running Locally

### 1. Setup API Keys & Environment
The AI Agent requires API keys to function. Create a `.env` file in the `cipherwatch` directory:

```bash
# civ-system/cipherwatch/.env
GROQ_API_KEY=your_groq_key_here
ABUSEIPDB_API_KEY=your_abuseipdb_key_here
```

### 2. Start the Backend Service
The backend relies on the LangGraph agent and SQLAlchemy for database persistence.

```powershell
cd mini_project\civ-system\cipherwatch
pip install -r requirements.txt
cd ..
python -m cipherwatch.mock_api
```
*(Note: If you run `docker-compose up` first, the backend will connect to the PostgreSQL container on port 5432. If not, it will safely fall back to creating a local SQLite file `civ_local.db` in the folder).*

### 3. Start the Frontend Dev Server

```powershell
cd mini_project\civ-system\frontend
npm install
npm run dev
# Vite will print the local URL (e.g. http://localhost:5173/)
```

### 4. Triggering the AI Agent (Attack Simulation)
1. Visit `http://localhost:5173/demo-app` in your browser and sign in (any credentials work).
2. Open the SOC Dashboard in another tab at `http://localhost:5173/dashboard/sessions`.
3. In a separate PowerShell terminal, simulate a high-risk attack event:

```powershell
Invoke-RestMethod -Method Post -Uri 'http://localhost:8001/mock/push' -ContentType 'application/json' -Body (@{ type = 'risk_update'; session_id = 'test_session_1'; risk_score = 0.85 } | ConvertTo-Json)
```

**What happens next?**
- You will see an `investigation_required` alert in the browser.
- The LangGraph agent will run in the background (usually takes ~1-2 seconds).
- The agent decides an action (like `mfa_challenge` or `terminate`) and broadcasts it.
- Click on the session in the SOC Dashboard to read the **AI Investigation Trace** detailing exactly why the AI made that decision!

---

## Deployment & Docker

To run the full stack (Postgres, Redis, Backend, Frontend, Nginx) using Docker:

```powershell
cd mini_project\civ-system
docker-compose --profile dev up --build
```
Ensure your `.env` file is present so the backend container can read your API keys.

---

## Extending the Platform
- **Add custom Agent Tools:** You can expand `cipherwatch/agent/tools.py` to allow the AI to query VirusTotal, internal user directories, or send Slack messages.
- **Modify LLM Prompts:** Tweak the `system_prompt` in `workflow.py` to change how aggressively the AI agent enforces MFA versus Session Termination.

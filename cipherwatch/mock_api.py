"""
CipherWatch Mock API Server
============================
Serves the CipherWatch explanations.json output as a REST endpoint so the
ThreatWatch frontend can consume it during local development (without the
full FastAPI backend running).

Usage:
    pip install fastapi uvicorn
    python cipherwatch/mock_api.py

Endpoint:
    GET http://localhost:8001/api/network-threats
        Returns the explanations.json produced by `python cli.py analyze`
        Returns [] if explanations.json has not been generated yet.
"""

import json
import os
import asyncio
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

try:
    from fastapi import FastAPI
    from fastapi import WebSocket, WebSocketDisconnect, Request
    from fastapi.middleware.cors import CORSMiddleware
    import uvicorn
except ImportError:
    raise SystemExit(
        "Run: pip install fastapi uvicorn\n"
        "Then retry: python cipherwatch/mock_api.py"
    )

from cipherwatch.db import SessionLocal, Investigation
from cipherwatch.agent.workflow import app as agent_app

# Path to explanations.json — relative to this script's location
EXPLANATIONS_PATH = Path(__file__).parent / "explanations.json"

app = FastAPI(title="CipherWatch Mock API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "http://localhost"],
    allow_credentials=True,
    allow_methods=["GET"],
    allow_headers=["*"],
)


@app.get("/api/network-threats")
def get_network_threats():
    """
    Return the list of anomalous network flows with SHAP explanations.
    Falls back to demo data if explanations.json does not exist.
    """
    if EXPLANATIONS_PATH.exists():
        with open(EXPLANATIONS_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        return {"source": "cipherwatch", "threats": data}

    # Demo data — shown when CipherWatch has not been trained yet
    return {
        "source": "demo",
        "threats": [
            {
                "index": 37166,
                "label": "DoS Hulk",
                "anomaly_score": -0.051,
                "top_features": [
                    {"name": "Idle Min", "value": 98600000.0, "shap_impact": -0.142},
                    {"name": "Bwd IAT Std", "value": 56900000.0, "shap_impact": -0.118},
                    {"name": "Max Packet Length", "value": 11595.0, "shap_impact": -0.097},
                ],
            },
            {
                "index": 12055,
                "label": "DDoS",
                "anomaly_score": -0.063,
                "top_features": [
                    {"name": "Flow Duration", "value": 120000000.0, "shap_impact": -0.201},
                    {"name": "Fwd Packet Length Max", "value": 1500.0, "shap_impact": -0.154},
                    {"name": "Bwd Packets/s", "value": 9842.3, "shap_impact": -0.133},
                ],
            },
            {
                "index": 7821,
                "label": "PortScan",
                "anomaly_score": -0.041,
                "top_features": [
                    {"name": "Destination Port", "value": 443.0, "shap_impact": -0.089},
                    {"name": "Flow Bytes/s", "value": 450.0, "shap_impact": -0.071},
                    {"name": "Idle Max", "value": 77400000.0, "shap_impact": -0.065},
                ],
            },
            {
                "index": 58301,
                "label": "Bot",
                "anomaly_score": -0.038,
                "top_features": [
                    {"name": "Fwd IAT Mean", "value": 2300000.0, "shap_impact": -0.112},
                    {"name": "Active Mean", "value": 1800000.0, "shap_impact": -0.088},
                    {"name": "Subflow Fwd Bytes", "value": 240.0, "shap_impact": -0.074},
                ],
            },
            {
                "index": 91442,
                "label": "Infiltration",
                "anomaly_score": -0.029,
                "top_features": [
                    {"name": "Bwd Header Length", "value": 88.0, "shap_impact": -0.055},
                    {"name": "Avg Fwd Segment Size", "value": 1380.0, "shap_impact": -0.044},
                    {"name": "Min Packet Length", "value": 0.0, "shap_impact": -0.039},
                ],
            },
        ],
    }


# Simple in-memory session store and websocket manager for dev
SESSIONS: dict = {}
WS_CONNECTIONS: list[WebSocket] = []


def infer_attack_type(session_id: str, risk_score: float | None) -> str:
    """Return a demo attack label inferred from the current session risk."""
    if risk_score is None:
        return "Unknown"

    if risk_score >= 0.9:
        return "DDoS"
    if risk_score >= 0.75:
        return "Bot"
    if risk_score >= 0.55:
        return "PortScan"
    return "Infiltration"


@app.post("/api/auth/login")
async def login(request: Request):
    """Return a dummy JWT for any credentials (dev only)."""
    body = await request.json()
    email = body.get("email") or "demo@corp.com"
    # Dummy token (same structure used elsewhere)
    token = (
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9."
        + "eyJzdWIiOiJkZW1vX3VzZXJfMTIzIiwiZXhwIjoyMDQ5NjA5NjAwLCJlbWFpbCI6Ii"
        + email
        + "In0.dummy_signature"
    )
    return {"token": token}


@app.get("/api/session/{session_id}")
def get_session(session_id: str):
    # Return a minimal session object; fall back to demo values
    return {
        "session_id": session_id,
        "risk_score": SESSIONS.get(session_id, {}).get("risk_score", 0.05),
        "flags": SESSIONS.get(session_id, {}).get("flags", []),
        "guessed_attack": SESSIONS.get(session_id, {}).get("guessed_attack", "Unknown"),
    }

@app.get("/api/session/{session_id}/investigation")
def get_investigation(session_id: str):
    db = SessionLocal()
    try:
        inv = db.query(Investigation).filter(Investigation.session_id == session_id).order_by(Investigation.id.desc()).first()
        if inv:
            return {
                "decision": inv.decision,
                "confidence_score": inv.confidence_score,
                "reasoning_trace": inv.reasoning_trace,
                "latency_ms": inv.latency_ms,
                "timestamp": inv.timestamp
            }
        return {"error": "No investigation found"}
    finally:
        db.close()


@app.post("/api/signals")
async def accept_signals(request: Request):
    # Accept posted signals — dev: we just ack and optionally log
    payload = await request.json()
    print("[mock_api] received signals:", payload)
    return {"status": "ok"}


@app.websocket("/ws/sessions")
async def ws_sessions(ws: WebSocket):
    await ws.accept()
    WS_CONNECTIONS.append(ws)
    try:
        # Optionally send an initial welcome/risk update
        await ws.send_json({
            "type": "risk_update",
            "session_id": "demo_user_123",
            "risk_score": 0.02,
        })
        while True:
            # Keep connection open; echo received messages to stdout
            msg = await ws.receive_text()
            print("[mock_api/ws] recv:", msg)
    except WebSocketDisconnect:
        WS_CONNECTIONS.remove(ws)


@app.post("/mock/push")
async def mock_push(request: Request):
    """POST a JSON payload to broadcast to all connected WS clients.

    Example body: {"type":"risk_update","session_id":"demo_user_123","risk_score":0.5}
    """
    payload = await request.json()
    # Update session store if risk present
    sid = payload.get("session_id")
    risk_score = payload.get("risk_score")
    msg_type = payload.get("type")
    
    if msg_type == "session_terminated" or msg_type == "mfa_challenge":
        # Do not automatically broadcast these from mock requests anymore if we are using the agent,
        # but to keep the demo script working if it manually triggers them, we can allow it.
        pass

    if sid and risk_score is not None:
        guessed_attack = infer_attack_type(sid, float(risk_score))
        SESSIONS[sid] = {
            "risk_score": risk_score,
            "flags": payload.get("flags", []),
            "guessed_attack": guessed_attack,
        }

        attack_payload = {
            "type": "attack_guess",
            "session_id": sid,
            "guessed_attack": guessed_attack,
            "risk_score": risk_score,
        }
        for conn in list(WS_CONNECTIONS):
            try:
                await conn.send_json(attack_payload)
            except Exception:
                try:
                    WS_CONNECTIONS.remove(conn)
                except ValueError:
                    pass

        if float(risk_score) > 0.55:
            # Trigger LangGraph agent asynchronously
            asyncio.create_task(run_agent_investigation(sid, float(risk_score)))

    # Broadcast original payload
    for conn in list(WS_CONNECTIONS):
        try:
            await conn.send_json(payload)
        except Exception:
            try:
                WS_CONNECTIONS.remove(conn)
            except ValueError:
                pass

    return {"sent": True, "payload": payload}

async def run_agent_investigation(session_id: str, risk_score: float):
    # Notify clients that investigation started
    for conn in list(WS_CONNECTIONS):
        try:
            await conn.send_json({
                "type": "alert",
                "session_id": session_id,
                "action": "investigation_required",
                "details": "AI Agent investigating suspicious activity."
            })
        except Exception:
            pass

    # Run LangGraph
    # IP is mocked as client for demo since we don't track real IP in mock
    state = {
        "session_id": session_id,
        "ip_address": "192.0.2.100", 
        "risk_score": risk_score,
        "messages": []
    }
    
    # Offload the synchronous langgraph to a thread
    result = await asyncio.to_thread(agent_app.invoke, state)
    
    # Save to DB
    db = SessionLocal()
    try:
        inv = Investigation(
            session_id=session_id,
            signals_gathered=json.dumps({"ip": state["ip_address"], "risk_score": risk_score}),
            reasoning_trace=result["reasoning"],
            decision=result["decision"],
            confidence_score=result["confidence_score"],
            latency_ms=result["latency_ms"]
        )
        db.add(inv)
        db.commit()
    except Exception as e:
        print(f"Failed to save investigation: {e}")
    finally:
        db.close()

    # Execute action based on decision
    decision = result["decision"]
    action_type = None
    if decision == "mfa_challenge":
        action_type = "mfa_challenge"
    elif decision == "terminate":
        action_type = "session_terminated"
    elif decision == "flag_for_analyst":
        action_type = "alert"

    if action_type:
        payload = {"type": action_type, "session_id": session_id}
        if action_type == "alert":
            payload["action"] = "flag_for_analyst"
            payload["details"] = result["reasoning"]

        for conn in list(WS_CONNECTIONS):
            try:
                await conn.send_json(payload)
            except Exception:
                pass


@app.get("/health")
def health():
    return {"status": "ok", "explanations_file": str(EXPLANATIONS_PATH.exists())}


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8001)

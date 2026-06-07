import os
import httpx
from langchain_core.tools import tool

# Simple mock store references since the backend uses in-memory SESSIONS in mock_api.py
# We will inject these via state or just mock the logic inside tools for now.
# In a real app, these would query the database or the live session store.

@tool
def get_session_signals(session_id: str) -> str:
    """Fetch behavioral telemetry for the session."""
    # Mocking telemetry retrieval for the demo
    return f"Signals for {session_id}: mouse_velocity=high, keystroke_dwell=erratic, active_tab=True"

@tool
def get_attack_classification(session_id: str, risk_score: float) -> str:
    """Get the latest CipherWatch ML classification based on the risk score."""
    if risk_score >= 0.9:
        return "DDoS"
    if risk_score >= 0.75:
        return "Bot"
    if risk_score >= 0.55:
        return "PortScan"
    return "Infiltration"

@tool
def get_action_log(session_id: str) -> str:
    """Retrieve past events/actions for the session."""
    return f"Action log for {session_id}: [Session Started, Initial Login Success]"

@tool
def check_ip_reputation(ip_address: str) -> str:
    """Query AbuseIPDB for the session's IP reputation."""
    api_key = os.environ.get("ABUSEIPDB_API_KEY")
    if not api_key:
        return f"AbuseIPDB API key missing. Mock response: IP {ip_address} is clean."
    
    url = "https://api.abuseipdb.com/api/v2/check"
    headers = {
        "Accept": "application/json",
        "Key": api_key
    }
    params = {
        "ipAddress": ip_address,
        "maxAgeInDays": "90"
    }
    
    try:
        response = httpx.get(url, headers=headers, params=params, timeout=5.0)
        if response.status_code == 200:
            data = response.json().get("data", {})
            score = data.get("abuseConfidenceScore", 0)
            return f"AbuseIPDB confidence score for {ip_address}: {score}%"
        else:
            return f"AbuseIPDB error: {response.status_code}"
    except Exception as e:
        return f"AbuseIPDB request failed: {str(e)}"

import os
import json
import time
from typing import TypedDict, Annotated, Sequence
from langchain_core.messages import BaseMessage, HumanMessage, AIMessage, SystemMessage
from langgraph.graph import StateGraph, END, add_messages
from langchain_groq import ChatGroq
from pydantic import BaseModel, Field

from cipherwatch.agent.tools import (
    get_session_signals,
    get_attack_classification,
    get_action_log,
    check_ip_reputation
)

# Agent State definition
class AgentState(TypedDict):
    session_id: str
    ip_address: str
    risk_score: float
    messages: Annotated[Sequence[BaseMessage], add_messages]
    decision: str
    confidence_score: float
    reasoning: str
    latency_ms: int

# Define the structured output for the LLM decision
class InvestigationDecision(BaseModel):
    decision: str = Field(description="One of: 'allow', 'mfa_challenge', 'flag_for_analyst', 'terminate'")
    confidence_score: float = Field(description="Confidence score between 0.0 and 1.0")
    reasoning: str = Field(description="Detailed human-readable justification for the decision")

# Initialize the Groq model
# The API key should be picked up from os.environ["GROQ_API_KEY"] or loaded from .env
llm = ChatGroq(model="llama-3.3-70b-versatile", temperature=0)

tools = [
    get_session_signals,
    get_attack_classification,
    get_action_log,
    check_ip_reputation
]

# Create the agent tool executor (simplified for investigation only)
def gather_signals_node(state: AgentState):
    """Gathers all signals by invoking tools programmatically"""
    # In a full tool-calling setup, the LLM decides. Here we can optionally pre-fetch to speed up,
    # or bind tools to the LLM. Let's bind tools and have the LLM investigate.
    # To keep it reliable and structured as requested: "gather signals, reason over them"
    session_id = state["session_id"]
    risk_score = state["risk_score"]
    ip_address = state["ip_address"]
    
    signals = get_session_signals.invoke({"session_id": session_id})
    classification = get_attack_classification.invoke({"session_id": session_id, "risk_score": risk_score})
    action_log = get_action_log.invoke({"session_id": session_id})
    ip_rep = check_ip_reputation.invoke({"ip_address": ip_address})
    
    context_msg = f"""
    Investigation Context for Session {session_id}
    ---------------------------------------------
    Current Risk Score: {risk_score}
    Signals: {signals}
    ML Classification: {classification}
    Action Log: {action_log}
    IP Reputation ({ip_address}): {ip_rep}
    """
    return {"messages": [HumanMessage(content=context_msg)]}

def reason_and_decide_node(state: AgentState):
    """Uses LLM to reason over gathered context and make a decision"""
    system_prompt = """You are a senior security analyst agent for ThreatWatch.
    Review the investigation context and make a policy decision.
    Decisions must be one of:
    - 'allow': signals are explainable, no action needed
    - 'mfa_challenge': suspicious but not confirmed
    - 'flag_for_analyst': ambiguous evidence, requires human review
    - 'terminate': high confidence of active attack
    """
    
    structured_llm = llm.with_structured_output(InvestigationDecision)
    
    messages = [SystemMessage(content=system_prompt)] + list(state["messages"])
    
    start_time = time.time()
    result = structured_llm.invoke(messages)
    latency_ms = int((time.time() - start_time) * 1000)
    
    return {
        "decision": result.decision,
        "confidence_score": result.confidence_score,
        "reasoning": result.reasoning,
        "latency_ms": latency_ms
    }

# Build the graph
workflow = StateGraph(AgentState)

workflow.add_node("gather_signals", gather_signals_node)
workflow.add_node("reason_and_decide", reason_and_decide_node)

workflow.set_entry_point("gather_signals")
workflow.add_edge("gather_signals", "reason_and_decide")
workflow.add_edge("reason_and_decide", END)

# Compile graph
app = workflow.compile()

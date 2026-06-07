import os
from sqlalchemy import create_engine, Column, String, Float, Integer, DateTime, Text, JSON
from sqlalchemy.orm import declarative_base, sessionmaker
from datetime import datetime, timezone

# We try to connect to the postgres container if available, else fallback to sqlite for local dev
DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql://civ:civ@localhost:5432/civ")
try:
    engine = create_engine(DATABASE_URL)
    engine.connect()
except Exception:
    # Fallback to local sqlite
    engine = create_engine("sqlite:///./civ_local.db")

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

class Investigation(Base):
    __tablename__ = "investigations"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String, index=True)
    signals_gathered = Column(JSON)
    reasoning_trace = Column(Text)
    decision = Column(String)
    confidence_score = Column(Float)
    latency_ms = Column(Integer)
    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc))

# Create tables
Base.metadata.create_all(bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

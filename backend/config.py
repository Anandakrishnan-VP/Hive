import os
from typing import Optional
from pydantic_settings import BaseSettings, SettingsConfigDict

# Load .env file explicitly if it exists
load_dotenv_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
if os.path.exists(load_dotenv_path):
    from dotenv import load_dotenv
    load_dotenv(load_dotenv_path)

class Settings(BaseSettings):
    # App environment (development | production)
    ENVIRONMENT: str = "development"

    # LLM configuration
    GROQ_API_KEY: Optional[str] = None
    GEMINI_API_KEY: Optional[str] = None
    CEREBRAS_API_KEY: Optional[str] = None
    MODEL_NAME: str = "groq/openai/gpt-oss-120b"
    
    # Agent-specific models
    SUPERVISOR_MODEL: str = "groq/openai/gpt-oss-120b"
    RESEARCHER_MODEL: str = "groq/qwen/qwen3.8-27b"
    CODER_MODEL: str = "groq/openai/gpt-oss-120b"
    WRITER_MODEL: str = "groq/openai/gpt-oss-120b"
    CRITIC_MODEL: str = "groq/openai/gpt-oss-20b"
    
    # Tool keys
    TAVILY_API_KEY: Optional[str] = None
    E2B_API_KEY: Optional[str] = None
    
    # Observability
    LANGSMITH_API_KEY: Optional[str] = None
    LANGSMITH_PROJECT: str = "multi-agent-system"
    
    # Databases & Checkpointing
    DATABASE_URL: Optional[str] = None
    
    # Auth
    SUPABASE_URL: Optional[str] = None
    SUPABASE_JWT_SECRET: Optional[str] = None
    
    # Graph guards
    MAX_STEPS: int = 15


    # Load from .env file
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()

# Setup LangSmith tracing automatically if API key is provided
if settings.LANGSMITH_API_KEY:
    os.environ["LANGCHAIN_TRACING_V2"] = "true"
    os.environ["LANGCHAIN_API_KEY"] = settings.LANGSMITH_API_KEY
    os.environ["LANGCHAIN_PROJECT"] = settings.LANGSMITH_PROJECT

# Compute dynamic feature flags
USE_POSTGRES = bool(settings.DATABASE_URL)

# Enforce Postgres in production
if settings.ENVIRONMENT == "production" and not USE_POSTGRES:
    raise ValueError("DATABASE_URL must be configured when ENVIRONMENT is set to 'production'!")

# Output for SQLite fallback if not using Postgres
SQLITE_DB_URL = "sqlite:///./hive.db"
DATABASE_URL_RESOLVED = settings.DATABASE_URL if USE_POSTGRES else SQLITE_DB_URL

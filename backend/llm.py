import os
from typing import Optional, List, Any, Tuple
from backend.config import settings

KNOWN_PROVIDERS = {"groq", "gemini", "google", "cerebras"}


def _parse_model_spec(model_name: str) -> Tuple[str, str]:
    """Parses a configured model string into (provider, actual_model)."""
    provider = "groq"
    actual_model = model_name

    if "/" in model_name:
        prefix, rest = model_name.split("/", 1)
        if prefix.lower() in KNOWN_PROVIDERS:
            provider = prefix.lower()
            actual_model = rest
        elif "gemini" in model_name.lower():
            provider = "gemini"
    elif "gemini" in model_name.lower():
        provider = "gemini"

    return provider, actual_model


def _build_chat_model(provider: str, actual_model: str, agent_name: Optional[str], temperature: float):
    """Instantiates the provider-specific LangChain chat model."""
    if provider == "groq":
        if not settings.GROQ_API_KEY or not settings.GROQ_API_KEY.strip():
            raise ValueError(
                f"GROQ_API_KEY is missing. Required for agent '{agent_name or 'default'}' ({actual_model})."
            )
        try:
            from langchain_groq import ChatGroq
        except ImportError:
            raise ImportError(
                "The 'langchain-groq' package is required to use Groq API. "
                "Please run: pip install langchain-groq"
            )
        return ChatGroq(
            model=actual_model,
            groq_api_key=settings.GROQ_API_KEY,
            temperature=temperature
        )

    elif provider in ("gemini", "google"):
        api_key = settings.GEMINI_API_KEY or os.environ.get("GOOGLE_API_KEY") or os.environ.get("GEMINI_API_KEY")
        if not api_key:
            raise ValueError(
                f"GEMINI_API_KEY / GOOGLE_API_KEY is missing. Required for agent '{agent_name or 'default'}' ({actual_model})."
            )
        try:
            from langchain_google_genai import ChatGoogleGenerativeAI
        except ImportError:
            raise ImportError(
                "The 'langchain-google-genai' package is required to use Google/Gemini API. "
                "Please run: pip install langchain-google-genai"
            )
        return ChatGoogleGenerativeAI(
            model=actual_model,
            api_key=api_key,
            temperature=temperature
        )
    elif provider == "cerebras":
        api_key = settings.CEREBRAS_API_KEY or os.environ.get("CEREBRAS_API_KEY")
        if not api_key:
            raise ValueError(
                f"CEREBRAS_API_KEY is missing. Required for agent '{agent_name or 'default'}' ({actual_model})."
            )
        try:
            from langchain_openai import ChatOpenAI
        except ImportError:
            raise ImportError(
                "The 'langchain-openai' package is required to use Cerebras API. "
                "Please run: pip install langchain-openai"
            )
        return ChatOpenAI(
            model=actual_model,
            api_key=api_key,
            base_url="https://api.cerebras.ai/v1",
            temperature=temperature
        )
    else:
        raise ValueError(f"Unsupported provider: {provider}")


def _build_fallbacks(primary_provider: str, primary_model: str, agent_name: Optional[str], temperature: float) -> List[Any]:
    """Builds a fallback chain across separate Groq TPM buckets and Gemini (emergency only)."""
    fallbacks = []

    if primary_provider == "groq":
        # Secondary Groq model on a separate 8K TPM bucket
        secondary_groq = "openai/gpt-oss-120b" if primary_model != "openai/gpt-oss-120b" else "openai/gpt-oss-20b"
        try:
            fallbacks.append(_build_chat_model("groq", secondary_groq, agent_name, temperature))
        except Exception:
            pass

        # Emergency Gemini fallback if Groq hits 413 (oversized payload) or 429 (rate limit)
        gemini_key = settings.GEMINI_API_KEY or os.environ.get("GOOGLE_API_KEY") or os.environ.get("GEMINI_API_KEY")
        if gemini_key and gemini_key.strip():
            try:
                fallbacks.append(_build_chat_model("gemini", "gemini-2.5-flash", agent_name, temperature))
            except Exception:
                pass

    return fallbacks


def get_llm(agent_name: Optional[str] = None, temperature: float = 0.1, tools: Optional[List[Any]] = None):
    """
    Dynamically loads and returns the configured Chat LLM for a specific agent,
    wrapped with automatic fallbacks so 413/429 rate-limit errors recover cleanly.
    """
    model_name = settings.MODEL_NAME
    if agent_name:
        agent_key = f"{agent_name.upper()}_MODEL"
        model_name = getattr(settings, agent_key, settings.MODEL_NAME)

    provider, actual_model = _parse_model_spec(model_name)
    primary = _build_chat_model(provider, actual_model, agent_name, temperature)
    fallbacks = _build_fallbacks(provider, actual_model, agent_name, temperature)

    if tools:
        primary = primary.bind_tools(tools)
        fallbacks = [fb.bind_tools(tools) for fb in fallbacks]

    if fallbacks:
        return primary.with_fallbacks(fallbacks)
    return primary


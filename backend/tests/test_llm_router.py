from langchain_core.runnables.fallbacks import RunnableWithFallbacks
from backend.llm import _parse_model_spec, get_llm
from backend.tools.search import web_search


def test_parse_model_spec_handles_prefixed_and_unprefixed_groq_models():
    assert _parse_model_spec("groq/openai/gpt-oss-120b") == ("groq", "openai/gpt-oss-120b")
    assert _parse_model_spec("groq/qwen/qwen3.8-27b") == ("groq", "qwen/qwen3.8-27b")
    assert _parse_model_spec("openai/gpt-oss-120b") == ("groq", "openai/gpt-oss-120b")
    assert _parse_model_spec("qwen/qwen3.8-27b") == ("groq", "qwen/qwen3.8-27b")
    assert _parse_model_spec("gemini/gemini-2.5-flash") == ("gemini", "gemini-2.5-flash")
    assert _parse_model_spec("cerebras/gpt-oss-120b") == ("cerebras", "gpt-oss-120b")


def test_get_llm_wraps_groq_with_fallbacks_and_tools():
    llm = get_llm("supervisor")
    assert isinstance(llm, RunnableWithFallbacks)

    llm_tools = get_llm("researcher", tools=[web_search])
    assert isinstance(llm_tools, RunnableWithFallbacks)

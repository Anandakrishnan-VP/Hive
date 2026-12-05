from unittest.mock import patch
from langchain_core.runnables import RunnableLambda
from langchain_core.runnables.fallbacks import RunnableWithFallbacks
from backend.llm import _parse_model_spec, get_llm
from backend.tools.search import web_search


class _FakeChatModel(RunnableLambda):
    def __init__(self, provider: str, model: str):
        super().__init__(lambda x: x)
        self.provider = provider
        self.model_id = model
        self.bound_tools = None

    def bind_tools(self, tools):
        clone = _FakeChatModel(self.provider, self.model_id)
        clone.bound_tools = tools
        return clone


def test_parse_model_spec_handles_prefixed_and_unprefixed_groq_models():
    assert _parse_model_spec("groq/openai/gpt-oss-120b") == ("groq", "openai/gpt-oss-120b")
    assert _parse_model_spec("groq/qwen/qwen3.8-27b") == ("groq", "qwen/qwen3.8-27b")
    assert _parse_model_spec("openai/gpt-oss-120b") == ("groq", "openai/gpt-oss-120b")
    assert _parse_model_spec("qwen/qwen3.8-27b") == ("groq", "qwen/qwen3.8-27b")
    assert _parse_model_spec("gemini/gemini-2.5-flash") == ("gemini", "gemini-2.5-flash")
    assert _parse_model_spec("cerebras/gpt-oss-120b") == ("cerebras", "gpt-oss-120b")


def test_get_llm_wraps_groq_with_fallbacks_and_tools():
    def fake_builder(provider, actual_model, agent_name, temperature):
        return _FakeChatModel(provider, actual_model)

    with patch("backend.llm._build_chat_model", side_effect=fake_builder):
        llm = get_llm("supervisor")
        assert isinstance(llm, RunnableWithFallbacks)
        assert llm.runnable.model_id == "openai/gpt-oss-120b"
        assert llm.fallbacks[0].model_id == "openai/gpt-oss-20b"

        llm_tools = get_llm("researcher", tools=[web_search])
        assert isinstance(llm_tools, RunnableWithFallbacks)
        assert llm_tools.runnable.bound_tools == [web_search]
        assert all(fb.bound_tools == [web_search] for fb in llm_tools.fallbacks)

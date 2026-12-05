import json
from types import SimpleNamespace
from unittest.mock import patch
from langgraph.graph import END
from backend.graph.builder import route_next, critic_gate
from backend.agents.writer import writer


def test_route_next_guards_and_valid_routes():
    assert route_next({"step_count": 0, "current_agent": "researcher"}) == "researcher"
    assert route_next({"step_count": 0, "current_agent": "END"}) == END
    assert route_next({"step_count": 0, "current_agent": "unknown"}) == END
    assert route_next({"step_count": 999, "current_agent": "researcher"}) == END


def test_critic_gate_pass_retry_and_budget():
    assert critic_gate({"step_count": 3, "agent_outputs": {"critic": json.dumps({"passed": True})}}) == END
    assert critic_gate({"step_count": 3, "agent_outputs": {"critic": json.dumps({"passed": False}), "critic_retries": "1"}}) == "writer"
    assert critic_gate({"step_count": 3, "agent_outputs": {"critic": json.dumps({"passed": False}), "critic_retries": "2"}}) == END


def test_writer_receives_critic_feedback_on_revision():
    captured_messages = []

    class FakeLLM:
        def invoke(self, messages):
            captured_messages.extend(messages)
            return SimpleNamespace(content="# Improved Draft", usage_metadata={"input_tokens": 50, "output_tokens": 20, "total_tokens": 70})

    state = {
        "task": "Compare Next.js vs Remix",
        "step_count": 4,
        "agent_outputs": {
            "researcher": '{"findings": ["fact 1"], "sources": ["https://example.com"]}',
            "writer": "# Old Draft",
            "critic": json.dumps({
                "score": 5,
                "passed": False,
                "issues": ["Missing cost comparison"],
                "suggestion": "Add a deployment cost table",
            }),
        },
        "token_usage": {},
    }

    with patch("backend.agents.writer.get_llm", return_value=FakeLLM()):
        result = writer(state)

    human_prompt = captured_messages[-1].content
    assert "Missing cost comparison" in human_prompt
    assert "Add a deployment cost table" in human_prompt
    assert "# Old Draft" in human_prompt
    assert result["agent_outputs"]["writer"] == "# Improved Draft"
    assert result["token_usage"]["total_tokens"] == 70

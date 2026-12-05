from types import SimpleNamespace
from backend.schemas.agents import SupervisorDecision, ResearchFindings, CodeResult, CriticReview
from backend.utils.parsing import extract_json_text, parse_structured_output, accumulate_token_usage


def test_extract_json_text_strips_fences_and_prose():
    raw = 'Sure! Here is the decision:\n```json\n{"next_agent": "researcher", "task_plan": ["search"], "instruction": "go"}\n```\nHope that helps.'
    cleaned = extract_json_text(raw)
    assert cleaned.startswith("{")
    assert cleaned.endswith("}")


def test_parse_structured_output_coerces_types_and_literals():
    raw = "{'score': '8', 'passed': false, 'issues': ['missing url'], 'suggestion': 'add citations'}"
    review = parse_structured_output(raw, CriticReview)
    assert review.score == 8
    assert review.passed is False
    assert review.issues == ["missing url"]


def test_parse_supervisor_and_research_and_code_schemas():
    sup = parse_structured_output('{"next_agent": "writer", "task_plan": [1, 2], "instruction": "write"}', SupervisorDecision)
    assert sup.next_agent == "writer"
    assert sup.task_plan == ["1", "2"]

    res = parse_structured_output('{"findings": ["fact"], "sources": ["https://example.com"], "confidence": 0.9}', ResearchFindings)
    assert res.confidence == 0.9

    code = parse_structured_output('{"code": "print(1)", "output": "1", "explanation": "prints 1"}', CodeResult)
    assert code.output == "1"


def test_accumulate_token_usage_from_usage_metadata():
    msg = SimpleNamespace(usage_metadata={"input_tokens": 1000, "output_tokens": 500, "total_tokens": 1500})
    usage = accumulate_token_usage(None, [msg], "groq/openai/gpt-oss-120b")
    assert usage["input_tokens"] == 1000
    assert usage["output_tokens"] == 500
    assert usage["total_tokens"] == 1500
    assert usage["estimated_cost_usd"] > 0.0

import ast
import json
from typing import Any, Dict, Type, TypeVar
from pydantic import BaseModel

T = TypeVar("T", bound=BaseModel)


def extract_json_text(raw: str) -> str:
    """Strips markdown fences and extracts the outermost JSON object if extra prose surrounds it."""
    text = (raw or "").strip()
    if text.startswith("```json"):
        text = text[7:]
    elif text.startswith("```"):
        text = text[3:]
    if text.endswith("```"):
        text = text[:-3]
    text = text.strip()

    if not text.startswith("{"):
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1 and end > start:
            text = text[start : end + 1]

    return text.strip()


def parse_structured_output(raw: str, schema: Type[T]) -> T:
    """Parses LLM text output into a validated Pydantic model with Python-literal fallback."""
    cleaned = extract_json_text(raw)
    try:
        data = json.loads(cleaned)
    except Exception as json_err:
        try:
            python_text = (
                cleaned.replace("true", "True")
                .replace("false", "False")
                .replace("null", "None")
            )
            data = ast.literal_eval(python_text)
        except Exception:
            raise json_err

    if not isinstance(data, dict):
        raise ValueError(f"Expected JSON object for {schema.__name__}, got {type(data).__name__}")

    return schema.model_validate(data)


def extract_token_usage(message: Any) -> Dict[str, int]:
    """Extracts input, output, and total token counts from a LangChain AIMessage safely."""
    if message is None:
        return {"input_tokens": 0, "output_tokens": 0, "total_tokens": 0}

    usage = getattr(message, "usage_metadata", None)
    if isinstance(usage, dict) and (usage.get("input_tokens") or usage.get("output_tokens")):
        inp = int(usage.get("input_tokens") or 0)
        out = int(usage.get("output_tokens") or 0)
        tot = int(usage.get("total_tokens") or (inp + out))
        return {"input_tokens": inp, "output_tokens": out, "total_tokens": tot}

    resp_meta = getattr(message, "response_metadata", None)
    if isinstance(resp_meta, dict):
        token_usage = resp_meta.get("token_usage") or resp_meta.get("usage") or {}
        if isinstance(token_usage, dict):
            inp = int(token_usage.get("prompt_tokens") or token_usage.get("input_tokens") or 0)
            out = int(token_usage.get("completion_tokens") or token_usage.get("output_tokens") or 0)
            tot = int(token_usage.get("total_tokens") or (inp + out))
            return {"input_tokens": inp, "output_tokens": out, "total_tokens": tot}

    return {"input_tokens": 0, "output_tokens": 0, "total_tokens": 0}


# Approximate blended per-1M token pricing (USD) for telemetry estimation
_MODEL_PRICING_PER_1M = {
    "gpt-oss-120b": (0.15, 0.75),
    "gpt-oss-20b": (0.10, 0.50),
    "qwen3.8-27b": (0.20, 0.60),
    "gemini-2.5-flash": (0.15, 0.60),
}


def estimate_cost_usd(input_tokens: int, output_tokens: int, model_hint: str = "") -> float:
    """Estimates USD cost from token counts using configured model pricing heuristics."""
    hint = (model_hint or "").lower()
    in_rate, out_rate = (0.15, 0.60)
    for key, rates in _MODEL_PRICING_PER_1M.items():
        if key in hint:
            in_rate, out_rate = rates
            break
    cost = (input_tokens / 1_000_000.0) * in_rate + (output_tokens / 1_000_000.0) * out_rate
    return round(cost, 6)


def accumulate_token_usage(
    existing_usage: Any,
    messages: list,
    model_hint: str = "",
) -> Dict[str, Any]:
    """Accumulates token counts and estimated USD cost from new LLM AIMessages."""
    base = dict(existing_usage) if isinstance(existing_usage, dict) else {}
    total_in = int(base.get("input_tokens", 0))
    total_out = int(base.get("output_tokens", 0))
    total_cost = float(base.get("estimated_cost_usd", 0.0))

    for msg in messages:
        usage = extract_token_usage(msg)
        inp = usage["input_tokens"]
        out = usage["output_tokens"]
        if inp or out:
            total_in += inp
            total_out += out
            total_cost += estimate_cost_usd(inp, out, model_hint)

    return {
        "input_tokens": total_in,
        "output_tokens": total_out,
        "total_tokens": total_in + total_out,
        "estimated_cost_usd": round(total_cost, 6),
    }

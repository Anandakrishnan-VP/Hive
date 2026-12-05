import json
from backend.agents.state import AgentState
from backend.config import settings
from backend.tools.search import web_search
from backend.llm import get_llm
from backend.schemas.agents import ResearchFindings
from backend.utils.parsing import parse_structured_output, extract_json_text, accumulate_token_usage
from langchain_core.messages import SystemMessage, HumanMessage, ToolMessage, AIMessage


def _compact_older_tool_messages(messages: list, max_total_chars: int = 14000) -> None:
    """Compresses older ToolMessages in place only when total context approaches TPM limits."""
    total_chars = sum(len(str(getattr(m, "content", ""))) for m in messages)
    if total_chars <= max_total_chars:
        return

    tool_indices = [i for i, m in enumerate(messages) if isinstance(m, ToolMessage)]
    for idx in tool_indices[:-1]:
        content = str(messages[idx].content)
        if len(content) > 900:
            messages[idx].content = content[:900] + "\n...[older search details trimmed for context budget]"


def researcher(state: AgentState) -> dict:
    """Researcher agent that searches the web to answer research queries and updates state."""
    try:
        llm = get_llm(agent_name="researcher", temperature=0.2)
        llm_with_tools = get_llm(agent_name="researcher", temperature=0.2, tools=[web_search])

        system_prompt = (
            "You are a research specialist. Given a task, use web_search to find accurate, "
            "up-to-date information. Return a structured JSON with:\n"
            "{\n"
            "  \"findings\": [...],\n"
            "  \"sources\": [\"https://... (exact URLs from web_search results)\"],\n"
            "  \"confidence\": 0.0-1.0\n"
            "}\n"
            "Ensure you output ONLY a valid JSON object. Do not include markdown code block formatting (like ```json) in your final response if possible, or make sure the text contains just the JSON object."
        )

        instruction = state.get("agent_outputs", {}).get("supervisor_instruction")
        if not instruction:
            instruction = state["task"]

        messages = [
            SystemMessage(content=system_prompt),
            HumanMessage(content=instruction),
        ]

        step_tool_calls = []
        ai_responses = []

        for _ in range(3):
            _compact_older_tool_messages(messages)
            response = llm_with_tools.invoke(messages)
            messages.append(response)
            if isinstance(response, AIMessage):
                ai_responses.append(response)

            if not response.tool_calls:
                break

            for tc in response.tool_calls:
                tool_name = tc["name"]
                tool_args = tc["args"]
                tool_id = tc["id"]

                if tool_name == "web_search":
                    result = web_search.invoke(tool_args)
                else:
                    result = json.dumps({"error": f"Unknown tool: {tool_name}"})

                step_tool_calls.append({
                    "type": "tool_call",
                    "agent": "researcher",
                    "data": {
                        "tool": tool_name,
                        "args": tool_args,
                        "result": result,
                    },
                    "step": state.get("step_count", 0) + 1,
                })

                messages.append(ToolMessage(content=result, tool_call_id=tool_id))

        if messages and isinstance(messages[-1], ToolMessage):
            _compact_older_tool_messages(messages)
            messages.append(HumanMessage(content=(
                "You have executed the tools. Now, synthesize the results and return the final JSON response "
                "in the required format (with findings, sources, confidence keys). Do not call any more tools."
            )))
            response = llm.invoke(messages)
            messages.append(response)
            if isinstance(response, AIMessage):
                ai_responses.append(response)

        final_text = messages[-1].content if messages else ""
        try:
            validated = parse_structured_output(final_text, ResearchFindings)
            output_json = validated.model_dump_json()
        except Exception:
            output_json = extract_json_text(final_text)

        agent_outputs = dict(state.get("agent_outputs", {}))
        agent_outputs["researcher"] = output_json

        tool_calls = list(state.get("tool_calls", []))
        tool_calls.extend(step_tool_calls)

        token_usage = accumulate_token_usage(
            state.get("token_usage"), ai_responses, settings.RESEARCHER_MODEL
        )

        return {
            "agent_outputs": agent_outputs,
            "tool_calls": tool_calls,
            "step_count": state.get("step_count", 0) + 1,
            "current_agent": "researcher",
            "token_usage": token_usage,
        }
    except Exception as e:
        error_msg = f"Researcher failed: {str(e)}"
        agent_outputs = dict(state.get("agent_outputs", {}))
        agent_outputs["researcher"] = json.dumps({
            "findings": [f"Error: {str(e)}"],
            "sources": [],
            "confidence": 0.0,
        })
        error_log = list(state.get("error_log", []))
        error_log.append(error_msg)
        return {
            "agent_outputs": agent_outputs,
            "error_log": error_log,
            "step_count": state.get("step_count", 0) + 1,
            "current_agent": "researcher",
        }

import json
from backend.agents.state import AgentState
from backend.config import settings
from backend.tools.code_exec import execute_python
from backend.llm import get_llm
from backend.schemas.agents import CodeResult
from backend.utils.parsing import parse_structured_output, extract_json_text, accumulate_token_usage
from langchain_core.messages import SystemMessage, HumanMessage, ToolMessage, AIMessage


def coder(state: AgentState) -> dict:
    """Coder agent that writes and executes Python code inside E2B sandbox to complete the task."""
    try:
        llm = get_llm(agent_name="coder", temperature=0.2)
        llm_with_tools = get_llm(agent_name="coder", temperature=0.2, tools=[execute_python])

        system_prompt = (
            "You are a software engineer. Write clean, working Python code for the given task. "
            "Always execute your code to verify it works using the execute_python tool. "
            "Once you verify the execution, return a JSON response in the following format:\n"
            "{\n"
            "  \"code\": \"python code here\",\n"
            "  \"output\": \"output of running the code\",\n"
            "  \"explanation\": \"explanation of the code and output\"\n"
            "}\n"
            "Ensure you output ONLY the valid JSON object. Do not wrap in markdown code blocks."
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

        for _ in range(5):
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

                if tool_name == "execute_python":
                    code_to_run = tool_args.get("code") if isinstance(tool_args, dict) else tool_args
                    result = execute_python.invoke({"code": code_to_run})
                else:
                    result = json.dumps({"stdout": "", "stderr": f"Unknown tool: {tool_name}", "success": False})

                step_tool_calls.append({
                    "type": "tool_call",
                    "agent": "coder",
                    "data": {
                        "tool": tool_name,
                        "args": tool_args,
                        "result": result,
                    },
                    "step": state.get("step_count", 0) + 1,
                })

                bounded_result = result if len(result) <= 4000 else result[:4000] + "\n...[output truncated]"
                messages.append(ToolMessage(content=bounded_result, tool_call_id=tool_id))

        if messages and isinstance(messages[-1], ToolMessage):
            messages.append(HumanMessage(content=(
                "You have executed the tools. Now, synthesize the results and return the final JSON response "
                "in the required format (with code, output, explanation keys). Do not call any more tools."
            )))
            response = llm.invoke(messages)
            messages.append(response)
            if isinstance(response, AIMessage):
                ai_responses.append(response)

        final_text = messages[-1].content if messages else ""
        try:
            validated = parse_structured_output(final_text, CodeResult)
            output_json = validated.model_dump_json()
        except Exception:
            output_json = extract_json_text(final_text)

        agent_outputs = dict(state.get("agent_outputs", {}))
        agent_outputs["coder"] = output_json

        tool_calls = list(state.get("tool_calls", []))
        tool_calls.extend(step_tool_calls)

        token_usage = accumulate_token_usage(
            state.get("token_usage"), ai_responses, settings.CODER_MODEL
        )

        return {
            "agent_outputs": agent_outputs,
            "tool_calls": tool_calls,
            "step_count": state.get("step_count", 0) + 1,
            "current_agent": "coder",
            "token_usage": token_usage,
        }
    except Exception as e:
        error_msg = f"Coder failed: {str(e)}"
        agent_outputs = dict(state.get("agent_outputs", {}))
        agent_outputs["coder"] = json.dumps({
            "code": "",
            "output": f"Error: {str(e)}",
            "explanation": "Cannot run coder.",
        })
        error_log = list(state.get("error_log", []))
        error_log.append(error_msg)
        return {
            "agent_outputs": agent_outputs,
            "error_log": error_log,
            "step_count": state.get("step_count", 0) + 1,
            "current_agent": "coder",
        }

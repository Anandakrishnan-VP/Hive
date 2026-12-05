import json
from backend.agents.state import AgentState
from backend.config import settings
from backend.llm import get_llm
from backend.schemas.agents import SupervisorDecision
from backend.utils.parsing import parse_structured_output, accumulate_token_usage
from langchain_core.messages import SystemMessage, HumanMessage
from langchain_core.runnables import RunnableConfig


def supervisor(state: AgentState, config: RunnableConfig = None) -> dict:
    """Supervisor agent that orchestrates the flow of work, plans tasks, and routes to specialists."""
    system_prompt = (
        "You are an orchestrator (Supervisor) for a multi-agent system. Given a user task, "
        "create a step-by-step plan and decide which specialist to call next. "
        "Specialists available:\n"
        "- researcher: finds information from the web. Use this agent first to collect data.\n"
        "- coder: writes and executes Python code. Use this agent ONLY if the user's prompt explicitly asks to write, debug, analyze, or run programming code, or for complex math. DO NOT use for standard informational research, comparisons, or text-only reports.\n"
        "- writer: produces structured, long-form content in markdown. Use this agent after collecting research/code outputs.\n"
        "- critic: reviews the writer's draft against the original task to ensure quality.\n\n"
        "You must return ONLY a valid JSON object in this format:\n"
        "{\n"
        "  \"next_agent\": \"researcher\" | \"coder\" | \"writer\" | \"critic\" | \"END\",\n"
        "  \"task_plan\": [\"step1\", \"step2\", ...],\n"
        "  \"instruction\": \"specific instruction for the next agent\"\n"
        "}\n\n"
        "Rules:\n"
        "1. Return 'END' as next_agent when the task is fully complete and has passed review.\n"
        "2. Keep the instruction detailed and clear for the worker.\n"
        "3. Output ONLY valid JSON, do not wrap in markdown tags like ```json."
    )

    agent_outputs = state.get("agent_outputs", {})
    history_str = ""
    for agent, output in agent_outputs.items():
        if agent not in ("supervisor_instruction", "human_feedback"):
            history_str += f"### Output from [{agent}]:\n{output[:3000]}\n\n"

    from backend.agents.feedback_store import log_debug, retrieve_feedback

    log_debug(f"supervisor: supervisor node executing. config is: {config}")
    human_feedback = ""
    run_id = None
    if config:
        if hasattr(config, "get"):
            run_id = config.get("configurable", {}).get("thread_id")
        elif hasattr(config, "configurable"):
            run_id = getattr(config, "configurable", {}).get("thread_id")

    if run_id:
        human_feedback = retrieve_feedback(run_id)

    if not human_feedback:
        human_feedback = agent_outputs.get("human_feedback", "")

    updated_task = state.get("task", "")
    if human_feedback:
        if f"[Steering Adjustment]: {human_feedback}" not in updated_task:
            updated_task = f"{updated_task}\n[Steering Adjustment]: {human_feedback}"
            log_debug(f"supervisor: updated task description to: {updated_task}")

    plan_str = f"Current Plan: {json.dumps(state.get('task_plan', []))}\n" if state.get("task_plan") else ""

    prompt = f"Original User Goal: {updated_task}\n\n"
    if human_feedback:
        prompt += (
            f"### IMPORTANT: USER INTERVENTION / STEERING GUIDANCE\n"
            f"The user has interrupted the process and provided this steering feedback:\n"
            f"\"{human_feedback}\"\n"
            f"You MUST adjust your plan, instructions, and next agent selection to address this guidance immediately.\n\n"
        )

    prompt += (
        f"{plan_str}"
        f"Here is the history of work completed so far:\n"
        f"{history_str if history_str else 'No work has been done yet.'}\n\n"
        f"Decide who should execute the next step."
    )

    messages = [
        SystemMessage(content=system_prompt),
        HumanMessage(content=prompt),
    ]

    try:
        llm = get_llm(agent_name="supervisor", temperature=0.1)
        response = llm.invoke(messages)
        decision = parse_structured_output(response.content, SupervisorDecision)

        updated_outputs = dict(agent_outputs)
        updated_outputs["supervisor_instruction"] = decision.instruction

        if "human_feedback" in updated_outputs:
            updated_outputs["human_feedback"] = ""

        current_plan = list(state.get("task_plan", []))
        if not current_plan and decision.task_plan:
            current_plan = decision.task_plan

        token_usage = accumulate_token_usage(
            state.get("token_usage"), [response], settings.SUPERVISOR_MODEL
        )

        return {
            "task": updated_task,
            "current_agent": decision.next_agent,
            "task_plan": current_plan,
            "agent_outputs": updated_outputs,
            "step_count": state.get("step_count", 0) + 1,
            "token_usage": token_usage,
        }

    except Exception as e:
        error_log = list(state.get("error_log", []))
        error_log.append(f"Supervisor failed to parse decision: {str(e)}")
        return {
            "current_agent": "END",
            "error_log": error_log,
            "step_count": state.get("step_count", 0) + 1,
        }

from backend.agents.state import AgentState
from backend.config import settings
from backend.llm import get_llm
from backend.schemas.agents import CriticReview
from backend.utils.parsing import parse_structured_output, accumulate_token_usage
from langchain_core.messages import SystemMessage, HumanMessage


def writer(state: AgentState) -> dict:
    """Writer agent that compiles research and code findings (plus Critic revision feedback) into a markdown report."""
    system_prompt = (
        "You are a technical writer. Using the research and code provided, write "
        "high-quality, structured content. Format in clean markdown. "
        "Always include: introduction, main sections with headers, code blocks where "
        "relevant, and a conclusion. Cite sources/URLs if they are present in the research findings."
    )

    agent_outputs = state.get("agent_outputs", {})
    researcher_data = agent_outputs.get("researcher", "")
    coder_data = agent_outputs.get("coder", "")
    previous_draft = agent_outputs.get("writer", "")
    critic_raw = agent_outputs.get("critic", "")
    instruction = agent_outputs.get("supervisor_instruction", state["task"])

    context = f"User Goal/Topic: {state['task']}\n"
    context += f"Writer Instruction: {instruction}\n\n"

    if researcher_data:
        context += f"### Research Findings (JSON format):\n{researcher_data}\n\n"
    if coder_data:
        context += f"### Coding Findings (JSON format):\n{coder_data}\n\n"

    # Inject Critic revision guidance when looping back from a failed QA review
    if critic_raw and previous_draft:
        try:
            review = parse_structured_output(critic_raw, CriticReview)
            if not review.passed:
                issues_text = "\n".join(f"- {issue}" for issue in review.issues)
                context += (
                    "### REVISION REQUIRED — CRITIC FEEDBACK\n"
                    f"Your previous draft scored {review.score}/10 and failed quality review.\n"
                )
                if issues_text:
                    context += f"Issues identified:\n{issues_text}\n"
                if review.suggestion:
                    context += f"Required improvement: {review.suggestion}\n"
                context += f"\nPrevious Draft (revise and improve this):\n{previous_draft[:6000]}\n\n"
        except Exception:
            pass

    messages = [
        SystemMessage(content=system_prompt),
        HumanMessage(content=context),
    ]

    try:
        llm = get_llm(agent_name="writer", temperature=0.7)
        response = llm.invoke(messages)
        draft = response.content.strip()

        updated_outputs = dict(agent_outputs)
        updated_outputs["writer"] = draft

        token_usage = accumulate_token_usage(
            state.get("token_usage"), [response], settings.WRITER_MODEL
        )

        return {
            "agent_outputs": updated_outputs,
            "step_count": state.get("step_count", 0) + 1,
            "current_agent": "writer",
            "token_usage": token_usage,
        }
    except Exception as e:
        error_log = list(state.get("error_log", []))
        error_log.append(f"Writer failed: {str(e)}")

        updated_outputs = dict(agent_outputs)
        updated_outputs["writer"] = f"Writer failed to generate content due to: {str(e)}"

        return {
            "agent_outputs": updated_outputs,
            "error_log": error_log,
            "step_count": state.get("step_count", 0) + 1,
        }

---
title: Hive
emoji: 🐝
colorFrom: yellow
colorTo: gray
sdk: docker
app_port: 7860
---

# Hive: Autonomous Multi-Agent AI System

Hive is a production-hardened multi-agent research and coding orchestrator built with **LangGraph**, **FastAPI**, **PostgreSQL (Supabase)**, and **Next.js 16**. It coordinates five specialized AI agents over real-time WebSockets with sandboxed Python execution, live web search, human-in-the-loop mid-run steering, and automated quality gates.

---

## 🏗️ System Architecture

Hive uses a **hub-and-spoke supervisor topology** backed by Pydantic structured contracts, rolling context compaction, and multi-provider LLM failover.

```mermaid
graph TD
    START((Start)) --> Supervisor[Supervisor Agent]
    Supervisor -->|route_next| Researcher[Researcher Agent]
    Supervisor -->|route_next| Coder[Coder Agent]
    Supervisor -->|route_next| Writer[Writer Agent]
    Supervisor -->|route_next| CRITIC[Critic Agent]

    Researcher -->|findings + sources| Supervisor
    Coder -->|verified code + output| Supervisor
    Writer -->|markdown draft| Supervisor

    CRITIC --> CriticGate{Critic Gate}
    CriticGate -->|score < 7 & retries < 2| Writer
    CriticGate -->|score >= 7 or max retries| END((Finish))
```

### Specialist Agents & Tools
1. **Supervisor** (`groq/openai/gpt-oss-120b`): Plans execution steps, routes between specialists, and incorporates mid-run human steering instructions.
2. **Researcher** (`groq/qwen/qwen3.8-27b`): Queries **Tavily Search** (`include_answer=True`, bounded top results) with rolling `ToolMessage` compaction to prevent token-limit overflows.
3. **Coder** (`groq/openai/gpt-oss-120b`): Writes and verifies Python scripts inside an isolated **E2B Code Interpreter** sandbox.
4. **Writer** (`groq/openai/gpt-oss-120b`): Compiles research and verified code outputs—plus Critic revision notes on retries—into structured Markdown reports.
5. **Critic** (`groq/openai/gpt-oss-20b`): Scores drafts (`1–10`) against task requirements via validated `CriticReview` schemas and routes failed drafts back to `Writer` with actionable fixes.

### Resilience, Security & Observability
* **Automatic Failover Chain (`backend/llm.py`)**: Routes normal workloads through separate Groq model buckets (`openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `openai/gpt-oss-20b`) and automatically fails over to a secondary Groq bucket or `gemini-2.5-flash` (when `GEMINI_API_KEY` is present) on `413`/`429` errors.
* **Security & Rate Limiting**: Supabase JWKS JWT verification (with TTL refresh on key rotation), proxy-aware `X-Forwarded-For` / `CF-Connecting-IP` guest rate limiting, strict per-owner isolation across HTTP & WebSocket endpoints, and Pydantic input bounds.
* **Telemetry & Export**: Tracks cumulative `input_tokens`, `output_tokens`, and estimated USD cost (`TaskRun.token_cost_usd`), and supports 1-click Markdown report download (`hive-report-*.md`).

---

## 📁 Project Structure

```text
hive/
├── backend/
│   ├── agents/          # Supervisor, Researcher, Coder, Writer, Critic, State, Feedback Store
│   ├── api/             # FastAPI app, Auth (JWKS), Rate-limited Routes, WebSocket Manager
│   ├── core/            # Structured logging
│   ├── db/              # SQLAlchemy models (TaskRun, GuestQuery)
│   ├── graph/           # LangGraph StateGraph builder & Postgres checkpointer
│   ├── schemas/         # Pydantic agent output contracts
│   ├── tools/           # Tavily web search & E2B Python sandbox
│   ├── utils/           # Shared JSON/literal parser & token usage accumulator
│   └── tests/           # Pytest unit & API security test suite
├── frontend/
│   ├── app/             # Next.js 16 App Router pages
│   ├── components/      # AgentGraph, AgentTerminal, HumanInterrupt, dashboard/*
│   ├── hooks/           # useAuth & useAgentSocket
│   └── types/           # TypeScript domain models
├── Dockerfile           # Hugging Face Spaces container (port 7860)
└── docker-compose.yml   # Local full-stack orchestration (Frontend + Backend + Postgres)
```

---

## 🛠️ Getting Started

### Prerequisites
- Python 3.11 or 3.12
- Node.js 20+ and npm
- **Groq API Key** (default provider for all agents)
- **Tavily Search API Key** (for web research)
- **E2B API Key** (for isolated code interpreter sandbox)
- *(Optional)* **Google Gemini API Key** (emergency fallback) or **Cerebras API Key**

### Setup Configurations

1. **Clone the repository**:
   ```bash
   git clone https://github.com/Anandakrishnan-VP/Hive.git
   cd Hive
   ```

2. **Configure Environment Variables**:
   Copy `backend/.env.example` to `backend/.env` and fill in your keys:
   ```bash
   cp backend/.env.example backend/.env
   ```
   Required keys: `GROQ_API_KEY`, `TAVILY_API_KEY`, `E2B_API_KEY` (plus `DATABASE_URL`, `SUPABASE_URL`, `ALLOWED_ORIGINS` when `ENVIRONMENT=production`).

3. **Customize Models (Optional)**:
   Default mappings in `backend/config.py`:
   * `SUPERVISOR_MODEL=groq/openai/gpt-oss-120b`
   * `RESEARCHER_MODEL=groq/qwen/qwen3.8-27b`
   * `CODER_MODEL=groq/openai/gpt-oss-120b`
   * `WRITER_MODEL=groq/openai/gpt-oss-120b`
   * `CRITIC_MODEL=groq/openai/gpt-oss-20b`

4. **Database Migrations**:
   When using PostgreSQL (e.g. Supabase), apply migrations before running:
   ```bash
   cd backend
   alembic upgrade head
   ```
   *(For local development using SQLite, tables are initialized automatically on startup.)*

---

## 🚀 Running Locally & Testing

### Backend Service
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn api.main:app --reload --port 8000
```

### Frontend Dashboard
```bash
cd frontend
npm install
npm run dev
```

### Run Automated Tests
```bash
# Backend unit & security tests
pytest backend/tests -v

# Frontend typecheck & production build
cd frontend && npx tsc --noEmit && npm run build
```

### Docker Compose
```bash
docker compose up --build
```
Launches Next.js (`http://localhost:3000`), FastAPI (`http://localhost:8000`), and PostgreSQL (`localhost:5432`).
